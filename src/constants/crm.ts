import type { LeadStatus } from '@/src/types/crm';

export const PRODUCTION_API_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api'
).trim();

export const getDefaultApiUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) return envUrl;
  return PRODUCTION_API_URL;
};

export const getLocalDevApiUrl = (): string => PRODUCTION_API_URL;

export const PRESET_API_URLS = [
  { label: 'Smart CRM Backend (Same DB)', url: PRODUCTION_API_URL },
];

export const LEAD_STATUSES: LeadStatus[] = [
  'new',
  'contacted',
  'interested',
  'meeting',
  'follow-up',
  'converted',
  'not-interested',
  'closed',
];

export const LEAD_STATUS_LABELS: Record<string, string> = {
  new: 'New Follow-up',
  contacted: 'Contacted',
  interested: 'Interested',
  meeting: 'Meeting Scheduled',
  'follow-up': 'In Progress',
  converted: 'Converted / Won',
  'not-interested': 'Not Interested',
  closed: 'Closed',
};

export const LEAD_SOURCES = [
  'Website',
  'Referral',
  'Social Media',
  'Email Campaign',
  'Cold Call',
  'Trade Show',
  'Other',
];

export const FOLLOWUP_TYPES = ['CALL', 'MEETING', 'WHATSAPP', 'EMAIL', 'DEMO'];
export const FOLLOWUP_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const CALL_TYPES = ['Outgoing', 'Incoming', 'Missed'];
export const CALL_STATUSES = ['connected', 'missed', 'busy', 'not-answered'];
export const EVENT_TYPES = ['birthday', 'anniversary', 'emi', 'renewal'];

export interface StatusStyle {
  bg: string;
  text: string;
  border: string;
}

export const STATUS_COLORS: Record<string, StatusStyle> = {
  new: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
  contacted: { bg: '#fffbeb', text: '#b45309', border: '#fde68a' },
  interested: { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe' },
  meeting: { bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd' },
  'follow-up': { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' },
  converted: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  approved: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  completed: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  connected: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  delivered: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  active: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  reviewed: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
  'not-interested': { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  rejected: { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  missed: { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  failed: { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  inactive: { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  pending: { bg: '#fffbeb', text: '#b45309', border: '#fde68a' },
  pending_documents: { bg: '#fffbeb', text: '#b45309', border: '#fde68a' },
  under_review: { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe' },
  resubmission_required: { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' },
  busy: { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' },
  submitted: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
  scheduled: { bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd' },
  upcoming: { bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd' },
  closed: { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
  sent: { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
  draft: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
};

export const DARK_STATUS_COLORS: Record<string, StatusStyle> = {
  new: { bg: '#172554', text: '#93c5fd', border: '#1e3a8a' },
  contacted: { bg: '#451a03', text: '#fcd34d', border: '#78350f' },
  interested: { bg: '#1e1b4b', text: '#a5b4fc', border: '#312e81' },
  meeting: { bg: '#082f49', text: '#7dd3fc', border: '#0c4a6e' },
  'follow-up': { bg: '#431407', text: '#fdba74', border: '#7c2d12' },
  converted: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  approved: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  completed: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  connected: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  delivered: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  active: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  reviewed: { bg: '#022c22', text: '#6ee7b7', border: '#064e3b' },
  'not-interested': { bg: '#4c0519', text: '#fda4af', border: '#881337' },
  rejected: { bg: '#4c0519', text: '#fda4af', border: '#881337' },
  missed: { bg: '#4c0519', text: '#fda4af', border: '#881337' },
  failed: { bg: '#4c0519', text: '#fda4af', border: '#881337' },
  inactive: { bg: '#4c0519', text: '#fda4af', border: '#881337' },
  pending: { bg: '#451a03', text: '#fcd34d', border: '#78350f' },
  pending_documents: { bg: '#451a03', text: '#fcd34d', border: '#78350f' },
  under_review: { bg: '#1e1b4b', text: '#a5b4fc', border: '#312e81' },
  resubmission_required: { bg: '#431407', text: '#fdba74', border: '#7c2d12' },
  busy: { bg: '#431407', text: '#fdba74', border: '#7c2d12' },
  submitted: { bg: '#172554', text: '#93c5fd', border: '#1e3a8a' },
  scheduled: { bg: '#082f49', text: '#7dd3fc', border: '#0c4a6e' },
  upcoming: { bg: '#082f49', text: '#7dd3fc', border: '#0c4a6e' },
  closed: { bg: '#1e293b', text: '#cbd5e1', border: '#334155' },
  sent: { bg: '#1e293b', text: '#cbd5e1', border: '#334155' },
  draft: { bg: '#1e293b', text: '#94a3b8', border: '#334155' },
};

export interface AppTheme {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  navy: string;
  primary: string;
  primaryLight: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderStrong: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  bg: '#f1f5fa',
  surface: '#ffffff',
  surfaceAlt: '#f8fafc',
  navy: '#10192e',
  primary: '#2b498a',
  primaryLight: '#e2ebf6',
  text: '#0f172a',
  textMuted: '#334155',
  textSubtle: '#64748b',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  success: '#059669',
  warning: '#d97706',
  danger: '#e11d48',
  info: '#0284c7',
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  bg: '#0a1020',
  surface: '#10192e',
  surfaceAlt: '#182647',
  navy: '#080d1e',
  primary: '#3b82f6',
  primaryLight: '#182955',
  text: '#f8fafc',
  textMuted: '#cbd5e1',
  textSubtle: '#94a3b8',
  border: '#1d2d52',
  borderStrong: '#2c4275',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#fb7185',
  info: '#38bdf8',
};
