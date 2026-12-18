import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AvatarBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useSidebar } from '@/src/context/SidebarContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { showConfirm } from '@/src/utils/notify';
import { getRoleMeta, isAdmin, isManager, isOwner } from '@/src/utils/permissions';

type MenuEntry =
  | { type: 'header'; label: string; color?: string }
  | {
      type: 'item';
      id: string;
      label: string;
      route: string;
      icon: keyof typeof Ionicons.glyphMap;
    };

export function SidebarToggleButton({ color }: { color?: string }) {
  const { toggleSidebar } = useSidebar();
  const { theme } = useAppTheme();
  return (
    <Pressable onPress={toggleSidebar} style={{ marginLeft: 10, marginRight: 10, padding: 4 }} hitSlop={10}>
      <Ionicons name="menu" size={24} color={color || theme.text} />
    </Pressable>
  );
}

export function BackNavButton({ color, fallback = '/(tabs)' }: { color?: string; fallback?: string }) {
  const { theme } = useAppTheme();
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback as any);
    }
  };
  return (
    <Pressable
      onPress={handleBack}
      style={({ pressed }) => ({
        marginLeft: 10,
        padding: 4,
        borderRadius: 8,
        opacity: pressed ? 0.6 : 1,
      })}
      hitSlop={10}
      accessibilityLabel="Go back"
    >
      <Ionicons name="arrow-back" size={22} color={color || theme.text} />
    </Pressable>
  );
}

