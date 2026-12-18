import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getCalls } from '@/src/api/calls';
import { getLeads } from '@/src/api/leads';
import {
  getCallersProgressReport,
  getDailyFollowUpReport,
  getLeadConversionReport,
  getMonthlyReport,
  getTelecallerPerformanceReport,
} from '@/src/api/operations';
import { Card, FilterChips, LoadingState, SectionHeader, StatCard, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';

export default function ReportsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const supervisor = isManagerOrAbove(user);
  const admin = isAdminOrOwner(user);

  const [tab, setTab] = useState<'overview' | 'conversion' | 'followups' | 'team'>('overview');
  const [period, setPeriod] = useState<'today' | '7d' | '30d'>('7d');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [callStats, setCallStats] = useState({ total: 0, connected: 0, missed: 0, busy: 0 });
  const [conversionRows, setConversionRows] = useState<any[]>([]);
  const [conversionMeta, setConversionMeta] = useState<{ total: number; converted: number; conversionRate: string } | null>(null);
  const [dailyRows, setDailyRows] = useState<any[]>([]);
  const [teamRows, setTeamRows] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const today = new Date().toISOString().split('T')[0];
      const [callsRes, convRes, dailyRes] = await Promise.all([
        getCalls(
          { limit: 200, ...(supervisor ? {} : { myCalls: 'true' }) },
          true
        ).catch(() => ({ calls: [] })),
        admin
          ? getLeads({ limit: 200 }, true)
              .then((lr) => {
                const list = lr?.leads || [];
                const counts: Record<string, number> = {};
                list.forEach((l) => {
                  const st = l.status || 'new';
                  counts[st] = (counts[st] || 0) + 1;
                });
                const total = lr?.total || list.length;
                const converted = counts.converted || 0;
                const rate = total > 0 ? `${((converted / total) * 100).toFixed(1)}%` : '0%';
                return {
                  total,
                  converted,
                  conversionRate: rate,
                  breakdown: Object.entries(counts).map(([status, count]) => ({ status, count })),
                };
              })
              .catch(() => ({ breakdown: [] }))
          : getLeadConversionReport().catch(() => ({ breakdown: [], rows: [] })),
        getDailyFollowUpReport(today).catch(() => ({ rows: [] })),
      ]);

      const allCalls = callsRes?.calls || [];
      setCallStats({
        total: allCalls.length,
        connected: allCalls.filter((c) => c.status === 'connected').length,
        missed: allCalls.filter((c) => c.status === 'missed').length,
        busy: allCalls.filter((c) => c.status === 'busy' || c.status === 'not-answered').length,
      });
      setConversionRows(convRes?.breakdown || (convRes as any)?.rows || []);
      if (convRes && 'conversionRate' in convRes && convRes.conversionRate !== undefined) {
        setConversionMeta({
          total: Number((convRes as any).total ?? 0),
          converted: Number((convRes as any).converted ?? 0),
          conversionRate: String((convRes as any).conversionRate || '0%'),
        });
      } else {
        setConversionMeta(null);
      }
      setDailyRows(dailyRes?.rows || []);

      if (admin) {
        const prog = await getCallersProgressReport(period).catch(() => null);
        setTeamRows(prog?.callers || []);
      } else if (supervisor) {
        const perf = await getTelecallerPerformanceReport().catch(() => ({ rows: [] }));
        setTeamRows(perf?.rows || []);
      } else {
        const now = new Date();
        const monthly = await getMonthlyReport(now.getFullYear(), now.getMonth() + 1).catch(() => ({ rows: [] }));
        setTeamRows(monthly?.rows || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, admin, supervisor, period]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState message="Generating reports..." />;

  const connectRate =
    callStats.total > 0 ? `${Math.round((callStats.connected / callStats.total) * 100)}%` : '0%';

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
          { value: 'overview', label: 'Call Insights' },
          { value: 'conversion', label: 'Lead Conversion' },
          { value: 'followups', label: 'Daily Follow-Ups' },
          { value: 'team', label: supervisor ? 'Caller Progress' : 'Monthly Summary' },
        ]}
        selected={tab}
        onSelect={(v) => setTab(v as any)}
      />

      {tab === 'overview' ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard label="Total Calls" value={callStats.total} icon="call" accent="#2563eb" />
            <StatCard label="Connected" value={callStats.connected} icon="checkmark-circle" accent="#059669" subtitle={connectRate} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard label="Missed Calls" value={callStats.missed} icon="close-circle" accent="#e11d48" />
            <StatCard label="Busy / No Ans" value={callStats.busy} icon="time" accent="#d97706" />
          </View>
        </View>
      ) : null}

      {tab === 'conversion' ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <SectionHeader title="Pipeline Stage Breakdown" />
          {conversionMeta ? (
            <Card style={styles.rowCard}>
              <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '700' }}>
                Converted {conversionMeta.converted} / {conversionMeta.total} Leads
              </Text>
              <Text style={{ color: '#059669', fontSize: 16, fontWeight: '800' }}>
                {conversionMeta.conversionRate}
              </Text>
            </Card>
          ) : null}
          {conversionRows.length === 0 ? (
            <Card><Text style={{ color: theme.textSubtle }}>No conversion rows available.</Text></Card>
          ) : (
            conversionRows.map((row, idx) => (
              <Card key={idx} style={styles.rowCard}>
                <StatusBadge status={row.status || row._id || 'new'} />
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }}>
                  {row.count ?? row.total ?? 0}
                </Text>
              </Card>
            ))
          )}
        </View>
      ) : null}

      {tab === 'followups' ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <SectionHeader title={`Today's Follow-Up Report (${dailyRows.length})`} />
          {dailyRows.length === 0 ? (
            <Card><Text style={{ color: theme.textSubtle }}>No follow-ups recorded for today.</Text></Card>
          ) : (
            dailyRows.map((row, idx) => (
              <Card key={row._id || idx} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: theme.text, fontWeight: '700' }}>{row.customerName}</Text>
                  <StatusBadge status={row.status} />
                </View>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  {row.date} at {row.time} {row.createdByName ? `• By ${row.createdByName}` : ''}
                </Text>
                {row.remarks ? <Text style={{ color: theme.textMuted, fontSize: 12 }}>{row.remarks}</Text> : null}
              </Card>
            ))
          )}
        </View>
      ) : null}

      {tab === 'team' ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          {admin ? (
            <FilterChips
              options={[
                { value: 'today', label: 'Today' },
                { value: '7d', label: 'Last 7 Days' },
                { value: '30d', label: 'Last 30 Days' },
              ]}
              selected={period}
              onSelect={(v) => setPeriod(v as any)}
            />
          ) : null}
          {teamRows.length === 0 ? (
            <Card><Text style={{ color: theme.textSubtle }}>No performance rows available.</Text></Card>
          ) : (
            teamRows.map((row, idx) => (
              <Card key={row._id || row.id || idx} style={{ gap: 4 }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                  {row.name || row.telecallerName || row.customerName || `Entry #${idx + 1}`}
                </Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  {row.totalCalls !== undefined
                    ? `Calls: ${row.totalCalls} • Connected: ${row.connectedCalls ?? 0} • Leads: ${row.leadsUpdated ?? 0}`
                    : row.callsMade !== undefined || row.customersHandled !== undefined
                    ? `Calls: ${row.callsMade ?? 0} • Leads: ${row.customersHandled ?? 0} • Converted: ${row.leadsConverted ?? 0} • Follow-Ups: ${row.followUpsCompleted ?? 0}`
                    : `${row.date || ''} • ${row.status || ''} • ${row.remarks || ''}`}
                </Text>
              </Card>
            ))
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  rowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
