import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getCustomerSubscription } from '@/services/api/customer-subscription';
import { getCustomerGeneration } from '@/services/auth/customer-session';

function label(value) {
  return typeof value === 'string' && value.trim() ? value.replace(/_/g, ' ') : 'Not available';
}
function Row({ title, value }) {
  return <View style={styles.row}><Text style={styles.label}>{title}</Text><Text style={styles.value}>{value}</Text></View>;
}

export default function MySubscriptionScreen() {
  const authenticated = useSelector((state) => state.customerSession.authenticated);
  const generation = getCustomerGeneration();
  const owner = authenticated ? generation : null;
  const [result, setResult] = useState({ owner: null, loaded: false, subscription: null, loading: false, error: false });
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);

  const load = useCallback(async () => {
    if (owner === null || pending.current?.owner === owner) return;
    const id = ++sequence.current;
    pending.current = { owner, id };
    setResult((current) => ({ owner, loaded: current.owner === owner && current.loaded, subscription: current.owner === owner ? current.subscription : null, loading: true, error: false }));
    try {
      const subscription = await getCustomerSubscription();
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setResult({ owner, loaded: true, subscription, loading: false, error: false });
    } catch {
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setResult((current) => ({ owner, loaded: current.owner === owner && current.loaded, subscription: current.owner === owner ? current.subscription : null, loading: false, error: true }));
    } finally { if (pending.current?.id === id) pending.current = null; }
  }, [owner, generation]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner !== null) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  const visible = owner !== null && result.owner === owner ? result : { loaded: false, subscription: null, loading: owner !== null, error: false };
  const subscription = visible.subscription;
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={visible.loaded && visible.loading} onRefresh={load} tintColor="#146c73" colors={['#146c73']} />}>
      <Text style={styles.title}>My Subscription</Text>
      {visible.loading && !visible.loaded && <ActivityIndicator accessibilityLabel="Loading subscription" color="#146c73" size="large" />}
      {visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{visible.loaded ? 'Could not refresh. Showing your last loaded subscription.' : 'Could not load your subscription. Please try again.'}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /></View>}
      {visible.loaded && !subscription && <View style={styles.card}><Text style={styles.value}>No subscription record was found for this account.</Text></View>}
      {visible.loaded && subscription && <View style={styles.card}>
        <Row title="Plan" value={label(subscription.plan)} />
        <Row title="Subscription status" value={label(subscription.status)} />
        {subscription.cancelAtPeriodEnd && <Text style={styles.notice}>Cancellation is scheduled for the end of the current period.</Text>}
        {subscription.effectiveAt && <Row title="Effective from" value={formatTimestamp(subscription.effectiveAt)} />}
        {subscription.expiresAt && <Row title="Period end / expiry" value={formatTimestamp(subscription.expiresAt)} />}
        {subscription.graceEndsAt && <Row title="Grace period ends" value={formatTimestamp(subscription.graceEndsAt)} />}
        {subscription.refundStatus && <Row title="Refund request status" value={label(subscription.refundStatus)} />}
        {subscription.refundRequestedAt && <Row title="Refund requested" value={formatTimestamp(subscription.refundRequestedAt)} />}
      </View>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 16 },
  row: { gap: 5 }, label: { color: '#5a6e6b', fontSize: 14, fontWeight: '600' }, value: { color: '#172b2b', fontSize: 16, lineHeight: 24 }, notice: { color: '#146c73', lineHeight: 22 }, errorBox: { gap: 12 }, error: { color: '#a22', lineHeight: 22 },
});
