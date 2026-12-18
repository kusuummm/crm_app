import axios, { AxiosRequestConfig, AxiosResponse, create } from 'axios';
import { getDefaultApiUrl } from '@/src/constants/crm';
import { getStoredItem, removeStoredItem, setStoredItem } from '@/src/utils/storage';

const API_URL_STORAGE_KEY = 'crm_api_base_url';

let activeBaseUrl = getDefaultApiUrl();
let activeToken: string | null = null;
let onUnauthorizedCallback: ((notice?: string) => void) | null = null;

export const normalizeApiUrl = (raw: string): string => {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return getDefaultApiUrl();
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
};

export const getActiveBaseUrl = (): string => activeBaseUrl;

export const setActiveBaseUrl = async (url: string): Promise<string> => {
  const normalized = normalizeApiUrl(url);
  activeBaseUrl = normalized;
  api.defaults.baseURL = normalized;
  await setStoredItem(API_URL_STORAGE_KEY, normalized);
  clearApiCache();
  return normalized;
};

export const resetBaseUrlToDefault = async (): Promise<string> => {
  const def = normalizeApiUrl(getDefaultApiUrl());
  activeBaseUrl = def;
  api.defaults.baseURL = def;
  await removeStoredItem(API_URL_STORAGE_KEY);
  clearApiCache();
  return def;
};

export const checkBackendHealth = async (
  urlOverride?: string
): Promise<{ ok: boolean; message: string; url: string }> => {
  const target = normalizeApiUrl(urlOverride || activeBaseUrl);
  try {
    const res = await axios.get(`${target}/health`, { timeout: 25000 });
    return {
      ok: Boolean(res.data?.success),
      message: res.data?.message || 'Smart CRM API is running',
      url: target,
    };
  } catch (err) {
    return {
      ok: false,
      message: extractApiError(err, 'Backend unreachable'),
      url: target,
    };
  }
};

export const initApiConfig = async (): Promise<void> => {
  const defaultUrl = normalizeApiUrl(getDefaultApiUrl());
  const [savedUrl, savedToken] = await Promise.all([
    getStoredItem(API_URL_STORAGE_KEY),
    getStoredItem('crm_token'),
  ]);
  if (savedUrl) {
    await removeStoredItem(API_URL_STORAGE_KEY);
  }
  activeBaseUrl = defaultUrl;
  api.defaults.baseURL = defaultUrl;
  if (savedToken) {
    activeToken = savedToken;
  }
};

export const setAuthTokenInMemory = (token: string | null) => {
  activeToken = token;
};

export const registerUnauthorizedHandler = (cb: ((notice?: string) => void) | null) => {
  onUnauthorizedCallback = cb;
};

const api = create({
  baseURL: activeBaseUrl,
  timeout: 45000,
});

// In-memory GET cache & in-flight deduplication (matching Smart-CRM web behavior)
const cache = new Map<string, { response: AxiosResponse; timestamp: number }>();
const inFlight = new Map<string, Promise<AxiosResponse>>();
const CACHE_TTL_MS = 20000;

export const clearApiCache = () => {
  cache.clear();
  inFlight.clear();
};

api.interceptors.request.use(async (config) => {
  const token = activeToken || (await getStoredItem('crm_token'));
  if (token) {
    activeToken = token;
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.baseURL = activeBaseUrl;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isLoginOrRefresh =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/2fa/verify');

    if (error.response?.status === 401 && !isLoginOrRefresh && originalRequest && !originalRequest._retry) {
      const storedRefreshToken = await getStoredItem('crm_refresh_token');
      if (storedRefreshToken) {
        originalRequest._retry = true;
        try {
          const res = await axios.post(`${activeBaseUrl}/auth/refresh`, {
            refreshToken: storedRefreshToken,
          });
          if (res.data?.token) {
            activeToken = res.data.token;
            await setStoredItem('crm_token', res.data.token);
            if (res.data.refreshToken) {
              await setStoredItem('crm_refresh_token', res.data.refreshToken);
            }
            originalRequest.headers = {
              ...(originalRequest.headers || {}),
              Authorization: `Bearer ${res.data.token}`,
            };
            return api(originalRequest);
          }
        } catch {
          // Refresh failed -> proceed to clear session
        }
      }

      const hadToken = Boolean(
        activeToken ||
          (originalRequest?.headers &&
            (originalRequest.headers as Record<string, unknown>).Authorization)
      );
      const errorMsg: string = error.response?.data?.message || '';
      clearApiCache();
      activeToken = null;
      await Promise.all([
        removeStoredItem('crm_token'),
        removeStoredItem('crm_refresh_token'),
        removeStoredItem('crm_user'),
        removeStoredItem('crm_wallet_balance'),
      ]);
      if (hadToken && onUnauthorizedCallback && !errorMsg.toLowerCase().includes('no token')) {
        onUnauthorizedCallback(errorMsg || undefined);
      }
    }
    return Promise.reject(error);
  }
);

export interface CachedGetConfig extends AxiosRequestConfig {
  skipCache?: boolean;
}

const rawGet = api.get.bind(api);

const hashCacheToken = (token: string | null): string => {
  if (!token) return 'anon';
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `u${(h >>> 0).toString(36)}`;
};

const redactClientSecrets = (msg: string): string =>
  msg
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql):\/\/[^:\s/]+:)[^@\s]+(@)/gi, '$1[REDACTED]$2')
    .replace(/\b(?:AIza[0-9A-Za-z\-_]{35}|EAA[a-zA-Z0-9]{20,}|sk-[a-zA-Z0-9\-_]{20,}|(?:ghp|gho|ghu|ghs|ghr)_[a-zA-Z0-9]{20,})\b/g, '[REDACTED]');

export async function cachedGet<T = any>(url: string, config: CachedGetConfig = {}): Promise<T> {
  if (config.skipCache) {
    const res = await rawGet<T>(url, config);
    return res.data;
  }
  const tokenPrefix = hashCacheToken(activeToken);
  const key = `${activeBaseUrl}:${tokenPrefix}:${url}?${JSON.stringify(config.params || {})}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.response.data as T;
  }
  const existing = inFlight.get(key);
  if (existing) {
    const res = await existing;
    return res.data as T;
  }

  const promise = rawGet<T>(url, config)
    .then((res) => {
      cache.set(key, { response: res, timestamp: Date.now() });
      inFlight.delete(key);
      return res;
    })
    .catch((err) => {
      inFlight.delete(key);
      throw err;
    });

  inFlight.set(key, promise);
  const res = await promise;
  return res.data;
}

// Invalidate cache on any mutation
(['post', 'put', 'patch', 'delete'] as const).forEach((method) => {
  const originalMethod = api[method].bind(api);
  (api as any)[method] = (...args: any[]) => {
    clearApiCache();
    return (originalMethod as any)(...args);
  };
});

export function extractApiError(error: unknown, fallback = 'Something went wrong'): string {
  const err = error as any;
  const raw =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback;
  return redactClientSecrets(String(raw));
}

export default api;
