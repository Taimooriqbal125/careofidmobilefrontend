import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { getCustomerClaims, getCustomerCoidChangeRequests } from '@/services/api/customer-coid';
import { getPendingEmailChange } from '@/services/api/customer-email';
import { getMySupportTickets, supportStatusLabel } from '@/services/api/customer-support';
import { getCustomerGeneration } from '@/services/auth/customer-session';

const sources = [
  { key: 'changes', title: 'COID change requests', load: getCustomerCoidChangeRequests, limit: 'Latest 10 requests' },
  { key: 'claims', title: 'Ownership claims', load: getCustomerClaims, limit: 'Latest 10 claims' },
  { key: 'tickets', title: 'Support tickets', load: getMySupportTickets, limit: 'Latest 100 tickets' },
  { key: 'email', title: 'Email change', load: getPendingEmailChange, limit: 'Pending request only' },
];
function label(value) { return value ? value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Unknown'; }
function Section({ source, result, onRetry }) {
  const value = result?.value;
  const rows = source.key === 'changes' ? value?.history : source.key === 'email' ? (value ? [value] : []) : value;
  return <View style={styles.card}>
    <Text style={styles.heading}>{source.title}</Text><Text style={styles.hint}>{source.limit}</Text>
    {result?.loading && !result?.loaded && <ActivityIndicator color="#146c73" accessibilityLabel={`Loading ${source.title}`} />}
    {result?.error && <><Text accessibilityRole="alert" style={styles.error}>Could not load this section. Please try again.</Text><AppButton label="Retry" secondary onPress={onRetry} /></>}
    {result?.loaded && rows?.length === 0 && <Text style={styles.hint}>No requests to show.</Text>}
    {result?.loaded && rows?.map((row, index) => <View style={styles.item} key={String(row.id ?? row.reference ?? index)}>
      <Text style={styles.value}>{row.requestedCoid || row.coid || row.subject || row.newEmail}</Text>
      <Text style={styles.hint}>{source.key === 'tickets' ? supportStatusLabel(row.status) : source.key === 'email' ? (row.status === 'pending_current' ? 'Awaiting current email verification' : 'Awaiting new email verification') : label(row.status)}</Text>
      <Text style={styles.hint}>Submitted: {formatTimestamp(row.submittedAt || row.createdAt)}</Text>
      {!!row.decisionReason && <Text style={styles.hint}>Decision: {row.decisionReason}</Text>}
      {!!row.reference && <Text style={styles.hint}>Reference: {row.reference}</Text>}
    </View>)}
  </View>;
}
export default function ActivityScreen() {
  const [results, setResults] = useState({});
  const sequence = useRef(0);
  const load = useCallback((selected = sources) => {
    const version = sequence.current;
    const generation = getCustomerGeneration();
    selected.forEach((source) => {
      setResults((current) => ({ ...current, [source.key]: { ...current[source.key], loading: true, error: false } }));
      source.load().then((value) => {
        if (version === sequence.current && generation === getCustomerGeneration()) setResults((current) => ({ ...current, [source.key]: { value, loaded: true, loading: false, error: false } }));
      }).catch(() => {
        if (version === sequence.current && generation === getCustomerGeneration()) setResults((current) => ({ ...current, [source.key]: { ...current[source.key], loading: false, error: true } }));
      });
    });
  }, []);
  useFocusEffect(useCallback(() => {
    sequence.current += 1;
    setResults({});
    load();
    return () => { sequence.current += 1; };
  }, [load]));
  return <SafeAreaView style={styles.safe} edges={['top']}><ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={Object.values(results).some((r) => r.loading)} onRefresh={() => load()} />}>
    <Text style={styles.eyebrow}>CAREOFID</Text><Text style={styles.title}>My requests</Text>
    <Text style={styles.description}>Track your requests and support tickets. Email change history is not available.</Text>
    {sources.map((source) => <Section key={source.key} source={source} result={results[source.key]} onRetry={() => load([source])} />)}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' }, eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 }, title: { color: '#172b2b', fontSize: 32, fontWeight: '700' }, description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 }, card: { backgroundColor: '#fff', borderRadius: 20, padding: 20, gap: 8 }, heading: { color: '#172b2b', fontWeight: '700', fontSize: 18 }, item: { borderTopWidth: 1, borderTopColor: '#e5eeeb', paddingTop: 12, marginTop: 8, gap: 4 }, value: { color: '#172b2b', fontWeight: '600', fontSize: 16 }, hint: { color: '#5a6e6b', lineHeight: 21 }, error: { color: '#a22' } });
