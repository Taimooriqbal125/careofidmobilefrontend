import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getAdminSubscriptions } from '@/services/api/admin-subscriptions';
import { getAdminGeneration } from '@/services/auth/admin-session';

const blank = { owner: null, rows: null, page: 0, perPage: 25, total: 0, loading: false, loadingPage: 0, error: '', moreError: '' };
function value(text) { return typeof text === 'string' && text.trim() ? text : 'Not available'; }
function statusLabel(status) { return typeof status === 'string' && status.trim() ? status.replace(/_/g, ' ') : 'Not available'; }

export default function AdminSubscriptionsScreen() {
  const params = useLocalSearchParams();
  const filter = params.status === 'active' ? 'active' : 'all';
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const eligible = session.authenticated && session.admin?.role === 'superadmin';
  const owner = eligible ? `${generation}:${session.admin.id}:${filter}` : null;
  const [result, setResult] = useState(blank);
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);

  const load = useCallback(async (page = 1) => {
    if (!owner || pending.current) return;
    const requestId = ++sequence.current;
    pending.current = { owner, id: requestId };
    setResult((current) => ({ ...(current.owner === owner ? current : blank), owner, loading: true, loadingPage: page, error: '', moreError: '' }));
    try {
      const data = await getAdminSubscriptions(filter, page);
      if (!active.current || requestId !== sequence.current || generation !== getAdminGeneration()) return;
      setResult((current) => {
        const previous = page > 1 && current.owner === owner ? current.rows || [] : [];
        const ids = new Set(previous.map((row) => row.id));
        const rows = [...previous, ...data.rows.filter((row) => { if (ids.has(row.id)) return false; ids.add(row.id); return true; })];
        return { owner, rows, page: data.page, perPage: data.perPage, total: data.total, loading: false, loadingPage: 0, error: '', moreError: '' };
      });
    } catch (error) {
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) {
        const forbidden = error.response?.status === 403;
        setResult((current) => ({ ...(current.owner === owner && !forbidden ? current : blank), owner, loading: false, loadingPage: 0, error: page === 1 || forbidden ? (forbidden ? 'You do not have access to subscriptions.' : 'Could not load subscriptions. Please try again.') : '', moreError: page > 1 && !forbidden ? 'Could not load more subscriptions. Please try again.' : '' }));
      }
    } finally { if (pending.current?.id === requestId) pending.current = null; }
  }, [owner, generation, filter]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  const visible = owner && result.owner === owner ? result : { ...blank, loading: !!owner };
  const hasMore = visible.page * visible.perPage < visible.total;
  function back() { if (router.canGoBack()) router.back(); else router.replace('/admin'); }
  if (!eligible) return <SafeAreaView style={styles.safe} edges={['bottom']}><View style={styles.content}><Text accessibilityRole="alert" style={styles.error}>Superadministrator access is required to view subscriptions.</Text><AppButton label="Back to dashboard" onPress={back} /></View></SafeAreaView>;
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <FlatList data={visible.rows || []} keyExtractor={(item) => String(item.id)} contentContainerStyle={styles.content} refreshing={!!visible.rows && visible.loading && visible.loadingPage === 1} onRefresh={() => load(1)}
      ListHeaderComponent={<><Text style={styles.title}>{filter === 'active' ? 'Active paid subscriptions' : 'Paid subscriptions'}</Text><Text style={styles.description}>{filter === 'active' ? 'Showing paid subscriptions with active status.' : 'Showing paid subscriptions across all statuses.'}</Text>{visible.loading && !visible.rows && <ActivityIndicator accessibilityLabel="Loading subscriptions" color="#146c73" size="large" />}{!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.rows ? 'Could not refresh. Showing the last loaded subscriptions.' : visible.error}</Text><AppButton label="Retry" onPress={() => load(1)} disabled={visible.loading} /></View>}</>}
      ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.description}>No subscriptions found.</Text> : null}
      ListFooterComponent={visible.rows && hasMore ? <View style={styles.errorBox}>{!!visible.moreError && <Text accessibilityRole="alert" style={styles.error}>{visible.moreError}</Text>}<AppButton label={visible.loading ? 'Loading...' : visible.moreError ? 'Retry loading more' : 'Load more'} onPress={() => load(visible.page + 1)} disabled={visible.loading} /></View> : null}
      renderItem={({ item }) => <View style={styles.card}><Text style={styles.name}>{value(item.email)}</Text><Text style={styles.meta}>COID: {value(item.coid)}</Text><Text style={styles.meta}>Subscription #{item.id} · Customer #{item.userId}</Text><Text style={styles.meta}>Status: {statusLabel(item.status)}</Text><Text style={styles.meta}>Cancels at period end: {item.cancelAtPeriodEnd ? 'Yes' : 'No'}</Text><Text style={styles.meta}>Effective: {formatTimestamp(item.effectiveAt)}</Text><Text style={styles.meta}>Expires: {formatTimestamp(item.expiresAt)}</Text><Text style={styles.meta}>Grace ends: {formatTimestamp(item.graceEndsAt)}</Text><Text style={styles.meta}>Refund status: {value(item.refundStatus)}</Text></View>}
    />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22, marginVertical: 12 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 8 }, name: { color: '#146c73', fontSize: 18, fontWeight: '700', lineHeight: 25 }, meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, errorBox: { gap: 12, marginBottom: 12 }, error: { color: '#a22', lineHeight: 22 },
});
