import api, { cachedGet } from './client';
import { AuthResponse, SessionInfo, User } from '@/src/types/crm';

export const loginRequest = (email: string, password: string) =>
  api.post<AuthResponse>('/auth/login', { email, password }).then((res) => res.data);

export const verify2FARequest = (email: string, otp: string) =>
  api.post<AuthResponse>('/auth/2fa/verify', { email, otp }).then((res) => res.data);

export const getMeRequest = () =>
  cachedGet<{ success: boolean; user: User }>('/auth/me', { skipCache: true });

export const updateMeRequest = (payload: { name: string; phone?: string }) =>
  api.put<{ success: boolean; user: User }>('/auth/me', payload).then((res) => res.data);

export const getSessionsRequest = () =>
  cachedGet<{ success: boolean; sessions: SessionInfo[] }>('/auth/sessions', { skipCache: true });

export const revokeSessionRequest = (id: string) =>
  api.delete<{ success: boolean; wasCurrent: boolean }>(`/auth/sessions/${id}`).then((res) => res.data);

export const logoutRequest = () =>
  api.post<{ success: boolean }>('/auth/logout').then((res) => res.data);

export const registerSendOtpRequest = (payload: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}) => api.post<{ success: boolean; message: string }>('/auth/register/send-otp', payload).then((res) => res.data);

export const registerVerifyOtpRequest = (payload: { email: string; otp: string }) =>
  api.post<AuthResponse>('/auth/register/verify-otp', payload).then((res) => res.data);

export const forgotPasswordSendOtpRequest = (payload: { email: string }) =>
  api.post<{ success: boolean; message: string }>('/auth/forgot-password/send-otp', payload).then((res) => res.data);

export const forgotPasswordVerifyResetRequest = (payload: {
  email: string;
  otp: string;
  newPassword: string;
}) => api.post<AuthResponse>('/auth/forgot-password/verify-reset', payload).then((res) => res.data);

export const changePasswordRequest = (currentPassword: string, newPassword: string) =>
  api
    .put<{ success: boolean; message: string }>('/auth/change-password', {
      currentPassword,
      newPassword,
    })
    .then((res) => res.data);

export const profileSendOtpRequest = () =>
  api.post<{ success: boolean; message: string }>('/auth/profile/send-otp').then((res) => res.data);

export const profileChangePasswordOtpRequest = (payload: { otp: string; newPassword: string }) =>
  api.put<{ success: boolean; message: string }>('/auth/profile/change-password-otp', payload).then((res) => res.data);

export const enable2FARequest = () =>
  api.post<{ success: boolean; twoFactorEnabled?: boolean; message?: string }>('/auth/2fa/enable').then((res) => res.data);

export const disable2FARequest = (password: string) =>
  api.post<{ success: boolean; twoFactorEnabled?: boolean; message?: string }>('/auth/2fa/disable', { password }).then((res) => res.data);

export const heartbeatRequest = () =>
  api.post<{ success: boolean }>('/users/heartbeat').then((res) => res.data);
