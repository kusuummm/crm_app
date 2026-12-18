import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { extractApiError } from '@/src/api/client';
import {
  deleteEod,
  getAllEods,
  getEodSummary,
  getMyEodHistory,
  getMyTodayEod,
  reviewEod,
  submitEod,
} from '@/src/api/workspace';
import {
  Card,
  FilterChips,
  LoadingState,
  PrimaryButton,
  SectionHeader,
  StatCard,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { EodReport } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';

export default function EodScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const supervisor = isManagerOrAbove(user);
  const admin = isAdminOrOwner(user);

  const [mode, setMode] = useState<'my' | 'team'>(() => (admin ? 'team' : 'my'));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const [callsMade, setCallsMade] = useState('0');
  const [callsConnected, setCallsConnected] = useState('0');
  const [talkTime, setTalkTime] = useState('0s');
  const [leadsGenerated, setLeadsGenerated] = useState('0');
  const [dealsClosed, setDealsClosed] = useState('0');
  const [followUpsDone, setFollowUpsDone] = useState('0');
  const [keyAchievements, setKeyAchievements] = useState('');
  const [challenges, setChallenges] = useState('');
  const [planForTomorrow, setPlanForTomorrow] = useState('');
  const [todayStatus, setTodayStatus] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [history, setHistory] = useState<EodReport[]>([]);
  const [teamEods, setTeamEods] = useState<EodReport[]>([]);
  const [summary, setSummary] = useState<{
    submissionRate: string;
    submittedCount: number;
    totalMembers: number;
    missingCount: number;
    callsMade: number;
    dealsClosed: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [todayRes, histRes] = await Promise.all([
        getMyTodayEod(today),
        getMyEodHistory({ limit: 14 }).catch(() => ({ eods: [] })),
      ]);

      const existing = todayRes?.existingEod || todayRes?.eod;
      const source = existing || todayRes?.autoMetrics || todayRes?.liveMetrics;
      if (source) {
        setCallsMade(String(source.callsMade ?? 0));
        setCallsConnected(String(source.callsConnected ?? 0));
        setTalkTime(String(source.talkTime || '0s'));
        setLeadsGenerated(String(source.leadsGenerated ?? 0));
        setDealsClosed(String(source.dealsClosed ?? 0));
        setFollowUpsDone(String(source.followUpsDone ?? 0));
      }
      if (existing) {
        setKeyAchievements(existing.keyAchievements || '');
        setChallenges(existing.challenges || '');
        setPlanForTomorrow(existing.planForTomorrow || '');
        setTodayStatus(existing.status);
      } else {
        setTodayStatus(null);
      }
      setHistory(histRes?.eods || []);

      if (supervisor) {
        const [allRes, sumRes] = await Promise.all([
          getAllEods({ limit: 30 }).catch(() => ({ eods: [] })),
          getEodSummary(today).catch(() => null),
        ]);
        setTeamEods(allRes?.eods || []);
        if (sumRes?.success) {
          setSummary({
            submissionRate: sumRes.submissionRate || '0%',
            submittedCount: sumRes.submittedCount || 0,
            totalMembers: sumRes.totalMembers || 0,
            missingCount: sumRes.missingCount || 0,
            callsMade: sumRes.totals?.callsMade || 0,
            dealsClosed: sumRes.totals?.dealsClosed || 0,
          });
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, supervisor, today]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isSheetEmpty = () => {
    const hasNumericActivity =
      (Number(callsMade) || 0) > 0 ||
      (Number(callsConnected) || 0) > 0 ||
      (Number(leadsGenerated) || 0) > 0 ||
      (Number(dealsClosed) || 0) > 0 ||
      (Number(followUpsDone) || 0) > 0;

    const normalizedTalk = talkTime.trim().toLowerCase();
    const hasTalkTime =
      normalizedTalk !== '' &&
      normalizedTalk !== '0' &&
      normalizedTalk !== '0s' &&
      normalizedTalk !== '0m' &&
      normalizedTalk !== '0m 0s';

    const hasNotes =
      keyAchievements.trim().length > 0 ||
      challenges.trim().length > 0 ||
      planForTomorrow.trim().length > 0;

    return !hasNumericActivity && !hasTalkTime && !hasNotes;
  };

  const emptyNow = isSheetEmpty();

  const handleDeleteEod = (eod: EodReport) => {
    if (!eod._id) return;
    showConfirm(
      'Delete EOD Report',
      `Delete EOD report for ${eod.userName || 'user'} (${eod.date})?`,
      async () => {
        try {
          await deleteEod(eod._id!);
          loadData();
        } catch (err) {
          showAlert('Delete Failed', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  const handleSubmit = async () => {
    setValidationError(null);
    if (isSheetEmpty()) {
      const msg =
        'Empty EOD sheet cannot be submitted. Enter at least one activity metric or fill in your achievements, challenges, or plan for tomorrow.';
      setValidationError(msg);
      showAlert('Cannot Submit Empty EOD', msg);
      return;
    }

    setSaving(true);
    try {
      const res = await submitEod({
        date: today,
        callsMade: Number(callsMade) || 0,
        callsConnected: Number(callsConnected) || 0,
        talkTime: talkTime.trim() || '0s',
        leadsGenerated: Number(leadsGenerated) || 0,
        dealsClosed: Number(dealsClosed) || 0,
        followUpsDone: Number(followUpsDone) || 0,
        keyAchievements: keyAchievements.trim(),
        challenges: challenges.trim(),
        planForTomorrow: planForTomorrow.trim(),
        status: 'submitted',
      });
      setTodayStatus(res.eod?.status || 'submitted');
      showAlert('EOD Saved', res.message || 'Your End of Day sheet has been submitted.');
      loadData();
    } catch (err) {
      const msg = extractApiError(err);
      setValidationError(msg);
      showAlert('Submit Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReviewed = async (eod: EodReport) => {
    if (!eod._id) return;
    try {
      await reviewEod(eod._id, {
        status: 'reviewed',
        adminFeedback: 'Reviewed via Smart CRM Mobile',
      });
      loadData();
    } catch (err) {
      showAlert('Review Error', extractApiError(err));
    }
  };

  if (loading) return <LoadingState message="Loading EOD Sheet..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
          tintColor={theme.primary}
        />
      }
    >
      {supervisor ? (
        <View style={{ marginBottom: 12 }}>
          <FilterChips
            options={[
              { value: 'my', label: 'My EOD Sheet' },
              { value: 'team', label: `Team EODs (${teamEods.length})` },
            ]}
            selected={mode}
            onSelect={(v) => setMode(v as 'my' | 'team')}
          />
        </View>
      ) : null}

      {mode === 'my' ? (
        <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                Daily Sheet • {today}
              </Text>
              {todayStatus ? <StatusBadge status={todayStatus} /> : null}
            </View>

            <View style={styles.metricGrid}>
              <NumField label="Calls Made" value={callsMade} onChange={setCallsMade} />
              <NumField label="Connected" value={callsConnected} onChange={setCallsConnected} />
              <NumField label="Talk Time" value={talkTime} onChange={setTalkTime} numeric={false} />
              <NumField label="Leads Added" value={leadsGenerated} onChange={setLeadsGenerated} />
              <NumField label="Deals Closed" value={dealsClosed} onChange={setDealsClosed} />
              <NumField label="Follow-Ups" value={followUpsDone} onChange={setFollowUpsDone} />
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>Key Achievements</Text>
            <TextInput
              value={keyAchievements}
              onChangeText={setKeyAchievements}
              placeholder="Closed deals, key demos completed..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.textArea, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>Challenges / Blockers</Text>
            <TextInput
              value={challenges}
              onChangeText={setChallenges}
              placeholder="Any blockers faced today..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.textArea, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <Text style={[styles.label, { color: theme.textMuted }]}>Plan for Tomorrow</Text>
            <TextInput
              value={planForTomorrow}
              onChangeText={setPlanForTomorrow}
              placeholder="Top priorities for next day..."
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.textArea, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            {emptyNow ? (
              <Text
                style={{
                  color: '#b45309',
                  backgroundColor: '#fffbeb',
                  borderColor: '#fde68a',
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 10,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                Empty EOD sheet cannot be submitted. Enter at least one activity metric or note before submitting.
              </Text>
            ) : null}

            {validationError ? (
              <Text
                style={{
                  color: '#be123c',
                  backgroundColor: '#fff1f2',
                  borderColor: '#fecdd3',
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 10,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {validationError}
              </Text>
            ) : null}

            <PrimaryButton
              title={todayStatus ? 'Update Today’s EOD' : 'Submit Today’s EOD'}
              icon="checkmark-circle"
              loading={saving}
              disabled={emptyNow}
              onPress={handleSubmit}
              style={{ marginTop: 6 }}
            />
          </Card>

          <View style={{ marginTop: 18 }}>
            <SectionHeader title="My Recent EOD History" />
            <View style={{ gap: 10 }}>
              {history.map((item) => (
                <Card key={item._id || item.date} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: theme.text, fontWeight: '700' }}>{item.date}</Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                    {item.callsMade} calls ({item.callsConnected} connected) • {item.leadsGenerated} leads • {item.dealsClosed} deals
                  </Text>
                  {item.adminFeedback ? (
                    <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>
                      Feedback: {item.adminFeedback}
                    </Text>
                  ) : null}
                </Card>
              ))}
            </View>
          </View>
        </>
      ) : (
        <View style={{ gap: 10 }}>
          {summary ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <StatCard
                label="Submission Rate"
                value={summary.submissionRate}
                icon="checkmark-done"
                accent="#2563eb"
                subtitle={`${summary.submittedCount}/${summary.totalMembers} today`}
              />
              <StatCard
                label="Missing EODs"
                value={summary.missingCount}
                icon="alert-circle"
                accent="#e11d48"
                subtitle={`${summary.callsMade} team calls`}
              />
            </View>
          ) : null}
          {teamEods.map((eod) => (
            <Card key={eod._id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                    {eod.userName}
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 12 }}>{eod.date}</Text>
                </View>
                <StatusBadge status={eod.status} />
              </View>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                Calls: {eod.callsMade} ({eod.callsConnected} conn) • Talk: {eod.talkTime} • Leads: {eod.leadsGenerated} • Closed: {eod.dealsClosed}
              </Text>
              {eod.keyAchievements ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  Highlights: {eod.keyAchievements}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {eod.status !== 'reviewed' ? (
                  <Pressable
                    onPress={() => handleMarkReviewed(eod)}
                    style={[styles.reviewBtn, { backgroundColor: theme.primaryLight }]}
                  >
                    <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>
                      Mark Reviewed
                    </Text>
                  </Pressable>
                ) : null}
                {admin ? (
                  <Pressable
                    onPress={() => handleDeleteEod(eod)}
                    style={[styles.reviewBtn, { backgroundColor: '#fff1f2' }]}
                  >
                    <Text style={{ color: '#be123c', fontWeight: '700', fontSize: 12 }}>
                      Delete
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function NumField({
  label,
  value,
  onChange,
  numeric = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.metricCell}>
      <Text style={{ color: theme.textSubtle, fontSize: 11, fontWeight: '700' }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'number-pad' : 'default'}
        style={[
          styles.metricInput,
          { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricCell: { width: '31.5%', gap: 4 },
  metricInput: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '700',
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  textArea: {
    height: 70,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    textAlignVertical: 'top',
    fontSize: 13,
  },
  reviewBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
});
