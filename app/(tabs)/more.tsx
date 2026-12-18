import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AvatarBadge, Card, PrimaryButton, SectionHeader } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { getRoleMeta, isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';
import { showConfirm } from '@/src/utils/notify';

interface MenuItem {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  route: string;
}

export default function MoreScreen() {
  const { user, logout } = useAuth();
  const { theme } = useAppTheme();
  const roleMeta = getRoleMeta(user?.role);
  const supervisor = isManagerOrAbove(user);
  const admin = isAdminOrOwner(user);

  const communications: MenuItem[] = [
    {
      title: 'Call History & Quick Dialer',
      subtitle: 'Call logs, outcomes & instant dialer',
      icon: 'call-outline',
      color: '#059669',
      route: '/calls',
    },
    {
      title: 'WhatsApp Center',
      subtitle: 'Logs, templates, Baileys device & Meta config',
      icon: 'logo-whatsapp',
      color: '#16a34a',
      route: '/whatsapp',
    },
    {
      title: 'Emails Center',
      subtitle: 'Inbox, sent logs & compose email',
      icon: 'mail-outline',
      color: '#2563eb',
      route: '/emails',
    },
    {
      title: 'Quick Message',
      subtitle: 'Reusable instant outreach templates',
      icon: 'flash-outline',
      color: '#eab308',
      route: '/quick-message',
    },
    {
      title: 'Meetings & Calendar Events',
      subtitle: 'Consultations, birthdays, EMIs & renewals',
      icon: 'calendar-outline',
      color: '#0284c7',
      route: '/meetings',
    },
    {
      title: 'Notes',
      subtitle: 'Call notes & lead memos',
      icon: 'create-outline',
      color: '#d97706',
      route: '/notes',
    },
  ];

  const workspace: MenuItem[] = [
    {
      title: 'Reports & Insights',
      subtitle: 'Call analytics, lead conversion & caller progress',
      icon: 'bar-chart-outline',
      color: '#4f46e5',
      route: '/reports',
    },
    {
      title: 'End of Day (EOD) Sheet',
      subtitle: supervisor ? 'Submit EOD & review team daily reports' : 'Submit today’s calls & deals summary',
      icon: 'document-text-outline',
      color: '#7c3aed',
      route: '/eod',
    },
    {
      title: 'Applications & Documents',
      subtitle: 'Application workflow & payment tracking',
      icon: 'folder-open-outline',
      color: '#2563eb',
      route: '/applications',
    },
    {
      title: 'Notifications',
      subtitle: 'Follow-ups due, upcoming events & alerts',
      icon: 'notifications-outline',
      color: '#e11d48',
      route: '/notifications',
    },
    {
      title: 'AI Copilot & Analyzer',
      subtitle: 'AI chat assistant, tools & safe document analyzer',
      icon: 'sparkles-outline',
      color: '#6366f1',
      route: '/ai-copilot',
    },
    {
      title: 'Coupons, Referrals & Loyalty',
      subtitle: 'Promo codes, partner referrals & reward points',
      icon: 'gift-outline',
      color: '#ec4899',
      route: '/rewards',
    },
    {
      title: 'Global CRM Search',
      subtitle: 'Search leads by name, phone, company or city',
      icon: 'search-outline',
      color: '#0d9488',
      route: '/search',
    },
  ];

  const adminItems: MenuItem[] = [
    ...(supervisor
      ? [
          {
            title: 'Teams',
            subtitle: 'Departments, targets & team schedules',
            icon: 'people-circle-outline' as keyof typeof Ionicons.glyphMap,
            color: '#0284c7',
            route: '/teams',
          },
          {
            title: 'Team Members & Approvals',
            subtitle: admin ? 'Approve users, create staff & reassign workload' : 'Team presence & roster',
            icon: 'shield-checkmark-outline' as keyof typeof Ionicons.glyphMap,
            color: '#0d9488',
            route: '/admin-users',
          },
          {
            title: 'Broadcast Campaigns',
            subtitle: 'Bulk WhatsApp & Email outreach campaigns',
            icon: 'radio-outline' as keyof typeof Ionicons.glyphMap,
            color: '#2563eb',
            route: '/broadcast',
          },
        ]
      : []),
    ...(admin
      ? [
          {
            title: 'Automations',
            subtitle: 'Missed-call auto-responder & trigger logs',
            icon: 'cog-outline' as keyof typeof Ionicons.glyphMap,
            color: '#7c3aed',
            route: '/automations',
          },
          {
            title: 'Wallet, Plans & Billing',
            subtitle: 'Wallet balance, transactions, plans & orders',
            icon: 'wallet-outline' as keyof typeof Ionicons.glyphMap,
            color: '#059669',
            route: '/wallet',
          },
          {
            title: 'Audit Logs & Diagnostics',
            subtitle: 'System overview, settings & activity trail',
            icon: 'hardware-chip-outline' as keyof typeof Ionicons.glyphMap,
            color: '#475569',
            route: '/admin-system',
          },
        ]
      : []),
  ];

  const renderGroup = (title: string, items: MenuItem[]) => (
    <View style={{ marginTop: 14 }}>
      <SectionHeader title={title} />
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {items.map((item, idx) => (
          <Pressable
            key={item.route}
            onPress={() => router.push(item.route as any)}
            style={({ pressed }) => [
              styles.menuRow,
              {
                borderBottomColor: theme.border,
                borderBottomWidth: idx < items.length - 1 ? 1 : 0,
                backgroundColor: pressed ? theme.surfaceAlt : theme.surface,
              },
            ]}
          >
            <View style={[styles.menuIcon, { backgroundColor: `${item.color}18` }]}>
              <Ionicons name={item.icon} size={20} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>{item.title}</Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={1}>
                {item.subtitle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSubtle} />
          </Pressable>
        ))}
      </Card>
    </View>
  );

  const handleLogout = () => {
    showConfirm('Sign Out', 'Are you sure you want to sign out of Smart CRM?', logout, 'Sign Out');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
    >
      <Card onPress={() => router.push('/profile')} style={styles.profileCard}>
        <AvatarBadge name={user?.name} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.userName, { color: theme.text }]} numberOfLines={1}>
            {user?.name}
          </Text>
          <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={1}>
            {user?.email}
          </Text>
          <View style={[styles.roleTag, { backgroundColor: roleMeta.bg }]}>
            <Text style={{ color: roleMeta.color, fontSize: 11, fontWeight: '800' }}>
              {roleMeta.name}
            </Text>
          </View>
        </View>
        <Ionicons name="person-circle-outline" size={22} color={theme.primary} />
      </Card>

      {renderGroup('Communications', communications)}
      {renderGroup('Operations & Analytics', workspace)}
      {adminItems.length > 0 ? renderGroup('Management & Admin', adminItems) : null}

      <PrimaryButton
        title="Settings, Password & Server"
        icon="settings-outline"
        variant="secondary"
        onPress={() => router.push('/settings')}
        style={{ marginTop: 16 }}
      />

      <PrimaryButton
        title="Sign Out"
        icon="log-out-outline"
        variant="danger"
        onPress={handleLogout}
        style={{ marginTop: 10 }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  userName: { fontSize: 17, fontWeight: '800' },
  roleTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 5,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14, fontWeight: '700' },
});
