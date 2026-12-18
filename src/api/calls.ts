import api, { cachedGet } from './client';
import { CallRecord } from '@/src/types/crm';

export interface GetCallsParams {
  status?: string;
  date?: string;
  customerId?: string;
  customerPhone?: string;
  callerId?: string;
  myCalls?: string;
  page?: number;
  limit?: number;
}

export const getCalls = (params: GetCallsParams = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    count?: number;
    total?: number;
    calls: CallRecord[];
  }>('/calls', { params, skipCache });

export const createCall = (payload: {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  callType?: string;
  date?: string;
  time?: string;
  duration?: string;
  status?: string;
  remarks?: string;
}) => api.post<{ success: boolean; call: CallRecord }>('/calls', payload).then((res) => res.data);

export const updateCall = (id: string, payload: Partial<CallRecord>) =>
  api.put<{ success: boolean; call: CallRecord }>(`/calls/${id}`, payload).then((res) => res.data);

export const deleteCall = (id: string) =>
  api.delete<{ success: boolean }>(`/calls/${id}`).then((res) => res.data);
