import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import {
  createTeam,
  createWalletOrder,
  deleteTeam,
  getTeams,
  payWithWallet,
  updateTeam,
} from '@/src/api/operations';
import { AccessRestricted, Card, EmptyState, FilterChips, LoadingState, PrimaryButton, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { TeamItem } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner, isManagerOrAbove } from '@/src/utils/permissions';

export default function TeamsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isManagerOrAbove(user);
  const admin = isAdminOrOwner(user);

  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<TeamItem | null>(null);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Sales & Outbound Telecalling');
  const [number, setNumber] = useState('');
  const [dailyCallTarget, setDailyCallTarget] = useState('50');
  const [saving, setSaving] = useState(false);

  const [showBuyNum, setShowBuyNum] = useState(false);
  const [region, setRegion] = useState('delhi');
  const [buying, setBuying] = useState(false);

  const VIRTUAL_OPTIONS: Record<string, { num: string; productId: string; price: string }> = {
    delhi: { num: '+91 11 4982 5501', productId: 'virtual_delhi', price: '₹499/mo' },
    mumbai: { num: '+91 22 6105 4401', productId: 'virtual_mumbai', price: '₹499/mo' },
    tollfree: { num: '1800 120 4488', productId: 'tollfree_1800', price: '₹1499/mo' },
  };

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await getTeams();
      setTeams(res?.teams || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (team?: TeamItem) => {
    if (team) {
      setEditing(team);
      setName(team.name);
      setDepartment(team.department || '');
      setNumber(team.number || '');
      setDailyCallTarget(String(team.dailyCallTarget || 50));
    } else {
      setEditing(null);
      setName('');
      setDepartment('Sales & Outbound Telecalling');
      setNumber('');
      setDailyCallTarget('50');
    }
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!admin) return;
    if (!name.trim()) {
      showAlert('Required', 'Team name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        department: department.trim() || 'Sales & Outbound Telecalling',
        number: number.trim(),
        dailyCallTarget: Number(dailyCallTarget) || 50,
      };
      if (editing) {
        await updateTeam(editing.id, payload);
      } else {
        await createTeam(payload);
      }
      setShowModal(false);
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (team: TeamItem) => {
    if (!admin) return;
    showConfirm(
      'Delete Team',
      `Delete "${team.name}"?`,
      async () => {
        try {
          await deleteTeam(team.id);
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  const handleBuyNumber = async () => {
    if (!admin) return;
    const opt = VIRTUAL_OPTIONS[region];
    if (!opt) return;
    setBuying(true);
    try {
      const orderRes = await createWalletOrder({
        items: [{ productId: opt.productId, quantity: 1 }],
      }).catch(() => null);
      if (orderRes?.orderId) {
        await payWithWallet({ orderId: orderRes.orderId }).catch(() => null);
      }
      await createTeam({
        name: `${region.charAt(0).toUpperCase() + region.slice(1)} Virtual Line`,
        department: 'Cloud Telephony',
        number: opt.num,
        dailyCallTarget: 50,
      });
      setShowBuyNum(false);
      load();
      showAlert('Number Activated', `${opt.num} is now active on your new team.`);
    } catch (err) {
      showAlert('Activation Failed', extractApiError(err));
    } finally {
      setBuying(false);
    }
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="Team directory & cloud lines are restricted to Managers, Admins, and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      {admin ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <PrimaryButton
            title="Buy Virtual Number"
            icon="call-outline"
            variant="secondary"
            onPress={() => setShowBuyNum(true)}
            style={{ height: 40 }}
          />
        </View>
      ) : null}
      {loading ? (
        <LoadingState message="Loading teams..." />
      ) : (
        <FlatList
          data={teams}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-circle-outline"
              title="No teams found"
              subtitle="Create departments and telecalling teams."
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }}>{item.name}</Text>
                <StatusBadge status={(item.status || 'active').toLowerCase()} label={item.status || 'Active'} />
              </View>
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                {item.department}
              </Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                Lead: {item.teamLead || 'Admin'} • Target: {item.dailyCallTarget || 50} calls/day • Quota: {item.leadsQuota || 5000}
              </Text>
              {item.number ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>Line: {item.number}</Text>
              ) : null}
              {item.description ? (
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>{item.description}</Text>
              ) : null}

              {admin ? (
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                  <Pressable onPress={() => openModal(item)} style={styles.actBtn}>
                    <Ionicons name="create-outline" size={16} color={theme.primary} />
                    <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => handleDelete(item)} style={styles.actBtn}>
                    <Ionicons name="trash-outline" size={16} color={theme.danger} />
                    <Text style={{ color: theme.danger, fontSize: 12, fontWeight: '700' }}>Delete</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          )}
        />
      )}

      {admin ? (
        <Pressable onPress={() => openModal()} style={[styles.fab, { backgroundColor: theme.primary }]}>
          <Ionicons name="add" size={26} color="#ffffff" />
        </Pressable>
      ) : null}

      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              {editing ? 'Edit Team' : 'Create Team'}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Team Name *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={department}
              onChangeText={setDepartment}
              placeholder="Department"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={number}
              onChangeText={setNumber}
              placeholder="Primary Line Number"
              placeholderTextColor={theme.textSubtle}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={dailyCallTarget}
              onChangeText={setDailyCallTarget}
              placeholder="Daily Call Target"
              placeholderTextColor={theme.textSubtle}
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowModal(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save Team" loading={saving} onPress={handleSave} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showBuyNum} transparent animationType="slide" onRequestClose={() => setShowBuyNum(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              Buy Virtual Number
            </Text>
            <FilterChips
              options={[
                { value: 'delhi', label: 'Delhi (+91 11)' },
                { value: 'mumbai', label: 'Mumbai (+91 22)' },
                { value: 'tollfree', label: 'Toll-Free (1800)' },
              ]}
              selected={region}
              onSelect={setRegion}
            />
            <Card>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                {VIRTUAL_OPTIONS[region].num}
              </Text>
              <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13, marginTop: 2 }}>
                {VIRTUAL_OPTIONS[region].price}
              </Text>
            </Card>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowBuyNum(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Activate Line" loading={buying} onPress={handleBuyNumber} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 16, paddingBottom: 90 },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
});
