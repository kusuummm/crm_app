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
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import { getCustomers } from '@/src/api/customers';
import {
  createApplication,
  getApplications,
  getApplicationStats,
  updateApplicationPayment,
  updateApplicationStatus,
} from '@/src/api/workspace';
import {
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  PrimaryButton,
  SearchBar,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { ApplicationItem, Customer } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';

const APP_FILTERS = [
  { value: '', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'pending_documents', label: 'Pending Docs' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const APP_TYPES = [
  'membership',
  'cooperative_loan',
  'fixed_deposit',
  'recurring_deposit',
  'society_registration',
  'certificate_issue',
  'general_service',
];

export default function ApplicationsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const admin = isAdminOrOwner(user);

  const [apps, setApps] = useState<ApplicationItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedCustId, setSelectedCustId] = useState('');
  const [appType, setAppType] = useState('membership');
  const [amount, setAmount] = useState('1500');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [appsRes, statsRes, custRes] = await Promise.all([
        getApplications({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          limit: 40,
        }),
        getApplicationStats().catch(() => ({ stats: {} })),
        getCustomers({ limit: 30 }, true).catch(() => ({ customers: [] })),
      ]);
      setApps(appsRes?.applications || []);
      setStats(statsRes?.stats || {});
      const custs = custRes?.customers || [];
      setCustomers(custs);
      if (custs.length > 0 && !selectedCustId) setSelectedCustId(custs[0]._id);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, search, statusFilter, selectedCustId]);

  useEffect(() => {
    const t = setTimeout(load, 220);
    return () => clearTimeout(t);
  }, [load]);

  const handleStatusAction = (app: ApplicationItem, nextStatus: string) => {
    if (!admin) return;
    showConfirm(
      'Update Application',
      `Mark ${app.applicationNumber} as "${nextStatus.replace(/_/g, ' ')}"?`,
      async () => {
        try {
          await updateApplicationStatus(app._id, { status: nextStatus });
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Confirm'
    );
  };

  const handleTogglePayment = async (app: ApplicationItem) => {
    if (!admin) return;
    const nextPay = app.paymentStatus === 'completed' ? 'pending' : 'completed';
    try {
      await updateApplicationPayment(app._id, { paymentStatus: nextPay });
      load();
    } catch (err) {
      showAlert('Payment Update Failed', extractApiError(err));
    }
  };

  const handleCreate = async () => {
    if (!selectedCustId) {
      showAlert('Lead Required', 'Select a lead.');
      return;
    }
    setSaving(true);
    try {
      await createApplication({
        customerId: selectedCustId,
        applicationType: appType,
        paymentAmount: Number(amount) || 0,
        remarks: remarks.trim() || undefined,
      });
      setShowCreate(false);
      setRemarks('');
      load();
    } catch (err) {
      showAlert('Create Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search app #, lead name or phone..."
        />
        <FilterChips options={APP_FILTERS} selected={statusFilter} onSelect={setStatusFilter} />
        <Text style={{ color: theme.textSubtle, fontSize: 12, fontWeight: '600' }}>
          Total: {stats.totalApplications ?? apps.length} • Approved: {stats.approvedApplications ?? 0} • Pending Pay: {stats.paymentPending ?? 0}
        </Text>
      </View>

      {loading ? (
        <LoadingState message="Loading applications..." />
      ) : (
        <FlatList
          data={apps}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="folder-open-outline"
              title="No applications found"
              subtitle="Create a new client application below."
              actionTitle="New Application"
              onAction={() => setShowCreate(true)}
            />
          }
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/application/${item._id}` as any)} style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800' }}>
                  {item.applicationNumber}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>
                {item.customerName}
              </Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.customerMobile} • {item.applicationType.replace(/_/g, ' ')} • {item.documents?.length || 0} docs
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, flexWrap: 'wrap', gap: 6 }}>
                <Pressable onPress={() => admin && handleTogglePayment(item)}>
                  <StatusBadge
                    status={item.paymentStatus}
                    label={`Pay: ${item.paymentStatus} (₹${item.paymentAmount || 0})`}
                  />
                </Pressable>
                {admin ? (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {item.status !== 'approved' ? (
                      <Pressable
                        onPress={() => handleStatusAction(item, 'approved')}
                        style={[styles.btn, { backgroundColor: '#ecfdf5' }]}
                      >
                        <Text style={{ color: '#047857', fontSize: 11, fontWeight: '800' }}>Approve</Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => handleStatusAction(item, 'under_review')}
                      style={[styles.btn, { backgroundColor: theme.primaryLight }]}
                    >
                      <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '800' }}>Review</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleStatusAction(item, 'rejected')}
                      style={[styles.btn, { backgroundColor: '#fff1f2' }]}
                    >
                      <Text style={{ color: '#be123c', fontSize: 11, fontWeight: '800' }}>Reject</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </Card>
          )}
        />
      )}

      <Pressable onPress={() => setShowCreate(true)} style={[styles.fab, { backgroundColor: theme.primary }]}>
        <Ionicons name="add" size={26} color="#ffffff" />
      </Pressable>

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>New Application</Text>

            <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>Lead *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {customers.map((c) => {
                const active = selectedCustId === c._id;
                return (
                  <Pressable
                    key={c._id}
                    onPress={() => setSelectedCustId(c._id)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>Application Type</Text>
            <FilterChips
              options={APP_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') }))}
              selected={appType}
              onSelect={setAppType}
            />

            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="Fee Amount (₹)"
              placeholderTextColor={theme.textSubtle}
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Remarks (optional)"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Create" loading={saving} onPress={handleCreate} style={{ flex: 1 }} />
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
  list: { paddingHorizontal: 16, paddingBottom: 90 },
  btn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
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
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
});