export function AppSidebarShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { isDesktop, mobileOpen, collapsed, closeMobile, toggleSidebar } = useSidebar();
  const { theme, isDark } = useAppTheme();
  const pathname = usePathname();

  // Hide sidebar completely on auth screens or when logged out
  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password');

  if (!user || isAuthRoute) {
    return <View style={{ flex: 1 }}>{children}</View>;
  }

  const userIsOwner = isOwner(user);
  const userIsAdmin = isAdmin(user);
  const userIsManager = isManager(user);
  const roleMeta = getRoleMeta(user.role);

  const memberItems: MenuEntry[] = [
    { type: 'header', label: 'CORE CRM', color: '#38bdf8' },
    { type: 'item', id: 'home', label: 'Home', route: '/(tabs)', icon: 'home-outline' },
    { type: 'item', id: 'contacts', label: 'All Leads', route: '/(tabs)/contacts', icon: 'people-outline' },
    { type: 'item', id: 'leads', label: 'Lead Pipeline', route: '/(tabs)/leads', icon: 'trending-up-outline' },
    { type: 'item', id: 'tasks', label: 'To Dos & Tasks', route: '/(tabs)/tasks', icon: 'checkbox-outline' },
    { type: 'item', id: 'calls', label: 'Call History', route: '/calls', icon: 'call-outline' },
    { type: 'item', id: 'reports', label: 'Reports & Insights', route: '/reports', icon: 'bar-chart-outline' },

    { type: 'header', label: 'COMMUNICATIONS', color: '#94a3b8' },
    { type: 'item', id: 'whatsapp', label: 'WhatsApp', route: '/whatsapp', icon: 'logo-whatsapp' },
    { type: 'item', id: 'emails', label: 'Emails', route: '/emails', icon: 'mail-outline' },
    { type: 'item', id: 'meetings', label: 'Calendar & Reminders', route: '/meetings', icon: 'calendar-outline' },
    { type: 'item', id: 'quick-message', label: 'Quick Message', route: '/quick-message', icon: 'flash-outline' },
    { type: 'item', id: 'notes', label: 'Notes', route: '/notes', icon: 'document-text-outline' },

    { type: 'header', label: 'WORKSPACE', color: '#94a3b8' },
    { type: 'item', id: 'eod', label: 'EOD Sheet', route: '/eod', icon: 'clipboard-outline' },
    { type: 'item', id: 'applications', label: 'Applications', route: '/applications', icon: 'folder-open-outline' },
    { type: 'item', id: 'ai-copilot', label: 'AI Copilot', route: '/ai-copilot', icon: 'sparkles-outline' },
    { type: 'item', id: 'rewards', label: 'Rewards & Coupons', route: '/rewards', icon: 'gift-outline' },
    { type: 'item', id: 'notifications', label: 'Notifications', route: '/notifications', icon: 'notifications-outline' },
    { type: 'item', id: 'profile', label: 'My Profile', route: '/profile', icon: 'person-circle-outline' },
    { type: 'item', id: 'settings', label: 'Settings', route: '/settings', icon: 'settings-outline' },
  ];

  const managerItems: MenuEntry[] = [
    { type: 'header', label: 'TEAM SUPERVISION', color: '#2dd4bf' },
    { type: 'item', id: 'home', label: 'Dashboard', route: '/(tabs)', icon: 'home-outline' },
    { type: 'item', id: 'teams', label: 'Teams', route: '/teams', icon: 'people-circle-outline' },
    { type: 'item', id: 'admin-users', label: 'Team Members', route: '/admin-users', icon: 'shield-checkmark-outline' },
    { type: 'item', id: 'leads', label: 'Team Pipeline', route: '/(tabs)/leads', icon: 'trending-up-outline' },
    { type: 'item', id: 'contacts', label: 'All Leads', route: '/(tabs)/contacts', icon: 'people-outline' },
    { type: 'item', id: 'tasks', label: 'To Dos & Tasks', route: '/(tabs)/tasks', icon: 'checkbox-outline' },
    { type: 'item', id: 'calls', label: 'Call History', route: '/calls', icon: 'call-outline' },
    { type: 'item', id: 'reports', label: 'Progress Reports', route: '/reports', icon: 'bar-chart-outline' },
    { type: 'item', id: 'eod', label: 'Team EOD Sheets', route: '/eod', icon: 'clipboard-outline' },

    { type: 'header', label: 'COMMUNICATIONS', color: '#94a3b8' },
    { type: 'item', id: 'whatsapp', label: 'WhatsApp', route: '/whatsapp', icon: 'logo-whatsapp' },
    { type: 'item', id: 'emails', label: 'Emails', route: '/emails', icon: 'mail-outline' },
    { type: 'item', id: 'meetings', label: 'Calendar & Reminders', route: '/meetings', icon: 'calendar-outline' },
    { type: 'item', id: 'broadcast', label: 'Broadcast', route: '/broadcast', icon: 'radio-outline' },
    { type: 'item', id: 'notes', label: 'Notes', route: '/notes', icon: 'document-text-outline' },

    { type: 'header', label: 'WORKSPACE', color: '#94a3b8' },
    { type: 'item', id: 'applications', label: 'Applications', route: '/applications', icon: 'folder-open-outline' },
    { type: 'item', id: 'ai-copilot', label: 'AI Copilot', route: '/ai-copilot', icon: 'sparkles-outline' },
    { type: 'item', id: 'notifications', label: 'Notifications', route: '/notifications', icon: 'notifications-outline' },
    { type: 'item', id: 'profile', label: 'My Profile', route: '/profile', icon: 'person-circle-outline' },
    { type: 'item', id: 'settings', label: 'Settings', route: '/settings', icon: 'settings-outline' },
  ];

  const adminOrOwnerItems: MenuEntry[] = [
    {
      type: 'header',
      label: userIsOwner ? 'OWNER CONTROL CENTER' : 'ADMIN CONTROL CENTER',
      color: '#60a5fa',
    },
    { type: 'item', id: 'home', label: 'Dashboard Overview', route: '/(tabs)', icon: 'shield-outline' },
    { type: 'item', id: 'applications', label: 'Applications & Docs', route: '/applications', icon: 'folder-open-outline' },
    { type: 'item', id: 'admin-users', label: 'Users & Approvals', route: '/admin-users', icon: 'person-add-outline' },
    { type: 'item', id: 'contacts', label: 'All Leads', route: '/(tabs)/contacts', icon: 'people-outline' },
    { type: 'item', id: 'leads', label: 'Lead Pipeline', route: '/(tabs)/leads', icon: 'trending-up-outline' },
    { type: 'item', id: 'tasks', label: 'Lead Tasks & Follow-Ups', route: '/(tabs)/tasks', icon: 'checkbox-outline' },
    { type: 'item', id: 'calls', label: 'Call History & Dialer', route: '/calls', icon: 'call-outline' },
    { type: 'item', id: 'reports', label: 'Lead Progress Reports', route: '/reports', icon: 'bar-chart-outline' },
    { type: 'item', id: 'eod', label: 'EOD Oversight Console', route: '/eod', icon: 'clipboard-outline' },
    { type: 'item', id: 'admin-system', label: 'Audit & Diagnostics', route: '/admin-system', icon: 'hardware-chip-outline' },

    { type: 'header', label: 'ORGANIZATION & BILLING', color: '#94a3b8' },
    { type: 'item', id: 'teams', label: 'Teams', route: '/teams', icon: 'people-circle-outline' },
    { type: 'item', id: 'automations', label: 'Automations', route: '/automations', icon: 'cog-outline' },
    { type: 'item', id: 'broadcast', label: 'Broadcast', route: '/broadcast', icon: 'radio-outline' },
    { type: 'item', id: 'whatsapp', label: 'WhatsApp', route: '/whatsapp', icon: 'logo-whatsapp' },
    { type: 'item', id: 'emails', label: 'Emails', route: '/emails', icon: 'mail-outline' },
    { type: 'item', id: 'meetings', label: 'Calendar & Reminders', route: '/meetings', icon: 'calendar-outline' },
    { type: 'item', id: 'quick-message', label: 'Quick Message', route: '/quick-message', icon: 'flash-outline' },
    { type: 'item', id: 'notes', label: 'Notes', route: '/notes', icon: 'document-text-outline' },
    { type: 'item', id: 'ai-copilot', label: 'AI Copilot', route: '/ai-copilot', icon: 'sparkles-outline' },
    { type: 'item', id: 'wallet', label: 'Wallet & Plans', route: '/wallet', icon: 'wallet-outline' },
    { type: 'item', id: 'rewards', label: 'Coupons & Rewards', route: '/rewards', icon: 'gift-outline' },
    { type: 'item', id: 'notifications', label: 'Notifications', route: '/notifications', icon: 'notifications-outline' },
    { type: 'item', id: 'profile', label: 'My Profile', route: '/profile', icon: 'person-circle-outline' },
    { type: 'item', id: 'settings', label: 'Settings', route: '/settings', icon: 'settings-outline' },
  ];

  const menuItems =
    userIsOwner || userIsAdmin
      ? adminOrOwnerItems
      : userIsManager
      ? managerItems
      : memberItems;

  const isRouteActive = (route: string) => {
    if (route === '/(tabs)') {
      return pathname === '/' || pathname === '/index';
    }
    const clean = route.replace('/(tabs)', '');
    return pathname === clean || pathname.startsWith(`${clean}/`);
  };

  const handleNavigate = (route: string) => {
    router.push(route as any);
    if (!isDesktop) closeMobile();
  };

  const handleSignOut = () => {
    showConfirm('Sign Out', 'Are you sure you want to sign out of Smart CRM?', logout, 'Sign Out');
  };

  const compact = isDesktop && collapsed;

  const sidebarContent = (
    <View
      style={[
        styles.sidebar,
        {
          width: compact ? 74 : 246,
          backgroundColor: theme.surface,
          borderRightColor: theme.border,
        },
      ]}
    >
      {/* Brand Header */}
      <View style={[styles.brandHeader, { borderBottomColor: theme.border }]}>
        <View style={[styles.brandLogo, { backgroundColor: theme.primary }]}>
          <Ionicons name="business" size={20} color="#ffffff" />
        </View>
        {!compact ? (
          <View style={{ flex: 1 }}>
            <Text style={[styles.brandTitle, { color: theme.text }]} numberOfLines={1}>
              Smart CRM
            </Text>
            <Text
              style={[styles.brandRole, { color: isDark ? '#38bdf8' : theme.primary }]}
              numberOfLines={1}
            >
              {roleMeta.badge} WORKSPACE
            </Text>
          </View>
        ) : null}
        <Pressable onPress={isDesktop ? toggleSidebar : closeMobile} hitSlop={8}>
          <Ionicons
            name={isDesktop ? (compact ? 'chevron-forward' : 'chevron-back') : 'close'}
            size={20}
            color={theme.textSubtle}
          />
        </Pressable>
      </View>

      {/* Scrollable Navigation Links */}
      <ScrollView style={styles.navScroll} contentContainerStyle={styles.navContent}>
        {menuItems.map((entry, idx) => {
          if (entry.type === 'header') {
            if (compact) {
              return <View key={`sep-${idx}`} style={[styles.divider, { borderTopColor: theme.border }]} />;
            }
            const headerColor = isDark
              ? entry.color || theme.textSubtle
              : idx === 0
              ? theme.primary
              : theme.textSubtle;
            return (
              <Text
                key={`hdr-${idx}`}
                style={[styles.sectionHeader, { color: headerColor }]}
              >
                {entry.label}
              </Text>
            );
          }

          const active = isRouteActive(entry.route);
          const activeBg = isDark ? '#2b498a' : theme.primaryLight;
          const activeFg = isDark ? '#ffffff' : theme.primary;
          return (
            <Pressable
              key={entry.id}
              onPress={() => handleNavigate(entry.route)}
              style={({ pressed }) => [
                styles.navItem,
                compact && styles.navItemCompact,
                active && { backgroundColor: activeBg },
                pressed && !active && { backgroundColor: theme.surfaceAlt },
              ]}
            >
              <Ionicons
                name={entry.icon}
                size={19}
                color={active ? activeFg : theme.textSubtle}
              />
              {!compact ? (
                <Text
                  style={[
                    styles.navLabel,
                    { color: theme.textMuted },
                    active && { color: activeFg, fontWeight: '700' },
                  ]}
                  numberOfLines={1}
                >
                  {entry.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* User Footer */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={() => handleNavigate('/profile')}
          style={[styles.userRow, compact && { justifyContent: 'center' }]}
          accessibilityLabel="Open Profile"
        >
          <AvatarBadge name={user.name} size={34} color={theme.primary} />
          {!compact ? (
            <View style={{ flex: 1 }}>
              <Text style={[styles.userName, { color: theme.text }]} numberOfLines={1}>
                {user.name}
              </Text>
              <Text style={[styles.userEmail, { color: theme.textSubtle }]} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          onPress={handleSignOut}
          style={[
            styles.logoutBtn,
            { backgroundColor: isDark ? 'rgba(225, 29, 72, 0.14)' : '#fff1f2' },
            compact && { justifyContent: 'center', paddingHorizontal: 0 },
          ]}
        >
          <Ionicons name="log-out-outline" size={18} color={isDark ? '#fda4af' : '#be123c'} />
          {!compact ? (
            <Text style={[styles.logoutText, { color: isDark ? '#fda4af' : '#be123c' }]}>
              Sign Out
            </Text>
          ) : null}
        </Pressable>
      </View>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={styles.desktopShell}>
        {sidebarContent}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {children}
      {mobileOpen ? (
        <View style={styles.drawerOverlay}>
          {sidebarContent}
          <Pressable style={styles.backdrop} onPress={closeMobile} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  desktopShell: {
    flex: 1,
    flexDirection: 'row',
  },
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 13, 30, 0.58)',
  },
  sidebar: {
    backgroundColor: '#10192e',
    borderRightWidth: 1,
    borderRightColor: '#1d2d52',
    height: '100%',
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1d2d52',
  },
  brandLogo: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#2b498a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  brandRole: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 1,
  },
  navScroll: {
    flex: 1,
  },
  navContent: {
    padding: 10,
    paddingBottom: 20,
    gap: 2,
  },
  sectionHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: '#1d2d52',
    marginVertical: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
  },
  navItemCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  navItemActive: {
    backgroundColor: '#2b498a',
  },
  navItemPressed: {
    backgroundColor: '#182647',
  },
  navLabel: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  navLabelActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#1d2d52',
    padding: 12,
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  userName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  userEmail: {
    color: '#94a3b8',
    fontSize: 11,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(225, 29, 72, 0.14)',
  },
  logoutText: {
    color: '#fda4af',
    fontSize: 12,
    fontWeight: '700',
  },
});
