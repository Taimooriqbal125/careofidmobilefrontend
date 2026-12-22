import { PasswordInput } from '@/components/PasswordInput';
import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { decideCoidChange, getCoidChangeDetail } from '@/services/api/admin-coid-changes';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

function Row({ label, value }) {
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value || 'Not provided'}</Text></View>;
}

export default function CoidChangeDetailScreen() {
  const params = useLocalSearchParams();
  const rawId = typeof params.id === 'string' ? params.id : '';
  const numericId = /^[1-9]\d*$/.test(rawId) ? Number(rawId) : 0;
  const id = Number.isSafeInteger(numericId) ? numericId : 0;
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}:${id}` : null;
  const [result, setResult] = useState({ owner: null, item: null, error: '', loading: false });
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
    if (!id) { setResult({ owner, item: null, error: 'This request ID is invalid.', loading: false }); return; }
    const requestId = ++sequence.current;
    pending.current = { owner, id: requestId };
    setResult({ owner, item: null, error: '', loading: true });
    try {
      const item = await getCoidChangeDetail(id);
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) setResult({ owner, item, error: '', loading: false });
    } catch (error) {
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) {
        const unavailable = error.response?.status === 404 || error.response?.status === 403;
        setResult({ owner, item: null, error: unavailable ? 'This request is unavailable or you do not have access.' : 'Could not load this request. Please try again.', loading: false });
      }
    } finally {
      if (pending.current?.id === requestId) pending.current = null;
    }
  }, [owner, generation, id]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  function backToList() { if (router.canGoBack()) router.back(); else router.replace('/admin/coid-change-requests'); }
  function closeConfirmation() {
    if (decisionPending.current) return;
    setDecision(''); setDecisionOwner(null); setReason(''); setPassword(''); setDecisionError('');
  }

  async function checkStatus(message) {
    setPhase('checking');
    try {
      const item = await getCoidChangeDetail(id);
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setResult({ owner, item, error: '', loading: false });
      setNotice(message || (item.status === 'pending' ? 'The request is still pending. Review it before trying again.' : `Current status: ${item.status}.`));
      setPhase('idle');
    } catch {
      if (active.current && generation === getAdminGeneration()) {
        setPhase('unknown');
        setNotice(message ? `${message} Could not reload the request. Check status before taking another action.` : 'The outcome is unknown. Check status before taking another action.');
      }
    }
  }

  async function submitDecision() {
    if (decisionPending.current || !decision || decisionOwner !== owner || phase !== 'idle' || !visible.item || visible.item.status !== 'pending' || !['admin', 'superadmin'].includes(session.admin?.role)) return;
    const trimmedReason = reason.trim();
    const length = Array.from(trimmedReason).length;
    if (length < 10 || length > 1000) { setDecisionError('Enter a reason between 10 and 1,000 characters.'); return; }
    if (!password) { setDecisionError('Enter your current administrator password.'); return; }
    decisionPending.current = true;
    setPhase('submitting');
    setDecisionError('');
    setNotice('');
    try {
      await decideCoidChange(visible.item.id, decision, trimmedReason, password);
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setPassword(''); setReason(''); setDecision('');
      await checkStatus('Decision recorded.');
    } catch (failure) {
      if (generation !== getAdminGeneration()) return;
      const status = failure.response?.status;
      const code = failure.response?.data?.error?.code;
      if (status === 409 && code === 'decision_conflict') {
        markCoidQueuesChanged();
        if (!active.current) return;
        setPassword(''); setDecision('');
        await checkStatus('The request or COID may have changed.');
      } else if (!failure.response || status >= 500) {
        markCoidQueuesChanged();
        if (!active.current) return;
        setPassword(''); setDecision('');
        await checkStatus('The decision outcome could not be confirmed.');
      } else if (active.current) {
        setPassword('');
        setDecisionError(status === 403 && code === 'current_password_required'
          ? 'Your administrator password is incorrect.'
          : status === 422 && code === 'validation_error' && typeof failure.response?.data?.error?.message === 'string'
            ? failure.response.data.error.message
            : 'The decision could not be submitted. Please check your access and try again.');
        setPhase('idle');
      }
    } finally {
      decisionPending.current = false;
    }
  }

  async function retryStatus() {
    if (decisionPending.current) return;
    decisionPending.current = true;
    try { await checkStatus(''); } finally { decisionPending.current = false; }
  }

  const visible = owner && result.owner === owner ? result : { item: null, error: '', loading: true };
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>COID change request</Text>
        {visible.loading && <ActivityIndicator accessibilityLabel="Loading request" color="#146c73" size="large" />}
        {!!visible.error && <><Text accessibilityRole="alert" style={styles.error}>{visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /><AppButton label="Back to requests" secondary onPress={backToList} /></>}
        {visible.item && <><View style={styles.card}>
          <Row label="Request" value={`#${visible.item.id}`} />
          <Row label="Current COID" value={visible.item.currentCoid} />
          <Row label="Requested COID" value={visible.item.requestedCoid} />
          <Row label="Status" value={visible.item.status} />
          <Row label="Name" value={visible.item.name} />
          <Row label="Email" value={visible.item.email} />
          <Row label="Reason" value={visible.item.reason} />
          <Row label="Submitted" value={formatTimestamp(visible.item.submittedAt)} />
          {visible.item.decisionReason && <Row label="Decision reason" value={visible.item.decisionReason} />}
          {visible.item.processedBy && <Row label="Processed by" value={visible.item.processedBy} />}
          {visible.item.processedAt && <Row label="Processed" value={formatTimestamp(visible.item.processedAt)} />}
        </View>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Submitting decision' : 'Checking request status'} color="#146c73" />}
          {phase === 'unknown' && <AppButton label="Check status" onPress={retryStatus} />}
          {phase === 'idle' && visible.item.status === 'pending' && ['admin', 'superadmin'].includes(session.admin?.role) && <><AppButton label="Review approval" onPress={() => { setReason(''); setPassword(''); setDecisionOwner(owner); setDecision('approve'); setDecisionError(''); }} /><AppButton label="Review rejection" secondary onPress={() => { setReason(''); setPassword(''); setDecisionOwner(owner); setDecision('reject'); setDecisionError(''); }} /></>}
          <AppButton label="Refresh request" secondary onPress={load} disabled={visible.loading || phase !== 'idle'} />
        </>}
      </ScrollView>
      <Modal visible={!!decision && decisionOwner === owner} transparent animationType="slide" onRequestClose={closeConfirmation}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <SafeAreaView style={styles.modalSafe}>
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <Text style={styles.title}>{decision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}</Text>
              <Text style={styles.value}>{visible.item?.name || visible.item?.email}</Text>
              <Text style={styles.value}>{visible.item?.currentCoid} → {visible.item?.requestedCoid}</Text>
              <Text style={styles.label}>Decision reason (10–1,000 characters)</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Explain your decision" accessibilityLabel="Decision reason" value={reason} onChangeText={setReason} multiline editable={phase === 'idle'} style={[styles.input, styles.reason]} />
              <Text style={styles.label}>Administrator password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your administrator password" accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} editable={phase === 'idle'} style={styles.input} />
              {!!decisionError && <Text accessibilityRole="alert" style={styles.error}>{decisionError}</Text>}
              <AppButton label={phase === 'submitting' ? 'Submitting...' : decision === 'approve' ? 'Approve COID change' : 'Reject request'} onPress={submitDecision} disabled={phase !== 'idle'} />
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
  row: { gap: 5 }, label: { color: '#5a6e6b', fontSize: 14 }, value: { color: '#172b2b', fontSize: 16, lineHeight: 23 },
  error: { color: '#a22', lineHeight: 22 },
  notice: { color: '#146c73', lineHeight: 22 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSafe: { maxHeight: '90%', backgroundColor: '#f6f8f7', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalContent: { padding: 24, gap: 14 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  reason: { minHeight: 100, textAlignVertical: 'top' },
});
