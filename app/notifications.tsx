import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { getWhatsAppLogs } from '@/src/api/communications';
import { getTodayFollowUps } from '@/src/api/followups';
import { getLeads } from '@/src/api/leads';
import { getUpcomingEvents, getUsers } from '@/src/api/workspace';
import { Card, EmptyState, FilterChips, LoadingState, PrimaryButton } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { NotificationItem } from '@/src/types/crm';
import { isAdminOrOwner } from '@/src/utils/permissions';
import { getStoredItem, setStoredItem } from '@/src/utils/storage';

const READ_KEY_PREFIX = 'crm_read_notification_ids';

export default function NotificationsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const admin = isAdminOrOwner(user);
  const userId = user?._id || user?.id;
  const readKey = userId ? `${READ_KEY_PREFIX}_${userId}` : READ_KEY_PREFIX;

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setReadIds([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const savedReadRaw = await getStoredItem(readKey);
      const savedRead: string[] = savedReadRaw ? JSON.parse(savedReadRaw) : [];
      setReadIds(savedRead);
      const readSet = new Set(savedRead);

      const [fuRes, evRes, leadRes, waRes, usrRes] = await Promise.all([
        getTodayFollowUps({ limit: 20 }, true).catch(() => ({ followUps: [] })),
        getUpcomingEvents(5).catch(() => ({ events: [] })),
        getLeads({ limit: 15 }, true).catch(() => ({ leads: [] })),
        getWhatsAppLogs({ status: 'failed', limit: 10 }, true).catch(() => ({ logs: [] })),
        admin ? getUsers({}, true).catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
      ]);

      const built: NotificationItem[] = [];

      (fuRes?.followUps || [])
        .filter((f) => f.status === 'pending')
        .forEach((f) => {
          const id = `fu-${f._id}`;
          built.push({
            id,
            type: 'followup',
            category: 'Follow-Up',
            title: 'Follow-up Due Today',
            message: `${f.customerName} at ${f.time || 'scheduled time'}`,
            priority: f.priority === 'urgent' || f.priority === 'high' ? 'high' : 'medium',
            time: f.createdAt || new Date().toISOString(),
            route: '/(tabs)/tasks',
            read: readSet.has(id),
          });
        });

      (evRes?.events || []).forEach((ev) => {
        const id = `ev-${ev._id}`;
        built.push({
          id,
          type: 'event',
          category: 'Calendar',
          title: `Upcoming ${ev.type}`,
          message: `${ev.customerName} on ${ev.date}`,
          priority: 'medium',
          time: ev.createdAt || ev.date,
          route: '/meetings',
          read: readSet.has(id),
        });
      });

      if (admin) {
        (usrRes?.users || [])
          .filter((u) => u.status === 'pending' || u.isApproved === false)
          .forEach((u) => {
            const id = `usr-${u._id || u.id}`;
            built.push({
              id,
              type: 'approval',
              category: 'Admin Approval',
              title: 'New Signup Pending Approval',
              message: `${u.name} (${u.email}) is waiting for approval.`,
              priority: 'high',
              time: u.createdAt || new Date().toISOString(),
              route: '/admin-users',
              read: readSet.has(id),
            });
          });
      }

      (waRes?.logs || []).forEach((w) => {
        const id = `wa-${w._id}`;
        built.push({
          id,
          type: 'whatsapp',
          category: 'WhatsApp Alert',
          title: 'WhatsApp Delivery Failed',
          message: `Message to ${w.customerName || w.customerPhone} failed.`,
          priority: 'high',
          time: w.createdAt || new Date().toISOString(),
          route: '/whatsapp',
          read: readSet.has(id),
        });
      });

      (leadRes?.leads || []).slice(0, 5).forEach((l) => {
        const id = `lead-${l._id}`;
        built.push({
          id,
          type: 'lead',
          category: 'Pipeline',
          title: `Lead: ${l.customerName}`,
          message: `Current stage: ${l.status}`,
          priority: 'low',
          time: l.updatedAt || l.createdAt || new Date().toISOString(),
          route: `/lead/${l._id}`,
          read: readSet.has(id),
        });
      });

      setItems(built);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [admin, user, readKey]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = (item: NotificationItem) => {
    const next = Array.from(new Set([...readIds, item.id]));
    setReadIds(next);
    if (user) {
      setStoredItem(readKey, JSON.stringify(next));
    }
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
    if (item.route) {
      router.push(item.route as any);
    }
  };

  const markAllRead = () => {
    const next = items.map((i) => i.id);
    setReadIds(next);
    if (user) {
      setStoredItem(readKey, JSON.stringify(next));
    }
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
  };

  const filtered = tab === 'unread' ? items.filter((i) => !i.read) : items;

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <FilterChips
          options={[
            { value: 'all', label: `All (${items.length})` },
            { value: 'unread', label: `Unread (${items.filter((i) => !i.read).length})` },
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
        {items.some((i) => !i.read) ? (
          <PrimaryButton title="Mark All Read" variant="secondary" onPress={markAllRead} style={{ height: 38 }} />
        ) : null}
      </View>

      {loading ? (
        <LoadingState message="Checking alerts..." />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="All caught up!"
              subtitle="No pending alerts or unread notifications."
            />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => markRead(item)}>
              <Card
                style={{
                  marginBottom: 10,
                  borderLeftWidth: 4,
                  borderLeftColor: item.read ? theme.border : theme.primary,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800' }}>
                    {item.category.toUpperCase()}
                  </Text>
                  {!item.read ? (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.primary }} />
                  ) : null}
                </View>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14, marginTop: 4 }}>
                  {item.title}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                  {item.message}
                </Text>
              </Card>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { padding: 16, paddingBottom: 6, gap: 8 },
  list: { padding: 16, paddingBottom: 32 },
});
