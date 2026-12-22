import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { getAdminCustomer } from '@/services/api/admin-customers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { formatTimestamp } from '@/utils/format-timestamp';

function Row({ label, value }) { return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value || 'Unavailable'}</Text></View>; }
export default function CustomerDetailScreen() {
  const params = useLocalSearchParams(); const raw = typeof params.id === 'string' ? params.id : ''; const id = /^[1-9]\d*$/.test(raw) ? Number(raw) : 0;
  const admin = useSelector((state) => state.adminSession.admin); const allowed = ['admin', 'superadmin'].includes(admin?.role);
  const generation = getAdminGeneration(); const owner = allowed ? `${generation}:${admin.id}:${admin.role}:${id}` : null;
  const [result, setResult] = useState({ owner: null, customer: null, loading: false, error: '' }); const sequence = useRef(0);
  const load = useCallback(async () => {
    if (!owner || !Number.isSafeInteger(id) || id < 1) { setResult({ owner, customer: null, loading: false, error: 'This customer ID is invalid.' }); return; }
    const request = ++sequence.current; setResult({ owner, customer: null, loading: true, error: '' });
    try { const customer = await getAdminCustomer(id); if (request === sequence.current && generation === getAdminGeneration()) setResult({ owner, customer, loading: false, error: '' }); }
    catch (error) { if (request === sequence.current && generation === getAdminGeneration()) setResult({ owner, customer: null, loading: false, error: error.response?.status === 404 ? 'This customer account is unavailable.' : error.response?.status === 403 ? 'You do not have access to customer accounts.' : 'Could not load this customer. Please try again.' }); }
  }, [owner, id, generation]);
  useEffect(() => { let active = true; Promise.resolve().then(() => { if (active && owner) load(); }); return () => { active = false; sequence.current += 1; }; }, [load, owner]);
  if (!allowed) return <Text style={styles.error}>Administrator access is required to view customer accounts.</Text>;
  const visible = result.owner === owner ? result : { customer: null, loading: true, error: '' }; const customer = visible.customer;
  return <ScrollView contentContainerStyle={styles.content}><Text style={styles.title}>Customer details</Text>{visible.loading && <ActivityIndicator accessibilityLabel="Loading customer" color="#146c73" />}{!!visible.error && <><Text accessibilityRole="alert" style={styles.error}>{visible.error}</Text><AppButton label="Retry" onPress={load} /></>}{customer && <><View style={styles.card}><Row label="Customer account ID" value={String(customer.id)} /><Row label="Name" value={[customer.firstName, customer.lastName].filter(Boolean).join(' ')} /><Row label="Email" value={customer.email} /><Row label="Account type" value={customer.accountType} /><Row label="Account lifecycle" value={customer.lifecycleState.replace(/_/g, ' ')} /><Row label="Email verification" value={customer.emailVerified ? 'Verified' : 'Unverified'} /><Row label="Created" value={formatTimestamp(customer.createdAt)} /><Row label="COID" value={customer.hasCoid ? `${customer.coid.value} (${customer.coid.status})` : 'No COID'} /></View>{customer.hasCoid && <AppButton label="View COID details" onPress={() => router.push({ pathname: '/admin/coids/[id]', params: { id: String(customer.coid.id) } })} />}<AppButton label="Refresh customer" secondary onPress={load} /></>}</ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 14 }, row: { gap: 4 }, label: { color: '#5a6e6b', fontSize: 14 }, value: { color: '#172b2b', fontSize: 16, lineHeight: 22 }, error: { color: '#a22', padding: 12 } });
