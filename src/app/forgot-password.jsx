import { useRef, useState } from 'react';
import { router } from 'expo-router';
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
import { requestPasswordReset } from '@/services/api/customer-auth';
import { clearRecoveryToken } from '@/services/recovery/recovery-session';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const inFlight = useRef(false);

  function goBack() {
    clearRecoveryToken();
    if (router.canGoBack()) router.back();
    else router.replace('/login');
  }

  async function submit() {
    if (inFlight.current || confirmed) return;
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    inFlight.current = true;
    clearRecoveryToken();
    setSubmitting(true);
    setError('');
    try {
      await requestPasswordReset(trimmedEmail);
      setSubmittedEmail(trimmedEmail);
      setConfirmed(true);
    } catch {
      inFlight.current = false;
      setError('We could not send your request. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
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
          <Text style={styles.title}>{confirmed ? 'Check your email' : 'Forgot password?'}</Text>
          {confirmed ? (
            <>
              <Text accessibilityLiveRegion="polite" style={styles.description}>
                If an account exists for this email, you’ll receive a reset code.
              </Text>
              <View style={styles.form}>
                <AppButton label="Enter reset code" onPress={() => router.push({ pathname: '/verify-reset-code', params: { email: submittedEmail } })} />
                <AppButton label="Change email" secondary onPress={() => { clearRecoveryToken(); inFlight.current = false; setConfirmed(false); }} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.description}>Enter your email to request a password-reset code.</Text>
              <View style={styles.form}>
                <Text style={styles.label}>Email address</Text>
                <TextInput
                  accessibilityLabel="Email address"
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  editable={!submitting}
                  keyboardType="email-address"
                  onChangeText={(value) => { clearRecoveryToken(); setEmail(value); setError(''); }}
                  onSubmitEditing={submit}
                  placeholder="you@example.com"
                  placeholderTextColor="#71817e"
                  returnKeyType="send"
                  style={styles.input}
                  value={email}
                />
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <AppButton label={submitting ? 'Sending...' : 'Send reset code'} onPress={submit} disabled={submitting} />
              </View>
            </>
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
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  error: { color: '#a22', lineHeight: 20 },
});
