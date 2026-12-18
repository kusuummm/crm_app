import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { createNote } from '@/src/api/communications';
import {
  deleteCustomer,
  getCustomerById,
  getCustomerCommunicationHistory,
  updateCustomer,
} from '@/src/api/customers';
import { createLead } from '@/src/api/leads';
import { useAuth } from '@/src/context/AuthContext';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { hasLeadAccess } from '@/src/utils/permissions';
import { safeDialPhone } from '@/src/utils/sanitizeUrl';
import {
  AddFollowUpModal,
  CallLoggerModal,
  EmailModal,
  WhatsAppModal,
} from '@/src/components/ActionModals';
import {
  AccessRestricted,
  AvatarBadge,
  Card,
  LoadingState,
  PrimaryButton,
  SectionHeader,
  StatusBadge,
} from '@/src/components/UI';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer } from '@/src/types/crm';

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const canDelete = hasLeadAccess(user, 'canDeleteLeads');

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [counts, setCounts] = useState({ calls: 0, whatsapp: 0, emails: 0, notes: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const [modal, setModal] = useState<'call' | 'wa' | 'email' | 'followup' | 'note' | 'edit' | null>(null);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadAll = useCallback(async () => {
    if (!id || !user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setAccessDenied(false);
    try {
      const [custRes, histRes] = await Promise.all([
        getCustomerById(id, true),
        getCustomerCommunicationHistory(id).catch(() => null),
      ]);
      setCustomer(custRes?.customer || null);

      if (histRes) {
        const calls = histRes.calls || [];
        const whatsapp = histRes.whatsapp || [];
        const emails = histRes.emails || [];
        const notes = histRes.notes || [];
        setCounts({
          calls: calls.length,
          whatsapp: whatsapp.length,
          emails: emails.length,
          notes: notes.length,
        });

        if (Array.isArray(histRes.history) && histRes.history.length > 0) {
          setTimeline(histRes.history);
        } else {
          const merged = [
            ...calls.map((x: any) => ({
              id: `call-${x._id}`,
              kind: 'Call',
              title: `${x.callType || 'Call'} (${x.status})`,
              detail: x.remarks || `Duration: ${x.duration || '0s'}`,
              date: x.createdAt || x.date,
              icon: 'call',
              color: '#059669',
            })),
            ...whatsapp.map((x: any) => ({
              id: `wa-${x._id}`,
              kind: 'WhatsApp',
              title: 'WhatsApp Message',
              detail: x.message,
              date: x.createdAt,
              icon: 'logo-whatsapp',
              color: '#16a34a',
            })),
            ...emails.map((x: any) => ({
              id: `em-${x._id}`,
              kind: 'Email',
              title: x.subject || 'Email',
              detail: x.body || x.text || '',
              date: x.createdAt,
              icon: 'mail',
              color: '#2563eb',
            })),
            ...notes.map((x: any) => ({
              id: `nt-${x._id}`,
              kind: 'Note',
              title: x.noteShort || 'Agent Note',
              detail: x.noteFull,
              date: x.createdAt,
              icon: 'document-text',
              color: '#d97706',
            })),
          ].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
          setTimeline(merged);
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddNote = async () => {
    if (!customer || !noteText.trim()) return;
    setSavingNote(true);
    try {
      await createNote({
        customerId: customer._id,
        customerName: customer.name,
        customerPhone: customer.mobile || customer.phone || '',
        noteShort: noteText.trim().slice(0, 48),
        noteFull: noteText.trim(),
      });
      setNoteText('');
      setModal(null);
      loadAll();
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setAccessDenied(true);
      } else {
        showAlert('Error', extractApiError(err));
      }
    } finally {
      setSavingNote(false);
    }
  };

  const openEdit = () => {
    if (!customer) return;
    setEditName(customer.name || '');
    setEditPhone(customer.mobile || customer.phone || '');
    setEditEmail(customer.email || '');
    setEditCompany(customer.company || '');
    setEditCity(customer.city || '');
    setEditRemarks(customer.remarks || '');
    setModal('edit');
  };

  const handleSaveEdit = async () => {
    if (!customer || !editName.trim()) {
      showAlert('Required', 'Lead name is required.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateCustomer(customer._id, {
        name: editName.trim(),
        ...(editPhone.trim() ? { mobile: editPhone.trim(), phone: editPhone.trim() } : {}),
        email: editEmail.trim() || undefined,
        company: editCompany.trim(),
        city: editCity.trim(),
        remarks: editRemarks.trim(),
      });
      setModal(null);
      loadAll();
    } catch (err) {
      showAlert('Update Failed', extractApiError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCustomer = () => {
    if (!customer || !canDelete) return;
    showConfirm(
      'Delete Lead',
      `Permanently delete "${customer.name}"?`,
      async () => {
        try {
          await deleteCustomer(customer._id);
          router.back();
        } catch (err) {
          showAlert('Delete Failed', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  const handleAddToPipeline = async () => {
    if (!customer) return;
    try {
      const res = await createLead({ customerId: customer._id, status: 'new' });
      if (res?.lead?._id) {
        router.push(`/lead/${res.lead._id}`);
      } else {
        showAlert('Pipeline Updated', 'Lead synced in Leads Pipeline.');
      }
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  if (loading) return <LoadingState message="Loading Lead 360°..." />;
  if (accessDenied) {
    return (
      <AccessRestricted
        subtitle="You do not have permission to view this lead record."
        onBack={() => router.back()}
      />
    );
  }
  if (!customer) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.text, fontWeight: '700' }}>Lead not found</Text>
      </View>
    );
  }

  const phone = customer.mobile || customer.phone;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll();
          }}
          tintColor={theme.primary}
        />
      }
    >
      <Card style={styles.headerCard}>
        <View style={styles.headerRow}>
          <AvatarBadge name={customer.name} size={54} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: theme.text }]}>{customer.name}</Text>
            <Text style={{ color: theme.textSubtle, fontSize: 13 }}>{phone}</Text>
            {customer.company ? (
              <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                {customer.company} {customer.city ? `• ${customer.city}` : ''}
              </Text>
            ) : null}
          </View>
          <StatusBadge status={customer.status || 'active'} />
        </View>

        <View style={styles.actionsRow}>
          <QuickBtn
            icon="call"
            label="Call"
            color="#059669"
            onPress={() => {
              if (phone) safeDialPhone(phone);
              setModal('call');
            }}
          />
          <QuickBtn
            icon="logo-whatsapp"
            label="WhatsApp"
            color="#16a34a"
            onPress={() => setModal('wa')}
          />
          <QuickBtn
            icon="mail"
            label="Email"
            color="#2563eb"
            onPress={() => setModal('email')}
          />
          <QuickBtn
            icon="calendar"
            label="Follow-Up"
            color="#d97706"
            onPress={() => setModal('followup')}
          />
          <QuickBtn
            icon="create"
            label="Note"
            color="#7c3aed"
            onPress={() => setModal('note')}
          />
        </View>
      </Card>

      <Card style={{ marginTop: 12, gap: 8 }}>
        <InfoRow label="Email" value={customer.email || '—'} />
        <InfoRow label="Lead Source" value={customer.leadSource || 'Other'} />
        <InfoRow label="Assigned Owner" value={customer.assignedTelecaller || 'Unassigned'} />
        <InfoRow
          label="Engagement"
          value={`${counts.calls} Calls • ${counts.whatsapp} WA • ${counts.emails} Emails • ${counts.notes} Notes`}
        />
        {customer.remarks ? <InfoRow label="Remarks" value={customer.remarks} /> : null}
        <PrimaryButton
          title="Open / Sync in Lead Pipeline"
          icon="trending-up"
          variant="secondary"
          onPress={handleAddToPipeline}
          style={{ marginTop: 6 }}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PrimaryButton
            title="Edit Lead"
            icon="create-outline"
            variant="secondary"
            onPress={openEdit}
            style={{ flex: 1 }}
          />
          {canDelete ? (
            <PrimaryButton
              title="Delete"
              icon="trash-outline"
              variant="danger"
              onPress={handleDeleteCustomer}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </Card>

      <View style={{ marginTop: 16 }}>
        <SectionHeader title="Communication Timeline" />
        {timeline.length === 0 ? (
          <Card>
            <Text style={{ color: theme.textSubtle, fontSize: 13, textAlign: 'center', paddingVertical: 8 }}>
              No calls, messages, or notes logged for this lead yet.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {timeline.map((item, idx) => (
              <Card key={item.id || idx} style={styles.timelineCard}>
                <View style={[styles.tlIcon, { backgroundColor: `${item.color || theme.primary}18` }]}>
                  <Ionicons
                    name={item.icon || 'chatbubble-ellipses-outline'}
                    size={17}
                    color={item.color || theme.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13, flex: 1 }}>
                      {item.title || item.type || 'Activity'}
                    </Text>
                    {item.date ? (
                      <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                        {String(item.date).slice(0, 10)}
                      </Text>
                    ) : null}
                  </View>
                  {item.detail ? (
                    <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 3 }}>
                      {item.detail}
                    </Text>
                  ) : null}
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>

      <CallLoggerModal
        visible={modal === 'call'}
        onClose={() => setModal(null)}
        onLogged={loadAll}
        customerId={customer._id}
        customerName={customer.name}
        customerPhone={phone}
      />
      <WhatsAppModal
        visible={modal === 'wa'}
        onClose={() => setModal(null)}
        onSent={loadAll}
        customerId={customer._id}
        customerName={customer.name}
        customerPhone={phone}
      />
      <EmailModal
        visible={modal === 'email'}
        onClose={() => setModal(null)}
        onSent={loadAll}
        customerId={customer._id}
        customerName={customer.name}
        customerEmail={customer.email}
      />
      <AddFollowUpModal
        visible={modal === 'followup'}
        onClose={() => setModal(null)}
        onCreated={loadAll}
        customerId={customer._id}
        customerName={customer.name}
        customerPhone={phone}
      />

      <Modal visible={modal === 'note'} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.noteSheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
              Add Note • {customer.name}
            </Text>
            <TextInput
              value={noteText}
              onChangeText={setNoteText}
              placeholder="Write detailed call or meeting note..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[
                styles.noteInput,
                { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setModal(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Save Note"
                loading={savingNote}
                onPress={handleAddNote}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={modal === 'edit'} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.noteSheet, { backgroundColor: theme.surface, borderColor: theme.border, gap: 10 }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              Edit Lead • {customer.name}
            </Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Full Name *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="Mobile Number"
              placeholderTextColor={theme.textSubtle}
              keyboardType="phone-pad"
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={editEmail}
              onChangeText={setEditEmail}
              placeholder="Email"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={editCompany}
              onChangeText={setEditCompany}
              placeholder="Company"
              placeholderTextColor={theme.textSubtle}
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={editCity}
              onChangeText={setEditCity}
              placeholder="City"
              placeholderTextColor={theme.textSubtle}
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={editRemarks}
              onChangeText={setEditRemarks}
              placeholder="Remarks"
              placeholderTextColor={theme.textSubtle}
              style={[styles.editField, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setModal(null)} style={{ flex: 1 }} />
              <PrimaryButton title="Save Changes" loading={savingEdit} onPress={handleSaveEdit} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function QuickBtn({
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
    <Pressable onPress={onPress} style={styles.qBtn}>
      <View style={[styles.qIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { theme } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: theme.textSubtle, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 36 },
  headerCard: { gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 18, fontWeight: '800' },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  qBtn: { alignItems: 'center', gap: 5 },
  qIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  timelineCard: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tlIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,13,30,0.58)', justifyContent: 'flex-end' },
  noteSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 32,
  },
  noteInput: {
    height: 110,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  editField: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
});
