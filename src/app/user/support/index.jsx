import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getMySupportTickets, supportCategories, supportStatusLabel } from '@/services/api/customer-support';
import { getCustomerGeneration } from '@/services/auth/customer-session';

export default function MySupportTicketsScreen() {
  const authenticated = useSelector((state) => state.customerSession.authenticated);
  const generation = getCustomerGeneration();
  const owner = authenticated ? generation : null;
  const [result, setResult] = useState({ owner: null, rows: null, loading: false, error: false });
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const load = useCallback(async () => {
    if (owner === null || pending.current?.owner === owner) return;
    const id = ++sequence.current;
    pending.current = { owner, id };
    setResult((current) => ({ owner, rows: current.owner === owner ? current.rows : null, loading: true, error: false }));
    try {
      const rows = await getMySupportTickets();
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setResult({ owner, rows, loading: false, error: false });
    } catch {
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setResult((current) => ({ owner, rows: current.owner === owner ? current.rows : null, loading: false, error: true }));
    } finally { if (pending.current?.id === id) pending.current = null; }
  }, [owner, generation]);

  useFocusEffect(useCallback(() => {
    let focused = true;
    active.current = true;
    Promise.resolve().then(() => { if (focused) load(); });
    return () => { focused = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [load]));

  const visible = owner !== null && result.owner === owner ? result : { rows: null, loading: owner !== null, error: false };
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <FlatList data={visible.rows || []} keyExtractor={(item, index) => item.reference || String(index)} contentContainerStyle={styles.content} refreshing={!!visible.rows && visible.loading} onRefresh={load}
      ListHeaderComponent={<><Text style={styles.title}>My tickets</Text><Text style={styles.description}>Your most recent 100 support tickets.</Text><AppButton label="New ticket" onPress={() => router.push('/user/support/new')} />{visible.loading && !visible.rows && <ActivityIndicator accessibilityLabel="Loading tickets" color="#146c73" size="large" />}{visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.rows ? 'Could not refresh. Showing your last loaded tickets.' : 'Could not load your tickets. Please try again.'}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /></View>}</>}
      ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.description}>You have no support tickets yet.</Text> : null}
      renderItem={({ item }) => <View style={styles.card}><Text style={styles.subject}>{item.subject || 'No subject'}</Text><Text style={styles.meta}>Reference: {item.reference || 'Unavailable'}</Text><Text style={styles.meta}>Status: {supportStatusLabel(item.status)}</Text><Text style={styles.meta}>Category: {supportCategories.find(([key]) => key === item.category)?.[1] || 'Unavailable'}</Text><Text style={styles.meta}>Submitted: {formatTimestamp(item.submittedAt)}</Text><Text style={styles.meta}>Updated: {formatTimestamp(item.updatedAt)}</Text></View>}
    />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22, marginVertical: 8 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 8 }, subject: { color: '#146c73', fontSize: 18, fontWeight: '700', lineHeight: 25 },
  meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, errorBox: { gap: 12 }, error: { color: '#a22', lineHeight: 22 },
});
