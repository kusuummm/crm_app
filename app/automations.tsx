import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import {
  getAutomationLogs,
  getAutomations,
  testTriggerAutomation,
  updateAutomation,
} from '@/src/api/operations';
import {
  AccessRestricted,
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  PrimaryButton,
  StatCard,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { AutomationItem, AutomationLogItem } from '@/src/types/crm';
import { showAlert } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';

export default function AutomationsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isAdminOrOwner(user);
  const [tab, setTab] = useState<'rules' | 'logs'>('rules');
  const [automations, setAutomations] = useState<AutomationItem[]>([]);
  const [logs, setLogs] = useState<AutomationLogItem[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [editing, setEditing] = useState<AutomationItem | null>(null);
  const [msgText, setMsgText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [aRes, lRes] = await Promise.all([
        getAutomations().catch(() => null),
        getAutomationLogs({ limit: 30 }).catch(() => null),
      ]);
      if (aRes) {
        setAutomations(aRes.automations || []);
        setStats(aRes.stats || null);
      }
      if (lRes) setLogs(lRes.logs || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRule = async (rule: AutomationItem) => {
    if (!allowed) return;
    const id = rule._id || rule.id;
    if (!id) return;
    const nextStatus = rule.status === 'Active' ? 'Paused' : 'Active';
    try {
      await updateAutomation(id, { status: nextStatus });
      load();
    } catch (err) {
      showAlert('Update Error', extractApiError(err));
    }
  };

  const saveEdit = async () => {
    if (!allowed || !editing) return;
    const id = editing._id || editing.id;
    if (!id) return;
    setSaving(true);
    try {
      await updateAutomation(id, { messageText: msgText });
      setEditing(null);
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTestTrigger = async () => {
    if (!allowed) return;
    try {
      const res = await testTriggerAutomation({});
      showAlert('Automation Tested', res?.message || 'Test trigger executed.');
      load();
    } catch (err) {
      showAlert('Test Failed', extractApiError(err));
    }
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="Workflow automations and trigger logs are restricted to Admins and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatCard
            label="Active Rules"
            value={`${stats?.activeCount ?? 0} / ${stats?.totalAutomations ?? automations.length}`}
            icon="flash"
            accent="#7c3aed"
          />
          <StatCard
            label="Success Rate"
            value={stats?.successRate ?? '100%'}
            icon="checkmark-done"
            accent="#059669"
            subtitle={`${stats?.totalSuccess ?? 0} runs`}
          />
        </View>
        <FilterChips
          options={[
            { value: 'rules', label: `Automations (${automations.length})` },
            { value: 'logs', label: `Execution Logs (${logs.length})` },
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
      </View>

      {loading ? (
        <LoadingState message="Loading automations..." />
      ) : tab === 'rules' ? (
        <FlatList
          data={automations}
          keyExtractor={(i, idx) => i._id || i.id || String(idx)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListFooterComponent={
            <PrimaryButton
              title="Run Test Trigger"
              icon="play-circle-outline"
              variant="secondary"
              onPress={handleTestTrigger}
              style={{ marginTop: 8 }}
            />
          }
          ListEmptyComponent={
            <EmptyState icon="flash-outline" title="No automations configured" />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15, flex: 1 }}>
                  {item.name}
                </Text>
                <StatusBadge status={item.status === 'Active' ? 'active' : 'inactive'} label={item.status} />
              </View>
              {item.description ? (
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>{item.description}</Text>
              ) : null}
              {item.messageText ? (
                <Text style={{ color: theme.textMuted, fontSize: 12, fontStyle: 'italic' }}>
                  “{item.messageText}”
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Pressable
                  onPress={() => toggleRule(item)}
                  style={[styles.btn, { backgroundColor: theme.primaryLight }]}
                >
                  <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                    {item.status === 'Active' ? 'Pause' : 'Activate'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setEditing(item);
                    setMsgText(item.messageText || '');
                  }}
                  style={[styles.btn, { backgroundColor: theme.surfaceAlt }]}
                >
                  <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                    Edit Message
                  </Text>
                </Pressable>
              </View>
            </Card>
          )}
        />
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon="list-outline" title="No automation logs yet" />}
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 8, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                  {item.automationName || item.automationKey || 'Trigger'}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.recipient || ''} {item.createdAt ? `• ${new Date(item.createdAt).toLocaleString()}` : ''}
              </Text>
              {item.message || item.error ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{item.message || item.error}</Text>
              ) : null}
            </Card>
          )}
        />
      )}

      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              Edit Auto-Response • {editing?.name}
            </Text>
            <TextInput
              value={msgText}
              onChangeText={setMsgText}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setEditing(null)} style={{ flex: 1 }} />
              <PrimaryButton title="Save" loading={saving} onPress={saveEdit} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { padding: 16, paddingBottom: 6, gap: 10 },
  list: { padding: 16, paddingBottom: 32 },
  btn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,13,30,0.58)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  area: { height: 110, borderRadius: 12, borderWidth: 1, padding: 12, textAlignVertical: 'top', fontSize: 14 },
});
