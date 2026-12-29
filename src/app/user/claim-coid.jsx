import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { getCustomerClaims, submitCustomerClaim } from '@/services/api/customer-coid';
import { getCustomerGeneration } from '@/services/auth/customer-session';

export default function ClaimCoidScreen() {
  const [coid, setCoid] = useState('');
  const [statement, setStatement] = useState('');
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState('loading');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const active = useRef(false);
  const sequence = useRef(0);
  const lock = useRef(false);
  const [pendingClaim, setPendingClaim] = useState(false);

  const load = useCallback(async () => {
    const request = ++sequence.current;
    const generation = getCustomerGeneration();
    setStatus('loading');
    try {
      const claims = await getCustomerClaims();
      if (!active.current || request !== sequence.current || generation !== getCustomerGeneration()) return;
      const pending = claims.find(claim => claim.status === 'pending');
      setPendingClaim(!!pending);
      setNotice(pending ? 'Claim pending: ' + pending.coid : '');
      setStatus('ready');
    } catch {
      if (active.current && request === sequence.current && generation === getCustomerGeneration()) setStatus('error');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    active.current = true;
    load();
    return () => { active.current = false; sequence.current += 1; };
  }, [load]));

  async function submit() {
    if (lock.current || status !== 'ready' || pendingClaim) return;
    const target = coid.trim(), connection = statement.trim(), reference = evidence.trim();
    if (!/^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(target)) {
      setError('Start with a letter and use 3–32 letters, numbers, dots, underscores, or hyphens.'); return;
    }
    if (connection.length < 20 || connection.length > 2000) {
      setError('Explain your connection in 20–2,000 characters.'); return;
    }
    if (reference.length < 5 || reference.length > 500) {
      setError('Enter an evidence reference between 5 and 500 characters.'); return;
    }
    lock.current = true; setSubmitting(true); setError('');
    const generation = getCustomerGeneration();
    try {
      const message = await submitCustomerClaim(target, connection, reference);
      if (!active.current || generation !== getCustomerGeneration()) return;
      setPendingClaim(true);
      setNotice(message); setCoid(''); setStatement(''); setEvidence('');
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      if (!failure.response || failure.response.status >= 500) {
        setError('The submission could not be confirmed. Checking your pending claims.');
        await load();
      } else {
        const message = failure.response?.data?.error?.message;
        setError(typeof message === 'string' && message.trim() ? message : 'Could not submit your claim. Please try again.');
      }
    } finally {
      lock.current = false;
      if (active.current && generation === getCustomerGeneration()) setSubmitting(false);
    }
  }

  const disabled = submitting || status !== 'ready' || pendingClaim;
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Text accessibilityRole="link" style={styles.link} onPress={() => router.dismissTo('/user/dashboard')}>{'\u2190 Back to dashboard'}</Text>
        <Text style={styles.title}>Claim an existing COID</Text>
        <Text style={styles.description}>Claims are accepted only for administrator-created claimable COIDs. Your email must already be verified, and an administrator will review the evidence before ownership changes.</Text>
        <Field label="COID" value={coid} onChangeText={setCoid} maxLength={32} editable={!disabled} />
        <Field label="Your connection to this COID" value={statement} onChangeText={setStatement}
          multiline maxLength={2000} editable={!disabled} style={styles.area} />
        <Field label="Ownership evidence reference" value={evidence} onChangeText={setEvidence}
          maxLength={500} editable={!disabled}
          hint="For example, an official website, registered organization reference, or public profile. Do not submit passwords or identity-document numbers." />
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {status === 'error' && <Text accessibilityRole="button" style={styles.error} onPress={load}>Could not load claim status. <Text style={styles.link}>Retry</Text></Text>}
        <PrimaryButton label={submitting ? 'Submitting...' : status === 'loading' ? 'Loading...' : 'Submit claim'}
          onPress={submit} disabled={disabled} style={styles.button} />
      </Card>
    </AppLayout>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 3, marginTop: 8 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 12 },
  description: { color: '#142334', fontSize: 14, lineHeight: 17, marginTop: 9 },
  area: { height: 98 },
  button: { alignSelf: 'flex-start', marginTop: 13 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 8 },
  notice: { color: '#142334', fontSize: 14, lineHeight: 19, marginTop: 10 },
});
