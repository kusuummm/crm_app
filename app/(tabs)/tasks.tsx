import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { deleteFollowUp, getFollowUps, getTodayFollowUps, updateFollowUp } from '@/src/api/followups';
import { AddFollowUpModal, CallLoggerModal } from '@/src/components/ActionModals';
import {
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { FollowUp } from '@/src/types/crm';
import { showConfirm } from '@/src/utils/notify';
import { safeDialPhone } from '@/src/utils/sanitizeUrl';

const TASK_TABS = [
  { value: 'today', label: 'Today' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All Tasks' },
];

export default function TasksScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();

  const [tab, setTab] = useState('today');
  const [tasks, setTasks] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [callTarget, setCallTarget] = useState<FollowUp | null>(null);

  const loadTasks = useCallback(
    async (force = false) => {
      if (!user) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      try {
        if (tab === 'today') {
          const res = await getTodayFollowUps({ limit: 50 }, force).catch(() => null);
          setTasks(res?.followUps || []);
        } else {
          const res = await getFollowUps(
            {
              status: tab === 'all' ? undefined : tab,
              limit: 50,
            },
            force
          ).catch(() => null);
          setTasks(res?.followUps || []);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, tab]
  );

  useEffect(() => {
    setLoading(true);
    loadTasks(false);
  }, [loadTasks]);

  const toggleComplete = async (item: FollowUp) => {
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    setTasks((prev) => prev.map((t) => (t._id === item._id ? { ...t, status: nextStatus } : t)));
    try {
      await updateFollowUp(item._id, { status: nextStatus });
      loadTasks(true);
    } catch {
      loadTasks(true);
    }
  };

  const confirmDelete = (item: FollowUp) => {
    showConfirm(
      'Delete Follow-Up',
      `Remove follow-up for ${item.customerName}?`,
      async () => {
        await deleteFollowUp(item._id);
        loadTasks(true);
      },
      'Delete'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.topBar}>
        <FilterChips options={TASK_TABS} selected={tab} onSelect={setTab} />
      </View>

      {loading ? (
        <LoadingState message="Loading tasks..." />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadTasks(true);
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="checkbox-outline"
              title="No follow-ups here"
              subtitle="Schedule a new call, demo, or meeting follow-up."
              actionTitle="Schedule Follow-Up"
              onAction={() => setShowAdd(true)}
            />
          }
          renderItem={({ item }) => {
            const cid = typeof item.customerId === 'string' ? item.customerId : item.customerId?._id;
            const done = item.status === 'completed';
            return (
              <Card style={{ marginBottom: 10 }}>
                <View style={styles.row}>
                  <Pressable onPress={() => toggleComplete(item)} hitSlop={8}>
                    <Ionicons
                      name={done ? 'checkmark-circle' : 'ellipse-outline'}
                      size={25}
                      color={done ? theme.success : theme.textSubtle}
                    />
                  </Pressable>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => cid && router.push(`/customer/${cid}`)}
                  >
                    <Text
                      style={[
                        styles.title,
                        {
                          color: theme.text,
                          textDecorationLine: done ? 'line-through' : 'none',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {item.customerName}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12, marginTop: 2 }}>
                      {item.type} • {item.date} at {item.time}
                    </Text>
                  </Pressable>
                  <StatusBadge status={item.priority || 'medium'} />
                </View>

                {item.remarks ? (
                  <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 8 }}>
                    {item.remarks}
                  </Text>
                ) : null}

                <View style={[styles.footer, { borderTopColor: theme.border }]}>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    {item.assignedToName ? `Assigned: ${item.assignedToName}` : item.status}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 14 }}>
                    {item.phone ? (
                      <Pressable
                        onPress={() => {
                          safeDialPhone(item.phone);
                          setCallTarget(item);
                        }}
                        style={styles.miniAction}
                      >
                        <Ionicons name="call" size={15} color="#059669" />
                        <Text style={{ color: '#059669', fontSize: 12, fontWeight: '700' }}>Call</Text>
                      </Pressable>
                    ) : null}
                    <Pressable onPress={() => confirmDelete(item)} style={styles.miniAction}>
                      <Ionicons name="trash-outline" size={15} color={theme.danger} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}

      <Pressable
        onPress={() => setShowAdd(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="add" size={26} color="#ffffff" />
      </Pressable>

      <AddFollowUpModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onCreated={() => loadTasks(true)}
      />

      <CallLoggerModal
        visible={!!callTarget}
        onClose={() => setCallTarget(null)}
        onLogged={() => loadTasks(true)}
        customerId={
          callTarget
            ? typeof callTarget.customerId === 'string'
              ? callTarget.customerId
              : callTarget.customerId?._id
            : undefined
        }
        customerName={callTarget?.customerName}
        customerPhone={callTarget?.phone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  list: { paddingHorizontal: 16, paddingBottom: 90 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 15, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  miniAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
