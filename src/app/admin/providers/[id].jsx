import { PasswordInput } from '@/components/PasswordInput';
import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getAdminProvider, updateProviderModeration } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

const states = ['pending', 'active', 'disabled', 'rejected'];

function Row({ label, value }) {
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text selectable style={styles.value}>{typeof value === 'string' && value.trim() ? value : 'Not provided'}</Text></View>;
}

export default function ProviderDetailScreen() {
  const params = useLocalSearchParams();
  const rawId = typeof params.id === 'string' ? params.id : '';
  useEffect(() => { if (/^[1-9]\d*$/.test(rawId)) router.replace({pathname:'/admin/providers/new',params:{providerId:rawId}}); }, [rawId]);
  const parsed = /^[1-9]\d*$/.test(rawId) ? Number(rawId) : 0;
  const id = Number.isSafeInteger(parsed) ? parsed : 0;
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}:${id}` : null;
  const [result, setResult] = useState({ owner: null, provider: null, error: '', loading: false });
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const decisionPending = useRef(null);
  const [decision, setDecision] = useState('');
  const [decisionOwner, setDecisionOwner] = useState(null);
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [sample, setSample] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [phase, setPhase] = useState('idle');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!owner || pending.current?.owner === owner || decisionPending.current) return;
    if (!id) { setResult({ owner, provider: null, error: 'This provider ID is invalid.', loading: false }); return; }
    const requestId = ++sequence.current;
    pending.current = { owner, id: requestId };
    setResult((current) => ({ owner, provider: current.owner === owner ? current.provider : null, error: '', loading: true }));
    try {
      const provider = await getAdminProvider(id);
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) setResult({ owner, provider, error: '', loading: false });
    } catch (error) {
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) {
        const unavailable = error.response?.status === 404 || error.response?.status === 403;
        setResult((current) => ({ owner, provider: !unavailable && current.owner === owner ? current.provider : null, error: unavailable ? 'This provider is unavailable or you do not have access.' : 'Could not load this provider. Please try again.', loading: false }));
      }
    } finally { if (pending.current?.id === requestId) pending.current = null; }
  }, [owner, generation, id]);

  useEffect(() => {
    let current = true;
    active.current = true;
    decisionPending.current = null;
    Promise.resolve().then(() => {
      if (!current) return;
      setDecision(''); setDecisionOwner(null); setReason(''); setPassword(''); setDecisionError(''); setPhase('idle'); setNotice('');
      if (owner) load();
    });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  useFocusEffect(useCallback(() => { let current = true; Promise.resolve().then(() => { if (current && active.current && phase === 'idle') load(); }); return () => { current = false; }; }, [load, phase]));

  const visible = owner && result.owner === owner ? result : { provider: null, error: '', loading: !!owner };
  const provider = visible.provider;
  const canWrite = ['admin', 'superadmin'].includes(session.admin?.role);
  function backToList() { if (router.canGoBack()) router.back(); else router.replace('/admin/providers'); }
  function closeConfirmation() {
    if (decisionPending.current) return;
    setDecision(''); setDecisionOwner(null); setReason(''); setPassword(''); setDecisionError('');
  }
  function openConfirmation(status) { setDecisionOwner(owner); setReason(''); setPassword(''); setSample(''); setDecisionError(''); setDecision(status); }
  async function checkStatus(message) {
    setPhase('checking');
    try {
      const updated = await getAdminProvider(id);
      if (!active.current || generation !== getAdminGeneration()) return;
      setResult({ owner, provider: updated, error: '', loading: false });
      setNotice(message ? `${message} Current status: ${updated.moderationStatus}.` : `Current status: ${updated.moderationStatus}.`);
      setPhase('idle');
    } catch {
      if (active.current && generation === getAdminGeneration()) {
        setPhase('unknown');
        setNotice(message ? `${message} Could not reload the provider. Check status before another change.` : 'The outcome is unknown. Check status before another change.');
      }
    }
  }
  async function submitDecision() {
    if (decisionPending.current || pending.current || !canWrite || decisionOwner !== owner || phase !== 'idle' || !provider || !states.includes(decision) || provider.moderationStatus === decision) return;
    const trimmedReason = reason.trim();
    const length = Array.from(trimmedReason).length;
    if (length < 10 || length > 1000) { setDecisionError('Enter a reason between 10 and 1,000 characters.'); return; }
    if (!password) { setDecisionError('Enter your current administrator password.'); return; }
    const lock = {}; decisionPending.current = lock;
    sequence.current += 1; pending.current = null;
    setPhase('submitting'); setDecisionError(''); setNotice('');
    try {
      const updated = await updateProviderModeration(provider.id, decision, trimmedReason, password, sample.trim());
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setPassword(''); setReason(''); setDecision('');
      setResult({ owner, provider: updated, error: '', loading: false });
      await checkStatus('Provider update saved.');
    } catch (error) {
      if (generation !== getAdminGeneration()) return;
      const status = error.response?.status;
      const code = error.response?.data?.error?.code;
      if (!error.response || status >= 500 || status === 404 || status === 409) {
        markCoidQueuesChanged();
        if (!active.current) return;
        setPassword(''); setReason(''); setDecision('');
        await checkStatus(status === 404 ? 'The provider may no longer be available.' : 'The update outcome could not be confirmed.');
      } else if (active.current) {
        setPassword('');
        setDecisionError(status === 403 && code === 'current_password_required' ? 'Your administrator password is incorrect.' : status === 422 && code === 'validation_error' && typeof error.response?.data?.error?.message === 'string' ? error.response.data.error.message : 'Could not update this provider. Please check your access and try again.');
        setPhase('idle');
      }
    } finally { if (decisionPending.current === lock) decisionPending.current = null; }
  }
  async function retryStatus() {
    if (decisionPending.current) return;
    const lock = {}; decisionPending.current = lock;
    try { await checkStatus(''); } finally { if (decisionPending.current === lock) decisionPending.current = null; }
  }
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={!!provider && visible.loading} onRefresh={phase === 'idle' ? load : undefined} enabled={phase === 'idle'} tintColor="#146c73" colors={['#146c73']} />}>
      <Text style={styles.title}>Provider details</Text>
      {visible.loading && !provider && <ActivityIndicator accessibilityLabel="Loading provider" color="#146c73" size="large" />}
      {!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{provider ? 'Could not refresh. Showing the last loaded details.' : visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /><AppButton label="Back to providers" secondary onPress={backToList} /></View>}
      {provider && <View style={styles.card}>
        <Row label="Name" value={provider.displayName} /><Row label="Provider key" value={provider.slug} /><Row label="Moderation status" value={provider.moderationStatus} /><Row label="Origin" value={provider.provenance} /><Row label="Input type" value={provider.inputKind} /><Row label="URL template" value={provider.urlTemplate} /><Row label="Reviewed at" value={formatTimestamp(provider.reviewedAt)} />
      </View>}
      {provider && <>
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
        {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Saving provider' : 'Checking provider status'} color="#146c73" />}
        {phase === 'unknown' && <><AppButton label="Check status" onPress={retryStatus} /><AppButton label="Back to providers" secondary onPress={backToList} /></>}
        {canWrite && phase === 'idle' && !visible.loading && <><AppButton label="Edit provider details" onPress={() => router.push({ pathname: '/admin/providers/edit/[id]', params: { id: String(id) } })} /><Text style={styles.section}>Review decision</Text>{states.filter((status) => status !== provider.moderationStatus).map((status) => <AppButton key={status} label={`Change status to ${status}`} secondary onPress={() => openConfirmation(status)} />)}</>}
      </>}
    </ScrollView>
    <Modal visible={!!decision && decisionOwner === owner} transparent animationType="slide" onRequestClose={closeConfirmation}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={styles.modalSafe}><ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Confirm review decision</Text>
          <Text style={styles.value}>Provider: {provider?.displayName || 'Not provided'}</Text><Text style={styles.value}>Key: {provider?.slug || 'Not provided'}</Text>
          <Text style={styles.value}>Change moderation status from {provider?.moderationStatus} to {decision}.</Text>
          <Text style={styles.label}>Administrative reason (10–1,000 characters)</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="Explain the reason for this change" accessibilityLabel="Administrative reason" value={reason} onChangeText={setReason} multiline editable={phase === 'idle'} style={[styles.input, styles.reason]} />
          <Text style={styles.label}>Sample destination (optional)</Text><Text style={styles.value}>Used to validate the current template. For LinkedIn, use in/example-user or company/example-company.</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="e.g. example-user" accessibilityLabel="Sample destination" value={sample} onChangeText={setSample} autoCapitalize="none" autoCorrect={false} editable={phase === 'idle'} style={styles.input} /><Text style={styles.label}>Administrator password</Text><PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your administrator password" accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} editable={phase === 'idle'} style={styles.input} />
          {!!decisionError && <Text accessibilityRole="alert" style={styles.error}>{decisionError}</Text>}
          <AppButton label={phase === 'submitting' ? 'Saving...' : `Confirm status: ${decision}`} onPress={submitDecision} disabled={phase !== 'idle'} /><AppButton label="Cancel" secondary onPress={closeConfirmation} disabled={phase !== 'idle'} />
        </ScrollView></SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 16 },
  row: { gap: 5 }, label: { color: '#5a6e6b', fontSize: 14, fontWeight: '600' }, value: { color: '#172b2b', fontSize: 16, lineHeight: 24 }, errorBox: { gap: 12 }, error: { color: '#a22', lineHeight: 22 },
  notice: { color: '#146c73', lineHeight: 22 }, section: { color: '#172b2b', fontSize: 19, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }, modalSafe: { maxHeight: '90%', backgroundColor: '#f6f8f7', borderTopLeftRadius: 24, borderTopRightRadius: 24 }, modalContent: { padding: 24, gap: 14 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 }, reason: { minHeight: 100, textAlignVertical: 'top' },
});
