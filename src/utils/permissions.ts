import type { LeadAccessPermissions, User } from '@/src/types/crm';

export type LeadAccessFlag = keyof LeadAccessPermissions;

export const DEFAULT_LEAD_ACCESS: LeadAccessPermissions = {
  canManageAllLeads: false,
  canAssignLeads: false,
  canBulkImportLeads: false,
  canDeleteLeads: false,
};

export const FULL_LEAD_ACCESS: LeadAccessPermissions = {
  canManageAllLeads: true,
  canAssignLeads: true,
  canBulkImportLeads: true,
  canDeleteLeads: true,
};

export const LEAD_ACCESS_OPTIONS: {
  key: LeadAccessFlag;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    key: 'canManageAllLeads',
    label: 'Manage All Team Leads',
    shortLabel: 'Manage All',
    description: 'View and update status/stage across all organization leads.',
  },
  {
    key: 'canAssignLeads',
    label: 'Assign & Transfer Leads',
    shortLabel: 'Assign',
    description: 'Assign lead owners, bulk-assign leads, and transfer workloads.',
  },
  {
    key: 'canBulkImportLeads',
    label: 'Bulk Import Leads',
    shortLabel: 'Bulk Import',
    description: 'Upload CSV/Excel lead batches and distribute via round-robin.',
  },
  {
    key: 'canDeleteLeads',
    label: 'Delete Leads',
    shortLabel: 'Delete',
    description: 'Delete pipeline leads and lead records.',
  },
];

export const ROLE_HIERARCHY: Record<string, number> = {
  owner: 4,
  admin: 3,
  manager: 2,
  member: 1,
  telecaller: 1,
  user: 1,
};

export const normalizeRole = (role?: string | null): 'owner' | 'admin' | 'manager' | 'member' => {
  const r = (role || '').toLowerCase().trim();
  if (r === 'owner') return 'owner';
  if (r === 'admin') return 'admin';
  if (r === 'manager') return 'manager';
  return 'member';
};

export const getRoleLevel = (userOrRole?: User | string | null): number => {
  const role = typeof userOrRole === 'object' && userOrRole !== null ? userOrRole.role : userOrRole;
  return ROLE_HIERARCHY[normalizeRole(role)] || 1;
};

export const isOwner = (user?: User | null): boolean => normalizeRole(user?.role) === 'owner';
export const isAdmin = (user?: User | null): boolean => normalizeRole(user?.role) === 'admin';
export const isManager = (user?: User | null): boolean => normalizeRole(user?.role) === 'manager';
export const isMember = (user?: User | null): boolean => normalizeRole(user?.role) === 'member';

export const isAdminOrOwner = (user?: User | null): boolean => getRoleLevel(user) >= 3;
export const isManagerOrAbove = (user?: User | null): boolean => getRoleLevel(user) >= 2;

export const getEffectiveLeadAccess = (user?: User | null): LeadAccessPermissions => {
  if (isAdminOrOwner(user)) {
    return { ...FULL_LEAD_ACCESS };
  }
  const src = user?.leadAccess;
  return {
    canManageAllLeads: Boolean(src?.canManageAllLeads),
    canAssignLeads: Boolean(src?.canAssignLeads),
    canBulkImportLeads: Boolean(src?.canBulkImportLeads),
    canDeleteLeads: Boolean(src?.canDeleteLeads),
  };
};

export const hasLeadAccess = (user?: User | null, flag?: LeadAccessFlag): boolean => {
  if (!user) return false;
  if (isAdminOrOwner(user)) return true;
  const eff = getEffectiveLeadAccess(user);
  if (!flag) {
    return Object.values(eff).some(Boolean);
  }
  return Boolean(eff[flag]);
};

export const formatLeadAccessBadges = (user?: User | null): string[] => {
  if (!user || isAdminOrOwner(user)) return [];
  const eff = getEffectiveLeadAccess(user);
  return LEAD_ACCESS_OPTIONS.filter((opt) => eff[opt.key]).map((opt) => opt.shortLabel);
};

export const canAccessRoute = (user: User | null | undefined, pathname: string): boolean => {
  if (!user) return false;
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  // Wallet, Plans, Automations, Audit & System Diagnostics: Admin or Owner ONLY
  if (
    clean.startsWith('/wallet') ||
    clean.startsWith('/admin-system') ||
    clean.startsWith('/automations')
  ) {
    return isAdminOrOwner(user);
  }

  // Team Directory, User Approvals & Broadcast: Manager, Admin, or Owner ONLY
  if (
    clean.startsWith('/admin-users') ||
    clean.startsWith('/teams') ||
    clean.startsWith('/broadcast')
  ) {
    return isManagerOrAbove(user);
  }

  return true;
};

export const canManageTargetUser = (
  currentUser: User | null | undefined,
  targetUser: User | null | undefined
): boolean => {
  if (!isAdminOrOwner(currentUser) || !targetUser) return false;
  const selfId = currentUser?._id || currentUser?.id;
  const targetId = targetUser._id || targetUser.id;
  if (selfId && targetId && String(selfId) === String(targetId)) return false;
  if (normalizeRole(targetUser.role) === 'owner' && !isOwner(currentUser)) return false;
  return true;
};

export const isAuthorizedCRMRole = (user?: User | null): boolean => {
  const r = (user?.role || '').toLowerCase().trim();
  return r === 'admin' || r === 'owner' || r === 'manager' || r === 'member' || r === 'telecaller';
};

export const getAccountAccessError = (user?: User | null): string | null => {
  if (!user || !isAuthorizedCRMRole(user)) {
    return 'Access denied. Only authorized CRM team accounts can sign in.';
  }
  const admin = isAdminOrOwner(user);
  const status = (user.status || '').toLowerCase().trim();
  if (status === 'rejected') {
    return 'Your account registration was rejected by the administrator.';
  }
  if (!admin && (status === 'pending' || user.isApproved === false)) {
    return 'Your account is pending administrator approval. You can access the app only after an admin approves your account.';
  }
  if (status && status !== 'active') {
    return 'Your account is inactive or disabled. Please contact your administrator.';
  }
  return null;
};

export const isAccountApproved = (user?: User | null): boolean =>
  getAccountAccessError(user) === null;

export const getRoleMeta = (role?: string) => {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'owner':
      return {
        key: 'owner',
        name: 'Owner',
        badge: 'OWNER',
        color: '#334155',
        bg: '#f1f5f9',
        tagline: 'Organization Owner',
      };
    case 'admin':
      return {
        key: 'admin',
        name: 'Administrator',
        badge: 'ADMIN',
        color: '#2563eb',
        bg: '#eff6ff',
        tagline: 'Operations & User Control',
      };
    case 'manager':
      return {
        key: 'manager',
        name: 'Manager',
        badge: 'MANAGER',
        color: '#0d9488',
        bg: '#f0fdfa',
        tagline: 'Team Supervision',
      };
    default:
      return {
        key: 'member',
        name: 'Team Member',
        badge: 'MEMBER',
        color: '#0284c7',
        bg: '#f0f9ff',
        tagline: 'Frontline Agent & Caller',
      };
  }
};
