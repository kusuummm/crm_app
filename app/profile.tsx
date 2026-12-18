import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  changePasswordRequest,
  disable2FARequest,
  enable2FARequest,
  getSessionsRequest,
  revokeSessionRequest,
  updateMeRequest,
} from '@/src/api/auth';
import { extractApiError } from '@/src/api/client';
import { AvatarBadge, Card, PrimaryButton, SectionHeader, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { SessionInfo } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { formatLeadAccessBadges, getRoleMeta, isAdminOrOwner } from '@/src/utils/permissions';

export default function ProfileScreen() {
  const { user, refreshUser, updateLocalUser, logout } = useAuth();
  const { theme } = useAppTheme();
  const roleMeta = getRoleMeta(user?.role);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const [showDisable2FAModal, setShowDisable2FAModal] = useState(false);
  const [disable2FAPwd, setDisable2FAPwd] = useState('');
  const [updating2FA, setUpdating2FA] = useState(false);

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user?.name, user?.phone]);

  const loadData = useCallback(async () => {
    if (!user) {
      setRefreshing(false);
      return;
    }
    try {
      await refreshUser();
      const res = await getSessionsRequest().catch(() => null);
      if (res?.sessions) setSessions(res.sessions);
    } finally {
      setRefreshing(false);
    }
  }, [user, refreshUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      showAlert('Required', 'Full name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateMeRequest({ name: name.trim(), phone: phone.trim() });
      if (res?.user) {
        await updateLocalUser(res.user);
      }
      showAlert('Profile Updated', 'Your profile details have been saved.');
    } catch (err) {
      showAlert('Update Failed', extractApiError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPwd || !newPwd) {
      showAlert('Required', 'Enter your current password and a new password.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await changePasswordRequest(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      showAlert('Password Updated', res?.message || 'Your password has been updated.');
      loadData();
    } catch (err) {
      showAlert('Password Error', extractApiError(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleToggle2FA = async (enable: boolean) => {
    if (!user || updating2FA) return;
    if (!enable) {
      setDisable2FAPwd('');
      setShowDisable2FAModal(true);
      return;
    }
    setUpdating2FA(true);
    try {
      await enable2FARequest();
      await updateLocalUser({ ...user, twoFactorEnabled: true });
      showAlert('2FA Enabled', 'Two-factor email verification is now required on sign-in.');
    } catch (err) {
      showAlert('2FA Error', extractApiError(err));
    } finally {
      setUpdating2FA(false);
    }
  };

  const handleConfirmDisable2FA = async () => {
    if (!user || !disable2FAPwd) {
      showAlert('Password Required', 'Enter your current password to disable 2FA.');
      return;
    }
    setUpdating2FA(true);
    try {
      await disable2FARequest(disable2FAPwd);
      await updateLocalUser({ ...user, twoFactorEnabled: false });
      setShowDisable2FAModal(false);
      setDisable2FAPwd('');
      showAlert('2FA Disabled', 'Two-factor authentication has been turned off.');
    } catch (err) {
      showAlert('Verification Failed', extractApiError(err));
    } finally {
      setUpdating2FA(false);
    }
  };

  const handleRevokeSession = (session: SessionInfo) => {
    showConfirm(
      'Sign Out Device',
      `Revoke active session for ${session.device || 'this device'}?`,
      async () => {
        try {
          const res = await revokeSessionRequest(session.id);
          if (res.wasCurrent) {
            await logout();
          } else {
            loadData();
          }
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Revoke'
    );
  };

  const handleLogout = () => {
    showConfirm('Sign Out', 'Are you sure you want to sign out of Smart CRM?', logout, 'Sign Out');
  };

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
        />
      }
    >
      {/* Identity Hero */}
      <Card style={styles.heroCard}>
        <AvatarBadge name={user?.name} size={68} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.heroName, { color: theme.text }]} numberOfLines={1}>
            {user?.name || 'Team Member'}
          </Text>
          <Text style={{ color: theme.textSubtle, fontSize: 13 }} numberOfLines={1}>
            {user?.email || ''}
          </Text>
          {user?.phone ? (
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>{user.phone}</Text>
          ) : null}
          <View style={styles.badgeRow}>
            <View style={[styles.rolePill, { backgroundColor: roleMeta.bg }]}>
              <Text style={{ color: roleMeta.color, fontSize: 11, fontWeight: '800' }}>
                {roleMeta.badge}
              </Text>
            </View>
            <StatusBadge status={user?.status || 'active'} />
          </View>
        </View>
      </Card>

      {/* Account Overview */}
      <View style={{ marginTop: 18 }}>
        <SectionHeader title="Account Details" />
        <Card style={{ gap: 10 }}>
          <InfoRow icon="shield-checkmark-outline" label="Role" value={roleMeta.name} theme={theme} />
          {!isAdminOrOwner(user) && formatLeadAccessBadges(user).length > 0 ? (
            <InfoRow
              icon="key-outline"
              label="Lead Access"
              value={formatLeadAccessBadges(user).join(' • ')}
              theme={theme}
            />
          ) : null}
          <InfoRow icon="mail-outline" label="Email" value={user?.email || '—'} theme={theme} />
          {user?.referralCode ? (
            <InfoRow icon="gift-outline" label="Referral Code" value={user.referralCode} theme={theme} />
          ) : null}
          {isAdminOrOwner(user) && user?.balance ? (
            <InfoRow icon="wallet-outline" label="Wallet Balance" value={user.balance} theme={theme} />
          ) : null}
          {user?.createdAt ? (
            <InfoRow
              icon="calendar-outline"
              label="Member Since"
              value={new Date(user.createdAt).toLocaleDateString()}
              theme={theme}
            />
          ) : null}
        </Card>
      </View>

      {/* Edit Profile */}
      <View style={{ marginTop: 18 }}>
        <SectionHeader title="Edit Profile" />
        <Card style={{ gap: 10 }}>
          <Text style={[styles.label, { color: theme.textMuted }]}>Full Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your full name"
            placeholderTextColor={theme.textSubtle}
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          />
          <Text style={[styles.label, { color: theme.textMuted }]}>Phone Number</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor={theme.textSubtle}
            keyboardType="phone-pad"
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          />
          <PrimaryButton
            title="Save Profile"
            icon="checkmark-circle"
            loading={savingProfile}
            onPress={handleSaveProfile}
          />
        </Card>
      </View>

      {/* Password & Security */}
      <View style={{ marginTop: 18 }}>
        <SectionHeader title="Password & Security" />
        <Card style={{ gap: 10 }}>
          <TextInput
            value={currentPwd}
            onChangeText={setCurrentPwd}
            placeholder="Current Password"
            placeholderTextColor={theme.textSubtle}
            secureTextEntry
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          />
          <TextInput
            value={newPwd}
            onChangeText={setNewPwd}
            placeholder="New Password"
            placeholderTextColor={theme.textSubtle}
            secureTextEntry
            style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          />
          <PrimaryButton
            title="Change Password"
            icon="key-outline"
            variant="secondary"
            loading={savingPwd}
            onPress={handleChangePassword}
          />
          <View style={styles.twoFaRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>
                Two-Factor Authentication (2FA)
              </Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                Require email OTP verification on sign-in
              </Text>
            </View>
            <Switch
              value={Boolean(user?.twoFactorEnabled)}
              disabled={updating2FA}
              onValueChange={handleToggle2FA}
            />
          </View>
        </Card>
      </View>

      {/* Active Sessions */}
      {sessions.length > 0 ? (
        <View style={{ marginTop: 18 }}>
          <SectionHeader title={`Active Sessions (${sessions.length})`} />
          <View style={{ gap: 8 }}>
            {sessions.map((s) => (
              <Card key={s.id} style={styles.sessionRow}>
                <Ionicons name="phone-portrait-outline" size={20} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                    {s.device || 'Device'} {s.current ? '(This Device)' : ''}
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    IP: {s.ip} • Last active: {new Date(s.lastSeenAt).toLocaleDateString()}
                  </Text>
                </View>
                <Pressable onPress={() => handleRevokeSession(s)}>
                  <Text style={{ color: theme.danger, fontSize: 12, fontWeight: '700' }}>Revoke</Text>
                </Pressable>
              </Card>
            ))}
          </View>
        </View>
      ) : null}

      <PrimaryButton
        title="App Settings & Theme"
        icon="settings-outline"
        variant="secondary"
        onPress={() => router.push('/settings')}
        style={{ marginTop: 20 }}
      />

      <PrimaryButton
        title="Sign Out"
        icon="log-out-outline"
        variant="danger"
        onPress={handleLogout}
        style={{ marginTop: 10 }}
      />

      <Modal
        visible={showDisable2FAModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDisable2FAModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              Confirm Password to Disable 2FA
            </Text>
            <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
              Enter your current password to turn off two-factor authentication.
            </Text>
            <TextInput
              value={disable2FAPwd}
              onChangeText={setDisable2FAPwd}
              placeholder="Current password *"
              placeholderTextColor={theme.textSubtle}
              secureTextEntry
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setShowDisable2FAModal(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Disable 2FA"
                variant="danger"
                loading={updating2FA}
                onPress={handleConfirmDisable2FA}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function InfoRow({
  icon,
  label,
  value,
  theme,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  theme: any;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLeft}>
        <Ionicons name={icon} size={16} color={theme.textSubtle} />
        <Text style={{ color: theme.textSubtle, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      </View>
      <Text style={{ color: theme.text, fontSize: 13, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 42 },
  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  heroName: { fontSize: 19, fontWeight: '800' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  rolePill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  infoLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 12, fontWeight: '700' },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  sessionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  twoFaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,13,30,0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
});
