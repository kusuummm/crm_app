import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getCalls } from '@/src/api/calls';
import { getDashboardStats } from '@/src/api/dashboard';
import { getTodayFollowUps, updateFollowUp } from '@/src/api/followups';
import {
  AddCustomerModal,
  AddFollowUpModal,
  CallLoggerModal,
} from '@/src/components/ActionModals';
import {
  AvatarBadge,
  Card,
  LoadingState,
  SectionHeader,
  StatCard,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { CallRecord, DashboardStats, FollowUp } from '@/src/types/crm';
import { getRoleMeta, isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';
import { safeDialPhone } from '@/src/utils/sanitizeUrl';

export default function HomeScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const roleMeta = getRoleMeta(user?.role);
  const adminMode = isAdminOrOwner(user);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [unassigned, setUnassigned] = useState<{ customers: number; leads: number } | null>(null);
  const [todayFollowUps, setTodayFollowUps] = useState<FollowUp[]>([]);
  const [recentCalls, setRecentCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [showAddFollowUp, setShowAddFollowUp] = useState(false);
  const [callModal, setCallModal] = useState<{
    visible: boolean;
    customerId?: string;
    name?: string;
    phone?: string;
  }>({ visible: false });

  const loadData = useCallback(async (force = false) => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [statsRes, followRes, callsRes] = await Promise.all([
        getDashboardStats({}, force).catch(() => null),
        getTodayFollowUps({ limit: 5 }, force).catch(() => ({ followUps: [] })),
        getCalls(
          { limit: 5, ...(isManagerOrAbove(user) ? {} : { myCalls: 'true' }) },
          force
        ).catch(() => ({ calls: [] })),
      ]);
      if (statsRes?.stats) setStats(statsRes.stats);
      if (statsRes?.unassignedCount) setUnassigned(statsRes.unassignedCount);
      setTodayFollowUps(followRes?.followUps || []);
      setRecentCalls(callsRes?.calls || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleToggleFollowUp = async (item: FollowUp) => {
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    setTodayFollowUps((prev) =>
      prev.map((f) => (f._id === item._id ? { ...f, status: nextStatus } : f))
    );
    try {
      await updateFollowUp(item._id, { status: nextStatus });
      loadData(true);
    } catch {
      loadData(true);
    }
  };

  const quickCall = (phone?: string, customerId?: string, name?: string) => {
    if (phone) {
      safeDialPhone(phone);
    }
    setCallModal({ visible: true, customerId, name, phone });
  };

  if (loading) {
    return <LoadingState message="Loading CRM dashboard..." />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData(true);
          }}
          tintColor={theme.primary}
        />
      }
    >
      {/* Hero Banner */}
      <View style={[styles.hero, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
        <View style={styles.heroRow}>
          <Pressable
            onPress={() => router.push('/profile')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}
            accessibilityLabel="Open Profile"
          >
            <AvatarBadge name={user?.name} size={46} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroGreeting, { color: theme.textSubtle }]}>Welcome back,</Text>
              <Text style={[styles.heroName, { color: theme.text }]} numberOfLines={1}>
                {user?.name || 'Team Member'}
              </Text>
            </View>
          </Pressable>
          <View style={[styles.rolePill, { backgroundColor: theme.primaryLight }]}>
            <Text style={[styles.rolePillText, { color: theme.primary }]}>{roleMeta.badge}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/search')}
          style={[styles.heroSearch, { backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }]}
        >
          <Ionicons name="search" size={16} color={theme.textSubtle} />
          <Text style={{ color: theme.textSubtle, fontSize: 13 }}>
            Search leads, mobile, company or city...
          </Text>
        </Pressable>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickRow}>
        <QuickActionBtn
          icon="person-add"
          label="Add Lead"
          color="#2563eb"
          onPress={() => setShowAddCustomer(true)}
        />
        <QuickActionBtn
          icon="call"
          label="Quick Call"
          color="#059669"
          onPress={() => setCallModal({ visible: true })}
        />
        <QuickActionBtn
          icon="calendar"
          label="Follow-Up"
          color="#d97706"
          onPress={() => setShowAddFollowUp(true)}
        />
        <QuickActionBtn
          icon="document-text"
          label="EOD Sheet"
          color="#7c3aed"
          onPress={() => router.push('/eod')}
        />
      </View>

      {/* KPI Cards */}
      <SectionHeader title="CRM Overview" />
      <View style={styles.grid}>
        <StatCard
          label="Total Leads"
          value={Math.max(stats?.totalCustomers ?? 0, stats?.totalLeads ?? 0)}
          icon="people"
          accent="#2563eb"
          subtitle={
            adminMode && unassigned
              ? `${unassigned.leads ?? unassigned.customers ?? 0} unassigned`
              : undefined
          }
          onPress={() => router.push('/(tabs)/contacts')}
        />
        <StatCard
          label="Pipeline Leads"
          value={stats?.totalLeads ?? 0}
          icon="trending-up"
          accent="#4f46e5"
          subtitle={
            adminMode && unassigned ? `${unassigned.leads ?? 0} unassigned` : undefined
          }
          onPress={() => router.push('/(tabs)/leads')}
        />
      </View>
      <View style={[styles.grid, { marginTop: 10 }]}>
        <StatCard
          label="Today Follow-Ups"
          value={stats?.todayFollowUps ?? 0}
          icon="alarm"
          accent="#d97706"
          subtitle={`${stats?.pendingFollowUps ?? 0} pending`}
          onPress={() => router.push('/(tabs)/tasks')}
        />
        <StatCard
          label="Outreach Logs"
          value={(stats?.totalWhatsAppSent ?? 0) + (stats?.totalEmailsSent ?? 0)}
          icon="chatbubbles"
          accent="#059669"
          subtitle={`${stats?.totalWhatsAppSent ?? 0} WA • ${stats?.totalEmailsSent ?? 0} Email`}
          onPress={() => router.push('/calls')}
        />
      </View>

      {adminMode && (stats?.pendingApprovals ?? 0) > 0 ? (
        <Card
          onPress={() => router.push('/admin-users')}
          style={{
            marginTop: 12,
            backgroundColor: theme.isDark ? '#451a03' : '#fffbeb',
            borderColor: theme.isDark ? '#78350f' : '#fde68a',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Ionicons name="shield-checkmark" size={22} color="#d97706" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
              {stats?.pendingApprovals} Pending User Approval(s)
            </Text>
            <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
              Tap to review and approve new team accounts
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.textSubtle} />
        </Card>
      ) : null}

      {/* Today's Follow-Ups */}
      <View style={{ marginTop: 16 }}>
        <SectionHeader
          title="Today's Follow-Ups"
          actionLabel="View All"
          onAction={() => router.push('/(tabs)/tasks')}
        />
        {todayFollowUps.length === 0 ? (
          <Card>
            <Text style={{ color: theme.textSubtle, fontSize: 13, textAlign: 'center', paddingVertical: 8 }}>
              No follow-ups scheduled for today.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {todayFollowUps.map((f) => {
              const cid = typeof f.customerId === 'string' ? f.customerId : f.customerId?._id;
              return (
                <Card key={f._id} style={styles.agendaCard}>
                  <Pressable onPress={() => handleToggleFollowUp(f)} hitSlop={8}>
                    <Ionicons
                      name={f.status === 'completed' ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={f.status === 'completed' ? theme.success : theme.textSubtle}
                    />
                  </Pressable>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => cid && router.push(`/customer/${cid}`)}
                  >
                    <Text
                      style={[
                        styles.itemTitle,
                        {
                          color: theme.text,
                          textDecorationLine: f.status === 'completed' ? 'line-through' : 'none',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {f.customerName}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={1}>
                      {f.type} • {f.time} {f.remarks ? `• ${f.remarks}` : ''}
                    </Text>
                  </Pressable>
                  <StatusBadge status={f.priority || 'medium'} />
                  {f.phone ? (
                    <Pressable
                      onPress={() => quickCall(f.phone, cid, f.customerName)}
                      style={[styles.iconCircle, { backgroundColor: '#ecfdf5' }]}
                    >
                      <Ionicons name="call" size={16} color="#059669" />
                    </Pressable>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </View>

      {/* Recent Call Logs */}
      <View style={{ marginTop: 16 }}>
        <SectionHeader
          title="Recent Call Logs"
          actionLabel="Call History"
          onAction={() => router.push('/calls')}
        />
        {recentCalls.length === 0 ? (
          <Card>
            <Text style={{ color: theme.textSubtle, fontSize: 13, textAlign: 'center', paddingVertical: 8 }}>
              No calls logged yet. Tap Quick Call above to log your first call.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {recentCalls.map((c) => {
              const cid = typeof c.customerId === 'string' ? c.customerId : c.customerId?._id;
              return (
                <Card
                  key={c._id}
                  onPress={() => cid && router.push(`/customer/${cid}`)}
                  style={styles.agendaCard}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor:
                          c.status === 'missed' ? '#fff1f2' : '#eff6ff',
                      },
                    ]}
                  >
                    <Ionicons
                      name={c.callType === 'Incoming' ? 'arrow-down' : 'arrow-up'}
                      size={16}
                      color={c.status === 'missed' ? '#e11d48' : '#2563eb'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                      {c.customerName}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                      {c.date} • {c.time} • {c.duration}
                    </Text>
                  </View>
                  <StatusBadge status={c.status} />
                </Card>
              );
            })}
          </View>
        )}
      </View>

      <AddCustomerModal
        visible={showAddCustomer}
        onClose={() => setShowAddCustomer(false)}
        onCreated={() => loadData(true)}
      />
      <AddFollowUpModal
        visible={showAddFollowUp}
        onClose={() => setShowAddFollowUp(false)}
        onCreated={() => loadData(true)}
      />
      <CallLoggerModal
        visible={callModal.visible}
        onClose={() => setCallModal({ visible: false })}
        onLogged={() => loadData(true)}
        customerId={callModal.customerId}
        customerName={callModal.name}
        customerPhone={callModal.phone}
      />
    </ScrollView>
  );
}

function QuickActionBtn({
  icon,
  label,
  color,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickBtn,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.quickIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.quickLabel, { color: theme.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  hero: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    gap: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroGreeting: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  heroName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  rolePill: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rolePillText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '800',
  },
  heroSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    gap: 10,
  },
  agendaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
