import api, { cachedGet } from './client';

// AI Copilot & Security Controls
export const getAiTools = () =>
  cachedGet<{ success: boolean; tools: any[] }>('/ai/tools', { skipCache: true });

export const chatWithAi = (payload: {
  prompt: string;
  contextDocuments?: any[];
  toolCall?: { name: string; parameters?: Record<string, any> };
}) => api.post('/ai/chat', payload).then((res) => res.data);

export const confirmAiAction = (payload: { confirmationToken?: string; actionId?: string }) =>
  api.post('/ai/confirm-action', payload).then((res) => res.data);

export const analyzeAiDocument = (payload: { documentText: string; source?: string }) =>
  api.post('/ai/analyze-document', payload).then((res) => res.data);

// Coupons, Referrals & Loyalty Rewards
export const getCoupons = () =>
  cachedGet<{ success: boolean; coupons: any[] }>('/rewards/coupons', { skipCache: true });

export const validateCoupon = (payload: { code: string; amount: number }) =>
  api.post('/rewards/coupons/validate', payload).then((res) => res.data);

export const redeemCoupon = (payload: { code: string; orderId?: string; amount: number }) =>
  api.post('/rewards/coupons/redeem', payload).then((res) => res.data);

export const getReferralCode = () =>
  cachedGet<{
    success: boolean;
    referralCode: string;
    totalReferrals?: number;
    successfulReferrals?: number;
    earnings?: number;
  }>('/rewards/referral/code', { skipCache: true });

export const claimReferral = (payload: { referralCode: string }) =>
  api.post('/rewards/referral/claim', payload).then((res) => res.data);

export const getLoyaltyAccount = () =>
  cachedGet<{
    success: boolean;
    loyalty?: { points: number; tier: string; lifetimePoints?: number };
    points?: number;
    tier?: string;
  }>('/rewards/loyalty', { skipCache: true });

export const redeemLoyaltyPoints = (payload: { points: number; rewardType?: string }) =>
  api.post('/rewards/loyalty/redeem', payload).then((res) => res.data);

export const getRedemptionHistory = () =>
  cachedGet<{ success: boolean; redemptions: any[] }>('/rewards/history', { skipCache: true });

// Cloud Telephony
export const getTelephonyConfig = () =>
  cachedGet<{
    success: boolean;
    telephony: {
      provider: string;
      mode: string;
      virtualNumbers: string[];
      callRecordingEnabled: boolean;
      features?: Record<string, boolean>;
    };
  }>('/telephony/config', { skipCache: true });

export const initiateServerCall = (payload: {
  customerPhone: string;
  customerName?: string;
  fromVirtualNumber?: string;
}) => api.post('/telephony/call', payload).then((res) => res.data);
