import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  getMeRequest,
  heartbeatRequest,
  loginRequest,
  logoutRequest,
  verify2FARequest,
} from '@/src/api/auth';
import {
  clearApiCache,
  extractApiError,
  initApiConfig,
  registerUnauthorizedHandler,
  setAuthTokenInMemory,
} from '@/src/api/client';
import { getWorkspaceSettings } from '@/src/api/operations';
import { AuthResponse, User } from '@/src/types/crm';
import { getAccountAccessError, isAdminOrOwner } from '@/src/utils/permissions';
import { getStoredItem, removeStoredItem, setStoredItem } from '@/src/utils/storage';

interface LoginResult {
  success: boolean;
  requires2FA?: boolean;
  email?: string;
  message?: string;
  user?: User;
}

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (email: string, password: string) => Promise<LoginResult>;
  verify2FA: (email: string, otp: string) => Promise<LoginResult>;
  completeAuthSession: (data: AuthResponse) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateLocalUser: (updated: User) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authLoading: true,
  sessionNotice: null,
  clearSessionNotice: () => {},
  login: async () => ({ success: false }),
  verify2FA: async () => ({ success: false }),
  completeAuthSession: async () => false,
  logout: async () => {},
  refreshUser: async () => {},
  updateLocalUser: async () => {},
});

const sanitizeUserByRole = (userData: User | undefined): User | null => {
  if (!userData || typeof userData !== 'object') return null;
  const {
    password: _pwd,
    token: _tok,
    accessToken: _atok,
    refreshToken: _rtok,
    otp: _otp,
    twoFactorSecret: _tfa,
    secret: _sec,
    pass: _pass,
    ...safeFields
  } = userData as User & Record<string, unknown>;
  if (isAdminOrOwner(safeFields as User)) return safeFields as User;
  const { balance: _removed, ...rest } = safeFields as User;
  return rest;
};

