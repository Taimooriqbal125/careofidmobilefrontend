import { PasswordInput } from '@/components/PasswordInput';
import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { decideClaim, getClaimDetail } from '@/services/api/admin-claims';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

function Row({ label, value }) {
  const display = typeof value === 'string' && value.trim() ? value : 'Not provided';
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{display}</Text></View>;
}

export default function ClaimDetailScreen() {
  const params = useLocalSearchParams();
  const rawId = typeof params.id === 'string' ? params.id : '';
  const number = /^[1-9]\d*$/.test(rawId) ? Number(rawId) : 0;
  const id = Number.isSafeInteger(number) ? number : 0;
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const eligible = ['admin', 'superadmin'].includes(session.admin?.role);
  const owner = session.authenticated && eligible ? `${generation}:${session.admin.id}:${session.admin.role}:${id}` : null;
  const [result, setResult] = useState({ owner: null, claim: null, error: '', loading: false });
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const decisionPending = useRef(false);
  const [decision, setDecision] = useState('');
  const [decisionOwner, setDecisionOwner] = useState(null);
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [phase, setPhase] = useState('idle');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!owner || pending.current?.owner === owner) return;
    if (!id) { setResult({ owner, claim: null, error: 'This claim ID is invalid.', loading: false }); return; }
    const requestId = ++sequence.current;
    pending.current = { owner, id: requestId };
    setResult((current) => ({ owner, claim: current.owner === owner ? current.claim : null, error: '', loading: true }));
    try {
      const claim = await getClaimDetail(id);
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) setResult({ owner, claim, error: '', loading: false });
    } catch (error) {
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) {
        const unavailable = error.response?.status === 404 || error.response?.status === 403;
        setResult((current) => ({ owner, claim: !unavailable && current.owner === owner ? current.claim : null, error: unavailable ? 'This claim is unavailable or you do not have access.' : 'Could not load this claim. Please try again.', loading: false }));
      }
    } finally {
      if (pending.current?.id === requestId) pending.current = null;
    }
  }, [owner, generation, id]);

  useEffect(() => {
    let current = true;
    active.current = true;
    decisionPending.current = false;
    Promise.resolve().then(() => {
      if (!current) return;
      setDecision(''); setDecisionOwner(null); setReason(''); setPassword(''); setDecisionError(''); setPhase('idle'); setNotice('');
      if (owner) load();
    });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  const visible = owner && result.owner === owner ? result : { claim: null, error: '', loading: !!owner };
  const claim = visible.claim;
  function backToList() { if (router.canGoBack()) router.back(); else router.replace('/admin/claims'); }
  function closeConfirmation() {
    if (decisionPending.current) return;
    setDecision(''); setDecisionOwner(null); setReason(''); setPassword(''); setDecisionError('');
  }
  async function checkStatus(message) {
    setPhase('checking');
    try {
      const updated = await getClaimDetail(id);
      if (!active.current || generation !== getAdminGeneration()) return;
      setResult({ owner, claim: updated, error: '', loading: false });
      setNotice(message || `Current claim status: ${updated.status}.`);
      setPhase('idle');
    } catch {
      if (active.current && generation === getAdminGeneration()) {
        setPhase('unknown');
        setNotice(message ? `${message} Could not reload the claim. Check status before taking another action.` : 'Could not check the claim status. Please try again.');
      }
    }
  }
  async function submitDecision() {
    if (decisionPending.current || pending.current || !eligible || decisionOwner !== owner || phase !== 'idle' || !claim || claim.status !== 'pending' || !decision) return;
    const trimmedReason = reason.trim();
    const length = Array.from(trimmedReason).length;
    if (length < 10 || length > 1000) { setDecisionError('Enter a reason between 10 and 1,000 characters.'); return; }
    if (!password) { setDecisionError('Enter your current administrator password.'); return; }
    const lock = {};
    decisionPending.current = lock;
    sequence.current += 1; pending.current = null;
    setPhase('submitting'); setDecisionError(''); setNotice('');
    try {
      const updated = await decideClaim(claim.id, decision, trimmedReason, password);
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setPassword(''); setReason(''); setDecision('');
      setResult({ owner, claim: updated, error: '', loading: false });
      await checkStatus(`Claim ${updated.status}.`);
    } catch (failure) {
      if (generation !== getAdminGeneration()) return;
      const status = failure.response?.status;
      const code = failure.response?.data?.error?.code;
      if ((status === 409 && code === 'decision_conflict') || !failure.response || status >= 500) {
        markCoidQueuesChanged();
        if (!active.current) return;
        setPassword(''); setReason(''); setDecision('');
        await checkStatus(status === 409 ? 'This claim may already have been decided.' : 'The decision outcome could not be confirmed.');
      } else if (active.current) {
        setPassword('');
        setDecisionError(status === 403 && code === 'current_password_required' ? 'Your administrator password is incorrect.' : status === 422 && code === 'validation_error' && typeof failure.response?.data?.error?.message === 'string' ? failure.response.data.error.message : 'The decision could not be submitted. Please check your access and try again.');
        setPhase('idle');
      }
    } finally { if (decisionPending.current === lock) decisionPending.current = false; }
  }
  async function retryStatus() {
    if (decisionPending.current) return;
    const lock = {};
    decisionPending.current = lock;
    try { await checkStatus(''); } finally { if (decisionPending.current === lock) decisionPending.current = false; }
  }
  function openConfirmation(action) { setDecisionOwner(owner); setReason(''); setPassword(''); setDecisionError(''); setDecision(action); }
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={!!claim && visible.loading} onRefresh={phase === 'idle' ? load : undefined} enabled={phase === 'idle'} tintColor="#146c73" colors={['#146c73']} />}>
        <Text style={styles.title}>Ownership claim</Text>
        {!eligible && <Text accessibilityRole="alert" style={styles.error}>You do not have access to ownership claims.</Text>}
        {visible.loading && !claim && <ActivityIndicator accessibilityLabel="Loading claim" color="#146c73" size="large" />}
        {!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{claim ? 'Could not refresh. Showing the last loaded details.' : visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /><AppButton label="Back to claims" onPress={backToList} /></View>}
        {claim && <View style={styles.card}>
          <Row label="Claim" value={`#${claim.id}`} />
          <Row label="Claimant" value={claim.claimant} />
          <Row label="Claimant email" value={claim.email} />
          <Row label="Claimed COID" value={claim.coid} />
          <Row label="Status" value={claim.status} />
          <Row label="Statement" value={claim.statement} />
          <Row label="Evidence reference" value={claim.evidenceReference} />
          <Row label="Submitted" value={formatTimestamp(claim.submittedAt)} />
          <Row label="Decision reason" value={claim.decisionReason} />
          <Row label="Reviewed by" value={claim.processedBy} />
          <Row label="Reviewed at" value={formatTimestamp(claim.processedAt)} />
        </View>}
        {claim && <>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Submitting decision' : 'Checking claim status'} color="#146c73" />}
          {phase === 'unknown' && <AppButton label="Check status" onPress={retryStatus} />}
          {phase === 'idle' && !visible.loading && claim.status === 'pending' && eligible && <><AppButton label="Review approval" onPress={() => openConfirmation('approve')} /><AppButton label="Review rejection" secondary onPress={() => openConfirmation('reject')} /></>}
        </>}
      </ScrollView>
      <Modal visible={!!decision && decisionOwner === owner} transparent animationType="slide" onRequestClose={closeConfirmation}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <SafeAreaView style={styles.modalSafe}>
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <Text style={styles.title}>{decision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}</Text>
              <Text style={styles.value}>Claimant: {claim?.claimant || claim?.email || 'Not provided'}</Text>
              <Text style={styles.value}>Claimed COID: {claim?.coid || 'Not provided'}</Text>
              <Text style={styles.value}>{decision === 'approve' ? 'Approval transfers this COID to the claimant and supersedes other pending claims for it.' : 'Rejection does not transfer ownership of this COID.'}</Text>
              <Text style={styles.label}>Decision reason (10–1,000 characters)</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Explain your decision" accessibilityLabel="Decision reason" value={reason} onChangeText={setReason} multiline editable={phase === 'idle'} style={[styles.input, styles.reason]} />
              <Text style={styles.label}>Administrator password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your administrator password" accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} editable={phase === 'idle'} style={styles.input} />
              {!!decisionError && <Text accessibilityRole="alert" style={styles.error}>{decisionError}</Text>}
              <AppButton label={phase === 'submitting' ? 'Submitting...' : decision === 'approve' ? 'Approve claim' : 'Reject claim'} onPress={submitDecision} disabled={phase !== 'idle'} />
              <AppButton label="Cancel" secondary onPress={closeConfirmation} disabled={phase !== 'idle'} />
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 16 },
  row: { gap: 5 },
  label: { color: '#5a6e6b', fontSize: 14, fontWeight: '600' },
  value: { color: '#172b2b', fontSize: 16, lineHeight: 23 },
  errorBox: { gap: 12 },
  error: { color: '#a22', lineHeight: 22 },
  notice: { color: '#146c73', lineHeight: 22 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSafe: { maxHeight: '90%', backgroundColor: '#f6f8f7', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalContent: { padding: 24, gap: 14 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  reason: { minHeight: 100, textAlignVertical: 'top' },
});
