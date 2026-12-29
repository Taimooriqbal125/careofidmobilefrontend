import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { emailChangeAction, getPendingEmailChange } from '@/services/api/customer-email';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';

export default function ChangeEmailScreen() {
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [restart, setRestart] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);

  const load = useCallback(async () => {
    const generation = getCustomerGeneration();
    setLoading(true);
    try {
      const pending = await getPendingEmailChange();
      if (active.current && generation === getCustomerGeneration()) {
        setRequest(pending); setLoaded(true);
      }
    } catch {
      if (active.current && generation === getCustomerGeneration()) {
        setLoaded(false); setError('Could not load the email change status.');
      }
    } finally {
      if (active.current && generation === getCustomerGeneration()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    active.current = true;
    Promise.resolve().then(() => { if (active.current) load(); });
    return () => { active.current = false; };
  }, [load]);

  async function action(path, data) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    const generation = getCustomerGeneration();
    try {
      const result = await emailChangeAction(path, data);
      if (!active.current || generation !== getCustomerGeneration()) return;
      setPassword(''); setCode('');
      if (result.reauthenticationRequired === true) {
        await signOutCustomer();
        return;
      }
      if (path === 'change-requests') setRestart(false);
      setNotice(result.message);
      await load();
    } catch (failure) {
      if (active.current && generation === getCustomerGeneration()) {
        setPassword('');
        setError(failure.response?.data?.error?.message || 'Could not confirm the result. Refresh the status before trying again.');
        await load();
      }
    } finally {
      lock.current = false;
      if (active.current && generation === getCustomerGeneration()) setBusy(false);
    }
  }

  const verifying = request && !restart;
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text accessibilityRole="link" style={styles.link} onPress={() => router.dismissTo('/user/dashboard')}>{'\u2190 Dashboard'}</Text>
          <Text style={styles.title}>Change email address</Text>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.success}>{notice}</Text>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {loading ? <ActivityIndicator accessibilityLabel="Loading email change status" color="#0866D9" /> : !loaded ?
            <Text accessibilityRole="button" style={styles.link} onPress={load}>Retry</Text> : verifying ? <>
              <Text style={styles.description}>Enter the code sent to your {request.status === 'pending_current' ? 'current' : 'new'} email address. Your current email stays active until both steps finish.</Text>
              <Text style={styles.codeLabel}>Six-digit code</Text>
              <PublicInput accessibilityLabel="Six-digit code" value={code}
                onChangeText={value => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} editable={!busy}
                onSubmitEditing={() => { if (/^[0-9]{6}$/.test(code)) action('verify', { code }); }} />
              <PrimaryButton label={busy ? 'Please wait...' : 'Verify code'} disabled={busy || !/^[0-9]{6}$/.test(code)}
                onPress={() => action('verify', { code })} style={styles.verifyButton} />
              <PrimaryButton label="Send a new code" disabled={busy} onPress={() => action('resend', {})} style={styles.resendButton} />
              <Text accessibilityRole="link" disabled={busy} style={styles.cancel} onPress={() => {
                if (lock.current) return;
                setRestart(true); setNewEmail(''); setPassword(''); setReason(''); setCode(''); setNotice(''); setError('');
              }}>Cancel and use a different email address</Text>
            </> : <>
              <Field label="New email address" value={newEmail} onChangeText={setNewEmail}
                placeholder="you@example.com" keyboardType="email-address" autoComplete="email" editable={!busy} />
              <Field label="Reason for change" value={reason} onChangeText={setReason}
                placeholder="Explain why you are changing your email." multiline maxLength={1000} editable={!busy} />
              <Field label="Current password" value={password} onChangeText={setPassword}
                placeholder="Enter your current password" secureTextEntry autoComplete="current-password" editable={!busy} />
              <PrimaryButton label={busy ? 'Starting...' : 'Start email change'}
                disabled={busy || !newEmail.trim() || !password || reason.trim().length < 10 || reason.trim().length > 1000}
                onPress={() => action('change-requests', { newEmail: newEmail.trim(), currentPassword: password, reason: reason.trim() })}
                style={styles.startButton} />
            </>}
        </Card>
      </AppLayout>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 3, marginTop: 8, paddingBottom: 20 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 12 },
  success: { backgroundColor: '#EDFEF4', color: '#14532D', borderLeftWidth: 4, borderLeftColor: '#1C643E',
    borderRadius: 5, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, lineHeight: 17, marginTop: 10 },
  description: { color: '#142334', fontSize: 14, lineHeight: 17, marginTop: 10 },
  codeLabel: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700', marginTop: 9 },
  verifyButton: { alignSelf: 'flex-start', marginTop: 4 },
  resendButton: { alignSelf: 'flex-start', marginTop: 1 },
  startButton: { alignSelf: 'flex-start', marginTop: 12 },
  cancel: { color: '#005A9C', fontSize: 14, lineHeight: 19, textDecorationLine: 'underline', marginTop: 9 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 10 },
});
