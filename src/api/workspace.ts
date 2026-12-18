import api, { cachedGet } from './client';
import { ApplicationItem, EodReport, EventItem, Meeting, User } from '@/src/types/crm';

// EOD Reports
export const submitEod = (payload: Partial<EodReport>) =>
  api.post<{ success: boolean; message: string; eod: EodReport }>('/eod', payload).then((res) => res.data);

export const getMyTodayEod = (date?: string) =>
  cachedGet<{
    success: boolean;
    date?: string;
    existingEod?: EodReport | null;
    eod?: EodReport | null;
    autoMetrics?: Partial<EodReport>;
    liveMetrics?: Partial<EodReport>;
  }>('/eod/today', { params: date ? { date } : {}, skipCache: true });

export const getMyEodHistory = (params: Record<string, any> = {}) =>
  cachedGet<{ success: boolean; eods: EodReport[] }>('/eod/history', { params, skipCache: true });

export const getAllEods = (params: Record<string, any> = {}) =>
  cachedGet<{ success: boolean; eods: EodReport[] }>('/eod/admin/all', { params, skipCache: true });

export const getEodSummary = (date?: string) =>
  cachedGet<{
    success: boolean;
    date: string;
    totalMembers: number;
    submittedCount: number;
    missingCount: number;
    submissionRate: string;
    totals?: {
      callsMade: number;
      callsConnected: number;
      leadsGenerated: number;
      dealsClosed: number;
    };
  }>('/eod/admin/summary', { params: date ? { date } : {}, skipCache: true });

export const reviewEod = (id: string, payload: { status?: string; adminFeedback?: string }) =>
  api.put<{ success: boolean; eod: EodReport }>(`/eod/${id}/review`, payload).then((res) => res.data);

export const deleteEod = (id: string) =>
  api.delete<{ success: boolean; message?: string }>(`/eod/${id}`).then((res) => res.data);

// Meetings & Events
export const getMeetings = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; meetings: Meeting[] }>('/meetings', { params, skipCache });

export const createMeeting = (payload: {
  customerId: string;
  leadId?: string;
  title: string;
  date: string;
  time: string;
  duration?: string;
  meetingLink?: string;
  location?: string;
  agenda?: string;
}) => api.post<{ success: boolean; meeting: Meeting }>('/meetings', payload).then((res) => res.data);

export const deleteMeeting = (id: string) =>
  api.delete<{ success: boolean }>(`/meetings/${id}`).then((res) => res.data);

export const getEvents = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; events: EventItem[] }>('/events', { params, skipCache });

export const getUpcomingEvents = (days = 14) =>
  cachedGet<{ success: boolean; events: EventItem[] }>('/events/upcoming', {
    params: { days },
    skipCache: true,
  });

export const createEvent = (payload: {
  customerId: string;
  customerName: string;
  type: string;
  date: string;
  description?: string;
}) => api.post<{ success: boolean; event: EventItem }>('/events', payload).then((res) => res.data);

export const updateEvent = (id: string, payload: Partial<EventItem>) =>
  api.put<{ success: boolean; event: EventItem }>(`/events/${id}`, payload).then((res) => res.data);

export const triggerEventReminder = (id: string, via: 'email' | 'whatsapp' | 'dashboard' = 'whatsapp') =>
  api.post<{ success: boolean; message?: string }>(`/events/${id}/remind`, { via }).then((res) => res.data);

// Applications
export const getApplicationStats = () =>
  cachedGet<{ success: boolean; stats: Record<string, number> }>('/applications/stats', { skipCache: true });

export const getApplications = (params: Record<string, any> = {}) =>
  cachedGet<{ success: boolean; applications: ApplicationItem[]; total?: number }>('/applications', {
    params,
    skipCache: true,
  });

export const createApplication = (payload: {
  customerId: string;
  applicationType: string;
  paymentAmount?: number;
  remarks?: string;
}) => api.post<{ success: boolean; application: ApplicationItem }>('/applications', payload).then((res) => res.data);

export const getApplicationById = (id: string) =>
  cachedGet<{ success: boolean; application: ApplicationItem }>(`/applications/${id}`, { skipCache: true });

export const uploadApplicationDocument = (id: string, formData: FormData) =>
  api
    .post<{ success: boolean; application?: ApplicationItem }>(`/applications/${id}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data);

export const updateDocumentStatus = (
  id: string,
  docId: string,
  payload: { status: string; remarks?: string }
) => api.patch(`/applications/${id}/documents/${docId}/status`, payload).then((res) => res.data);

export const deleteApplicationDocument = (id: string, docId: string) =>
  api.delete(`/applications/${id}/documents/${docId}`).then((res) => res.data);

export const uploadFinalCertificate = (id: string, formData: FormData) =>
  api
    .post(`/applications/${id}/certificate`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data);

export const deleteFinalCertificate = (id: string) =>
  api.delete(`/applications/${id}/certificate`).then((res) => res.data);

export const updateApplicationStatus = (
  id: string,
  payload: { status: string; remarks?: string; rejectionReason?: string; resubmissionNotes?: string }
) => api.patch<{ success: boolean; application: ApplicationItem }>(`/applications/${id}/status`, payload).then((res) => res.data);

export const updateApplicationPayment = (
  id: string,
  payload: { paymentStatus: 'pending' | 'completed'; paymentAmount?: number; paymentReference?: string }
) => api.patch<{ success: boolean; application: ApplicationItem }>(`/applications/${id}/payment`, payload).then((res) => res.data);

// Users & Admin Supervision
export const getUsers = (params: Record<string, any> = {}, skipCache = false) =>
  cachedGet<{ success: boolean; users: User[] }>('/users', { params, skipCache });

export const approveUser = (id: string) =>
  api.put<{ success: boolean; user: User }>(`/users/${id}/approve`).then((res) => res.data);

export const rejectUser = (id: string) =>
  api.put<{ success: boolean; user: User }>(`/users/${id}/reject`).then((res) => res.data);

export const toggleUserStatus = (id: string) =>
  api.put<{ success: boolean; user: User }>(`/users/${id}/status`).then((res) => res.data);
