import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import {
  getAuditLogs,
  getSystemOverview,
  getWorkspaceSettings,
  saveWorkspaceSettings,
  seedDemoData,
} from '@/src/api/operations';
import { AccessRestricted, Card, FilterChips, LoadingState, PrimaryButton, SectionHeader, StatCard } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { AuditActivity } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';

export default function AdminSystemScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isAdminOrOwner(user);
  const [tab, setTab] = useState<'overview' | 'audit'>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [integrations, setIntegrations] = useState<any>(null);
  const [fullSettings, setFullSettings] = useState<Record<string, any>>({});
  const [activities, setActivities] = useState<AuditActivity[]>([]);
  const [callRecording, setCallRecording] = useState(true);
  const [autoFollowUpEmail, setAutoFollowUpEmail] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [ovRes, auRes, setRes] = await Promise.all([
        getSystemOverview().catch(() => null),
        getAuditLogs(40).catch(() => ({ activities: [] })),
        getWorkspaceSettings().catch(() => ({ settings: {} })),
      ]);
      const rawOv = ovRes?.overview || ovRes;
      setOverview(rawOv?.metrics || ovRes?.counts || ovRes?.stats || rawOv);
      setIntegrations(rawOv?.integrations || null);
      setActivities(auRes?.activities || []);
      const settingsObj = (setRes?.settings || {}) as Record<string, any>;
      setFullSettings(settingsObj);
      if (settingsObj.callRecording !== undefined) {
        const cr = settingsObj.callRecording;
        setCallRecording(typeof cr === 'object' && cr !== null ? Boolean(cr.enabled ?? true) : Boolean(cr));
      }
      if (settingsObj.notifications?.email !== undefined) {
        setAutoFollowUpEmail(Boolean(settingsObj.notifications.email));
      } else if (settingsObj.autoFollowUpEmail !== undefined) {
        setAutoFollowUpEmail(Boolean(settingsObj.autoFollowUpEmail));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleSetting = async (key: 'callRecording' | 'autoFollowUpEmail', val: boolean) => {
    if (!allowed) return;
    const prevCr = callRecording;
    const prevAuto = autoFollowUpEmail;
    if (key === 'callRecording') setCallRecording(val);
    else setAutoFollowUpEmail(val);

    const existingCr =
      typeof fullSettings.callRecording === 'object' && fullSettings.callRecording !== null
        ? fullSettings.callRecording
        : { enabled: prevCr, consentBeep: true, noiseSuppression: true, waveformVisuals: true };
    const existingNotif =
      typeof fullSettings.notifications === 'object' && fullSettings.notifications !== null
        ? fullSettings.notifications
        : {};

    const nextPayload = {
      ...fullSettings,
      callRecording: {
        ...existingCr,
        enabled: key === 'callRecording' ? val : prevCr,
      },
      notifications: {
        ...existingNotif,
        email: key === 'autoFollowUpEmail' ? val : prevAuto,
      },
    };
    try {
      await saveWorkspaceSettings(nextPayload);
      setFullSettings(nextPayload);
    } catch (err) {
      if (key === 'callRecording') setCallRecording(prevCr);
      else setAutoFollowUpEmail(prevAuto);
      showAlert('Save Error', extractApiError(err));
    }
  };

  const handleSeed = () => {
    if (!allowed) return;
    showConfirm(
      'Populate Starter Data',
      'Insert starter sample clients, leads, and applications?',
      async () => {
        try {
          const res = await seedDemoData();
          showAlert('Success', res.message || 'Starter data populated.');
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Populate'
    );
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="System diagnostics, audit logs, and workspace controls are restricted to Admins and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  if (loading) return <LoadingState message="Loading diagnostics & audit logs..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      }
    >
      <FilterChips
        options={[
          { value: 'overview', label: 'System Diagnostics' },
          { value: 'audit', label: `Audit Logs (${activities.length})` },
        ]}
        selected={tab}
        onSelect={(v) => setTab(v as any)}
      />

      {tab === 'overview' ? (
        <View style={{ marginTop: 12, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard
              label="Total Users"
              value={overview?.totalUsers ?? overview?.users ?? 0}
              icon="people"
              accent="#2563eb"
            />
            <StatCard
              label="Total Leads"
              value={Math.max(
                overview?.totalCustomers ?? overview?.customers ?? 0,
                overview?.totalLeads ?? overview?.leads ?? 0
              )}
              icon="briefcase"
              accent="#059669"
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard
              label="Pipeline Leads"
              value={overview?.totalLeads ?? overview?.leads ?? 0}
              icon="trending-up"
              accent="#7c3aed"
            />
            <StatCard
              label="Calls Logged"
              value={overview?.totalCalls ?? overview?.calls ?? 0}
              icon="call"
              accent="#d97706"
            />
          </View>

          <SectionHeader title="Workspace Preferences" />
          <Card style={{ gap: 14 }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>Call Recording Sync</Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  Persist call recording metadata on team calls
                </Text>
              </View>
              <Switch
                value={callRecording}
                onValueChange={(v) => handleToggleSetting('callRecording', v)}
              />
            </View>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>Auto Follow-Up Emails</Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  Send confirmation emails on scheduled follow-ups
                </Text>
              </View>
              <Switch
                value={autoFollowUpEmail}
                onValueChange={(v) => handleToggleSetting('autoFollowUpEmail', v)}
              />
            </View>
          </Card>

          <PrimaryButton
            title="Populate Starter CRM Data"
            icon="server-outline"
            variant="secondary"
            onPress={handleSeed}
          />
          {integrations ? (
            <Card style={{ gap: 6 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                Server Integration Status
              </Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                Database: {integrations.database?.status || 'unknown'} ({integrations.database?.name || 'smart-crm'})
              </Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                WhatsApp: {integrations.whatsapp?.status || 'unknown'} • SMTP: {integrations.smtp?.host || 'configured'}
              </Text>
            </Card>
          ) : null}
        </View>
      ) : (
        <View style={{ marginTop: 12, gap: 8 }}>
          {activities.length === 0 ? (
            <Card><Text style={{ color: theme.textSubtle }}>No audit activity records found.</Text></Card>
          ) : (
            activities.map((act) => (
              <Card key={act.id} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800' }}>
                    {act.type?.toUpperCase()} • {act.actor}
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    {act.time ? new Date(act.time).toLocaleString() : ''}
                  </Text>
                </View>
                {act.customer ? (
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>{act.customer}</Text>
                ) : null}
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{act.details}</Text>
              </Card>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
