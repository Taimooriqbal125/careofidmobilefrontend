import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import {
  getCustomerClaims,
  getCustomerCoidChangeRequests,
  submitCustomerClaim,
  submitCustomerCoidChangeRequest,
} from '@/services/api/customer-coid';
import { getCustomerGeneration } from '@/services/auth/customer-session';

function responseMessage(error, fallback) {
  const message = error.response?.data?.error?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

function validateCoid(value) {
  return value.length >= 3 && value.length <= 32 && /^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(value)
    ? ''
    : 'Start with a letter and use 3-32 letters, numbers, dots, underscores, or hyphens.';
}

export function CustomerCoidRequests({ coid }) {
  const [requestPhase, setRequestPhase] = useState('loading');
  const [changeState, setChangeState] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [notice, setNotice] = useState('');
  const [requestedCoid, setRequestedCoid] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [claimCoid, setClaimCoid] = useState('');
  const [claimStatement, setClaimStatement] = useState('');
  const [claimEvidence, setClaimEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const active = useRef(false);
  const sequence = useRef(0);
  const actionInFlight = useRef(false);
  const mode = coid?.value ? 'change' : 'claim';
  const currentMode = useRef(mode);

  const refreshStatus = useCallback(async () => {
    const id = ++sequence.current;
    const generation = getCustomerGeneration();
    const current = () => active.current
      && id === sequence.current
      && generation === getCustomerGeneration();
    setRequestPhase('loading');
    setLoadError('');
    try {
      if (mode === 'change') {
        const nextState = await getCustomerCoidChangeRequests();
        if (!current()) return false;
        setChangeState(nextState);
      } else {
        const nextClaims = await getCustomerClaims();
        if (!current()) return false;
        setClaims(nextClaims);
      }
      setRequestPhase('ready');
      return true;
    } catch (failure) {
      if (current()) {
        setLoadError(responseMessage(failure, 'Could not load your request history. Please try again.'));
        setRequestPhase('error');
      }
      return false;
    }
  }, [mode]);

  useEffect(() => {
    active.current = true;
    currentMode.current = mode;
    Promise.resolve().then(() => {
      if (active.current) refreshStatus();
    });
    return () => {
      active.current = false;
      sequence.current += 1;
    };
  }, [mode, refreshStatus]);

  async function submitChangeRequest() {
    if (actionInFlight.current || requestPhase !== 'ready' || changeState?.pending || submitting) return;
    const nextCoid = requestedCoid.trim();
    const reason = changeReason.trim();
    const coidError = validateCoid(nextCoid);
    if (coidError) {
      setSubmitError(coidError);
      return;
    }
    if (nextCoid.toLowerCase() === coid.value.toLowerCase()) {
      setSubmitError('Enter a COID different from your current one.');
      return;
    }
    if (reason.length < 10 || reason.length > 1000) {
      setSubmitError('Enter a reason between 10 and 1,000 characters.');
      return;
    }

    actionInFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      const message = await submitCustomerCoidChangeRequest(nextCoid, reason);
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setRequestedCoid('');
      setChangeReason('');
      const refreshed = await refreshStatus();
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setNotice(refreshed ? message : `${message} Refresh your request status to see the update.`);
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      const message = responseMessage(failure, 'Could not submit your COID change request. Please try again.');
      await refreshStatus();
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setSubmitError(message);
    } finally {
      actionInFlight.current = false;
      if (active.current) setSubmitting(false);
    }
  }

  async function submitClaimRequest() {
    if (actionInFlight.current || requestPhase !== 'ready' || claims.some((claim) => claim.status === 'pending') || submitting) return;
    const targetCoid = claimCoid.trim();
    const statement = claimStatement.trim();
    const evidence = claimEvidence.trim();
    const coidError = validateCoid(targetCoid);
    if (coidError) {
      setSubmitError(coidError);
      return;
    }
    if (statement.length < 20 || statement.length > 2000) {
      setSubmitError('Explain your connection in 20-2,000 characters.');
      return;
    }
    if (evidence.length < 5 || evidence.length > 500) {
      setSubmitError('Enter an evidence reference between 5 and 500 characters.');
      return;
    }

    actionInFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      const message = await submitCustomerClaim(targetCoid, statement, evidence);
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setClaimCoid('');
      setClaimStatement('');
      setClaimEvidence('');
      const refreshed = await refreshStatus();
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setNotice(refreshed ? message : `${message} Refresh your claim status to see the update.`);
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      const message = responseMessage(failure, 'Could not submit your COID claim. Please try again.');
      await refreshStatus();
      if (!active.current || generation !== getCustomerGeneration() || currentMode.current !== mode) return;
      setSubmitError(message);
    } finally {
      actionInFlight.current = false;
      if (active.current) setSubmitting(false);
    }
  }

  const isBusy = requestPhase === 'loading' || submitting;
  const pendingClaim = claims.find((claim) => claim.status === 'pending');

  if (mode === 'change') {
    return <View style={styles.page}>
      <View style={styles.card}>
        <Pressable accessibilityRole="link" onPress={() => router.replace('/user/dashboard')}><Text style={styles.link}>{String.fromCharCode(8592)} Dashboard</Text></Pressable>
        <Text style={styles.pageTitle}>Request a COID change</Text>
        <Text style={styles.description}>The requested COID must be available and an administrator must approve the change.</Text>
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.success}>{notice}</Text>}
        {!!submitError && <Text accessibilityRole="alert" style={styles.error}>{submitError}</Text>}
        {requestPhase === 'loading' ? <ActivityIndicator color="#0866D9" /> : requestPhase === 'error' ? <><Text style={styles.error}>{loadError}</Text><Pressable onPress={refreshStatus}><Text style={styles.link}>Retry</Text></Pressable></> : changeState?.pending ? <View style={styles.pending}>
          <Text style={styles.requestText}><Text style={styles.bold}>Pending request:</Text> {changeState.pending.requestedCoid}</Text>
          <Text style={styles.requestText}><Text style={styles.bold}>Submitted:</Text> {changeState.pending.submittedAt} UTC</Text>
          <Text style={styles.requestText}>{changeState.pending.reason}</Text>
        </View> : coid.status === 'active' ? <View style={styles.form}>
          <Text style={styles.label}>Requested new COID</Text>
          <TextInput accessibilityLabel="Requested new COID" autoCapitalize="none" autoCorrect={false} editable={!isBusy} maxLength={32} placeholder="your-new-coid" onChangeText={(value) => { setRequestedCoid(value); setSubmitError(''); }} style={styles.input} value={requestedCoid} />
          <Text style={styles.label}>Reason for change</Text>
          <TextInput accessibilityLabel="Reason for change" editable={!isBusy} maxLength={1000} multiline placeholder="Explain why you are requesting this change." onChangeText={(value) => { setChangeReason(value); setSubmitError(''); }} style={[styles.input, styles.multiline]} textAlignVertical="top" value={changeReason} />
          <Pressable accessibilityRole="button" onPress={submitChangeRequest} disabled={isBusy} style={[styles.submit, isBusy && styles.disabled]}><Text style={styles.submitText}>{submitting ? 'Submitting...' : 'Submit request'}</Text></Pressable>
        </View> : <Text style={styles.help}>A COID change can only be requested while your COID is active.</Text>}
        {requestPhase === 'ready' && !!changeState?.history?.length && <>
          <Text style={styles.historyTitle}>Request history</Text>
          {changeState.history.map((item, index) => <View key={item.requestedCoid + ':' + item.submittedAt + ':' + index} style={styles.historyRow}>
            <Text style={styles.historyBullet}>{'\u2022'}</Text>
            <View style={styles.historyBody}>
              <Text style={[styles.requestText, styles.bold]}>{item.requestedCoid} · {item.status}</Text>
              <Text style={styles.requestText}>Submitted {item.submittedAt} UTC</Text>
              {!!item.processedAt && <Text style={styles.requestText}>Decided {item.processedAt} UTC</Text>}
              {!!item.decisionReason && <Text style={styles.requestText}>{item.decisionReason}</Text>}
            </View>
          </View>)}
        </>}
      </View>

    </View>;
  }

  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>Claim a placeholder COID</Text>
    {requestPhase === 'loading' ? <ActivityIndicator /> : requestPhase === 'error' ? <><Text style={styles.error}>{loadError}</Text><AppButton label="Retry status" onPress={refreshStatus} /></> : pendingClaim ? <Text style={styles.help}>Claim pending: {pendingClaim.coid}</Text> : <View style={styles.form}>
      <Text style={styles.label}>Placeholder COID</Text><TextInput style={styles.input} placeholder="coid-to-claim" value={claimCoid} onChangeText={setClaimCoid} />
      <Text style={styles.label}>Your connection</Text><TextInput style={[styles.input, styles.multiline]} placeholder="Explain your connection to this COID." multiline value={claimStatement} onChangeText={setClaimStatement} />
      <Text style={styles.label}>Evidence reference</Text><TextInput style={styles.input} placeholder="Evidence URL or reference" value={claimEvidence} onChangeText={setClaimEvidence} />
      {!!submitError && <Text style={styles.error}>{submitError}</Text>}
      <AppButton label={submitting ? 'Submitting...' : 'Submit claim'} onPress={submitClaimRequest} disabled={isBusy} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  page: { backgroundColor: '#F4F8FB', marginTop: 8 },
  header: { height: 35, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D0D2D4', justifyContent: 'center', paddingHorizontal: 9, marginBottom: 8 },
  brand: { color: '#142334', fontSize: 15, fontWeight: '800' },
  card: { marginHorizontal: 4, padding: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D1D8', borderRadius: 12, shadowColor: '#64748b', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  pageTitle: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 7 },
  description: { color: '#142334', fontSize: 13, lineHeight: 19, marginBottom: 15 },
  success: { backgroundColor: '#EDFEF4', borderLeftWidth: 4, borderLeftColor: '#1C643E', borderRadius: 5, paddingHorizontal: 12, paddingVertical: 9, color: '#14532D', fontSize: 13, lineHeight: 17, marginBottom: 11 },
  pending: { borderLeftWidth: 4, borderLeftColor: '#142334', borderRadius: 4, paddingHorizontal: 12, paddingVertical: 10 },
  requestText: { color: '#142334', fontSize: 13, lineHeight: 16 },
  bold: { fontWeight: '700' },
  historyTitle: { color: '#142334', fontSize: 17, lineHeight: 22, fontWeight: '700', marginTop: 14, marginBottom: 12 },
  historyRow: { flexDirection: 'row', marginBottom: 14 },
  historyBullet: { color: '#142334', fontSize: 13, lineHeight: 16, width: 17, paddingLeft: 4 },
  historyBody: { flex: 1 },
  section: { gap: 12, marginTop: 8 },
  sectionTitle: { color: '#142334', fontSize: 20, fontWeight: '700' },
  form: { gap: 12 },
  label: { color: '#142334', fontSize: 14, fontWeight: '700' },
  value: { color: '#142334', fontSize: 15, fontWeight: '700' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#8395aa', borderRadius: 8, paddingHorizontal: 10, color: '#142334', backgroundColor: '#fff', fontSize: 13 },
  multiline: { height: 96, paddingTop: 10, textAlignVertical: 'top' },
  help: { color: '#52647a', fontSize: 12, lineHeight: 16 },
  submit: { width: 124, height: 44, backgroundColor: '#0866D9', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.65 },
  error: { color: '#a12626', fontSize: 13, lineHeight: 19 },
  footer: { alignItems: 'center', marginTop: 26, paddingHorizontal: 8, gap: 7 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 15, rowGap: 5 },
  footerLink: { color: '#005A9C', fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
  copyright: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
