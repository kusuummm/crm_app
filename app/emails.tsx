import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { getEmailLogs, receiveInboundEmail, sendEmail } from '@/src/api/communications';
import { getCustomers } from '@/src/api/customers';
import {
  getEmailConfig,
  getHealthNetwork,
  markEmailAsRead,
  testEmailDelivery,
  updateEmailConfig,
} from '@/src/api/operations';
import {
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  PrimaryButton,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer, EmailLog } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';

const EMAIL_TYPES = [
  { value: 'follow-up', label: 'Follow-Up' },
  { value: 'welcome', label: 'Welcome' },
  { value: 'offer', label: 'Proposal / Offer' },
  { value: 'quote', label: 'Quotation' },
  { value: 'meeting', label: 'Meeting Invite' },
  { value: 'status_update', label: 'Status Update' },
  { value: 'custom', label: 'Custom' },
];

export default function EmailsCenterScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const admin = isAdminOrOwner(user);

  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [tab, setTab] = useState<'all' | 'outgoing' | 'incoming' | 'smtp'>('all');
  const [search, setSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Compose Email Modal
  const [showCompose, setShowCompose] = useState(false);
  const [custQuery, setCustQuery] = useState('');
  const [selectedCustId, setSelectedCustId] = useState('');
  const [emailType, setEmailType] = useState('follow-up');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  // Inbound Email Modal
  const [showInbound, setShowInbound] = useState(false);
  const [inFrom, setInFrom] = useState('');
  const [inSubject, setInSubject] = useState('');
  const [inBody, setInBody] = useState('');
  const [savingInbound, setSavingInbound] = useState(false);

  // Admin SMTP Config & Diagnostics
  const [smtpHost, setSmtpHost] = useState('send.one.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [smtpMaskedPass, setSmtpMaskedPass] = useState('');
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [portResults, setPortResults] = useState<Record<string, string> | null>(null);
  const [probingPorts, setProbingPorts] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [logsRes, custRes, cfgRes] = await Promise.all([
        getEmailLogs({ limit: 150 }, true).catch(() => ({ logs: [], emails: [] })),
        getCustomers({ limit: 150 }, true).catch(() => ({ customers: [] })),
        admin ? getEmailConfig().catch(() => null) : Promise.resolve(null),
      ]);
      setLogs(logsRes?.logs || logsRes?.emails || []);
      const custList = custRes?.customers || [];
      setCustomers(custList);
      if (custList.length > 0 && !selectedCustId) {
        const firstWithEmail = custList.find((c) => Boolean(c.email));
        setSelectedCustId((firstWithEmail || custList[0])._id);
      }
      if (admin && cfgRes) {
        setSmtpHost(cfgRes.host || 'send.one.com');
        setSmtpPort(String(cfgRes.port || 465));
        setSmtpSecure(Boolean(cfgRes.secure));
        setSmtpUser(cfgRes.user || '');
        setSmtpFrom(cfgRes.from || '');
        setSmtpConfigured(Boolean(cfgRes.isConfigured));
        setSmtpMaskedPass(cfgRes.maskedPassword || '');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, admin, selectedCustId]);

  useEffect(() => {
    load();
  }, [load]);

  const customersWithEmail = useMemo(
    () =>
      customers.filter((c) => {
        const q = custQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.mobile || c.phone || '').includes(q)
        );
      }),
    [customers, custQuery]
  );

  const clientChips = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    logs.forEach((l) => {
      const cid = l.customerId ? String(l.customerId) : l.email || l.customerName || 'unknown';
      const label = l.customerName || l.email || 'Client';
      const prev = counts.get(cid);
      if (prev) prev.count += 1;
      else counts.set(cid, { id: cid, name: label, count: 1 });
    });
    return Array.from(counts.values()).slice(0, 12);
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((e) => {
      if (tab === 'outgoing' && (e.direction || 'outgoing').toLowerCase() !== 'outgoing') return false;
      if (tab === 'incoming' && (e.direction || 'outgoing').toLowerCase() !== 'incoming') return false;
      if (selectedClientId !== 'all') {
        const key = e.customerId ? String(e.customerId) : e.email || e.customerName || 'unknown';
        if (key !== selectedClientId) return false;
      }
      if (q) {
        const hay = `${e.customerName || ''} ${e.email || ''} ${e.to || ''} ${e.subject || ''} ${e.body || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, tab, selectedClientId, search]);

  const selectedCustomerObj = customers.find((c) => c._id === selectedCustId);

  const handleSend = () => {
    if (!selectedCustId) {
      showAlert('Lead Required', 'Please select a CRM lead to email.');
      return;
    }
    const cust = customers.find((c) => c._id === selectedCustId);
    if (!cust?.email) {
      showAlert('Missing Email', 'This lead has no email address on file. Edit their profile first.');
      return;
    }
    if (cust.email.endsWith('@example.com') || cust.email.endsWith('@crm.com')) {
      showAlert(
        'Placeholder Email',
        'This lead uses a placeholder email (@example.com / @crm.com). Update their profile with a real email before sending.'
      );
      return;
    }
    if (emailType === 'custom' && (!subject.trim() || !body.trim())) {
      showAlert('Required', 'Subject and message body are required for custom emails.');
      return;
    }

    showConfirm(
      'Send Email',
      `Dispatch "${emailType}" email to ${cust.name} (${cust.email})?`,
      async () => {
        setSending(true);
        try {
          const res = await sendEmail({
            customerId: cust._id,
            to: cust.email,
            type: emailType,
            subject: subject.trim() || undefined,
            body: body.trim() || undefined,
            text: body.trim() || undefined,
          });
          setShowCompose(false);
          setSubject('');
          setBody('');
          load();
          showAlert('Email Dispatched', res?.message || `Email sent to ${cust.email}.`);
        } catch (err) {
          showAlert('Send Error', extractApiError(err));
          load();
        } finally {
          setSending(false);
        }
      },
      'Send'
    );
  };

  const handleLogInbound = async () => {
    if (!inFrom.trim() || !inFrom.includes('@') || !inSubject.trim() || !inBody.trim()) {
      showAlert('Required', 'Sender email, subject, and message body are required.');
      return;
    }
    setSavingInbound(true);
    try {
      await receiveInboundEmail({
        from: inFrom.trim().toLowerCase(),
        subject: inSubject.trim(),
        body: inBody.trim(),
      });
      setShowInbound(false);
      setInFrom('');
      setInSubject('');
      setInBody('');
      load();
      showAlert('Logged', 'Incoming client email recorded.');
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSavingInbound(false);
    }
  };

  const handleMarkRead = async (email: EmailLog) => {
    setExpandedId((prev) => (prev === email._id ? null : email._id));
    if (email.read || email.isRead) return;
    try {
      await markEmailAsRead(email._id);
      setLogs((prev) => prev.map((x) => (x._id === email._id ? { ...x, isRead: true, read: true } : x)));
    } catch {
      // Ignore
    }
  };

  const handleSaveSmtp = async () => {
    if (!admin) return;
    if (!smtpHost.trim() || !smtpUser.trim()) {
      showAlert('Required', 'SMTP Host and SMTP Email/User are required.');
      return;
    }
    setSavingSmtp(true);
    try {
      const res = await updateEmailConfig({
        host: smtpHost.trim(),
        port: Number(smtpPort) || 465,
        secure: smtpSecure,
        user: smtpUser.trim(),
        ...(smtpPass.trim() ? { pass: smtpPass.trim() } : {}),
        from: smtpFrom.trim() || `SmartCRM <${smtpUser.trim()}>`,
      });
      setSmtpPass('');
      setSmtpConfigured(Boolean(res.isConfigured));
      load();
      showAlert(
        res.verified ? 'SMTP Verified & Saved' : 'SMTP Saved',
        res.verifyError
          ? `${res.message}\nVerification notice: ${res.verifyError}`
          : res.message || 'SMTP configuration updated.'
      );
    } catch (err) {
      showAlert('Save Failed', extractApiError(err));
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleProbePorts = async () => {
    if (!admin) return;
    setProbingPorts(true);
    try {
      const res = await getHealthNetwork();
      setPortResults(res?.results || null);
    } catch (err) {
      showAlert('Diagnostic Failed', extractApiError(err));
    } finally {
      setProbingPorts(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!admin) return;
    const recipient = testRecipient.trim() || user?.email || '';
    if (!recipient || !recipient.includes('@')) {
      showAlert('Required', 'Enter a valid recipient email address.');
      return;
    }
    setTestingEmail(true);
    try {
      const res = await testEmailDelivery({ recipientEmail: recipient });
      load();
      showAlert('Test Email Sent', res?.message || `Delivered test email to ${recipient}.`);
    } catch (err) {
      showAlert('Test Failed', extractApiError(err));
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <FilterChips
          options={[
            { value: 'all', label: `All (${logs.length})` },
            { value: 'outgoing', label: 'Sent' },
            { value: 'incoming', label: 'Received' },
            ...(admin ? [{ value: 'smtp', label: smtpConfigured ? 'SMTP: Ready' : 'SMTP Setup' }] : []),
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
        {tab !== 'smtp' ? (
          <>
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Search client, recipient email, or subject..."
            />
            {clientChips.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <Pressable
                  onPress={() => setSelectedClientId('all')}
                  style={[
                    styles.clientChip,
                    {
                      backgroundColor: selectedClientId === 'all' ? theme.primary : theme.surfaceAlt,
                      borderColor: selectedClientId === 'all' ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selectedClientId === 'all' ? '#fff' : theme.textMuted,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    All Clients
                  </Text>
                </Pressable>
                {clientChips.map((c) => {
                  const active = selectedClientId === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setSelectedClientId(c.id)}
                      style={[
                        styles.clientChip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#fff' : theme.textMuted,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        {c.name} ({c.count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </>
        ) : null}
      </View>

      {loading ? (
        <LoadingState message="Loading email integration..." />
      ) : tab === 'smtp' && admin ? (
        <ScrollView contentContainerStyle={styles.list}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                  SMTP Email Integration
                </Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12, marginTop: 2 }}>
                  Configure outgoing mail relay (e.g. one.com or Gmail) for lead emails & OTPs.
                </Text>
              </View>
              <StatusBadge
                status={smtpConfigured ? 'active' : 'pending'}
                label={smtpConfigured ? 'Configured' : 'Setup Needed'}
              />
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>SMTP Host</Text>
            <TextInput
              value={smtpHost}
              onChangeText={setSmtpHost}
              placeholder="send.one.com or smtp.gmail.com"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>SMTP Port</Text>
                <TextInput
                  value={smtpPort}
                  onChangeText={setSmtpPort}
                  placeholder="465 or 587"
                  placeholderTextColor={theme.textSubtle}
                  keyboardType="number-pad"
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                />
              </View>
              <View style={{ alignItems: 'center', gap: 6 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>SSL/TLS (465)</Text>
                <Switch value={smtpSecure} onValueChange={setSmtpSecure} />
              </View>
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>SMTP Username / Email</Text>
            <TextInput
              value={smtpUser}
              onChangeText={setSmtpUser}
              placeholder="info@yourdomain.com"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>
              SMTP Password {smtpMaskedPass ? `(Saved: ${smtpMaskedPass})` : ''}
            </Text>
            <TextInput
              value={smtpPass}
              onChangeText={setSmtpPass}
              placeholder={smtpMaskedPass ? 'Leave blank to keep saved password' : 'Enter SMTP / App Password'}
              placeholderTextColor={theme.textSubtle}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>From Header (optional)</Text>
            <TextInput
              value={smtpFrom}
              onChangeText={setSmtpFrom}
              placeholder='SmartCRM <info@yourdomain.com>'
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <PrimaryButton
              title="Save & Verify SMTP Config"
              icon="checkmark-circle"
              loading={savingSmtp}
              onPress={handleSaveSmtp}
            />
          </Card>

          <Card style={{ gap: 10, marginTop: 14 }}>
            <SectionHeader
              title="Live Deliverability Verification"
              actionLabel={user?.email ? 'Use My Email' : undefined}
              onAction={user?.email ? () => setTestRecipient(user.email) : undefined}
            />
            <TextInput
              value={testRecipient}
              onChangeText={setTestRecipient}
              placeholder="Recipient email (e.g. your Gmail)..."
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton
                title="Probe Ports"
                icon="pulse-outline"
                variant="secondary"
                loading={probingPorts}
                onPress={handleProbePorts}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Send Test Email"
                icon="send"
                loading={testingEmail}
                onPress={handleSendTestEmail}
                style={{ flex: 1 }}
              />
            </View>
            {portResults ? (
              <View style={{ gap: 4, marginTop: 4 }}>
                {Object.entries(portResults).map(([port, status]) => (
                  <Text key={port} style={{ color: String(status).includes('CONNECTED') ? '#059669' : '#be123c', fontSize: 12, fontWeight: '700' }}>
                    Port {port}: {status}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>
        </ScrollView>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          ListHeaderComponent={
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <PrimaryButton
                title="Send Email"
                icon="send"
                onPress={() => setShowCompose(true)}
                style={{ flex: 1, height: 40 }}
              />
              <PrimaryButton
                title="Log Reply"
                icon="mail-unread-outline"
                variant="secondary"
                onPress={() => setShowInbound(true)}
                style={{ flex: 1, height: 40 }}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="mail-outline"
              title="No email logs"
              subtitle="Compose an email to reach any CRM client or lead."
              actionTitle="Compose Email"
              onAction={() => setShowCompose(true)}
            />
          }
          renderItem={({ item }) => {
            const expanded = expandedId === item._id;
            const isIncoming = (item.direction || '').toLowerCase() === 'incoming';
            const unread = isIncoming && !item.isRead && !item.read;
            return (
              <Card
                onPress={() => handleMarkRead(item)}
                style={{
                  marginBottom: 10,
                  gap: 6,
                  borderColor: unread ? theme.primary : theme.border,
                  borderWidth: unread ? 1.5 : 1,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <Ionicons
                      name={isIncoming ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={16}
                      color={isIncoming ? '#059669' : theme.primary}
                    />
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14, flex: 1 }} numberOfLines={1}>
                      {item.subject || '(No Subject)'}
                    </Text>
                  </View>
                  <StatusBadge status={item.status || 'sent'} />
                </View>

                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  {item.customerName || item.to || item.email || 'Recipient'}
                  {item.type ? ` • ${item.type}` : ''}
                  {item.createdAt ? ` • ${new Date(item.createdAt).toLocaleString()}` : ''}
                </Text>

                {item.error ? (
                  <Text style={{ color: '#be123c', fontSize: 11, fontWeight: '700' }}>
                    Error: {item.error}
                  </Text>
                ) : null}

                {item.body || item.bodySnippet || item.text ? (
                  <Text
                    style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}
                    numberOfLines={expanded ? undefined : 2}
                  >
                    {item.body || item.bodySnippet || item.text}
                  </Text>
                ) : null}

                <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                  {expanded ? 'Hide details ▲' : 'View full message ▼'}
                </Text>
              </Card>
            );
          }}
        />
      )}

      {tab !== 'smtp' ? (
        <Pressable onPress={() => setShowCompose(true)} style={[styles.fab, { backgroundColor: theme.primary }]}>
          <Ionicons name="mail" size={24} color="#ffffff" />
        </Pressable>
      ) : null}

      {/* Compose Email Modal */}
      <Modal visible={showCompose} transparent animationType="slide" onRequestClose={() => setShowCompose(false)}>
        <View style={styles.backdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled">
            <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Send Lead Email</Text>

              <Text style={[styles.label, { color: theme.textMuted }]}>Find & Select Lead *</Text>
              <TextInput
                value={custQuery}
                onChangeText={setCustQuery}
                placeholder="Filter leads by name or email..."
                placeholderTextColor={theme.textSubtle}
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {customersWithEmail.slice(0, 25).map((c) => {
                  const active = selectedCustId === c._id;
                  return (
                    <Pressable
                      key={c._id}
                      onPress={() => setSelectedCustId(c._id)}
                      style={[
                        styles.custChip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#fff' : theme.text, fontSize: 12, fontWeight: '700' }}>
                        {c.name}
                      </Text>
                      <Text style={{ color: active ? '#dbeafe' : theme.textSubtle, fontSize: 10 }}>
                        {c.email || 'no email'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {selectedCustomerObj ? (
                <Text style={{ color: selectedCustomerObj.email ? theme.primary : '#be123c', fontSize: 12, fontWeight: '700' }}>
                  Recipient: {selectedCustomerObj.name} ({selectedCustomerObj.email || 'No email on profile'})
                </Text>
              ) : null}

              <Text style={[styles.label, { color: theme.textMuted }]}>Template</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {EMAIL_TYPES.map((t) => {
                  const active = emailType === t.value;
                  return (
                    <Pressable
                      key={t.value}
                      onPress={() => setEmailType(t.value)}
                      style={[
                        styles.clientChip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder={emailType === 'custom' ? 'Subject *' : 'Subject (optional — uses template if blank)'}
                placeholderTextColor={theme.textSubtle}
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder={emailType === 'custom' ? 'Email content *' : 'Message (optional — uses template if blank)'}
                placeholderTextColor={theme.textSubtle}
                multiline
                style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowCompose(false)} style={{ flex: 1 }} />
                <PrimaryButton title="Send Email" loading={sending} onPress={handleSend} style={{ flex: 1 }} />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Log Inbound Email Modal */}
      <Modal visible={showInbound} transparent animationType="slide" onRequestClose={() => setShowInbound(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Log Incoming Client Reply</Text>
            <TextInput
              value={inFrom}
              onChangeText={setInFrom}
              placeholder="Client Sender Email *"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={inSubject}
              onChangeText={setInSubject}
              placeholder="Email Subject *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={inBody}
              onChangeText={setInBody}
              placeholder="Client Email Body *"
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowInbound(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save Reply" loading={savingInbound} onPress={handleLogInbound} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 8 },
  list: { padding: 16, paddingBottom: 90 },
  label: { fontSize: 12, fontWeight: '700' },
  clientChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  custChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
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
    gap: 12,
  },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  area: {
    minHeight: 110,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
