import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getAdminDashboard } from '@/services/api/admin-dashboard';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { getCoidQueuesRevision, subscribeCoidQueues } from '@/services/admin/coid-refresh';

const queues = [
  ['pendingClaims', 'Pending ownership claims'],
  ['pendingCoidChanges', 'Pending COID change requests'],
  ['openContactTickets', 'Open support tickets'],
  ['providersPendingReview', 'Providers awaiting review'],
];

function CountCard({ label, value, onPress }) {
  const Container = onPress ? Pressable : View;
  return (
    <Container style={styles.card} accessible accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} accessibilityLabel={`${label}: ${value === null ? 'unavailable' : value}`}>
      <Text style={styles.count}>{value === null ? '—' : value}</Text>
      <Text style={styles.cardLabel}>{label}</Text>
      {value === null && <Text style={styles.unavailable}>Unavailable</Text>}
    </Container>
  );
}

export default function AdminDashboardScreen() {
  const session = useSelector((state) => state.adminSession);
  const adminId = session.admin?.id;
  const adminRole = session.admin?.role;
  const generation = getAdminGeneration();
  const owner = session.authenticated && adminId ? `${generation}:${adminId}:${adminRole}` : null;
  const [result, setResult] = useState({ owner: null, data: null, error: false, loading: false });
  const active = useRef(false);
  const inFlight = useRef(null);
  const sequence = useRef(0);
  const revision = useRef(getCoidQueuesRevision());

  const load = useCallback(async () => {
    if (!owner || inFlight.current?.owner === owner) return;
    const id = ++sequence.current;
    inFlight.current = { owner, id };
    setResult((current) => ({ owner, data: current.owner === owner ? current.data : null, error: false, loading: true }));
    try {
      const data = await getAdminDashboard();
      if (!active.current || id !== sequence.current || generation !== getAdminGeneration()) return;
      if (data.admin.id !== adminId || data.admin.role !== adminRole) throw new Error('Admin identity changed');
      setResult({ owner, data, error: false, loading: false });
    } catch {
      if (active.current && id === sequence.current && generation === getAdminGeneration()) {
        setResult((current) => ({ owner, data: current.owner === owner ? current.data : null, error: true, loading: false }));
      }
    } finally {
      if (inFlight.current?.id === id) inFlight.current = null;
    }
  }, [owner, generation, adminId, adminRole]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; inFlight.current = null; };
  }, [owner, load]);

  useFocusEffect(useCallback(() => {
    function refreshIfChanged() {
      if (revision.current === getCoidQueuesRevision()) return;
      revision.current = getCoidQueuesRevision();
      sequence.current += 1;
      inFlight.current = null;
      Promise.resolve().then(() => { if (active.current) load(); });
    }
    refreshIfChanged();
    return subscribeCoidQueues(refreshIfChanged);
  }, [load]));

  const visible = result.owner === owner && owner ? result : { data: null, error: false, loading: true };
  const data = visible.data;
  const caughtUp = data && queues.every(([key]) => data[key] === 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={!!data && visible.loading} onRefresh={load} tintColor="#146c73" colors={['#146c73']} />}>
        <Text style={styles.eyebrow}>CAREOFID  /  ADMIN</Text>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.description}>Your current workload at a glance.</Text>
        {visible.loading && !data && <View style={styles.loading}><ActivityIndicator accessibilityLabel="Loading dashboard" size="large" color="#146c73" /><Text style={styles.description}>Loading dashboard...</Text></View>}
        {visible.error && (
          <View style={styles.errorBox}>
            <Text accessibilityRole="alert" style={styles.error}>{data ? 'Could not update the dashboard. Showing the last loaded counts.' : 'Could not load the dashboard. Please try again.'}</Text>
            <AppButton label="Retry" onPress={load} disabled={visible.loading} />
          </View>
        )}
        {data && (
          <>
            <Text style={styles.section}>Workload</Text>
            {caughtUp && <Text style={styles.caughtUp}>You’re all caught up.</Text>}
            <View style={styles.cards}>{queues.map(([key, label]) => <CountCard key={key} label={label} value={data[key]} onPress={key === 'pendingCoidChanges' ? () => router.push('/admin/coid-change-requests') : key === 'pendingClaims' && ['admin', 'superadmin'].includes(adminRole) ? () => router.push('/admin/claims') : key === 'openContactTickets' ? () => router.push('/admin/contact-tickets') : key === 'providersPendingReview' ? () => router.push('/admin/providers') : undefined} />)}</View>
            {data.paid && <><Text style={styles.section}>Paid subscriptions</Text><View style={styles.cards}><CountCard label="Paid subscriptions" value={data.paid.total} onPress={adminRole === 'superadmin' ? () => router.push({ pathname: '/admin/subscriptions', params: { status: 'all' } }) : undefined} /><CountCard label="Active paid subscriptions" value={data.paid.active} onPress={adminRole === 'superadmin' ? () => router.push({ pathname: '/admin/subscriptions', params: { status: 'active' } }) : undefined} /></View></>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 32, fontWeight: '700', marginTop: 8 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  loading: { paddingVertical: 32, alignItems: 'center', gap: 12 },
  section: { color: '#172b2b', fontSize: 19, fontWeight: '700', marginTop: 12 },
  cards: { gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 5 },
  count: { color: '#146c73', fontSize: 32, fontWeight: '700' },
  cardLabel: { color: '#172b2b', fontSize: 16, lineHeight: 23 },
  unavailable: { color: '#5a6e6b', fontSize: 13 },
  caughtUp: { color: '#146c73', fontSize: 15, lineHeight: 22 },
  errorBox: { gap: 12 },
  error: { color: '#a22', lineHeight: 22 },
});
