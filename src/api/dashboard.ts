import { cachedGet } from './client';
import { DashboardStats } from '@/src/types/crm';

export const getDashboardStats = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    stats: DashboardStats;
    unassignedCount?: { customers: number; leads: number };
  }>('/dashboard/stats', { params, skipCache });
