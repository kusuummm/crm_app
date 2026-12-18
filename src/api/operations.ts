import api, { cachedGet } from './client';
import {
  AuditActivity,
  AutomationItem,
  AutomationLogItem,
  BroadcastCampaign,
  LeadAccessPermissions,
  TeamItem,
  User,
  WalletTransaction,
} from '@/src/types/crm';

// WhatsApp Extended Controls
export const sendWhatsAppTemplate = (payload: {
  customerId?: string;
  phone?: string;
  templateName: string;
  languageCode?: string;
}) => api.post('/whatsapp/send-template', payload).then((res) => res.data);

export const getWhatsAppTemplates = () =>
  cachedGet<{ success: boolean; templates: any[] }>('/whatsapp/templates', { skipCache: true });

export const createWhatsAppTemplate = (payload: {
  name: string;
  category?: string;
  bodyText: string;
}) => api.post('/whatsapp/templates', payload).then((res) => res.data);

export const getWhatsAppConfig = () =>
  cachedGet<{ success: boolean; config: any }>('/whatsapp/config', { skipCache: true });

export const updateWhatsAppConfig = (payload: Record<string, any>) =>
  api.put('/whatsapp/config', payload).then((res) => res.data);

export const testWhatsAppConnection = (payload: Record<string, any> = {}) =>
  api.post('/whatsapp/test-connection', payload).then((res) => res.data);

export const getWhatsAppDeviceStatus = () =>
  cachedGet<{
    success: boolean;
    connected: boolean;
    status?: string;
    qr?: string;
    qrCode?: string;
    phoneNumber?: string;
  }>('/whatsapp/device/status', { skipCache: true });

export const connectWhatsAppDevice = () =>
  api.post('/whatsapp/device/connect').then((res) => res.data);

export const disconnectWhatsAppDevice = () =>
  api.post('/whatsapp/device/disconnect').then((res) => res.data);

// Email Extended Controls
export const markEmailAsRead = (id: string) =>
  api.patch(`/emails/${id}/read`).then((res) => res.data);

export const testEmailDelivery = (payload: { recipientEmail?: string; to?: string }) =>
  api
    .post<{ success: boolean; message?: string; messageId?: string }>('/emails/test', {
      recipientEmail: payload.recipientEmail || payload.to,
    })
    .then((res) => res.data);

export const getEmailConfig = () =>
  cachedGet<{
    success: boolean;
    isConfigured: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    hasPassword: boolean;
    maskedPassword?: string;
  }>('/emails/config', { skipCache: true });

export const updateEmailConfig = (payload: {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}) =>
  api
    .put<{
      success: boolean;
      isConfigured: boolean;
      verified?: boolean;
      verifyError?: string;
      host: string;
      port: number;
      secure: boolean;
      user: string;
      from: string;
      hasPassword: boolean;
      message?: string;
    }>('/emails/config', payload)
    .then((res) => res.data);

export const getHealthNetwork = () =>
  cachedGet<{
    host: string;
    results: Record<string, string>;
    configured?: Record<string, any>;
  }>('/health/network', { skipCache: true });

// Broadcast Campaigns
export const getBroadcasts = (params: Record<string, any> = {}) =>
  cachedGet<{
    success: boolean;
    campaigns: BroadcastCampaign[];
    stats?: {
      totalCampaigns: number;
      totalDispatched: number;
      avgDeliveryRate: string;
      avgReadRate: string;
    };
  }>('/broadcast', { params, skipCache: true });

export const createBroadcast = (payload: {
  name: string;
  channel: string;
  org?: string;
  audience: string;
  messagePreview?: string;
  message?: string;
}) => api.post<{ success: boolean; campaign: BroadcastCampaign }>('/broadcast', payload).then((res) => res.data);

export const retryBroadcast = (id: string) =>
  api.post(`/broadcast/${id}/retry`).then((res) => res.data);

// Automations
export const getAutomations = () =>
  cachedGet<{
    success: boolean;
    automations: AutomationItem[];
    stats?: {
      totalAutomations: number;
      activeCount: number;
      totalSuccess: number;
      totalFailed: number;
      successRate: string;
    };
  }>('/automations', { skipCache: true });

export const getAutomationLogs = (params: Record<string, any> = {}) =>
  cachedGet<{ success: boolean; logs: AutomationLogItem[] }>('/automations/logs', {
    params,
    skipCache: true,
  });

export const updateAutomation = (
  id: string,
  payload: { status?: string; messageText?: string; name?: string; sendTo?: string }
) => api.put<{ success: boolean; automation: AutomationItem }>(`/automations/${id}`, payload).then((res) => res.data);

export const testTriggerAutomation = (payload: { phone?: string; name?: string } = {}) =>
  api.post('/automations/test-trigger', payload).then((res) => res.data);

// Reports
export const getDailyFollowUpReport = (date?: string) =>
  cachedGet<{ success: boolean; count: number; rows: any[] }>('/reports/daily-followups', {
    params: { date, format: 'json' },
    skipCache: true,
  });

export const getMonthlyReport = (year?: number, month?: number) =>
  cachedGet<{ success: boolean; count: number; rows: any[]; summary?: any }>('/reports/monthly', {
    params: { year, month, format: 'json' },
    skipCache: true,
  });

export const getLeadConversionReport = () =>
  cachedGet<{
    success: boolean;
    count?: number;
    total?: number;
    converted?: number;
    conversionRate?: string;
    breakdown?: any[];
    rows?: any[];
    summary?: any;
  }>('/reports/lead-conversion', {
    params: { format: 'json' },
    skipCache: true,
  });

