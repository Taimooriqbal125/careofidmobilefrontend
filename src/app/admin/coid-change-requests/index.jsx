import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getPendingCoidChanges } from '@/services/api/admin-coid-changes';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { getCoidQueuesRevision, subscribeCoidQueues } from '@/services/admin/coid-refresh';

export default function CoidChangeListScreen() {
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
      const rows = await getPendingCoidChanges();
      if (active.current && id === sequence.current && generation === getAdminGeneration()) setResult({ owner, rows, error: '', loading: false });
    } catch (error) {
      if (active.current && id === sequence.current && generation === getAdminGeneration()) {
        const forbidden = error.response?.status === 403;
        setResult((current) => ({ owner, rows: !forbidden && current.owner === owner ? current.rows : null, error: forbidden ? 'You do not have access to review COID changes.' : 'Could not load COID change requests. Please try again.', loading: false }));
      }
    } finally {
      if (pending.current?.id === id) pending.current = null;
    }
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
      sequence.current += 1;
      pending.current = null;
      Promise.resolve().then(() => { if (active.current) load(); });
    }
    refreshIfChanged();
    return subscribeCoidQueues(refreshIfChanged);
  }, [load]));

  const visible = owner && result.owner === owner ? result : { rows: null, error: '', loading: true };
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <FlatList
        data={visible.rows || []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        refreshing={!!visible.rows && visible.loading}
        onRefresh={load}
        ListHeaderComponent={<><Text style={styles.title}>Pending COID changes</Text><Text style={styles.description}>Showing up to the 200 most recent pending requests. The dashboard total may be higher.</Text>{visible.loading && !visible.rows && <ActivityIndicator accessibilityLabel="Loading requests" color="#146c73" size="large" />}{!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.rows ? 'Could not refresh. Showing the last loaded requests.' : visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /></View>}</>}
        ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.empty}>No pending COID changes.</Text> : null}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Request ${item.id}, ${item.currentCoid} to ${item.requestedCoid}, ${item.status}`} onPress={() => router.push({ pathname: '/admin/coid-change-requests/[id]', params: { id: String(item.id) } })} style={styles.card}>
            <Text style={styles.coid}>{item.currentCoid} → {item.requestedCoid}</Text>
            <Text style={styles.meta}>{item.name || item.email || `Request ${item.id}`}</Text>
            <Text style={styles.meta}>Request #{item.id} · {item.status}</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' },
  description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22, marginVertical: 12 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, minHeight: 96, gap: 8 },
  coid: { color: '#146c73', fontSize: 18, fontWeight: '700', lineHeight: 25 },
  meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 },
  empty: { color: '#5a6e6b', fontSize: 16, marginTop: 16 },
  errorBox: { gap: 12, marginBottom: 12 },
  error: { color: '#a22', lineHeight: 22 },
});
