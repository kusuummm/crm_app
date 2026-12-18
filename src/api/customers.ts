import api, { cachedGet } from './client';
import { Customer } from '@/src/types/crm';

export interface GetCustomersParams {
  search?: string;
  city?: string;
  source?: string;
  status?: string;
  unassigned?: string;
  myOnly?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const getCustomers = (params: GetCustomersParams = {}, skipCache = false) =>
  cachedGet<{
    success: boolean;
    count: number;
    total: number;
    page: number;
    totalPages: number;
    customers: Customer[];
  }>('/customers', { params, skipCache });

export const getCustomerById = (id: string, skipCache = false) =>
  cachedGet<{ success: boolean; customer: Customer }>(`/customers/${id}`, { skipCache });

export const createCustomer = (payload: Partial<Customer> & { leadStatus?: string; remark?: string }) =>
  api.post<{ success: boolean; customer: Customer }>('/customers', payload).then((res) => res.data);

export const updateCustomer = (id: string, payload: Partial<Customer>) =>
  api.put<{ success: boolean; customer: Customer }>(`/customers/${id}`, payload).then((res) => res.data);

export const deleteCustomer = (id: string) =>
  api.delete<{ success: boolean; message?: string }>(`/customers/${id}`).then((res) => res.data);

export const bulkAssignCustomers = (payload: { customerIds: string[]; telecallerId: string }) =>
  api.post<{ success: boolean; message?: string }>('/customers/bulk-assign', payload).then((res) => res.data);

export const bulkDeleteCustomers = (payload: { customerIds: string[] }) =>
  api.post<{ success: boolean; message?: string; deletedCount?: number }>('/customers/bulk-delete', payload).then((res) => res.data);

export const getCustomerCommunicationHistory = (customerId: string) =>
  cachedGet<{
    success: boolean;
    history?: any[];
    calls?: any[];
    whatsapp?: any[];
    emails?: any[];
    notes?: any[];
    applications?: any[];
    followUps?: any[];
  }>(`/customers/${customerId}/communication-history`, { skipCache: true });
