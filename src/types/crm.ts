export type UserRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'member'
  | 'telecaller'
  | 'user';

export interface LeadAccessPermissions {
  canManageAllLeads: boolean;
  canAssignLeads: boolean;
  canBulkImportLeads: boolean;
  canDeleteLeads: boolean;
}

export interface User {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role: UserRole | string;
  avatar?: string;
  status?: 'active' | 'inactive' | 'pending' | 'rejected' | string;
  isApproved?: boolean;
  phone?: string;
  balance?: string;
  isOnline?: boolean;
  lastActive?: string;
  twoFactorEnabled?: boolean;
  leadAccess?: LeadAccessPermissions;
  referralCode?: string;
  createdAt?: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  ip: string;
  loginAt: string;
  lastSeenAt: string;
  current: boolean;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  requires2FA?: boolean;
  requiresApproval?: boolean;
  email?: string;
  message?: string;
  singleDeviceEnforced?: boolean;
  priorSessionsTerminated?: number;
  user?: User;
}

export interface Customer {
  _id: string;
  name: string;
  mobile: string;
  phone?: string;
  alternateNumber?: string;
  email?: string;
  company?: string;
  city?: string;
  state?: string;
  leadSource?: string;
  interestedProduct?: string;
  status?: string;
  assignedTelecaller?: string;
  telecallerId?: string | null;
  remarks?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'interested'
  | 'meeting'
  | 'follow-up'
  | 'converted'
  | 'not-interested'
  | 'closed';

export interface LeadHistoryEntry {
  status: string;
  date: string;
  remark?: string;
  updatedBy?: string;
}

export interface Lead {
  _id: string;
  customerId: Customer | string;
  customerName: string;
  status: LeadStatus | string;
  telecallerId?: string | null;
  history: LeadHistoryEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FollowUpChecklistItem {
  _id?: string;
  text: string;
  completed: boolean;
}

export interface FollowUp {
  _id: string;
  customerId: string | Customer;
  customerName: string;
  phone?: string;
  email?: string;
  company?: string;
  type: string;
  date: string;
  time: string;
  remarks?: string;
  nextFollowUp?: string;
  status: 'pending' | 'completed' | string;
  createdBy?: string;
  createdByName?: string;
  assignedTo?: string;
  assignedToName?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent' | string;
  leadStatus?: string;
  dealValue?: number;
  reminderBefore?: string;
  meetingLink?: string;
  tags?: string[];
  checklist?: FollowUpChecklistItem[];
  createdAt?: string;
}

export interface CallRecord {
  _id: string;
  customerId: string | Customer;
  customerName: string;
  customerPhone?: string;
  callType: 'Outgoing' | 'Incoming' | 'Missed' | string;
  date: string;
  time: string;
  duration: string;
  status: 'connected' | 'missed' | 'busy' | 'not-answered' | string;
  remarks?: string;
  calledBy?: string;
  calledByName?: string;
  recordingUrl?: string;
  recordingDuration?: string;
  aiSummary?: {
    sentiment?: string;
    score?: number;
    summary?: string;
    keyPoints?: string[];
    followUps?: string[];
  };
  createdAt?: string;
}

export interface WhatsAppLog {
  _id: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  phone?: string;
  message: string;
  type?: string;
  status?: string;
  sentBy?: string;
  sentByName?: string;
  createdAt?: string;
}

export interface WhatsAppTemplate {
  _id?: string;
  name: string;
  category?: string;
  language?: string;
  bodyText: string;
  status?: string;
}

export interface EmailLog {
  _id: string;
  customerId?: string;
  leadId?: string;
  customerName?: string;
  email?: string;
  to?: string;
  from?: string;
  subject: string;
  body?: string;
  text?: string;
  direction?: 'outgoing' | 'incoming' | string;
  type?: string;
  bodySnippet?: string;
  error?: string;
  sentByName?: string;
  status?: string;
  isRead?: boolean;
  read?: boolean;
  createdAt?: string;
}

export interface NoteItem {
  _id: string;
  teamName?: string;
  customerName: string;
  customerPhone: string;
  customerId?: string;
  callId?: string;
  dateOfCreation?: string;
  noteShort?: string;
  noteFull: string;
  createdBy?: string;
  createdByName?: string;
  createdAt?: string;
}

export interface EventItem {
  _id: string;
  customerId: string;
  customerName: string;
  type: 'birthday' | 'anniversary' | 'emi' | 'renewal' | string;
  date: string;
  description?: string;
  reminder?: string;
  status: 'upcoming' | 'done' | 'missed' | string;
  createdAt?: string;
}

export interface Meeting {
  _id: string;
  leadId?: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  telecallerId?: string;
  telecallerName?: string;
  title: string;
  date: string;
  time: string;
  meetingTime?: string;
  duration?: string;
  meetingLink?: string;
  location?: string;
  agenda?: string;
  status: string;
  createdAt?: string;
}

export interface EodReport {
  _id?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  date: string;
  callsMade: number;
  callsConnected: number;
  talkTime: string;
  leadsGenerated: number;
  dealsClosed: number;
  followUpsDone: number;
  meetingsScheduled: number;
  keyAchievements: string;
  challenges: string;
  planForTomorrow: string;
  status: 'submitted' | 'reviewed' | 'draft' | string;
  adminFeedback?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  submittedAt?: string;
}

export interface ApplicationDocument {
  _id: string;
  name: string;
  type: string;
  fileUrl: string;
  fileName?: string;
  status: string;
  remarks?: string;
  uploadedAt?: string;
}

export interface ApplicationItem {
  _id: string;
  applicationNumber: string;
  customerId: string | Customer;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  applicationType: string;
  status:
    | 'new'
    | 'pending_documents'
    | 'under_review'
    | 'approved'
    | 'rejected'
    | 'resubmission_required'
    | string;
  paymentStatus: 'pending' | 'completed' | string;
  paymentAmount: number;
  paymentReference?: string;
  documents?: ApplicationDocument[];
  assignedToName?: string;
  remarks?: string;
  rejectionReason?: string;
  resubmissionNotes?: string;
  createdAt?: string;
}

export interface DashboardStats {
  totalCustomers: number;
  totalLeads: number;
  todayFollowUps: number;
  pendingFollowUps: number;
  completedFollowUps: number;
  totalWhatsAppSent: number;
  totalEmailsSent: number;
  pendingApprovals: number;
}

export interface BroadcastCampaign {
  _id?: string;
  id?: string;
  name: string;
  channel: string;
  org?: string;
  audience: string;
  audienceCount?: number;
  sentCount?: number;
  deliveredCount?: number;
  readCount?: number;
  deliveredRate?: string;
  readRate?: string;
  status?: string;
  messagePreview?: string;
  createdAt?: string;
}

export interface AutomationItem {
  _id?: string;
  id?: string;
  key?: string;
  name: string;
  description?: string;
  trigger?: string;
  channel?: string;
  status: 'Active' | 'Paused' | string;
  messageText?: string;
  sendTo?: string;
  successCount?: number;
  failedCount?: number;
}

export interface AutomationLogItem {
  _id: string;
  automationKey?: string;
  automationName?: string;
  status: string;
  recipient?: string;
  message?: string;
  error?: string;
  createdAt?: string;
}

export interface TeamItem {
  id: string;
  name: string;
  department: string;
  number?: string;
  backupNumber?: string;
  teamLead?: string;
  selectedMemberIds?: string[];
  leadsQuota?: number;
  dailyCallTarget?: number;
  shift?: string;
  workingDays?: string;
  callRecording?: boolean;
  status?: string;
  description?: string;
}

export interface WalletTransaction {
  _id?: string;
  type: 'credit' | 'debit' | string;
  amount: number;
  description?: string;
  status?: string;
  reference?: string;
  createdAt?: string;
  date?: string;
}

export interface AuditActivity {
  id: string;
  type: string;
  actor: string;
  customer?: string;
  details: string;
  time: string;
}

export interface NotificationItem {
  id: string;
  type: 'followup' | 'event' | 'lead' | 'whatsapp' | 'approval' | string;
  category: string;
  title: string;
  message: string;
  priority: 'high' | 'medium' | 'low';
  time: string;
  route?: string;
  read: boolean;
}
