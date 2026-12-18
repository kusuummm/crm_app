import api, { cachedGet } from './client';
import { FollowUp } from '@/src/types/crm';

export interface GetFollowUpsParams {
  status?: string;
  date?: string;
  telecallerId?: string;
  customerId?: string;
  phone?: string;
  page?: number;
  limit?: number;
}

export const getFollowUps = (params: GetFollowUpsParams = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    count?: number;
    total?: number;
    followUps: FollowUp[];
  }>('/followups', { params, skipCache });

export const getTodayFollowUps = (params: GetFollowUpsParams = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    followUps: FollowUp[];
  }>('/followups/today', { params, skipCache });

export const createFollowUp = (payload: {
  customerId?: string;
  customerName?: string;
  phone?: string;
  type?: string;
  date: string;
  time: string;
  remarks?: string;
  priority?: string;
  assignedTo?: string;
  dealValue?: number;
  meetingLink?: string;
}) => api.post<{ success: boolean; followUp: FollowUp }>('/followups', payload).then((res) => res.data);

export const updateFollowUp = (id: string, payload: Partial<FollowUp>) =>
  api.put<{ success: boolean; followUp: FollowUp }>(`/followups/${id}`, payload).then((res) => res.data);

export const deleteFollowUp = (id: string) =>
  api.delete<{ success: boolean }>(`/followups/${id}`).then((res) => res.data);
