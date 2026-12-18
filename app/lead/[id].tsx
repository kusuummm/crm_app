import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import { getLeadEmails } from '@/src/api/communications';
import { deleteLead, getLeadById, updateLeadStatus } from '@/src/api/leads';
import { getUsers } from '@/src/api/workspace';
import { EmailModal } from '@/src/components/ActionModals';
import {
  AccessRestricted,
  Card,
  LoadingState,
  PrimaryButton,
  SectionHeader,
  StatusBadge,
} from '@/src/components/UI';
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from '@/src/constants/crm';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer, EmailLog, Lead, User } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { hasLeadAccess } from '@/src/utils/permissions';

export default function LeadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const canAssign = hasLeadAccess(user, 'canAssignLeads');
  const canDelete = hasLeadAccess(user, 'canDeleteLeads');

  const [lead, setLead] = useState<Lead | null>(null);
  const [agents, setAgents] = useState<User[]>([]);
  const [leadEmails, setLeadEmails] = useState<EmailLog[]>([]);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('new');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [remark, setRemark] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const load = useCallback(async () => {
    if (!id || !user) {
      setLoading(false);
      return;
    }
    setAccessDenied(false);
    try {
      const [res, usrRes, emailRes] = await Promise.all([
        getLeadById(id),
        canAssign ? getUsers({}, true).catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
        getLeadEmails(id).catch(() => ({ logs: [] })),
      ]);
      if (res?.lead) {
        setLead(res.lead);
        setSelectedStatus(res.lead.status);
        setSelectedAgentId(res.lead.telecallerId || '');
      }
      setAgents(usrRes?.users || []);
      setLeadEmails(emailRes?.logs || []);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setAccessDenied(true);
      }
    } finally {
      setLoading(false);
    }
  }, [id, canAssign, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdate = async () => {
    if (!lead) return;
    setSaving(true);
    try {
      await updateLeadStatus(lead._id, {
        status: selectedStatus,
        remark: remark.trim() || undefined,
        ...(canAssign ? { telecallerId: selectedAgentId || null } : {}),
      });
      setRemark('');
      await load();
      showAlert('Updated', 'Lead stage and assignment saved.');
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!lead) return;
    showConfirm(
      'Delete Lead',
      `Remove "${lead.customerName}" from Lead Pipeline?`,
      async () => {
        try {
          await deleteLead(lead._id);
          router.back();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  if (loading) return <LoadingState message="Loading lead details..." />;
  if (accessDenied) {
    return (
      <AccessRestricted
        subtitle="You can only view and manage leads assigned to your account."
        onBack={() => router.back()}
      />
    );
  }
  if (!lead) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.text }}>Lead not found</Text>
      </View>
    );
  }

  const customer =
    typeof lead.customerId === 'object' && lead.customerId !== null
      ? (lead.customerId as Customer)
      : null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
    >
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: theme.text, fontSize: 19, fontWeight: '800', flex: 1 }}>
            {lead.customerName}
          </Text>
          <StatusBadge status={lead.status} />
        </View>
        {customer ? (
          <Text style={{ color: theme.textSubtle, fontSize: 13 }}>
            {customer.mobile || customer.phone} {customer.company ? `• ${customer.company}` : ''}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {customer?._id ? (
            <PrimaryButton
              title="Lead 360°"
              icon="person-circle-outline"
              variant="secondary"
              onPress={() => router.push(`/customer/${customer._id}`)}
              style={{ flex: 1 }}
            />
          ) : null}
          {customer?.email ? (
            <PrimaryButton
              title="Send Email"
              icon="mail-outline"
              onPress={() => setShowEmailModal(true)}
              style={{ flex: 1 }}
            />
          ) : null}
          {canDelete ? (
            <PrimaryButton
              title="Delete Lead"
              icon="trash-outline"
              variant="danger"
              onPress={handleDelete}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </Card>

      <Card style={{ marginTop: 12, gap: 10 }}>
        <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>
          Pipeline Stage & Assignment
        </Text>
        <View style={styles.stageWrap}>
          {LEAD_STATUSES.map((st) => {
            const active = selectedStatus === st;
            return (
              <Pressable
                key={st}
                onPress={() => setSelectedStatus(st)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                  {LEAD_STATUS_LABELS[st] || st}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {canAssign && agents.length > 0 ? (
          <>
            <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700', marginTop: 4 }}>
              Assign Lead Owner
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Pressable
                onPress={() => setSelectedAgentId('')}
                style={[
                  styles.pill,
                  {
                    backgroundColor: !selectedAgentId ? theme.primary : theme.surfaceAlt,
                    borderColor: !selectedAgentId ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={{ color: !selectedAgentId ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                  Unassigned
                </Text>
              </Pressable>
              {agents.map((ag) => {
                const aid = ag._id || ag.id || '';
                const active = selectedAgentId === aid;
                return (
                  <Pressable
                    key={aid}
                    onPress={() => setSelectedAgentId(aid)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                      {ag.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        <TextInput
          value={remark}
          onChangeText={setRemark}
          placeholder="Add remark for this stage update..."
          placeholderTextColor={theme.textSubtle}
          multiline
          style={[
            styles.input,
            { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border },
          ]}
        />
        <PrimaryButton
          title="Save Update"
          icon="checkmark-circle"
          loading={saving}
          onPress={handleUpdate}
        />
      </Card>

      <View style={{ marginTop: 16 }}>
        <SectionHeader
          title={`Email Thread (${leadEmails.length})`}
          actionLabel={customer?.email ? 'Send Email' : undefined}
          onAction={customer?.email ? () => setShowEmailModal(true) : undefined}
        />
        {leadEmails.length === 0 ? (
          <Card>
            <Text style={{ color: theme.textSubtle, fontSize: 13, textAlign: 'center' }}>
              No emails exchanged for this lead yet.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 8 }}>
            {leadEmails.slice(0, 10).map((em) => (
              <Card key={em._id} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13, flex: 1 }} numberOfLines={1}>
                    {em.subject}
                  </Text>
                  <StatusBadge status={em.status || 'sent'} />
                </View>
                <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                  {em.direction === 'incoming' ? `From: ${em.from || em.email}` : `To: ${em.to || em.email}`} •{' '}
                  {em.createdAt ? new Date(em.createdAt).toLocaleString() : ''}
                </Text>
                {em.body || em.bodySnippet ? (
                  <Text style={{ color: theme.textMuted, fontSize: 12 }} numberOfLines={3}>
                    {em.body || em.bodySnippet}
                  </Text>
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </View>

      <View style={{ marginTop: 16 }}>
        <SectionHeader title="Stage History" />
        <View style={{ gap: 10 }}>
          {[...(lead.history || [])].reverse().map((h, i) => (
            <Card key={i} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <StatusBadge status={h.status} />
                <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                  {h.date ? new Date(h.date).toLocaleString() : ''}
                </Text>
              </View>
              {h.remark ? (
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{h.remark}</Text>
              ) : null}
            </Card>
          ))}
        </View>
      </View>

      <EmailModal
        visible={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        onSent={load}
        customerId={customer?._id}
        leadId={lead._id}
        customerName={customer?.name || lead.customerName}
        customerEmail={customer?.email}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 36 },
  stageWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  input: {
    height: 76,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
  },
});
