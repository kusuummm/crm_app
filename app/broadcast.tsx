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
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import { createBroadcast, getBroadcasts, retryBroadcast } from '@/src/api/operations';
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
import { BroadcastCampaign } from '@/src/types/crm';
import { showAlert } from '@/src/utils/notify';
import { isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';

export default function BroadcastScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isManagerOrAbove(user);
  const canPublish = isAdminOrOwner(user);
  const [campaigns, setCampaigns] = useState<BroadcastCampaign[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [channel, setChannel] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [newChannel, setNewChannel] = useState('whatsapp');
  const [audience, setAudience] = useState('All Leads');
  const [message, setMessage] = useState('Hello from Smart CRM!');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await getBroadcasts({ channel: channel === 'all' ? undefined : channel });
      setCampaigns(res?.campaigns || []);
      setStats(res?.stats || null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [channel, user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLaunch = async () => {
    if (!canPublish) return;
    if (!name.trim()) {
      showAlert('Required', 'Campaign title is required.');
      return;
    }
    setSaving(true);
    try {
      await createBroadcast({
        name: name.trim(),
        channel: newChannel,
        audience: audience.trim() || 'All Leads',
        messagePreview: message.trim(),
        message: message.trim(),
      });
      setShowCreate(false);
      setName('');
      load();
    } catch (err) {
      showAlert('Launch Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="Mass broadcast campaigns are restricted to Managers, Admins, and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatCard
            label="Campaigns"
            value={stats?.totalCampaigns ?? campaigns.length}
            icon="radio"
            accent="#2563eb"
          />
          <StatCard
            label="Dispatched"
            value={stats?.totalDispatched ?? 0}
            icon="send"
            accent="#059669"
            subtitle={stats?.avgDeliveryRate ? `${stats.avgDeliveryRate} deliv` : undefined}
          />
        </View>
        <FilterChips
          options={[
            { value: 'all', label: 'All Channels' },
            { value: 'whatsapp', label: 'WhatsApp' },
            { value: 'email', label: 'Email' },
          ]}
          selected={channel}
          onSelect={setChannel}
        />
      </View>

      {loading ? (
        <LoadingState message="Loading broadcast campaigns..." />
      ) : (
        <FlatList
          data={campaigns}
          keyExtractor={(i, idx) => i._id || i.id || String(idx)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="radio-outline"
              title="No broadcast campaigns"
              subtitle="Launch a WhatsApp or Email campaign to engage multiple leads."
              actionTitle={canPublish ? 'Launch Broadcast' : undefined}
              onAction={canPublish ? () => setShowCreate(true) : undefined}
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15, flex: 1 }}>
                  {item.name}
                </Text>
                <StatusBadge status={item.status || 'completed'} />
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.channel?.toUpperCase()} • {item.audience} • Sent: {item.sentCount ?? 0} ({item.deliveredRate || '100%'})
              </Text>
              {item.messagePreview ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }} numberOfLines={2}>
                  {item.messagePreview}
                </Text>
              ) : null}
              {canPublish && item._id ? (
                <Pressable
                  onPress={async () => {
                    try {
                      await retryBroadcast(item._id!);
                      showAlert('Retried', 'Broadcast retry queued.');
                      load();
                    } catch (err) {
                      showAlert('Error', extractApiError(err));
                    }
                  }}
                  style={[styles.retryBtn, { backgroundColor: theme.primaryLight }]}
                >
                  <Ionicons name="refresh" size={13} color={theme.primary} />
                  <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>Retry</Text>
                </Pressable>
              ) : null}
            </Card>
          )}
        />
      )}

      {canPublish ? (
        <Pressable
          onPress={() => setShowCreate(true)}
          style={[styles.fab, { backgroundColor: theme.primary }]}
        >
          <Ionicons name="add" size={26} color="#ffffff" />
        </Pressable>
      ) : null}

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              Launch Broadcast Campaign
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Campaign Name *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <FilterChips
              options={[
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'email', label: 'Email' },
              ]}
              selected={newChannel}
              onSelect={setNewChannel}
            />
            <TextInput
              value={audience}
              onChangeText={setAudience}
              placeholder="Audience (e.g. All Leads)"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Broadcast message..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Launch" icon="send" loading={saving} onPress={handleLaunch} style={{ flex: 1 }} />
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
  list: { padding: 16, paddingBottom: 90 },
  retryBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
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
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,13,30,0.58)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 34,
    gap: 10,
  },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  area: { height: 96, borderRadius: 12, borderWidth: 1, padding: 12, textAlignVertical: 'top', fontSize: 14 },
});
