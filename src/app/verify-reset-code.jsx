import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { resendPasswordResetCode, verifyPasswordResetCode } from '@/services/api/customer-auth';
import { clearRecoveryToken, setRecoveryToken } from '@/services/recovery/recovery-session';

function retryAtFromResponse(response) {
  const header = response?.headers?.['retry-after'];
  if (header == null || String(header).trim() === '') return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Date.now() + seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? 0 : date;
}

export default function VerifyResetCodeScreen() {
  const params = useLocalSearchParams();
  const email = typeof params.email === 'string' ? params.email.trim() : '';
  const [code, setCode] = useState('');
  const [pending, setPending] = useState('');
  const [feedback, setFeedback] = useState('');
  const [verified, setVerified] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const inFlight = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    if (!retryAt || now >= retryAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [now, retryAt]);

  const waitSeconds = Math.max(0, Math.ceil((retryAt - now) / 1000));

  function updateRetry(response) {
    const currentTime = Date.now();
    const deadline = retryAtFromResponse(response);
    if (deadline > currentTime) {
      setNow(currentTime);
      setRetryAt(deadline);
    }
  }

  function goBack() {
    active.current = false;
    clearRecoveryToken();
    if (router.canGoBack()) router.back();
    else router.replace('/forgot-password');
  }

  async function verify() {
    if (inFlight.current || verified || !email) return;
    if (!code.trim()) {
      setFeedback('Please enter your reset code.');
      return;
    }
    inFlight.current = true;
    setPending('verify');
    setFeedback('');
    let accepted = false;
    try {
      const response = await verifyPasswordResetCode(email, code);
      if (!active.current) return;
      const token = response.data?.data?.resetToken;
      if (response.status !== 200 || response.data?.success !== true || typeof token !== 'string' || !token.trim()) {
        setFeedback('We could not complete verification. Please try again.');
        return;
      }
      setRecoveryToken(token);
      accepted = true;
      setVerified(true);
      router.replace('/reset-password');
    } catch (error) {
      if (!active.current) return;
      if (error.response?.status === 422 && error.response?.data?.error?.code === 'invalid_reset_code') {
        setFeedback('This code is invalid or has expired. Try again or resend the code.');
      } else {
        setFeedback('We could not verify your code. Please check your connection and try again.');
      }
    } finally {
      if (!accepted) inFlight.current = false;
      setPending('');
    }
  }

  async function resend() {
    if (inFlight.current || !email || Date.now() < retryAt) return;
    inFlight.current = true;
    setPending('resend');
    setFeedback('');
    try {
      const response = await resendPasswordResetCode(email);
      updateRetry(response);
      setFeedback('If an account exists for this email, a reset code has been requested.');
    } catch (error) {
      updateRetry(error.response);
      setFeedback('We could not request another code. Please try again.');
    } finally {
      inFlight.current = false;
      setPending('');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}>
            <Text style={styles.link}>‹ Back</Text>
          </Pressable>
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Enter reset code</Text>
          {email ? (
            <>
              <Text style={styles.description}>Enter the code sent to {email}.</Text>
              <Pressable accessibilityRole="button" onPress={() => { active.current = false; clearRecoveryToken(); router.replace('/forgot-password'); }} style={styles.changeEmail}>
                <Text style={styles.link}>Change email</Text>
              </Pressable>
              <View style={styles.form}>
                <Text style={styles.label}>Reset code</Text>
                <TextInput
                  accessibilityLabel="Reset code"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!pending && !verified}
                  onChangeText={(value) => { setCode(value); setFeedback(''); }}
                  onSubmitEditing={verify}
                  placeholder="Enter your code"
                  placeholderTextColor="#71817e"
                  returnKeyType="done"
                  style={styles.input}
                  value={code}
                />
                {!!feedback && <Text accessibilityRole="alert" style={styles.feedback}>{feedback}</Text>}
                <AppButton label={pending === 'verify' ? 'Verifying...' : 'Verify code'} onPress={verify} disabled={!!pending || verified} />
                <AppButton label={pending === 'resend' ? 'Sending...' : waitSeconds ? `Resend code (${waitSeconds}s)` : 'Resend code'} secondary onPress={resend} disabled={!!pending || !!waitSeconds || verified} />
              </View>
            </>
          ) : (
            <View style={styles.form}>
              <Text style={styles.description}>Start by requesting a code for your email address.</Text>
              <AppButton label="Go to Forgot password" onPress={() => router.replace('/forgot-password')} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, maxWidth: 650, width: '100%', alignSelf: 'center', justifyContent: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 12, marginBottom: 24 },
  link: { color: '#146c73', fontSize: 16, fontWeight: '600' },
  eyebrow: { color: '#146c73', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 34, fontWeight: '700', marginTop: 12 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24, marginTop: 12 },
  changeEmail: { alignSelf: 'flex-start', paddingVertical: 12 },
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  feedback: { color: '#5a6e6b', lineHeight: 20 },
});
