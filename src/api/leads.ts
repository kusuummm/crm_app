import api, { cachedGet } from './client';
import { Lead } from '@/src/types/crm';

export interface GetLeadsParams {
  status?: string;
  search?: string;
  telecallerId?: string;
  page?: number;
  limit?: number;
}

export const getLeads = (params: GetLeadsParams = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    count: number;
    total: number;
    page: number;
    totalPages: number;
    leads: Lead[];
  }>('/leads', { params, skipCache });

export const getLeadById = (id: string) =>
  cachedGet<{ success: boolean; lead: Lead }>(`/leads/${id}`, { skipCache: true });

export const createLead = (payload: {
  customerId: string;
  telecallerId?: string;
  status?: string;
  remark?: string;
}) => api.post<{ success: boolean; lead: Lead }>('/leads', payload).then((res) => res.data);

export const updateLeadStatus = (
  id: string,
  payload: { status?: string; remark?: string; telecallerId?: string | null }
) => api.put<{ success: boolean; lead: Lead }>(`/leads/${id}/status`, payload).then((res) => res.data);

export const deleteLead = (id: string) =>
  api.delete<{ success: boolean }>(`/leads/${id}`).then((res) => res.data);

export const bulkImportLeads = (payload: {
  rows: Record<string, any>[];
  assignmentStrategy?: 'round-robin' | 'direct' | 'unassigned' | 'rules';
  telecallerId?: string;
  selectedCallerIds?: string[];
  skipDuplicates?: boolean;
  batchName?: string;
}) =>
  api
    .post<{
      success: boolean;
      processed?: number;
      imported?: number;
      duplicatesSkipped?: number;
      invalidCount?: number;
      callerBreakdown?: Record<string, number>;
    }>('/leads/bulk-import', payload)
    .then((res) => res.data);
