import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { checkBackendHealth, getActiveBaseUrl } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Card, PrimaryButton } from '@/src/components/UI';

export default function LoginScreen() {
  const { theme } = useAppTheme();
  const { authLoading, login, verify2FA, sessionNotice, clearSessionNotice } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [otp, setOtp] = useState('');

  // Server URL config
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(getActiveBaseUrl());
  const [health, setHealth] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    const current = getActiveBaseUrl();
    setServerUrl(current);
    checkBackendHealth(current).then((res) => setHealth({ ok: res.ok, message: res.message }));
  }, [authLoading]);

  const handleLogin = async () => {
    setErrorBanner(null);
    setInfoBanner(null);
    if (!email.trim() || !password) {
      setErrorBanner('Enter your email address and password.');
      return;
    }
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);

    if (!res.success) {
      setErrorBanner(res.message || 'Invalid credentials');
      return;
    }
    if (res.requires2FA) {
      setRequires2FA(true);
      setInfoBanner(res.message || 'Check your email for the 6-digit login code.');
    }
  };

  const handleVerify2FA = async () => {
    setErrorBanner(null);
    if (!otp.trim()) {
      setErrorBanner('Enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    const res = await verify2FA(email, otp);
    setLoading(false);
    if (!res.success) {
      setErrorBanner(res.message || 'Invalid verification code.');
    }
  };

  const handleRecheckServer = async () => {
    const current = getActiveBaseUrl();
    setServerUrl(current);
    setHealth(null);
    const res = await checkBackendHealth(current);
    setHealth({ ok: res.ok, message: res.message });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: theme.bg }]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={[styles.logoBox, { backgroundColor: theme.navy }]}>
            <Ionicons name="business" size={30} color="#ffffff" />
          </View>
          <Text style={[styles.brandTitle, { color: theme.text }]}>Smart CRM</Text>
          <Text style={[styles.brandSub, { color: theme.textSubtle }]}>
            Mobile Sales, Telecalling & Pipeline Workspace
          </Text>
        </View>

        {sessionNotice ? (
          <Card
            style={{
              backgroundColor: '#fffbeb',
              borderColor: '#fde68a',
              marginBottom: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Ionicons name="warning" size={20} color="#b45309" />
            <Text style={{ flex: 1, color: '#92400e', fontSize: 12, fontWeight: '600' }}>
              {sessionNotice}
            </Text>
            <Pressable onPress={clearSessionNotice}>
              <Ionicons name="close" size={18} color="#92400e" />
            </Pressable>
          </Card>
        ) : null}

        <Card style={{ padding: 20 }}>
          {errorBanner ? (
            <View
              style={{
                backgroundColor: '#fff1f2',
                borderColor: '#fecdd3',
                borderWidth: 1,
                borderRadius: 10,
                padding: 10,
                marginBottom: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Ionicons name="alert-circle" size={18} color="#be123c" />
              <Text style={{ flex: 1, color: '#be123c', fontSize: 12, fontWeight: '700' }}>
                {errorBanner}
              </Text>
            </View>
          ) : null}
          {infoBanner ? (
            <View
              style={{
                backgroundColor: '#eff6ff',
                borderColor: '#bfdbfe',
                borderWidth: 1,
                borderRadius: 10,
                padding: 10,
                marginBottom: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Ionicons name="information-circle" size={18} color="#1d4ed8" />
              <Text style={{ flex: 1, color: '#1d4ed8', fontSize: 12, fontWeight: '700' }}>
                {infoBanner}
              </Text>
            </View>
          ) : null}
          {!requires2FA ? (
            <>
              <Text style={[styles.cardHeading, { color: theme.text }]}>Sign In</Text>
              <Text style={[styles.cardSub, { color: theme.textSubtle }]}>
                Use your Smart CRM account credentials
              </Text>

              <Text style={[styles.label, { color: theme.textMuted }]}>Email Address</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Ionicons name="mail-outline" size={18} color={theme.textSubtle} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@company.com"
                  placeholderTextColor={theme.textSubtle}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[styles.input, { color: theme.text }]}
                />
              </View>

              <Text style={[styles.label, { color: theme.textMuted }]}>Password</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Ionicons name="lock-closed-outline" size={18} color={theme.textSubtle} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  placeholderTextColor={theme.textSubtle}
                  secureTextEntry={!showPassword}
                  style={[styles.input, { color: theme.text }]}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={theme.textSubtle}
                  />
                </Pressable>
              </View>

              <View style={styles.linkRow}>
                <Link href="/(auth)/forgot-password" style={[styles.linkText, { color: theme.primary }]}>
                  Forgot Password?
                </Link>
              </View>

              <PrimaryButton
                title="Sign In to CRM"
                icon="log-in-outline"
                loading={loading}
                onPress={handleLogin}
              />

              <View style={styles.footerRow}>
                <Text style={{ color: theme.textSubtle, fontSize: 13 }}>New team member? </Text>
                <Link href="/(auth)/register" style={{ color: theme.primary, fontSize: 13, fontWeight: '700' }}>
                  Register with OTP
                </Link>
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.cardHeading, { color: theme.text }]}>Two-Factor Verification</Text>
              <Text style={[styles.cardSub, { color: theme.textSubtle }]}>
                Enter the 6-digit code sent to {email}
              </Text>

              <Text style={[styles.label, { color: theme.textMuted }]}>Verification Code</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Ionicons name="shield-checkmark-outline" size={18} color={theme.textSubtle} />
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="6-digit OTP"
                  placeholderTextColor={theme.textSubtle}
                  keyboardType="number-pad"
                  maxLength={8}
                  style={[styles.input, { color: theme.text, letterSpacing: 3, fontWeight: '700' }]}
                />
              </View>

              <PrimaryButton
                title="Verify & Continue"
                icon="checkmark-circle"
                loading={loading}
                onPress={handleVerify2FA}
                style={{ marginTop: 18 }}
              />

              <Pressable
                onPress={() => {
                  setRequires2FA(false);
                  setOtp('');
                }}
                style={{ marginTop: 14, alignItems: 'center' }}
              >
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                  Back to Login
                </Text>
              </Pressable>
            </>
          )}
        </Card>

        <Pressable
          onPress={() => setShowServerConfig((v) => !v)}
          style={styles.serverToggle}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: health === null ? '#94a3b8' : health.ok ? '#10b981' : '#ef4444',
            }}
          />
          <Text style={{ color: theme.textSubtle, fontSize: 12, fontWeight: '600' }}>
            Backend: {serverUrl.includes('localhost') || serverUrl.includes('127.0.0.1') ? 'Local Dev Server' : 'Smart CRM Cloud Server'}
            {health ? (health.ok ? ' (Online)' : ' (Offline)') : ''}
          </Text>
          <Ionicons
            name={showServerConfig ? 'chevron-up' : 'chevron-down'}
            size={15}
            color={theme.textSubtle}
          />
        </Pressable>

        {showServerConfig ? (
          <Card style={{ marginTop: 8, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                Shared Smart CRM Backend
              </Text>
              <Pressable onPress={handleRecheckServer}>
                <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                  Recheck Connection
                </Text>
              </Pressable>
            </View>
            <Text style={{ color: theme.textSubtle, fontSize: 12 }} numberOfLines={2}>
              Mode: {serverUrl.includes('localhost') || serverUrl.includes('127.0.0.1') ? 'Local Development API' : 'Production Cloud API (Configured via ENV)'}
            </Text>
            <Text style={{ color: health?.ok ? '#059669' : '#be123c', fontSize: 12, fontWeight: '700' }}>
              {health ? health.message : 'Checking backend status...'}
            </Text>
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: 40,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSub: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  cardHeading: {
    fontSize: 20,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 13,
    marginTop: 3,
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  linkRow: {
    alignItems: 'flex-end',
    marginTop: 10,
    marginBottom: 16,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 20,
    paddingVertical: 6,
  },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  customServerInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
});
