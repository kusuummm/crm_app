import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { getWhatsAppLogs, sendWhatsAppMessage } from '@/src/api/communications';
import {
  connectWhatsAppDevice,
  createWhatsAppTemplate,
  disconnectWhatsAppDevice,
  getWhatsAppConfig,
  getWhatsAppDeviceStatus,
  getWhatsAppTemplates,
  sendWhatsAppTemplate,
  testWhatsAppConnection,
  updateWhatsAppConfig,
} from '@/src/api/operations';
import { Card, EmptyState, FilterChips, LoadingState, PrimaryButton, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { WhatsAppLog, WhatsAppTemplate } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';
import { safeOpenExternalUrl } from '@/src/utils/sanitizeUrl';

export default function WhatsAppCenterScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const admin = isAdminOrOwner(user);
  const [tab, setTab] = useState<'logs' | 'templates' | 'device'>('logs');
  const [logs, setLogs] = useState<WhatsAppLog[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [device, setDevice] = useState<{ connected: boolean; status?: string; phoneNumber?: string }>({
    connected: false,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Send modal
  const [showSend, setShowSend] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  // Create template modal
  const [showTplModal, setShowTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplBody, setTplBody] = useState('');

  // Meta Cloud API config
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [waMetaInfo, setWaMetaInfo] = useState<{
    isConfigured?: boolean;
    verifiedName?: string;
    displayPhoneNumber?: string;
    maskedToken?: string;
  } | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [logsRes, tplRes, devRes, cfgRes] = await Promise.all([
        getWhatsAppLogs({ limit: 50 }, true).catch(() => ({ logs: [], messages: [] })),
        getWhatsAppTemplates().catch(() => ({ templates: [] })),
        admin ? getWhatsAppDeviceStatus().catch(() => ({ connected: false })) : Promise.resolve({ connected: false }),
        admin ? getWhatsAppConfig().catch(() => null) : Promise.resolve(null),
      ]);
      setLogs(logsRes?.logs || logsRes?.messages || []);
      setTemplates(tplRes?.templates || []);
      setDevice(devRes || { connected: false });
      if (admin && cfgRes) {
        const cfgObj = (cfgRes as any).config || cfgRes;
        setPhoneNumberId(cfgObj.phoneNumberId || '');
        setWabaId(cfgObj.wabaId || '');
        setWaMetaInfo({
          isConfigured: Boolean(cfgObj.isConfigured),
          verifiedName: cfgObj.verifiedName || '',
          displayPhoneNumber: cfgObj.displayPhoneNumber || '',
          maskedToken: cfgObj.maskedToken || '',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, admin]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async () => {
    if (!phone.trim() || !message.trim()) {
      showAlert('Required', 'Recipient phone and message are required.');
      return;
    }
    setSending(true);
    try {
      const res = await sendWhatsAppMessage({
        phone: phone.trim(),
        name: name.trim() || 'Lead',
        message: message.trim(),
      });
      setShowSend(false);
      setPhone('');
      setName('');
      setMessage('');
      load();
      const link = res?.waMeLink || res?.waLink;
      if (link) {
        showConfirm(
          'Dispatched',
          'Open WhatsApp chat as well?',
          () => {
            safeOpenExternalUrl(link);
          },
          'Open WhatsApp'
        );
      }
    } catch (err) {
      showAlert('Send Failed', extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  const handleSendTemplate = async (tpl: WhatsAppTemplate) => {
    if (!phone.trim()) {
      setMessage(tpl.bodyText);
      setShowSend(true);
      return;
    }
    try {
      await sendWhatsAppTemplate({
        phone: phone.trim(),
        templateName: tpl.name,
        languageCode: tpl.language || 'en_US',
      });
      showAlert('Template Sent', `Dispatched "${tpl.name}" to ${phone}`);
      load();
    } catch (err) {
      showAlert('Failed', extractApiError(err));
    }
  };

  const handleCreateTemplate = async () => {
    if (!tplName.trim() || !tplBody.trim()) {
      showAlert('Required', 'Template name and body text are required.');
      return;
    }
    try {
      await createWhatsAppTemplate({
        name: tplName.trim(),
        category: 'UTILITY',
        bodyText: tplBody.trim(),
      });
      setShowTplModal(false);
      setTplName('');
      setTplBody('');
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const handleConnectDevice = async () => {
    if (!admin) return;
    try {
      const res = await connectWhatsAppDevice();
      showAlert('WhatsApp Device', res?.message || 'Device connection initiated.');
      load();
    } catch (err) {
      showAlert('Connection Error', extractApiError(err));
    }
  };

  const handleDisconnectDevice = async () => {
    if (!admin) return;
    try {
      await disconnectWhatsAppDevice();
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.topBar}>
        <FilterChips
          options={[
            { value: 'logs', label: `Logs (${logs.length})` },
            { value: 'templates', label: `Templates (${templates.length})` },
            ...(admin ? [{ value: 'device', label: device.connected ? 'Device: Online' : 'Device Setup' }] : []),
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
      </View>

      {loading ? (
        <LoadingState message="Loading WhatsApp Center..." />
      ) : tab === 'logs' ? (
        <FlatList
          data={logs}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="logo-whatsapp"
              title="No WhatsApp logs yet"
              subtitle="Send a message or template to reach leads instantly."
              actionTitle="Send WhatsApp"
              onAction={() => setShowSend(true)}
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                  {item.customerName || 'Lead'}
                </Text>
                <StatusBadge status={item.status || 'sent'} />
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.customerPhone || item.phone || ''} •{' '}
                {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>{item.message}</Text>
            </Card>
          )}
        />
      ) : tab === 'templates' ? (
        <FlatList
          data={templates}
          keyExtractor={(i, idx) => i._id || i.name || String(idx)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            admin ? (
              <PrimaryButton
                title="Create New Template"
                icon="add-circle-outline"
                variant="secondary"
                onPress={() => setShowTplModal(true)}
                style={{ marginBottom: 12 }}
              />
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="No templates found"
              subtitle="Create reusable WhatsApp message templates."
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{item.name}</Text>
                <StatusBadge status={item.status || 'approved'} label={item.category || 'UTILITY'} />
              </View>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>{item.bodyText}</Text>
              <Pressable
                onPress={() => handleSendTemplate(item)}
                style={[styles.useBtn, { backgroundColor: '#ecfdf5' }]}
              >
                <Ionicons name="send" size={13} color="#047857" />
                <Text style={{ color: '#047857', fontWeight: '700', fontSize: 12 }}>Use Template</Text>
              </Pressable>
            </Card>
          )}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={[
                  styles.devIcon,
                  { backgroundColor: device.connected ? '#ecfdf5' : '#fff1f2' },
                ]}
              >
                <Ionicons
                  name={device.connected ? 'wifi' : 'phone-portrait-outline'}
                  size={24}
                  color={device.connected ? '#059669' : '#e11d48'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }}>
                  Built-in WhatsApp Client
                </Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  Status: {device.connected ? `Connected (${device.phoneNumber || 'Active'})` : device.status || 'Disconnected'}
                </Text>
              </View>
            </View>
            {device.connected ? (
              <PrimaryButton
                title="Disconnect Device"
                variant="danger"
                onPress={handleDisconnectDevice}
              />
            ) : (
              <PrimaryButton
                title="Connect WhatsApp Device"
                icon="logo-whatsapp"
                variant="success"
                onPress={handleConnectDevice}
              />
            )}
            <PrimaryButton
              title="Test Meta Cloud Connection"
              variant="secondary"
              onPress={async () => {
                try {
                  const res = await testWhatsAppConnection();
                  showAlert('Connection Check', res?.message || 'Meta WhatsApp check complete.');
                } catch (err) {
                  showAlert('Not Configured', extractApiError(err));
                }
              }}
            />
          </Card>

          <Card style={{ gap: 10, marginTop: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15 }}>
                Meta Cloud API Settings
              </Text>
              <StatusBadge
                status={waMetaInfo?.isConfigured ? 'active' : 'pending'}
                label={waMetaInfo?.isConfigured ? 'Configured' : 'Test Mode'}
              />
            </View>
            {waMetaInfo?.verifiedName || waMetaInfo?.displayPhoneNumber || waMetaInfo?.maskedToken ? (
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {[waMetaInfo.verifiedName, waMetaInfo.displayPhoneNumber, waMetaInfo.maskedToken ? `Token: ${waMetaInfo.maskedToken}` : '']
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
            ) : null}
            <TextInput
              value={phoneNumberId}
              onChangeText={setPhoneNumberId}
              placeholder="Meta Phone Number ID"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={wabaId}
              onChangeText={setWabaId}
              placeholder="WhatsApp Business Account ID (WABA)"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={accessToken}
              onChangeText={setAccessToken}
              placeholder="Meta Permanent Access Token (optional update)"
              placeholderTextColor={theme.textSubtle}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <PrimaryButton
              title="Save WhatsApp Config"
              onPress={async () => {
                try {
                  const res = await updateWhatsAppConfig({
                    phoneNumberId: phoneNumberId.trim(),
                    wabaId: wabaId.trim(),
                    ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
                  });
                  setAccessToken('');
                  showAlert('Saved', res?.message || 'Meta WhatsApp Cloud API settings saved.');
                  load();
                } catch (err) {
                  showAlert('Save Failed', extractApiError(err));
                }
              }}
            />
          </Card>
        </ScrollView>
      )}

      <Pressable
        onPress={() => setShowSend(true)}
        style={[styles.fab, { backgroundColor: '#16a34a' }]}
      >
        <Ionicons name="logo-whatsapp" size={24} color="#ffffff" />
      </Pressable>

      <Modal visible={showSend} transparent animationType="slide" onRequestClose={() => setShowSend(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Send WhatsApp</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Lead Name (optional)"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Mobile Number *"
              placeholderTextColor={theme.textSubtle}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Write WhatsApp message *"
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowSend(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Send" variant="success" loading={sending} onPress={handleSend} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showTplModal} transparent animationType="slide" onRequestClose={() => setShowTplModal(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>New Template</Text>
            <TextInput
              value={tplName}
              onChangeText={setTplName}
              placeholder="Template name (e.g. followup_reminder)"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={tplBody}
              onChangeText={setTplBody}
              placeholder="Message body..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowTplModal(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save" onPress={handleCreateTemplate} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  list: { padding: 16, paddingBottom: 90 },
  useBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 4,
  },
  devIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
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
  area: { height: 100, borderRadius: 12, borderWidth: 1, padding: 12, textAlignVertical: 'top', fontSize: 14 },
});
