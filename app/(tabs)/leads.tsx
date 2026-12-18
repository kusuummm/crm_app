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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { bulkImportLeads, getLeads, updateLeadStatus } from '@/src/api/leads';
import { AddCustomerModal } from '@/src/components/ActionModals';
import {
  AvatarBadge,
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  PrimaryButton,
  SearchBar,
  StatusBadge,
} from '@/src/components/UI';
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from '@/src/constants/crm';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer, Lead } from '@/src/types/crm';
import { showAlert } from '@/src/utils/notify';
import { hasLeadAccess } from '@/src/utils/permissions';

const STAGE_FILTERS = [
  { value: '', label: 'All Stages' },
  ...LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS_LABELS[s] || s })),
];

export default function LeadsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const canBulkImport = hasLeadAccess(user, 'canBulkImportLeads');

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [nextStatus, setNextStatus] = useState('contacted');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState('Rajesh Kumar,9876543210,rajesh@example.com,Acme Corp,Delhi');
  const [importStrategy, setImportStrategy] = useState<'round-robin' | 'unassigned'>('round-robin');
  const [importing, setImporting] = useState(false);
  const [showAddLead, setShowAddLead] = useState(false);

  const loadLeads = useCallback(
    async (force = false, targetPage = 1) => {
      if (!user) {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        return;
      }
      if (targetPage > 1) setLoadingMore(true);
      try {
        const res = await getLeads(
          {
            search: search.trim() || undefined,
            status: statusFilter || undefined,
            page: targetPage,
            limit: 50,
          },
          force
        ).catch(() => null);
        const incoming = res?.leads || [];
        setPage(targetPage);
        setLeads((prev) => {
          if (targetPage === 1) return incoming;
          const seen = new Set(prev.map((x) => x._id));
          return [...prev, ...incoming.filter((x) => !seen.has(x._id))];
        });
        setTotal(res?.total || 0);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [user, search, statusFilter]
  );

  useEffect(() => {
    const t = setTimeout(() => loadLeads(false), 220);
    return () => clearTimeout(t);
  }, [loadLeads]);

  const openStageEditor = (lead: Lead) => {
    setEditingLead(lead);
    setNextStatus(lead.status || 'new');
    setRemark('');
  };

  const saveStage = async () => {
    if (!editingLead) return;
    setSaving(true);
    try {
      await updateLeadStatus(editingLead._id, {
        status: nextStatus,
        remark: remark.trim() || undefined,
      });
      setEditingLead(null);
      loadLeads(true);
    } catch (err) {
      showAlert('Update Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async () => {
    if (!canBulkImport) return;
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      showAlert('Required', 'Paste at least one CSV row (Name, Mobile, Email, Company, City).');
      return;
    }
    const rows = lines.map((line) => {
      const [name = '', mobile = '', email = '', company = '', city = ''] = line
        .split(',')
        .map((c) => c.trim());
      return { name, mobile, email, company, city };
    });
    setImporting(true);
    try {
      const res = await bulkImportLeads({
        rows,
        assignmentStrategy: importStrategy,
        skipDuplicates: true,
      });
      setShowImport(false);
      loadLeads(true);
      showAlert(
        'Import Complete',
        `Imported: ${res.imported ?? 0}\nDuplicates Skipped: ${res.duplicatesSkipped ?? 0}\nInvalid: ${res.invalidCount ?? 0}`
      );
    } catch (err) {
      showAlert('Import Failed', extractApiError(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.topControls}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search pipeline leads..."
        />
        <FilterChips
          options={STAGE_FILTERS}
          selected={statusFilter}
          onSelect={setStatusFilter}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[styles.countText, { color: theme.textSubtle }]}>
            {leads.length} of {total} leads
          </Text>
          {canBulkImport ? (
            <Pressable onPress={() => setShowImport(true)}>
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                + Bulk CSV Import
              </Text>
            </Pressable>
          ) : null}
          <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
        <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>

      {loading ? (
        <LoadingState message="Loading pipeline..." />
      ) : (
        <FlatList
          data={leads}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadLeads(true);
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="trending-up-outline"
              title="No leads in this stage"
              subtitle="Add a lead from the Leads tab or tap + to start tracking them in the pipeline."
              actionTitle="Add Lead"
              onAction={() => setShowAddLead(true)}
            />
          }
          ListFooterComponent={
            leads.length > 0 && leads.length < total ? (
              <PrimaryButton
                title={`Load More (${leads.length}/${total})`}
                variant="secondary"
                loading={loadingMore}
                onPress={() => loadLeads(true, page + 1)}
                style={{ marginTop: 8, marginBottom: 16 }}
              />
            ) : undefined
          }
          renderItem={({ item }) => {
            const customer =
              typeof item.customerId === 'object' && item.customerId !== null
                ? (item.customerId as Customer)
                : null;
            const lastEntry = item.history?.[item.history.length - 1];
            return (
              <Card
                onPress={() => router.push(`/lead/${item._id}`)}
                style={{ marginBottom: 10 }}
              >
                <View style={styles.row}>
                  <AvatarBadge name={item.customerName} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                      {item.customerName}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={1}>
                      {customer?.mobile || 'No phone'}
                      {customer?.company ? ` • ${customer.company}` : ''}
                    </Text>
                    <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
                  <StatusBadge status={item.status} />
                  <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>

                {lastEntry?.remark ? (
                  <Text style={[styles.remark, { color: theme.textMuted }]} numberOfLines={2}>
                    “{lastEntry.remark}”
                  </Text>
                ) : null}

                <View style={[styles.footer, { borderTopColor: theme.border }]}>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    {item.history?.length || 0} history updates
                  </Text>
                  <Pressable
                    onPress={() => openStageEditor(item)}
                    style={[styles.stageBtn, { backgroundColor: theme.primaryLight }]}
                  >
                    <Ionicons name="swap-horizontal" size={14} color={theme.primary} />
                    <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                      Move Stage
                    </Text>
                  </Pressable>
                  <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
              </Card>
            );
          }}
        />
      )}

      <Modal
        visible={!!editingLead}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingLead(null)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.sheetTitle, { color: theme.text }]} numberOfLines={1}>
                Update Stage • {editingLead?.customerName}
              </Text>
              <Pressable onPress={() => setEditingLead(null)}>
                <Ionicons name="close" size={22} color={theme.textMuted} />
              </Pressable>
              <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
              <View style={styles.stageWrap}>
                {LEAD_STATUSES.map((st) => {
                  const active = nextStatus === st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => setNextStatus(st)}
                      style={[
                        styles.stagePill,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#ffffff' : theme.textMuted,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        {LEAD_STATUS_LABELS[st] || st}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>

              <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                Update Remark
              </Text>
              <TextInput
                value={remark}
                onChangeText={setRemark}
                placeholder="Notes for pipeline history..."
                placeholderTextColor={theme.textSubtle}
                multiline
                style={[
                  styles.remarkInput,
                  { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              />

              <PrimaryButton
                title="Save Pipeline Stage"
                icon="checkmark-circle"
                loading={saving}
                onPress={saveStage}
              />
            </ScrollView>
            <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
          <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
      </Modal>

      <Modal visible={showImport} transparent animationType="slide" onRequestClose={() => setShowImport(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Bulk Import Leads (CSV)</Text>
              <Pressable onPress={() => setShowImport(false)}>
                <Ionicons name="close" size={22} color={theme.textMuted} />
              </Pressable>
              <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 10 }}>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                Format per line: Name, Mobile, Email, Company, City
              </Text>
              <TextInput
                value={csvText}
                onChangeText={setCsvText}
                multiline
                style={[
                  styles.remarkInput,
                  { height: 120, color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              />
              <FilterChips
                options={[
                  { value: 'round-robin', label: 'Round-Robin Assign' },
                  { value: 'unassigned', label: 'Leave Unassigned' },
                ]}
                selected={importStrategy}
                onSelect={(v) => setImportStrategy(v as any)}
              />
              <PrimaryButton
                title="Import Leads"
                icon="cloud-upload-outline"
                loading={importing}
                onPress={handleBulkImport}
              />
            </ScrollView>
            <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
          <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
      </Modal>
      <Pressable
        onPress={() => setShowAddLead(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAddLead}
        onClose={() => setShowAddLead(false)}
        onCreated={() => loadLeads(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 8,
  },
  countText: { fontSize: 12, fontWeight: '600' },
  listContent: { paddingHorizontal: 16, paddingBottom: 90 },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 15, fontWeight: '700' },
  remark: { fontSize: 12, marginTop: 8, fontStyle: 'italic' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  stageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,13,30,0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '80%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', flex: 1, marginRight: 10 },
  stageWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stagePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  remarkInput: {
    height: 84,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
  },
});
