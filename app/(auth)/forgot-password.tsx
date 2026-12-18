import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { forgotPasswordSendOtpRequest, forgotPasswordVerifyResetRequest } from '@/src/api/auth';
import { extractApiError } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Card, PrimaryButton } from '@/src/components/UI';
import { showAlert } from '@/src/utils/notify';

export default function ForgotPasswordScreen() {
  const { theme } = useAppTheme();
  const { completeAuthSession } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPasswordSendOtpRequest({ email: email.trim().toLowerCase() });
      setStep(2);
      showAlert('Reset Code Sent', res.message || 'Check your email for the password reset OTP.');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    setErrorMsg(null);
    if (!otp.trim() || !newPassword) {
      setErrorMsg('Enter the OTP code and your new password.');
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPasswordVerifyResetRequest({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });
      const ok = await completeAuthSession(res);
      if (!ok) {
        showAlert('Password Updated', 'Password reset successful. Please sign in.');
        router.replace('/(auth)/login');
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: theme.bg }]}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="arrow-back" size={20} color={theme.text} />
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>Back to Sign In</Text>
        </Pressable>

        <Card style={{ padding: 20 }}>
          {errorMsg ? (
            <Text style={{ color: '#be123c', backgroundColor: '#fff1f2', padding: 10, borderRadius: 8, marginBottom: 10, fontSize: 12, fontWeight: '700' }}>
              {errorMsg}
            </Text>
          ) : null}
          <Text style={[styles.title, { color: theme.text }]}>Reset Password</Text>
          <Text style={[styles.sub, { color: theme.textSubtle }]}>
            {step === 1
              ? 'We will send a one-time reset code to your email'
              : `Enter the code sent to ${email} and choose a new password`}
          </Text>

          {step === 1 ? (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>Registered Email *</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="name@company.com"
                placeholderTextColor={theme.textSubtle}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <PrimaryButton
                title="Send Reset Code"
                icon="key-outline"
                loading={loading}
                onPress={handleSendOtp}
                style={{ marginTop: 18 }}
              />
            </>
          ) : (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>OTP Code *</Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                placeholderTextColor={theme.textSubtle}
                keyboardType="number-pad"
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <Text style={[styles.label, { color: theme.textMuted }]}>New Password *</Text>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New password"
                placeholderTextColor={theme.textSubtle}
                secureTextEntry
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <PrimaryButton
                title="Reset Password"
                icon="checkmark-circle"
                loading={loading}
                onPress={handleReset}
                style={{ marginTop: 18 }}
              />
            </>
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '800' },
  sub: { fontSize: 13, marginTop: 4, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { height: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
});
