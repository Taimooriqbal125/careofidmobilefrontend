import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { getAdminCoidDestinations } from '@/services/api/admin-coids';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { router, useFocusEffect } from 'expo-router';
import { useSelector } from 'react-redux';

export function AdminCoidDestinations({ coidId }) {
  const role = useSelector((state) => state.adminSession.admin?.role);
  const editingEnabled = process.env.EXPO_PUBLIC_ADMIN_DESTINATION_EDIT_ENABLED === 'true';
  const [result, setResult] = useState({ owner: null, items: null, loading: true, error: '' });
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    const generation = getAdminGeneration();
    setResult({ owner: generation, items: null, loading: true, error: '' });
    try {
      const items = await getAdminCoidDestinations(coidId);
      if (request === sequence.current && generation === getAdminGeneration()) setResult({ owner: generation, items, loading: false, error: '' });
    } catch {
      if (request === sequence.current && generation === getAdminGeneration()) setResult({ owner: generation, items: null, loading: false, error: 'Could not load destinations. Please try again.' });
    }
  }, [coidId]);
  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) load(); });
    return () => { active = false; sequence.current += 1; };
  }, [load]));
  const visible = result.owner === getAdminGeneration() ? result : { items: null, loading: true, error: '' };
  return <View style={styles.card}>
    <Text style={styles.heading}>Destinations</Text>
    <Text style={styles.help}>Saved links include disabled destinations and unavailable providers.</Text>
    {visible.loading && <ActivityIndicator color="#146c73" accessibilityLabel="Loading destinations" />}
    {!!visible.error && <Text accessibilityRole="alert" style={styles.error}>{visible.error}</Text>}
    {visible.items?.length === 0 && <Text style={styles.help}>No destinations saved.</Text>}
    {visible.items?.map((item) => <View key={String(item.providerId)} style={styles.item}>
      <Text style={styles.name}>{item.displayName || item.slug || `Unavailable provider #${item.providerId}`}</Text>
      <Text style={styles.value} selectable>{item.value || 'Empty value'}</Text>
      <Text style={styles.help}>Provider: {item.providerStatus || 'Unavailable'} · Destination: {item.destinationStatus}</Text>
    </View>)}
    <AppButton label={visible.error ? 'Retry' : 'Refresh destinations'} secondary disabled={visible.loading} onPress={load} />
    {editingEnabled && ['admin', 'superadmin'].includes(role) && <AppButton label="Edit destinations" onPress={() => router.push({ pathname: '/admin/coids/destinations/[id]', params: { id: String(coidId) } })} />}
  </View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 18, gap: 12 },
  heading: { color: '#172b2b', fontSize: 18, fontWeight: '700' },
  item: { borderTopWidth: 1, borderTopColor: '#e5eeeb', paddingTop: 12, gap: 5 },
  name: { color: '#172b2b', fontSize: 16, fontWeight: '600' },
  value: { color: '#172b2b', lineHeight: 22 },
  help: { color: '#5a6e6b', lineHeight: 22 },
  error: { color: '#a22', lineHeight: 22 },
});