export const getTelecallerPerformanceReport = () =>
  cachedGet<{ success: boolean; count?: number; rows: any[] }>('/reports/telecaller-performance', {
    params: { format: 'json' },
    skipCache: true,
  });

export const getCallersProgressReport = (period = '7d') =>
  cachedGet<{ success: boolean; summary?: any; dailySeries?: any[]; callers?: any[] }>(
    '/users/callers-progress-report',
    { params: { period }, skipCache: true }
  );

// Teams
export const getTeams = () =>
  cachedGet<{ success: boolean; teams: TeamItem[] }>('/teams', { skipCache: true });

export const createTeam = (payload: Partial<TeamItem>) =>
  api.post<{ success: boolean; team: TeamItem; teams: TeamItem[] }>('/teams', payload).then((res) => res.data);

export const updateTeam = (id: string, payload: Partial<TeamItem>) =>
  api.put<{ success: boolean; team?: TeamItem; teams?: TeamItem[] }>(`/teams/${id}`, payload).then((res) => res.data);

export const deleteTeam = (id: string) =>
  api.delete<{ success: boolean; teams?: TeamItem[] }>(`/teams/${id}`).then((res) => res.data);

// Wallet & Plans
export const getWallet = () =>
  cachedGet<{
    success: boolean;
    balance: number;
    wallet: { balance: number; currency: string; transactions: WalletTransaction[] };
  }>('/wallet', { skipCache: true });

export const getPricingCatalog = () =>
  cachedGet<{
    success: boolean;
    currency: string;
    products: any[];
    promoCodes: any[];
    applicationFees: Record<string, number>;
  }>('/wallet/pricing/catalog', { skipCache: true });

export const calculateCheckoutPricing = (payload: {
  items?: { productId: string; quantity: number }[];
  amount?: number;
  promoCode?: string;
}) => api.post('/wallet/calculate-pricing', payload).then((res) => res.data);

export const createWalletOrder = (payload: {
  items?: { productId: string; quantity: number }[];
  amount?: number;
  promoCode?: string;
}) => api.post('/wallet/create-order', payload).then((res) => res.data);

export const payWithWallet = (payload: { orderId: string }) =>
  api.post('/wallet/pay-with-wallet', payload).then((res) => res.data);

export const getWalletOrders = () =>
  cachedGet<{ success: boolean; orders: any[] }>('/wallet/orders', { skipCache: true });

// Admin System, Audit, Settings & Users
export const getAuditLogs = (limit = 40) =>
  cachedGet<{ success: boolean; activities: AuditActivity[] }>('/users/audit-logs', {
    params: { limit },
    skipCache: true,
  });

export const getSystemOverview = () =>
  cachedGet<{ success: boolean; overview?: any; counts?: any; stats?: any }>('/users/system-overview', {
    skipCache: true,
  });

export const seedDemoData = () =>
  api.post<{ success: boolean; message: string }>('/users/seed-data').then((res) => res.data);

export const getWorkspaceSettings = () =>
  cachedGet<{ success: boolean; settings: Record<string, any> }>('/settings', { skipCache: true });

export const saveWorkspaceSettings = (payload: Record<string, any>) =>
  api.post<{ success: boolean; settings: Record<string, any> }>('/settings', payload).then((res) => res.data);

export const createUserAccount = (payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  phone?: string;
  leadAccess?: Partial<LeadAccessPermissions>;
}) => api.post('/users', payload).then((res) => res.data);

export const updateUserLeadAccess = async (
  id: string,
  leadAccess: LeadAccessPermissions
): Promise<{ success: boolean; message?: string; leadAccess: LeadAccessPermissions; usedSettingsFallback?: boolean }> => {
  try {
    const res = await api.put(`/users/${id}/lead-access`, { leadAccess });
    return res.data;
  } catch (err: any) {
    // Fallback if remote backend hasn't deployed /lead-access route yet:
    // store override in workspace_settings so Admin Panel changes persist in the shared DB.
    if (err?.response?.status !== 404) {
      throw err;
    }
    const cur = await getWorkspaceSettings().catch(() => ({ settings: {} as Record<string, any> }));
    const existingSettings = cur?.settings || {};
    const existingOverrides =
      existingSettings.leadAccessOverrides && typeof existingSettings.leadAccessOverrides === 'object'
        ? existingSettings.leadAccessOverrides
        : {};
    await saveWorkspaceSettings({
      ...existingSettings,
      leadAccessOverrides: {
        ...existingOverrides,
        [id]: leadAccess,
      },
    });
    return {
      success: true,
      leadAccess,
      usedSettingsFallback: true,
      message: 'Lead handling permissions saved to workspace settings.',
    };
  }
};

export const mergeLeadAccessOverrides = async (users: User[]): Promise<User[]> => {
  if (!Array.isArray(users) || users.length === 0) return users;
  if (users.every((u) => u.leadAccess !== undefined)) return users;
  try {
    const res = await getWorkspaceSettings();
    const overrides = res?.settings?.leadAccessOverrides;
    if (!overrides || typeof overrides !== 'object') return users;
    return users.map((u) => {
      if (u.leadAccess !== undefined) return u;
      const uid = u._id || u.id;
      const ov = uid ? overrides[uid] : undefined;
      return ov ? { ...u, leadAccess: ov } : u;
    });
  } catch {
    return users;
  }
};

export const resetUserPassword = (id: string, newPassword: string) =>
  api.put(`/users/${id}/reset-password`, { newPassword }).then((res) => res.data);

export const deleteUserAccount = (id: string) =>
  api.delete(`/users/${id}`).then((res) => res.data);

export const reassignWorkload = (payload: {
  fromUserId: string;
  toUserId: string;
}) => api.post('/users/reassign-workload', payload).then((res) => res.data);
