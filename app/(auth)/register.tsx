import React, { useState } from 'react';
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { registerSendOtpRequest, registerVerifyOtpRequest } from '@/src/api/auth';
import { extractApiError } from '@/src/api/client';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Card, PrimaryButton } from '@/src/components/UI';
import { showAlert } from '@/src/utils/notify';

export default function RegisterScreen() {
  const { theme } = useAppTheme();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvalMessage, setApprovalMessage] = useState<string>('');

  const handleSendOtp = async () => {
    setErrorMsg(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');

    if (!trimmedName || !trimmedEmail || !trimmedPhone || !password) {
      setErrorMsg('Full name, email address, phone number, and password are all required.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (phoneDigits.length < 10) {
      setErrorMsg('Please enter a valid phone number (at least 10 digits).');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('Password must be at least 4 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerSendOtpRequest({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        password,
      });
      setStep(2);
      showAlert('Verification Code Sent', res.message || 'Check your inbox for the OTP code.');
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    if (!otp.trim()) {
      setErrorMsg('Enter the verification code sent to your email.');
      return;
    }
    setLoading(true);
    try {
      const res = await registerVerifyOtpRequest({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      // New members must wait for administrator approval before signing in or accessing the app.
      setApprovalMessage(
        res.message ||
          'Your email has been verified and your registration is pending administrator approval. You can access Smart CRM once an admin approves your account.'
      );
      setStep(3);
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
          <Text style={[styles.title, { color: theme.text }]}>
            {step === 1
              ? 'Create Member Account'
              : step === 2
              ? 'Verify Email OTP'
              : 'Pending Admin Approval'}
          </Text>
          <Text style={[styles.sub, { color: theme.textSubtle }]}>
            {step === 1
              ? 'Register with a unique email and phone number to request CRM access'
              : step === 2
              ? `Enter the verification code sent to ${email.trim().toLowerCase()}`
              : 'Administrator approval is required before signing in'}
          </Text>

          {step === 1 ? (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>Full Name *</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="John Doe"
                placeholderTextColor={theme.textSubtle}
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />

              <Text style={[styles.label, { color: theme.textMuted }]}>Email Address *</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="john@company.com"
                placeholderTextColor={theme.textSubtle}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />

              <Text style={[styles.label, { color: theme.textMuted }]}>Phone Number *</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="10-digit mobile number"
                placeholderTextColor={theme.textSubtle}
                keyboardType="phone-pad"
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />

              <Text style={[styles.label, { color: theme.textMuted }]}>Password *</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Create a strong password"
                placeholderTextColor={theme.textSubtle}
                secureTextEntry
                style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />

              <PrimaryButton
                title="Send Verification OTP"
                icon="mail"
                loading={loading}
                onPress={handleSendOtp}
                style={{ marginTop: 18 }}
              />
            </>
          ) : step === 2 ? (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>6-Digit OTP *</Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="123456"
                placeholderTextColor={theme.textSubtle}
                keyboardType="number-pad"
                maxLength={8}
                style={[
                  styles.input,
                  { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border, letterSpacing: 4, fontWeight: '700' },
                ]}
              />
              <PrimaryButton
                title="Verify & Submit for Approval"
                icon="checkmark-circle"
                loading={loading}
                onPress={handleVerifyOtp}
                style={{ marginTop: 18 }}
              />
              <Pressable onPress={() => setStep(1)} style={{ marginTop: 14, alignItems: 'center' }}>
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>Edit Details</Text>
              </Pressable>
            </>
          ) : (
            <View style={{ gap: 14, marginTop: 6 }}>
              <View
                style={{
                  backgroundColor: '#fffbeb',
                  borderColor: '#fde68a',
                  borderWidth: 1,
                  borderRadius: 12,
                  padding: 14,
                  flexDirection: 'row',
                  gap: 10,
                  alignItems: 'flex-start',
                }}
              >
                <Ionicons name="time-outline" size={22} color="#b45309" />
                <Text style={{ flex: 1, color: '#92400e', fontSize: 13, lineHeight: 19, fontWeight: '600' }}>
                  {approvalMessage}
                </Text>
              </View>
              <PrimaryButton
                title="Return to Sign In"
                icon="log-in-outline"
                onPress={() => router.replace('/(auth)/login')}
              />
            </View>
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
