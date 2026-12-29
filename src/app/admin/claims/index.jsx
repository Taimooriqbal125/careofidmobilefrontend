import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { useAdminSignOut } from '@/hooks/useAdminSignOut';
import { decideClaim, getClaimDecisionHistory, getPendingClaims } from '@/services/api/admin-claims';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged, subscribeCoidQueues } from '@/services/admin/coid-refresh';

function utc(value) {
  return value ? value + ' UTC' : 'Unknown';
}

function HistoryEntry({ claim }) {
  return (
    <View style={s.entry}>
      <Text style={s.bullet}>•</Text>
      <View style={s.details}>
        <Text style={[s.text, s.bold]}>{claim.coid} · {claim.status}</Text>
        <Text style={s.text}>{claim.claimant} · {claim.email}</Text>
        <Text style={s.text}>Submitted {utc(claim.submittedAt)} · decided {utc(claim.processedAt)} by {claim.processedBy || 'unknown'}</Text>
        {!!claim.decisionReason && <Text style={s.text}>{claim.decisionReason}</Text>}
      </View>
    </View>
  );
}

function PendingClaim({ claim, disabled, submit }) {
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const approving = action === 'approve';

  function confirm(decision) {
    const length = Array.from(reason.trim()).length;
    if (length < 10 || length > 1000) return setError('Enter a reason between 10 and 1,000 characters.');
    if (!password) return setError('Enter your current administrator password.');
    setError('');
    setAction(decision);
  }

  async function send() {
    const message = await submit(claim.id, action, reason.trim(), password);
    setPassword('');
    setAction('');
    setError(message);
  }

  return (
    <View>
      <Text style={s.section}>{claim.coid}</Text>
      <Text style={s.text}><Text style={s.bold}>Claimant:</Text> {claim.claimant} ({claim.email})</Text>
      <Text style={s.text}><Text style={s.bold}>Submitted:</Text> {utc(claim.submittedAt)}</Text>
      <Text style={s.text}><Text style={s.bold}>Statement:</Text> {claim.statement}</Text>
      <Text style={s.text}><Text style={s.bold}>Evidence reference:</Text> {claim.evidenceReference || 'None'}</Text>
      <Field label="Decision reason" multiline value={reason} onChangeText={setReason} editable={!disabled && !action} />
      <Field label="Confirm administrator password" secureTextEntry value={password} onChangeText={setPassword} editable={!disabled && !action} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {action ? (
        <>
          <Text style={[s.text, s.warning]}>{approving
            ? 'Approval transfers this COID to the claimant and supersedes other pending claims for it.'
            : 'Rejection does not transfer ownership of this COID.'}</Text>
          <View style={s.actions}>
            <PrimaryButton label={approving ? 'Approve claim' : 'Reject claim'} style={!approving && s.reject} disabled={disabled} onPress={send} />
            <Text accessibilityRole="button" disabled={disabled} style={s.link} onPress={() => { setAction(''); setPassword(''); }}>Cancel</Text>
          </View>
        </>
      ) : (
        <View style={s.actions}>
          <PrimaryButton label="Approve and transfer" disabled={disabled} onPress={() => confirm('approve')} />
          <PrimaryButton label="Reject" style={s.reject} disabled={disabled} onPress={() => confirm('reject')} />
        </View>
      )}
    </View>
  );
}

function useClaimsList(fetchList, generation) {
  const [result, setResult] = useState({ loading: true });
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const id = ++sequence.current;
    setResult(previous => ({ rows: previous.rows, loading: true }));
    try {
      const rows = await fetchList();
      if (id === sequence.current && generation === getAdminGeneration()) setResult({ rows });
    } catch (error) {
      if (id !== sequence.current || generation !== getAdminGeneration()) return;
      setResult({ error: error.response?.status === 403
        ? 'You do not have access to ownership claims.'
        : 'Could not load claims. Please try again.' });
    }
  }, [fetchList, generation]);

  useFocusEffect(useCallback(() => {
    load();
    const unsubscribe = subscribeCoidQueues(load);
    return () => {
      sequence.current += 1;
      unsubscribe();
    };
  }, [load]));
  return { ...result, load };
}

function ListStatus({ list }) {
  if (list.loading && !list.rows) return <ActivityIndicator color="#0866D9" accessibilityLabel="Loading claims" />;
  if (!list.error) return null;
  return <Text accessibilityRole="alert" style={s.error}>{list.error} <Text style={s.link} onPress={list.load}>Retry</Text></Text>;
}

