import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getProviders } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { getCoidQueuesRevision, subscribeCoidQueues } from '@/services/admin/coid-refresh';

const blank = { owner: null, rows: null, page: 0, total: 0, perPage: 25, loading: false, error: '', moreError: '', needsRefresh: false };

export default function PendingProvidersScreen() {
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}` : null;
  const [result, setResult] = useState(blank);
  const [status, setStatus] = useState('pending');
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const revision = useRef(getCoidQueuesRevision());

  const load = useCallback(async (page = 1) => {
    if (!owner || pending.current) return;
    const id = ++sequence.current;
    pending.current = { owner, id, page };
    setResult((current) => ({ ...(current.owner === owner ? current : blank), owner, loading: true, loadingPage: page, error: '', moreError: '' }));
    try {
      const data = await getProviders(page, status);
      if (!active.current || id !== sequence.current || generation !== getAdminGeneration()) return;
      setResult((current) => {
        const previous = page > 1 && current.owner === owner ? current.rows || [] : [];
        const existing = new Set(previous.map((item) => item.id));
        const rows = [...previous, ...data.providers.filter((item) => { if (existing.has(item.id)) return false; existing.add(item.id); return true; })];
        return { owner, rows, page: data.page, total: data.total, perPage: data.perPage, loading: false, error: '', moreError: '', needsRefresh: false };
      });
    } catch (error) {
      if (active.current && id === sequence.current && generation === getAdminGeneration()) {
        const forbidden = error.response?.status === 403;
        setResult((current) => ({ ...(current.owner === owner && !forbidden ? current : blank), owner, loading: false, error: page === 1 || forbidden ? (forbidden ? 'You do not have access to providers.' : 'Could not load providers. Please try again.') : '', moreError: page > 1 && !forbidden ? 'Could not load more providers. Please try again.' : '' }));
      }
    } finally { if (pending.current?.id === id) pending.current = null; }
  }, [owner, generation, status]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) { setResult(blank); load(); } });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  useFocusEffect(useCallback(() => {
    function refreshIfChanged() {
      if (revision.current === getCoidQueuesRevision()) return;
      revision.current = getCoidQueuesRevision();
      sequence.current += 1; pending.current = null;
      setResult((current) => current.owner === owner ? { ...current, needsRefresh: true } : current);
      Promise.resolve().then(() => { if (active.current) load(1); });
    }
    refreshIfChanged();
    return subscribeCoidQueues(refreshIfChanged);
  }, [load, owner]));

  const visible = owner && result.owner === owner ? result : { ...blank, loading: !!owner };
  const hasMore = visible.page * visible.perPage < visible.total;
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <FlatList data={visible.rows || []} keyExtractor={(item) => String(item.id)} contentContainerStyle={styles.content} refreshing={!!visible.rows && visible.loading && visible.loadingPage === 1} onRefresh={() => load(1)}
      ListHeaderComponent={<><Text style={styles.title}>Providers</Text><Text style={styles.description}>Browse providers by moderation status, ordered by name.</Text><View style={styles.filters}>{['pending', 'all', 'active', 'disabled', 'rejected'].map((option) => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: status === option }} style={[styles.filter, status === option && styles.filterSelected]} onPress={() => setStatus(option)}><Text style={status === option ? styles.filterTextSelected : styles.meta}>{option}</Text></Pressable>)}</View>{['admin', 'superadmin'].includes(session.admin?.role) && <AppButton label="Add provider" onPress={() => router.push('/admin/providers/new')} />}{visible.loading && !visible.rows && <ActivityIndicator accessibilityLabel="Loading providers" color="#146c73" size="large" />}{!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.rows ? 'Could not refresh. Showing the last loaded providers.' : visible.error}</Text><AppButton label="Retry" onPress={() => load(1)} disabled={visible.loading} /></View>}</>}
      ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.description}>No providers found for this status.</Text> : null}
      ListFooterComponent={visible.rows && hasMore && !visible.needsRefresh ? <View style={styles.errorBox}>{!!visible.moreError && <Text accessibilityRole="alert" style={styles.error}>{visible.moreError}</Text>}<AppButton label={visible.loading ? 'Loading...' : visible.moreError ? 'Retry loading more' : 'Load more'} onPress={() => load(visible.page + 1)} disabled={visible.loading} /></View> : null}
      renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.displayName || 'Unnamed provider'}, ${item.moderationStatus}`} onPress={() => router.push({ pathname: '/admin/providers/[id]', params: { id: String(item.id) } })} style={styles.card}>
        <Text style={styles.name}>{item.displayName || 'Unnamed provider'}</Text><Text style={styles.meta}>Status: {item.moderationStatus}</Text><Text style={styles.meta}>Key: {item.slug || 'Unavailable'}</Text><Text style={styles.meta}>Origin: {item.provenance || 'Unavailable'} · Input: {item.inputKind || 'Unavailable'}</Text>
      </Pressable>}
    />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22, marginVertical: 12 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, minHeight: 96, gap: 8 }, name: { color: '#146c73', fontSize: 18, fontWeight: '700', lineHeight: 25 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#cbdad6' }, filterSelected: { backgroundColor: '#146c73' }, filterTextSelected: { color: '#fff' },
  meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, errorBox: { gap: 12, marginBottom: 12 }, error: { color: '#a22', lineHeight: 22 },
});
