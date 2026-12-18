import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { bulkAssignCustomers, bulkDeleteCustomers, getCustomers } from '@/src/api/customers';
import { getUsers } from '@/src/api/workspace';
import {
  AddCustomerModal,
  CallLoggerModal,
  EmailModal,
  WhatsAppModal,
} from '@/src/components/ActionModals';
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
import { LEAD_SOURCES } from '@/src/constants/crm';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer, User } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { hasLeadAccess } from '@/src/utils/permissions';
import { safeDialPhone } from '@/src/utils/sanitizeUrl';

const SOURCE_OPTIONS = [
  { value: '', label: 'All Sources' },
  ...LEAD_SOURCES.map((s) => ({ value: s, label: s })),
];

export default function ContactsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const canAssign = hasLeadAccess(user, 'canAssignLeads');
  const canDelete = hasLeadAccess(user, 'canDeleteLeads');
  const canBulkManage = canAssign || canDelete;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [modalType, setModalType] = useState<'call' | 'wa' | 'email' | null>(null);

  const fetchContacts = useCallback(
    async (force = false, targetPage = 1) => {
      if (!user) {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        return;
      }
      if (targetPage > 1) setLoadingMore(true);
      try {
        const res = await getCustomers(
          {
            search: search.trim() || undefined,
            source: source || undefined,
            page: targetPage,
            limit: 50,
          },
          force
        ).catch(() => null);
        const incoming = res?.customers || [];
        setPage(targetPage);
        setCustomers((prev) => {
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
    [user, search, source]
  );

  useEffect(() => {
    const t = setTimeout(() => fetchContacts(false), 220);
    return () => clearTimeout(t);
  }, [fetchContacts]);

  const startCall = (c: Customer) => {
    const num = c.mobile || c.phone;
    if (num) safeDialPhone(num);
    setActiveCustomer(c);
    setModalType('call');
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openBulkAssign = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await getUsers({}, true);
      setAgents(res?.users || []);
    } catch {}
    setShowAssignModal(true);
  };

  const handleBulkAssign = async (agentId: string) => {
    if (!canAssign) return;
    try {
      await bulkAssignCustomers({ customerIds: selectedIds, telecallerId: agentId });
      setShowAssignModal(false);
      setSelectMode(false);
      setSelectedIds([]);
      fetchContacts(true);
      showAlert('Assigned', 'Selected leads reassigned.');
    } catch (err) {
      showAlert('Assign Failed', extractApiError(err));
    }
  };

  const handleBulkDelete = () => {
    if (!canDelete || selectedIds.length === 0) return;
    showConfirm(
      'Bulk Delete',
      `Delete ${selectedIds.length} selected lead(s)?`,
      async () => {
        try {
          await bulkDeleteCustomers({ customerIds: selectedIds });
          setSelectMode(false);
          setSelectedIds([]);
          fetchContacts(true);
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.topControls}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, phone, company, city..."
          onSubmit={() => fetchContacts(true)}
        />
        <FilterChips options={SOURCE_OPTIONS} selected={source} onSelect={setSource} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[styles.countText, { color: theme.textSubtle }]}>
            Showing {customers.length} of {total} leads
          </Text>
          {canBulkManage ? (
            <Pressable
              onPress={() => {
                setSelectMode((v) => !v);
                setSelectedIds([]);
              }}
            >
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                {selectMode ? 'Cancel Select' : 'Bulk Select'}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {selectMode && selectedIds.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {canAssign ? (
              <PrimaryButton
                title={`Assign (${selectedIds.length})`}
                onPress={openBulkAssign}
                style={{ flex: 1, height: 38 }}
              />
            ) : null}
            {canDelete ? (
              <PrimaryButton
                title="Delete"
                variant="danger"
                onPress={handleBulkDelete}
                style={{ flex: 1, height: 38 }}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {loading ? (
        <LoadingState message="Loading leads..." />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchContacts(true);
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No leads found"
              subtitle="Try adjusting your search or add a new lead to the CRM."
              actionTitle="Add Lead"
              onAction={() => setShowAdd(true)}
            />
          }
          ListFooterComponent={
            customers.length > 0 && customers.length < total ? (
              <PrimaryButton
                title={`Load More (${customers.length}/${total})`}
                variant="secondary"
                loading={loadingMore}
                onPress={() => fetchContacts(true, page + 1)}
                style={{ marginTop: 8, marginBottom: 16 }}
              />
            ) : undefined
          }
          renderItem={({ item }) => {
            const checked = selectedIds.includes(item._id);
            return (
            <Card
              onPress={() =>
                selectMode ? toggleSelectId(item._id) : router.push(`/customer/${item._id}`)
              }
              style={{
                marginBottom: 10,
                borderColor: selectMode && checked ? theme.primary : theme.border,
              }}
            >
              <View style={styles.cardTop}>
                {selectMode ? (
                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={checked ? theme.primary : theme.textSubtle}
                  />
                ) : (
                  <AvatarBadge name={item.name} size={42} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.meta, { color: theme.textSubtle }]} numberOfLines={1}>
                    {item.mobile || item.phone}
                    {item.company ? ` • ${item.company}` : ''}
                  </Text>
                  {item.city || item.assignedTelecaller ? (
                    <Text style={[styles.subMeta, { color: theme.textSubtle }]} numberOfLines={1}>
                      {[item.city, item.assignedTelecaller ? `Owner: ${item.assignedTelecaller}` : '']
                        .filter(Boolean)
                        .join(' • ')}
                    </Text>
                  ) : null}
                </View>
                <StatusBadge status={item.status || 'active'} />
              </View>

              <View style={[styles.actionBar, { borderTopColor: theme.border }]}>
                <Pressable style={styles.actionBtn} onPress={() => startCall(item)}>
                  <Ionicons name="call" size={16} color="#059669" />
                  <Text style={[styles.actionLabel, { color: '#059669' }]}>Call</Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => {
                    setActiveCustomer(item);
                    setModalType('wa');
                  }}
                >
                  <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                  <Text style={[styles.actionLabel, { color: '#16a34a' }]}>WhatsApp</Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => {
                    setActiveCustomer(item);
                    setModalType('email');
                  }}
                >
                  <Ionicons name="mail" size={16} color="#2563eb" />
                  <Text style={[styles.actionLabel, { color: '#2563eb' }]}>Email</Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => router.push(`/customer/${item._id}`)}
                >
                  <Ionicons name="eye" size={16} color={theme.textMuted} />
                  <Text style={[styles.actionLabel, { color: theme.textMuted }]}>360°</Text>
                </Pressable>
              </View>
            </Card>
            );
          }}
        />
      )}

      <Modal visible={showAssignModal} transparent animationType="slide" onRequestClose={() => setShowAssignModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(8,13,30,0.58)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: theme.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '70%' }}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800', marginBottom: 12 }}>
              Assign {selectedIds.length} Lead(s) To:
            </Text>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {agents.map((ag) => (
                <PrimaryButton
                  key={ag._id || ag.id}
                  title={`${ag.name} (${ag.role})`}
                  variant="secondary"
                  onPress={() => handleBulkAssign(ag._id || ag.id || '')}
                />
              ))}
            </ScrollView>
            <PrimaryButton title="Cancel" onPress={() => setShowAssignModal(false)} style={{ marginTop: 12 }} />
          </View>
        </View>
      </Modal>

      <Pressable
        onPress={() => setShowAdd(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="person-add" size={22} color="#ffffff" />
      </Pressable>

      <AddCustomerModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onCreated={() => fetchContacts(true)}
      />
      <CallLoggerModal
        visible={modalType === 'call'}
        onClose={() => setModalType(null)}
        onLogged={() => fetchContacts(true)}
        customerId={activeCustomer?._id}
        customerName={activeCustomer?.name}
        customerPhone={activeCustomer?.mobile || activeCustomer?.phone}
      />
      <WhatsAppModal
        visible={modalType === 'wa'}
        onClose={() => setModalType(null)}
        customerId={activeCustomer?._id}
        customerName={activeCustomer?.name}
        customerPhone={activeCustomer?.mobile || activeCustomer?.phone}
      />
      <EmailModal
        visible={modalType === 'email'}
        onClose={() => setModalType(null)}
        customerId={activeCustomer?._id}
        customerName={activeCustomer?.name}
        customerEmail={activeCustomer?.email}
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
  countText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 90,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    marginTop: 2,
  },
  subMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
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
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
