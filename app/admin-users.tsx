import React, { useCallback, useEffect, useState } from 'react';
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
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import {
  createUserAccount,
  deleteUserAccount,
  mergeLeadAccessOverrides,
  reassignWorkload,
  resetUserPassword,
  updateUserLeadAccess,
} from '@/src/api/operations';
import { approveUser, getUsers, rejectUser, toggleUserStatus } from '@/src/api/workspace';
import {
  AccessRestricted,
  AvatarBadge,
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  PrimaryButton,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { LeadAccessPermissions, User } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import {
  canManageTargetUser,
  DEFAULT_LEAD_ACCESS,
  formatLeadAccessBadges,
  FULL_LEAD_ACCESS,
  getEffectiveLeadAccess,
  getRoleMeta,
  hasLeadAccess,
  isAdminOrOwner,
  isManagerOrAbove,
  isOwner,
  LEAD_ACCESS_OPTIONS,
} from '@/src/utils/permissions';

export default function AdminUsersScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isManagerOrAbove(user);
  const canManage = isAdminOrOwner(user);
  const canAssignLeads = hasLeadAccess(user, 'canAssignLeads');
  const owner = isOwner(user);

  const [users, setUsers] = useState<User[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'online' | 'lead_access'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('member');
  const [createLeadAccess, setCreateLeadAccess] = useState<LeadAccessPermissions>({ ...DEFAULT_LEAD_ACCESS });
  const [saving, setSaving] = useState(false);

  const [accessTarget, setAccessTarget] = useState<User | null>(null);
  const [draftAccess, setDraftAccess] = useState<LeadAccessPermissions>({ ...DEFAULT_LEAD_ACCESS });
  const [savingAccess, setSavingAccess] = useState(false);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPwd, setNewPwd] = useState('');

  const [showBalancer, setShowBalancer] = useState(false);
  const [fromUserId, setFromUserId] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [balancing, setBalancing] = useState(false);

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await getUsers({}, true);
      const hydrated = await mergeLeadAccessOverrides(res?.users || []);
      setUsers(hydrated);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = users.filter((u) => {
    if (filter === 'pending') return u.status === 'pending' || u.isApproved === false;
    if (filter === 'online') return !!u.isOnline;
    if (filter === 'lead_access') return !isAdminOrOwner(u) && hasLeadAccess(u);
    return true;
  });

  const handleCreateUser = async () => {
    if (!canManage) return;
    if (!name.trim() || !email.trim() || !password) {
      showAlert('Required', 'Name, email, and password are required.');
      return;
    }
    if (role === 'owner' && !owner) {
      showAlert('Permission Denied', 'Only an Owner can assign the Owner role.');
      return;
    }
    setSaving(true);
    try {
      await createUserAccount({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        role,
        ...(role === 'member' || role === 'manager' ? { leadAccess: createLeadAccess } : {}),
      });
      setShowCreate(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setCreateLeadAccess({ ...DEFAULT_LEAD_ACCESS });
      load();
    } catch (err) {
      showAlert('Create User Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPwd = async () => {
    if (!resetTarget || !newPwd || !canManageTargetUser(user, resetTarget)) return;
    const uid = resetTarget._id || resetTarget.id;
    if (!uid) return;
    try {
      await resetUserPassword(uid, newPwd);
      setResetTarget(null);
      setNewPwd('');
      showAlert('Updated', 'User password reset successfully.');
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const handleApprove = async (u: User) => {
    if (!canManage) return;
    const uid = u._id || u.id;
    if (!uid) return;
    try {
      await approveUser(uid);
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const handleReject = async (u: User) => {
    if (!canManageTargetUser(user, u)) return;
    const uid = u._id || u.id;
    if (!uid) return;
    showConfirm(
      'Reject User',
      `Reject registration for ${u.name}?`,
      async () => {
        try {
          await rejectUser(uid);
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Reject'
    );
  };

  const handleDeleteUser = (u: User) => {
    if (!canManageTargetUser(user, u)) return;
    const uid = u._id || u.id;
    if (!uid) return;
    showConfirm(
      'Delete User',
      `Permanently delete ${u.name}?`,
      async () => {
        try {
          await deleteUserAccount(uid);
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  const handleToggleStatus = async (u: User) => {
    if (!canManageTargetUser(user, u)) return;
    const uid = u._id || u.id;
    if (!uid) return;
    try {
      await toggleUserStatus(uid);
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const openLeadAccessModal = (target: User) => {
    if (!canManageTargetUser(user, target)) return;
    setAccessTarget(target);
    setDraftAccess(getEffectiveLeadAccess(target));
  };

  const handleSaveLeadAccess = async () => {
    if (!accessTarget || !canManageTargetUser(user, accessTarget)) return;
    const uid = accessTarget._id || accessTarget.id;
    if (!uid) return;
    setSavingAccess(true);
    try {
      const res = await updateUserLeadAccess(uid, draftAccess);
      setAccessTarget(null);
      await load();
      showAlert('Lead Access Updated', res?.message || `Updated lead handling permissions for ${accessTarget.name}.`);
    } catch (err) {
      showAlert('Permission Update Failed', extractApiError(err));
    } finally {
      setSavingAccess(false);
    }
  };

  const handleReassignWorkload = async () => {
    if (!canAssignLeads) return;
    if (!fromUserId || !toUserId || fromUserId === toUserId) {
      showAlert('Select Agents', 'Choose two different team members to transfer workload.');
      return;
    }
    setBalancing(true);
    try {
      const res = await reassignWorkload({ fromUserId, toUserId });
      setShowBalancer(false);
      showAlert('Workload Transferred', res?.message || 'Leads reassigned successfully.');
      load();
    } catch (err) {
      showAlert('Transfer Failed', extractApiError(err));
    } finally {
      setBalancing(false);
    }
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="Team management and member approvals are restricted to Managers, Admins, and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 8 }}>
        <FilterChips
          options={[
            { value: 'all', label: `All (${users.length})` },
            {
              value: 'pending',
              label: `Pending (${users.filter((u) => u.status === 'pending' || u.isApproved === false).length})`,
            },
            { value: 'online', label: `Online (${users.filter((u) => u.isOnline).length})` },
            {
              value: 'lead_access',
              label: `Lead Access (${users.filter((u) => !isAdminOrOwner(u) && hasLeadAccess(u)).length})`,
            },
          ]}
          selected={filter}
          onSelect={(v) => setFilter(v as any)}
        />
        {(canManage || canAssignLeads) && users.length >= 2 ? (
          <PrimaryButton
            title="Workload Balancer (Transfer Leads)"
            icon="swap-horizontal"
            variant="secondary"
            onPress={() => {
              setFromUserId(users[0]?._id || users[0]?.id || '');
              setToUserId(users[1]?._id || users[1]?.id || '');
              setShowBalancer(true);
            }}
            style={{ height: 38 }}
          />
        ) : null}
      </View>

      {loading ? (
        <LoadingState message="Loading team members..." />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, idx) => item._id || item.id || String(idx)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No users in this view"
              subtitle="Team members and pending approvals appear here."
            />
          }
          renderItem={({ item }) => {
            const meta = getRoleMeta(item.role);
            const isPending = item.status === 'pending' || item.isApproved === false;
            const targetIsAdmin = isAdminOrOwner(item);
            const accessBadges = formatLeadAccessBadges(item);
            return (
              <Card style={{ marginBottom: 10, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View>
                    <AvatarBadge name={item.name} size={42} />
                    <View
                      style={[
                        styles.onlineDot,
                        {
                          backgroundColor: item.isOnline ? '#10b981' : '#94a3b8',
                          borderColor: theme.surface,
                        },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12 }}>{item.email}</Text>
                  </View>
                  <StatusBadge status={item.status || 'active'} />
                </View>

                {accessBadges.length > 0 ? (
                  <View style={styles.accessBadgeRow}>
                    <Ionicons name="key-outline" size={12} color="#047857" />
                    <Text style={{ color: '#047857', fontSize: 11, fontWeight: '700', flex: 1 }}>
                      Lead Access: {accessBadges.join(' • ')}
                    </Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ color: meta.color, fontSize: 11, fontWeight: '800' }}>
                    {meta.badge} {item.phone ? `• ${item.phone}` : ''}
                  </Text>
                  {canManage && canManageTargetUser(user, item) ? (
                    isPending ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          onPress={() => handleApprove(item)}
                          style={[styles.btn, { backgroundColor: '#ecfdf5' }]}
                        >
                          <Text style={{ color: '#047857', fontSize: 12, fontWeight: '700' }}>Approve</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleReject(item)}
                          style={[styles.btn, { backgroundColor: '#fff1f2' }]}
                        >
                          <Text style={{ color: '#be123c', fontSize: 12, fontWeight: '700' }}>Reject</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {!targetIsAdmin ? (
                          <Pressable
                            onPress={() => openLeadAccessModal(item)}
                            style={[
                              styles.btn,
                              {
                                backgroundColor: accessBadges.length > 0 ? '#ecfdf5' : theme.primaryLight,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                              },
                            ]}
                          >
                            <Ionicons
                              name="key-outline"
                              size={12}
                              color={accessBadges.length > 0 ? '#047857' : theme.primary}
                            />
                            <Text
                              style={{
                                color: accessBadges.length > 0 ? '#047857' : theme.primary,
                                fontSize: 11,
                                fontWeight: '700',
                              }}
                            >
                              Lead Access
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => handleToggleStatus(item)}
                          style={[styles.btn, { backgroundColor: theme.surfaceAlt }]}
                        >
                          <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>
                            {item.status === 'active' ? 'Deactivate' : 'Activate'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setResetTarget(item)}
                          style={[styles.btn, { backgroundColor: theme.primaryLight }]}
                        >
                          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                            Reset Pwd
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeleteUser(item)}
                          style={[styles.btn, { backgroundColor: '#fff1f2' }]}
                        >
                          <Ionicons name="trash-outline" size={14} color="#be123c" />
                        </Pressable>
                      </View>
                    )
                  ) : null}
                </View>
              </Card>
            );
          }}
        />
      )}

      {canManage ? (
        <Pressable onPress={() => setShowCreate(true)} style={[styles.fab, { backgroundColor: theme.primary }]}>
          <Ionicons name="person-add" size={22} color="#ffffff" />
        </Pressable>
      ) : null}

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Add Team Member</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Full Name *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email *"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone"
              placeholderTextColor={theme.textSubtle}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Initial Password *"
              placeholderTextColor={theme.textSubtle}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <FilterChips
              options={[
                { value: 'member', label: 'Member' },
                { value: 'manager', label: 'Manager' },
                { value: 'admin', label: 'Admin' },
                ...(owner ? [{ value: 'owner', label: 'Owner' }] : []),
              ]}
              selected={role}
              onSelect={setRole}
            />
            {role === 'member' || role === 'manager' ? (
              <View style={[styles.switchRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                    Grant Full Lead Handling Access
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    Allow managing, assigning, importing & deleting org leads
                  </Text>
                </View>
                <Switch
                  value={Object.values(createLeadAccess).every(Boolean)}
                  onValueChange={(val) =>
                    setCreateLeadAccess(val ? { ...FULL_LEAD_ACCESS } : { ...DEFAULT_LEAD_ACCESS })
                  }
                />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Create User" loading={saving} onPress={handleCreateUser} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!accessTarget} transparent animationType="slide" onRequestClose={() => setAccessTarget(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border, maxHeight: '85%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
                  Lead Handling Access
                </Text>
                <Text style={{ color: theme.textSubtle, fontSize: 12, marginTop: 2 }}>
                  {accessTarget?.name} • {getRoleMeta(accessTarget?.role).badge}
                </Text>
              </View>
              <Pressable onPress={() => setAccessTarget(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.textMuted} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton
                title="Grant Full Access"
                variant="secondary"
                onPress={() => setDraftAccess({ ...FULL_LEAD_ACCESS })}
                style={{ flex: 1, height: 38 }}
              />
              <PrimaryButton
                title="Revoke All"
                variant="secondary"
                onPress={() => setDraftAccess({ ...DEFAULT_LEAD_ACCESS })}
                style={{ flex: 1, height: 38 }}
              />
            </View>

            <ScrollView contentContainerStyle={{ gap: 8 }} style={{ maxHeight: 340 }}>
              {LEAD_ACCESS_OPTIONS.map((opt) => (
                <View
                  key={opt.key}
                  style={[styles.switchRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>{opt.label}</Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 11, marginTop: 2 }}>{opt.description}</Text>
                  </View>
                  <Switch
                    value={Boolean(draftAccess[opt.key])}
                    onValueChange={(v) => setDraftAccess((prev) => ({ ...prev, [opt.key]: v }))}
                  />
                </View>
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setAccessTarget(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Save Access"
                icon="checkmark-circle"
                loading={savingAccess}
                onPress={handleSaveLeadAccess}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!resetTarget} transparent animationType="slide" onRequestClose={() => setResetTarget(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              Reset Password • {resetTarget?.name}
            </Text>
            <TextInput
              value={newPwd}
              onChangeText={setNewPwd}
              placeholder="Enter new password *"
              placeholderTextColor={theme.textSubtle}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setResetTarget(null)} style={{ flex: 1 }} />
              <PrimaryButton title="Reset Password" onPress={handleResetPwd} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showBalancer} transparent animationType="slide" onRequestClose={() => setShowBalancer(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              Workload Balancer
            </Text>
            <Text style={{ color: theme.textSubtle, fontSize: 12 }}>From Agent:</Text>
            <FilterChips
              options={users.map((u) => ({ value: u._id || u.id || '', label: u.name }))}
              selected={fromUserId}
              onSelect={setFromUserId}
            />
            <Text style={{ color: theme.textSubtle, fontSize: 12 }}>To Agent:</Text>
            <FilterChips
              options={users.map((u) => ({ value: u._id || u.id || '', label: u.name }))}
              selected={toUserId}
              onSelect={setToUserId}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowBalancer(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Transfer Workload" loading={balancing} onPress={handleReassignWorkload} style={{ flex: 1 }} />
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
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  btn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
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
  accessBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
});
