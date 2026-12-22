import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getOpenContactTickets, ticketStatusLabel } from '@/services/api/admin-contact-tickets';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { getCoidQueuesRevision, subscribeCoidQueues } from '@/services/admin/coid-refresh';

export default function ContactTicketsScreen() {
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}` : null;
  const [result, setResult] = useState({ owner: null, rows: null, error: '', loading: false });
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const revision = useRef(getCoidQueuesRevision());

  const load = useCallback(async () => {
    if (!owner || pending.current?.owner === owner) return;
    const id = ++sequence.current;
    pending.current = { owner, id };
    setResult((current) => ({ owner, rows: current.owner === owner ? current.rows : null, error: '', loading: true }));
    try {
      const rows = await getOpenContactTickets();
      if (active.current && id === sequence.current && generation === getAdminGeneration()) setResult({ owner, rows, error: '', loading: false });
    } catch (error) {
      if (active.current && id === sequence.current && generation === getAdminGeneration()) {
        const forbidden = error.response?.status === 403;
        setResult((current) => ({ owner, rows: !forbidden && current.owner === owner ? current.rows : null, error: forbidden ? 'You do not have access to support tickets.' : 'Could not load support tickets. Please try again.', loading: false }));
      }
    } finally { if (pending.current?.id === id) pending.current = null; }
  }, [owner, generation]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  useFocusEffect(useCallback(() => {
    function refreshIfChanged() {
      if (revision.current === getCoidQueuesRevision()) return;
      revision.current = getCoidQueuesRevision();
      sequence.current += 1; pending.current = null;
      Promise.resolve().then(() => { if (active.current) load(); });
    }
    refreshIfChanged();
    return subscribeCoidQueues(refreshIfChanged);
  }, [load]));

  const visible = owner && result.owner === owner ? result : { rows: null, error: '', loading: !!owner };
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <FlatList data={visible.rows || []} keyExtractor={(item) => String(item.id)} contentContainerStyle={styles.content} refreshing={!!visible.rows && visible.loading} onRefresh={load}
        ListHeaderComponent={<><Text style={styles.title}>Open support tickets</Text><Text style={styles.description}>New, open and in-progress tickets. Showing up to 200 most recent tickets per status; the dashboard total may be higher.</Text>{visible.loading && !visible.rows && <ActivityIndicator accessibilityLabel="Loading support tickets" color="#146c73" size="large" />}{!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.rows ? 'Could not refresh. Showing the last loaded tickets.' : visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /></View>}</>}
        ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.empty}>No open support tickets.</Text> : null}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.referenceCode || `Ticket ${item.id}`}, ${item.subject || 'No subject'}, ${ticketStatusLabel(item.status)}`} onPress={() => router.push({ pathname: '/admin/contact-tickets/[id]', params: { id: String(item.id) } })} style={styles.card}>
          <Text style={styles.subject}>{item.subject || 'No subject'}</Text><Text style={styles.meta}>{item.referenceCode || `Ticket #${item.id}`} · {ticketStatusLabel(item.status)}</Text><Text style={styles.meta}>{item.name || item.email || 'Sender unavailable'}</Text>
        </Pressable>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22, marginVertical: 12 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, minHeight: 96, gap: 8 }, subject: { color: '#146c73', fontSize: 18, fontWeight: '700', lineHeight: 25 },
  meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, empty: { color: '#5a6e6b', fontSize: 16, marginTop: 16 }, errorBox: { gap: 12, marginBottom: 12 }, error: { color: '#a22', lineHeight: 22 },
});