const hydrateLeadAccessIfNeeded = async (userData: User | null): Promise<User | null> => {
  if (!userData || isAdminOrOwner(userData) || userData.leadAccess !== undefined) {
    return userData;
  }
  const uid = userData._id || userData.id;
  if (!uid) return userData;
  try {
    const res = await getWorkspaceSettings();
    const override = res?.settings?.leadAccessOverrides?.[uid];
    if (override && typeof override === 'object') {
      return { ...userData, leadAccess: override };
    }
  } catch {
    // Ignore if settings unreachable
  }
  return userData;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSessionStorage = useCallback(async () => {
    clearApiCache();
    setAuthTokenInMemory(null);
    await Promise.all([
      removeStoredItem('crm_token'),
      removeStoredItem('crm_refresh_token'),
      removeStoredItem('crm_user'),
      removeStoredItem('crm_wallet_balance'),
    ]);
  }, []);

  const completeAuthSession = useCallback(
    async (data: AuthResponse): Promise<boolean> => {
      const token = data.token || data.accessToken;
      if (!token || !data.user) {
        return false;
      }
      const accessError = getAccountAccessError(data.user);
      if (accessError) {
        await clearSessionStorage();
        setUser(null);
        setSessionNotice(accessError);
        return false;
      }
      const sanitized = await hydrateLeadAccessIfNeeded(sanitizeUserByRole(data.user));
      if (!sanitized) return false;

      clearApiCache();
      setAuthTokenInMemory(token);
      await setStoredItem('crm_token', token);
      if (data.refreshToken) {
        await setStoredItem('crm_refresh_token', data.refreshToken);
      }
      await setStoredItem('crm_user', JSON.stringify(sanitized));
      setUser(sanitized);
      setSessionNotice(null);
      return true;
    },
    [clearSessionStorage]
  );

  // Register global 401 handler from axios client
  useEffect(() => {
    registerUnauthorizedHandler((notice) => {
      setUser(null);
      if (notice) {
        setSessionNotice(notice);
      }
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  // Bootstrap API config & stored session
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await initApiConfig();
        const [token, savedUserRaw] = await Promise.all([
          getStoredItem('crm_token'),
          getStoredItem('crm_user'),
        ]);

        if (!token) {
          if (mounted) setAuthLoading(false);
          return;
        }

        if (savedUserRaw) {
          try {
            const parsed = JSON.parse(savedUserRaw) as User;
            if (!getAccountAccessError(parsed)) {
              if (mounted) setUser(sanitizeUserByRole(parsed));
            }
          } catch {
            // Ignore malformed cached user
          }
        }

        const res = await getMeRequest();
        const accessError = getAccountAccessError(res?.user);
        if (!res?.user || accessError) {
          await clearSessionStorage();
          if (mounted) {
            setUser(null);
            if (accessError) setSessionNotice(accessError);
          }
        } else {
          const sanitized = await hydrateLeadAccessIfNeeded(sanitizeUserByRole(res.user));
          if (sanitized) {
            await setStoredItem('crm_user', JSON.stringify(sanitized));
            if (mounted) setUser(sanitized);
          }
        }
      } catch {
        // Keep user only if token refresh didn't reject, otherwise clear
        const stillHasToken = await getStoredItem('crm_token');
        if (!stillHasToken && mounted) {
          setUser(null);
        }
      } finally {
        if (mounted) setAuthLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [clearSessionStorage]);

  // Online presence heartbeat while app is active
  useEffect(() => {
    if (!user) return;
    const pulse = () => {
      heartbeatRequest().catch(() => {});
    };
    pulse();
    const timer = setInterval(pulse, 60000);
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') pulse();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user]);

  const login = async (email: string, password: string): Promise<LoginResult> => {
    try {
      const data = await loginRequest(email.trim().toLowerCase(), password);
      if (data.requires2FA) {
        return {
          success: true,
          requires2FA: true,
          email: data.email || email.trim().toLowerCase(),
          message: data.message,
        };
      }
      const accessError = getAccountAccessError(data.user);
      if (accessError) {
        return {
          success: false,
          message: accessError,
        };
      }
      const completed = await completeAuthSession(data);
      if (!completed) {
        return {
          success: false,
          message: 'Your account cannot access Smart CRM until approved by an administrator.',
        };
      }
      return { success: true, user: data.user, message: data.message };
    } catch (error) {
      return {
        success: false,
        message: extractApiError(error, 'Unable to reach Smart CRM server.'),
      };
    }
  };

  const verify2FA = async (email: string, otp: string): Promise<LoginResult> => {
    try {
      const data = await verify2FARequest(email.trim().toLowerCase(), otp.trim());
      const accessError = getAccountAccessError(data.user);
      if (accessError) {
        return { success: false, message: accessError };
      }
      const completed = await completeAuthSession(data);
      if (!completed) {
        return { success: false, message: 'Account is pending administrator approval.' };
      }
      return { success: true, user: data.user };
    } catch (error) {
      return {
        success: false,
        message: extractApiError(error, 'Invalid or expired verification code.'),
      };
    }
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } catch {
      // Proceed offline if backend unreachable
    }
    await clearSessionStorage();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const res = await getMeRequest();
      if (res?.user) {
        const accessError = getAccountAccessError(res.user);
        if (accessError) {
          await clearSessionStorage();
          setUser(null);
          setSessionNotice(accessError);
          return;
        }
        const sanitized = await hydrateLeadAccessIfNeeded(sanitizeUserByRole(res.user));
        if (sanitized) {
          await setStoredItem('crm_user', JSON.stringify(sanitized));
          setUser(sanitized);
        }
      }
    } catch {
      // Ignore refresh errors
    }
  };

  const updateLocalUser = async (updated: User) => {
    const sanitized = sanitizeUserByRole(updated);
    if (sanitized) {
      setUser(sanitized);
      await setStoredItem('crm_user', JSON.stringify(sanitized));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(null),
        login,
        verify2FA,
        completeAuthSession,
        logout,
        refreshUser,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
