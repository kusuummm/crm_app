import api, { cachedGet } from './client';
import { Customer, EmailLog, NoteItem, WhatsAppLog } from '@/src/types/crm';

export const getWhatsAppLogs = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; logs?: WhatsAppLog[]; messages?: WhatsAppLog[] }>('/whatsapp', {
    params,
    skipCache,
  });

export const sendWhatsAppMessage = (payload: {
  customerId?: string;
  phone?: string;
  mobile?: string;
  name?: string;
  message: string;
  type?: string;
}) => api.post<{ success: boolean; waLink?: string; waMeLink?: string; log?: WhatsAppLog }>('/whatsapp/send', payload).then((res) => res.data);

export const getEmailLogs = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; emails?: EmailLog[]; logs?: EmailLog[] }>('/emails', {
    params,
    skipCache,
  });

export const sendEmail = (payload: {
  customerId?: string;
  leadId?: string;
  to?: string;
  type?: string;
  subject?: string;
  body?: string;
  text?: string;
  html?: string;
}) => api.post<{ success: boolean; message?: string; log?: EmailLog }>('/emails/send', payload).then((res) => res.data);

export const getLeadEmails = (leadId: string) =>
  cachedGet<{
    success: boolean;
    count: number;
    receivedCount?: number;
    sentCount?: number;
    unreadCount?: number;
    logs: EmailLog[];
  }>(`/emails/lead/${leadId}`, { skipCache: true });

export const receiveInboundEmail = (payload: {
  customerId?: string;
  leadId?: string;
  from: string;
  subject: string;
  body: string;
}) => api.post<{ success: boolean; message?: string; log?: EmailLog }>('/emails/receive', payload).then((res) => res.data);

export const getNotes = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; notes: NoteItem[] }>('/notes', { params, skipCache });

export const createNote = (payload: {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  noteShort?: string;
  noteFull: string;
  teamName?: string;
}) => api.post<{ success: boolean; note: NoteItem }>('/notes', payload).then((res) => res.data);

export const deleteNote = (id: string) =>
  api.delete<{ success: boolean }>(`/notes/${id}`).then((res) => res.data);

export const globalSearch = (q: string) =>
  cachedGet<{ success: boolean; count: number; results: Customer[] }>('/search', {
    params: { q },
    skipCache: true,
  });
