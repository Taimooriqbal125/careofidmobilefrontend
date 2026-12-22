import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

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
  const history = mode === 'change'
    ? (changeState?.history ?? []).filter((item) => item.status !== 'pending')
    : claims.filter((claim) => claim.status !== 'pending');

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>
        {mode === 'change' ? 'COID change requests' : 'Claim a placeholder COID'}
      </Text>

      {requestPhase === 'loading' ? (
        <ActivityIndicator accessibilityLabel="Loading COID request status" color="#146c73" />
      ) : requestPhase === 'error' ? (
        <>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>
          {!!submitError && <Text accessibilityRole="alert" style={styles.error}>{submitError}</Text>}
          <AppButton label="Retry status" onPress={refreshStatus} disabled={isBusy} />
        </>
      ) : (
        <>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          {!!submitError && <Text accessibilityRole="alert" style={styles.error}>{submitError}</Text>}

          {mode === 'change' ? (
            <>
              {changeState?.pending ? (
                <View style={styles.card}>
                  <Text style={styles.label}>Request pending</Text>
                  <Text style={styles.value}>{changeState.pending.requestedCoid}</Text>
                  <Text style={styles.help}>Submitted {formatTimestamp(changeState.pending.submittedAt)}</Text>
                  <Text style={styles.help}>{changeState.pending.reason}</Text>
                </View>
              ) : coid.status === 'active' ? (
                <View style={styles.form}>
                  <Text style={styles.help}>Request a different COID. An administrator must approve the change.</Text>
                  <Text style={styles.label}>Requested COID</Text>
                  <TextInput
                    accessibilityLabel="Requested COID"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isBusy}
                    maxLength={32}
                    onChangeText={(value) => { setRequestedCoid(value); setSubmitError(''); }}
                    placeholder="Enter your desired COID"
                    placeholderTextColor="#5a6e6b"
                    style={styles.input}
                    value={requestedCoid}
                  />
                  <Text style={styles.label}>Reason</Text>
                  <TextInput
                    accessibilityLabel="Reason for COID change"
                    editable={!isBusy}
                    maxLength={1000}
                    multiline
                    onChangeText={(value) => { setChangeReason(value); setSubmitError(''); }}
                    placeholder="Explain why you are requesting this change."
                    placeholderTextColor="#5a6e6b"
                    style={[styles.input, styles.multiline]}
                    textAlignVertical="top"
                    value={changeReason}
                  />
                  <Text style={styles.help}>10-1,000 characters.</Text>
                  <AppButton
                    label={submitting ? 'Submitting...' : 'Request COID change'}
                    onPress={submitChangeRequest}
                    disabled={isBusy}
                  />
                </View>
              ) : (
                <Text style={styles.help}>A COID change can only be requested while your COID is active.</Text>
              )}
            </>
          ) : (
            <>
              {pendingClaim ? (
                <View style={styles.card}>
                  <Text style={styles.label}>Claim pending</Text>
                  <Text style={styles.value}>{pendingClaim.coid}</Text>
                  <Text style={styles.help}>Submitted {formatTimestamp(pendingClaim.submittedAt)}</Text>
                  <Text style={styles.help}>{pendingClaim.statement}</Text>
                </View>
              ) : (
                <View style={styles.form}>
                  <Text style={styles.help}>Enter a placeholder COID you believe belongs to you. The backend checks whether it can be claimed.</Text>
                  <Text style={styles.label}>Placeholder COID</Text>
                  <TextInput
                    accessibilityLabel="Placeholder COID to claim"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isBusy}
                    maxLength={32}
                    onChangeText={(value) => { setClaimCoid(value); setSubmitError(''); }}
                    placeholder="coid-to-claim"
                    style={styles.input}
                    value={claimCoid}
                  />
                  <Text style={styles.label}>Your connection</Text>
                  <TextInput
                    accessibilityLabel="Explain your connection to the COID"
                    editable={!isBusy}
                    maxLength={2000}
                    multiline
                    onChangeText={(value) => { setClaimStatement(value); setSubmitError(''); }}
                    placeholder="Explain your connection to this COID."
                    style={[styles.input, styles.multiline]}
                    textAlignVertical="top"
                    value={claimStatement}
                  />
                  <Text style={styles.help}>20-2,000 characters.</Text>
                  <Text style={styles.label}>Evidence reference</Text>
                  <TextInput
                    accessibilityLabel="Evidence reference"
                    editable={!isBusy}
                    maxLength={500}
                    onChangeText={(value) => { setClaimEvidence(value); setSubmitError(''); }}
                    placeholder="Reference supporting evidence"
                    style={styles.input}
                    value={claimEvidence}
                  />
                  <Text style={styles.help}>5-500 characters; this is a reference, not an upload.</Text>
                  <AppButton
                    label={submitting ? 'Submitting...' : 'Submit claim'}
                    onPress={submitClaimRequest}
                    disabled={isBusy}
                  />
                </View>
              )}
            </>
          )}

          {history.length > 0 && (
            <View style={styles.history}>
              <Text style={styles.label}>Request history</Text>
              {history.map((item) => (
                <View key={item.id ?? `${item.status}-${item.requestedCoid}-${item.submittedAt}`} style={styles.card}>
                  <Text style={styles.value}>{mode === 'change' ? item.requestedCoid : item.coid}</Text>
                  <Text style={styles.label}>Status: {item.status}</Text>
                  <Text style={styles.help}>Submitted {formatTimestamp(item.submittedAt)}</Text>
                  {item.processedAt && <Text style={styles.help}>Processed {formatTimestamp(item.processedAt)}</Text>}
                  {!!item.reason && <Text style={styles.help}>Reason: {item.reason}</Text>}
                  {!!item.statement && <Text style={styles.help}>{item.statement}</Text>}
                  {!!item.decisionReason && <Text style={styles.help}>Decision: {item.decisionReason}</Text>}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 8 },
  sectionTitle: { color: '#172b2b', fontSize: 20, fontWeight: '700' },
  form: { gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 8 },
  history: { gap: 12, marginTop: 8 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  value: { color: '#172b2b', fontSize: 18, fontWeight: '700' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  multiline: { minHeight: 100 },
  help: { color: '#5a6e6b', fontSize: 14, lineHeight: 20 },
  notice: { color: '#146c73', lineHeight: 22 },
  error: { color: '#a22', lineHeight: 22 },
});
