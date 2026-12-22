import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { PasswordInput } from '@/components/PasswordInput';
import { createAdminPlaceholder } from '@/services/api/admin-coids';
import { getActiveProviders } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';

export default function CreatePlaceholderScreen() {
  const headerHeight = useHeaderHeight();
  const role = useSelector((state) => state.adminSession.admin?.role);
  const allowed = ['admin', 'superadmin'].includes(role);
  const [coid, setCoid] = useState(''); const [firstName, setFirstName] = useState(''); const [lastName, setLastName] = useState(''); const [isClaimable, setIsClaimable] = useState(false); const [reason, setReason] = useState(''); const [password, setPassword] = useState('');
  const [providers, setProviders] = useState([]); const [providerPage, setProviderPage] = useState(0); const [providerTotal, setProviderTotal] = useState(0); const [providerPerPage, setProviderPerPage] = useState(25); const [providerLoading, setProviderLoading] = useState(false); const [providerError, setProviderError] = useState(''); const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [uncertain, setUncertain] = useState(false); const [created, setCreated] = useState(null); const active = useRef(false); const sequence = useRef(0); const lock = useRef(false); const providerLock = useRef(false);
  const loadProviders = useCallback(async (page) => {
    if (!allowed || providerLock.current) return; providerLock.current = true; const request = ++sequence.current; const generation = getAdminGeneration(); setProviderLoading(true); setProviderError('');
    try { const result = await getActiveProviders(page); if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return; setProviders((current) => { const previous = page === 1 ? [] : current; const ids = new Set(previous.map((item) => item.id)); return [...previous, ...result.providers.filter((item) => !ids.has(item.id))]; }); setProviderPage(page); setProviderTotal(result.total); setProviderPerPage(result.perPage); }
    catch { if (active.current && request === sequence.current && generation === getAdminGeneration()) setProviderError('Could not load providers. Retry, or create the placeholder without destinations.'); }
    finally { providerLock.current = false; if (active.current && request === sequence.current && generation === getAdminGeneration()) setProviderLoading(false); }
  }, [allowed]);
  useEffect(() => { let current = true; active.current = true; Promise.resolve().then(() => { if (current && allowed) loadProviders(1); }); return () => { current = false; active.current = false; sequence.current += 1; }; }, [allowed, loadProviders]);
  if (!allowed) return <Text style={styles.error}>Administrator access is required.</Text>;
  async function submit() {
    if (lock.current || busy || uncertain || created) return;
    const requested = coid.trim(); const why = reason.trim();
    if (!/^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(requested)) { setError('COID must be 3–32 characters, start with a letter, and contain only letters, numbers, dots, underscores or hyphens.'); return; }
    if (!firstName.trim() || !password || why.length < 10 || why.length > 1000) { setError('Enter a first name, administrator password and a reason of 10–1,000 characters.'); return; }
    lock.current = true; setBusy(true); setError(''); const generation = getAdminGeneration();
    try {
      const destinations = providers.map((provider) => ({ providerId: provider.id, value: (values[provider.id] || '').trim() })).filter((item) => item.value);
      const result = await createAdminPlaceholder({ coid: requested, firstName: firstName.trim(), lastName: lastName.trim(), isClaimable, destinations, reason: why, currentPassword: password });
      if (!active.current || generation !== getAdminGeneration()) return; setPassword(''); setCreated(result);
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return; setPassword('');
      if (!failure.response || failure.response.status >= 500) { setUncertain(true); setError('Creation could not be confirmed. Return to Manage users and search for this COID before trying again.'); }
      else setError(failure.response?.data?.error?.message || 'Could not create the placeholder. Please review the details.');
    } finally { lock.current = false; if (active.current && generation === getAdminGeneration()) setBusy(false); }
  }
  return <KeyboardAvoidingView style={styles.safe} behavior="padding" keyboardVerticalOffset={headerHeight}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Create placeholder COID</Text><Text style={styles.help}>Create a profile for a person or organization that does not yet have a regular account. A placeholder is not a sign-in account.</Text>
    {created ? <View style={styles.card}><Text style={styles.heading}>Placeholder created</Text><Text style={styles.value}>{created.coid}</Text><Text style={styles.help}>{created.isClaimable ? 'Eligible owners can submit a claim for review.' : 'This placeholder is not claimable.'}</Text><AppButton label="View COID" onPress={() => router.replace({ pathname: '/admin/coids/[id]', params: { id: String(created.id) } })} /><AppButton label="Back to users" secondary onPress={() => router.back()} /></View> : <>
    <Text style={styles.label}>COID</Text><TextInput accessibilityLabel="COID" value={coid} onChangeText={setCoid} placeholder="e.g. ExampleBrand" placeholderTextColor="#5a6e6b" maxLength={32} autoCapitalize="none" autoCorrect={false} editable={!busy && !uncertain} style={styles.input} />
    <Text style={styles.label}>First name</Text><TextInput accessibilityLabel="First name" value={firstName} onChangeText={setFirstName} placeholder="Enter a first name or organization name" placeholderTextColor="#5a6e6b" maxLength={100} editable={!busy && !uncertain} style={styles.input} />
    <Text style={styles.label}>Last name (optional)</Text><TextInput accessibilityLabel="Last name" value={lastName} onChangeText={setLastName} placeholder="Enter a last name or suffix" placeholderTextColor="#5a6e6b" maxLength={100} editable={!busy && !uncertain} style={styles.input} />
    <View style={styles.toggle}><Text style={styles.heading}>Allow ownership claims</Text><Switch accessibilityLabel="Allow ownership claims" value={isClaimable} onValueChange={setIsClaimable} disabled={busy || uncertain} /></View><Text style={styles.help}>When enabled, a person can request ownership. An administrator reviews the claim before ownership changes.</Text>
    <View style={styles.card}><Text style={styles.heading}>Destinations (optional)</Text><Text style={styles.help}>Add website or social links now, or leave them empty.</Text>{providerLoading && <ActivityIndicator color="#146c73" accessibilityLabel="Loading providers" />}{!!providerError && <><Text accessibilityRole="alert" style={styles.error}>{providerError}</Text><AppButton label="Retry loading providers" secondary disabled={busy || uncertain || providerLoading} onPress={() => loadProviders(providerPage + 1)} /></>}{providers.map((provider) => <View key={provider.id} style={styles.field}><Text style={styles.label}>{provider.displayName}</Text><TextInput accessibilityLabel={`${provider.displayName} destination`} value={values[provider.id] || ''} onChangeText={(value) => setValues((current) => ({ ...current, [provider.id]: value }))} placeholder={provider.inputKind === 'url' ? 'https://example.com' : 'Enter handle'} placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={!busy && !uncertain} style={styles.input} /></View>)}{providerPage > 0 && providerPage * providerPerPage < providerTotal && !providerError && <AppButton label="Load more providers" secondary disabled={busy || uncertain || providerLoading} onPress={() => loadProviders(providerPage + 1)} />}{providerPage > 0 && !providers.length && <Text style={styles.help}>No active providers available.</Text>}</View>
    <Text style={styles.label}>Administrative reason (10–1,000 characters)</Text><TextInput accessibilityLabel="Administrative reason" value={reason} onChangeText={setReason} placeholder="Explain why this placeholder is needed" placeholderTextColor="#5a6e6b" maxLength={1000} multiline editable={!busy && !uncertain} style={[styles.input, styles.multiline]} />
    <Text style={styles.label}>Administrator password</Text><PasswordInput accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} placeholder="Enter your administrator password" placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={!busy && !uncertain} style={styles.input} />
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}<AppButton label={busy ? 'Creating...' : 'Create placeholder'} disabled={busy || uncertain || providerLoading} onPress={submit} /><AppButton label={uncertain ? 'Return to users and search' : 'Cancel'} secondary disabled={busy} onPress={() => router.back()} /></>}
  </ScrollView></KeyboardAvoidingView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, heading: { color: '#172b2b', fontSize: 17, fontWeight: '700', flexShrink: 1 }, help: { color: '#5a6e6b', lineHeight: 22 }, label: { color: '#5a6e6b', fontSize: 14 }, value: { color: '#172b2b', fontSize: 17 }, card: { backgroundColor: '#fff', padding: 18, borderRadius: 18, gap: 12 }, field: { gap: 6 }, toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, multiline: { minHeight: 90, textAlignVertical: 'top' }, error: { color: '#a22', lineHeight: 22 } });