function Claims({ role, generation }) {
  const { signingOut, signOut } = useAdminSignOut();
  const pending = useClaimsList(getPendingClaims, generation);
  const history = useClaimsList(getClaimDecisionHistory, generation);
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const busy = submitting || signingOut;

  async function submit(id, decision, reason, password) {
    if (lock.current || busy || pending.loading || generation !== getAdminGeneration()) return '';
    lock.current = true;
    setSubmitting(true);
    setNotice('');
    try {
      const updated = await decideClaim(id, decision, reason, password);
      if (generation === getAdminGeneration()) {
        setNotice('Claim ' + updated.status + '.');
        markCoidQueuesChanged();
      }
    } catch (error) {
      if (generation !== getAdminGeneration()) return '';
      const status = error.response?.status;
      const details = error.response?.data?.error;
      if (!status || status >= 500 || status === 409) {
        setNotice(status === 409 ? 'This claim may already have been decided.' : 'The decision outcome could not be confirmed.');
        markCoidQueuesChanged();
      } else if (status === 403 && details?.code === 'current_password_required') {
        return 'Your administrator password is incorrect.';
      } else if (status === 422 && typeof details?.message === 'string') {
        return details.message;
      } else {
        return 'The decision could not be submitted. Please check your access and try again.';
      }
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
    return '';
  }

  const refreshing = !!((pending.rows && pending.loading) || (history.rows && history.loading));
  return (
    <AppLayout header="none" scrollable refreshControl={
      <RefreshControl refreshing={refreshing} enabled={!busy} onRefresh={() => {
        if (!busy && !refreshing) { pending.load(); history.load(); }
      }} />
    }>
      <Card style={s.card}>
        <View style={s.top}>
          <View style={s.navigation}>
            <Text style={s.link} accessibilityRole="link" onPress={() => router.dismissTo('/admin')}>{'\u2190 Administrator dashboard'}</Text>
            <Text style={s.role}>Claims · {role}</Text>
          </View>
          <PrimaryButton label={signingOut ? 'Signing out...' : 'Sign out'} disabled={busy} onPress={signOut} />
        </View>
        <Text style={s.title}>Pending COID claims</Text>
        {!!notice && <Text accessibilityRole="alert" style={s.text}>{notice}</Text>}
        {submitting && <ActivityIndicator accessibilityLabel="Submitting decision" color="#0866D9" />}
        <ListStatus list={pending} />
        {pending.rows?.length === 0 && <Text style={s.text}>No pending claims.</Text>}
        {pending.rows?.map(claim => (
          <PendingClaim key={claim.id} claim={claim} disabled={busy || !!pending.loading} submit={submit} />
        ))}
        <Text style={s.section}>Claim decision history</Text>
        <ListStatus list={history} />
        {history.rows?.map(claim => <HistoryEntry key={claim.id} claim={claim} />)}
      </Card>
    </AppLayout>
  );
}

export default function ClaimsScreen() {
  const { authenticated, admin } = useSelector(state => state.adminSession);
  const generation = getAdminGeneration();
  return (
    <SafeAreaView style={s.safe} edges={['bottom']}>
      {authenticated && ['admin', 'superadmin'].includes(admin?.role)
        ? <Claims key={[generation, admin.id, admin.role].join(':')} generation={generation} role={admin.role} />
        : <Text style={s.error}>You do not have access to ownership claims.</Text>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 5, marginTop: 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  navigation: { flexShrink: 1, gap: 6 },
  link: { fontSize: 13, lineHeight: 18, color: '#005A9C', textDecorationLine: 'underline' },
  role: { fontSize: 13, lineHeight: 17, color: '#142334', fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', color: '#142334', marginTop: 12, marginBottom: 9 },
  section: { fontSize: 17, lineHeight: 21, fontWeight: '700', color: '#142334', marginTop: 16, marginBottom: 8 },
  text: { fontSize: 14, lineHeight: 17, color: '#142334' },
  bold: { fontWeight: '700' },
  entry: { flexDirection: 'row', marginBottom: 8 },
  bullet: { width: 20, fontSize: 14, lineHeight: 17, color: '#142334', paddingLeft: 3 },
  details: { flex: 1 },
  actions: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  reject: { backgroundColor: '#B91C1C' },
  warning: { marginTop: 10 },
  error: { marginTop: 8, fontSize: 14, color: '#B91C1C' },
});
