import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { checkBackendHealth, getActiveBaseUrl } from '@/src/api/client';
import { AvatarBadge, Card, PrimaryButton, SectionHeader, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { showConfirm } from '@/src/utils/notify';
import { getRoleMeta } from '@/src/utils/permissions';

export default function SettingsScreen() {
  const { user, logout } = useAuth();
  const { theme, mode, setMode } = useAppTheme();
  const roleMeta = getRoleMeta(user?.role);

  const [serverUrl] = useState(getActiveBaseUrl());
  const [health, setHealth] = useState<{ ok: boolean; message: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const recheckConnection = async () => {
    setChecking(true);
    try {
      const res = await checkBackendHealth(serverUrl);
      setHealth({ ok: res.ok, message: res.message });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    recheckConnection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    showConfirm('Sign Out', 'Are you sure you want to sign out of Smart CRM?', logout, 'Sign Out');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
    >
      <SectionHeader title="Account & Security" />
      <Card onPress={() => router.push('/profile')} style={styles.accountRow}>
        <AvatarBadge name={user?.name} size={46} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>
            {user?.name || 'Team Member'}
          </Text>
          <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={1}>
            {user?.email || ''} • {roleMeta.name}
          </Text>
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700', marginTop: 2 }}>
            Manage Profile, Password, 2FA & Active Sessions →
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textSubtle} />
      </Card>

      <View style={{ marginTop: 18 }}>
        <SectionHeader title="Appearance" />
        <Card style={{ flexDirection: 'row', gap: 8 }}>
          {(['system', 'light', 'dark'] as const).map((m) => {
            const active = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={[
                  styles.themePill,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#fff' : theme.textMuted,
                    fontWeight: '700',
                    textTransform: 'capitalize',
                  }}
                >
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </Card>
      </View>

      <View style={{ marginTop: 18 }}>
        <SectionHeader title="Shared CRM Backend & Database" />
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>
              Production API Endpoint
            </Text>
            <StatusBadge
              status={health?.ok ? 'active' : 'pending'}
              label={health ? (health.ok ? 'Online' : 'Offline') : 'Checking'}
            />
          </View>
          <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={2}>
            {serverUrl.includes('localhost') || serverUrl.includes('127.0.0.1')
              ? 'Connected to Local Development Server'
              : 'Connected to Smart CRM Cloud API (Configured via ENV)'}
          </Text>
          <Text style={{ color: health?.ok ? '#059669' : theme.textMuted, fontSize: 12 }}>
            {health?.message || 'Synced with Smart CRM database.'}
          </Text>
          <PrimaryButton
            title="Recheck Connection"
            icon="refresh"
            variant="secondary"
            loading={checking}
            onPress={recheckConnection}
          />
        </Card>
      </View>

      <PrimaryButton
        title="Sign Out"
        icon="log-out-outline"
        variant="danger"
        onPress={handleLogout}
        style={{ marginTop: 22 }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  themePill: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
