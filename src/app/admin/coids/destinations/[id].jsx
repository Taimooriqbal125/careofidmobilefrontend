import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { PasswordInput } from '@/components/PasswordInput';
import { getAdminCoidDestinationSnapshot, updateAdminCoidDestinations } from '@/services/api/admin-coids';
import { getActiveProviders } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { buildDestinationEdits } from '@/utils/destination-edits';

export default function EditDestinationsScreen() {
  const params = useLocalSearchParams();
  const raw = typeof params.id === 'string' ? params.id : '';
  const id = /^[1-9]\d*$/.test(raw) ? Number(raw) : 0;
  const admin = useSelector((state) => state.adminSession.admin);
  const allowed = ['admin', 'superadmin'].includes(admin?.role);
  const enabled = process.env.EXPO_PUBLIC_ADMIN_DESTINATION_EDIT_ENABLED === 'true';
  const [snapshot, setSnapshot] = useState(null); const [providers, setProviders] = useState([]);
  const [values, setValues] = useState({}); const [removed, setRemoved] = useState({});
  const [reason, setReason] = useState(''); const [password, setPassword] = useState('');
  const [phase, setPhase] = useState('loading'); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const sequence = useRef(0); const active = useRef(false); const lock = useRef(false);
  const load = useCallback(async () => {
    if (!allowed || !enabled || !Number.isSafeInteger(id) || id < 1) return;
    const request = ++sequence.current; const generation = getAdminGeneration(); setPhase('loading'); setError('');
    try {
      const current = await getAdminCoidDestinationSnapshot(id);
      let page = 1; const all = [];
      while (true) {
        const data = await getActiveProviders(page);
        if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
        all.push(...data.providers);
        if (page * data.perPage >= data.total) break;
        if (!data.providers.length || page >= 1000) throw new Error('Incomplete provider list');
        page += 1;
      }
      if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
      const unique = new Map(all.map((provider) => [provider.id, provider]));
      setSnapshot(current); setProviders([...unique.values()]);
      setValues(Object.fromEntries(current.items.map((item) => [item.providerId, item.value])));
      setRemoved({}); setPassword(''); setReason(''); setPhase('editing');
    } catch {
      if (active.current && request === sequence.current && generation === getAdminGeneration()) { setError('Could not load a versioned destination set and active providers. Editing is unavailable.'); setPhase('error'); }
    }
  }, [allowed, enabled, id]);
  useEffect(() => { let mounted = true; active.current = true; Promise.resolve().then(() => { if (mounted) load(); }); return () => { mounted = false; active.current = false; sequence.current += 1; }; }, [load]);
  if (!allowed || !enabled) return <Text style={styles.error}>Destination editing is unavailable.</Text>;
  function setValue(providerId, value) { setValues((old) => ({ ...old, [providerId]: value })); setError(''); }
  function setRemoval(providerId, remove) { setRemoved((old) => ({ ...old, [providerId]: remove })); setError(''); }
  async function submit() {
    if (lock.current || phase !== 'editing' || !snapshot) return;
    let edits;
    try { edits = buildDestinationEdits(snapshot.items, providers, values, removed); }
    catch (failure) { setError(failure.message); return; }
    if (!edits.length) { setError('Change or remove at least one destination.'); return; }
    const trimmedReason = reason.trim();
    if (Array.from(trimmedReason).length < 10 || Array.from(trimmedReason).length > 1000 || !password) { setError('Enter a reason of 10–1,000 characters and your administrator password.'); return; }
    const generation = getAdminGeneration(); lock.current = true; setPhase('saving'); setError(''); setNotice('');
    try {
      const updated = await updateAdminCoidDestinations(id, snapshot, edits, trimmedReason, password);
      if (!active.current || generation !== getAdminGeneration()) return;
      setPassword(''); setSnapshot(updated); setValues(Object.fromEntries(updated.items.map((item) => [item.providerId, item.value]))); setRemoved({}); setReason(''); setNotice('Destinations saved.'); setPhase('saved');
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return;
      setPassword('');
      if (failure.response?.status === 409 && failure.response?.data?.error?.code === 'destination_conflict') { setError('Destinations or provider rules changed. Reload and review before saving.'); setPhase('conflict'); }
      else if (!failure.response || failure.response.status >= 500) { setError('The result could not be confirmed. Reload the current destinations before deciding whether to retry.'); setPhase('unknown'); }
      else { setError(failure.response?.data?.error?.message || 'Could not save destinations.'); setPhase('editing'); }
    } finally { lock.current = false; }
  }
  const editing = phase === 'editing';
  const known = new Set((snapshot?.items || []).map((item) => item.providerId));
  const otherProviders = providers.filter((provider) => !known.has(provider.id));
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Edit destinations</Text><Text style={styles.help}>Only changes you make are saved. Other destinations and their disabled status stay unchanged.</Text>
    <Text style={styles.warning}>Older clients can still overwrite a saved edit. Confirm the backend migration and coordinated rollout are complete before using this screen.</Text>
    {(phase === 'loading' || phase === 'saving') && <ActivityIndicator color="#146c73" accessibilityLabel={phase === 'saving' ? 'Saving destinations' : 'Loading destinations'} />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
    {phase === 'error' && <AppButton label="Retry loading" onPress={load} />}
    {(phase === 'conflict' || phase === 'unknown') && <><Text style={styles.help}>Reloading discards this draft. A matching state cannot prove which request made the change.</Text><AppButton label="Reload current destinations" onPress={load} /><AppButton label="Back to COID" secondary onPress={() => router.back()} /></>}
    {phase === 'saved' && <><AppButton label="Edit again" onPress={load} /><AppButton label="Back to COID" secondary onPress={() => router.back()} /></>}
    {(phase === 'editing' || phase === 'saving') && snapshot && <>
      <Text style={styles.heading}>Saved destinations</Text>
      {snapshot.items.length === 0 && <Text style={styles.help}>No saved destinations.</Text>}
      {snapshot.items.map((item) => <View key={item.providerId} style={styles.card}>
        <Text style={styles.name}>{item.displayName || item.slug || `Unavailable provider #${item.providerId}`}</Text>
        <Text style={styles.help}>Provider: {item.providerStatus || 'Unavailable'} · Destination: {item.destinationStatus}</Text>
        {removed[item.providerId] ? <Text style={styles.warning}>Will be removed when saved.</Text> : item.providerStatus === 'active' ? <TextInput accessibilityLabel={`${item.displayName || item.slug || `Provider ${item.providerId}`} destination`} value={values[item.providerId] ?? item.value} onChangeText={(value) => setValue(item.providerId, value)} placeholder="Enter destination" placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={editing} style={styles.input} /> : <Text selectable style={styles.value}>{item.value || 'Empty value'}</Text>}
        {item.destinationStatus === 'disabled' && <Text style={styles.help}>Updating the value keeps this destination disabled.</Text>}
        <AppButton label={removed[item.providerId] ? 'Keep destination' : 'Remove destination'} secondary disabled={!editing} onPress={() => setRemoval(item.providerId, !removed[item.providerId])} />
      </View>)}
      {otherProviders.length > 0 && <><Text style={styles.heading}>Add destinations</Text><Text style={styles.help}>Leave a field empty to make no change.</Text>{otherProviders.map((provider) => <View key={provider.id} style={styles.card}><Text style={styles.name}>{provider.displayName}</Text><TextInput accessibilityLabel={`${provider.displayName} destination`} value={values[provider.id] || ''} onChangeText={(value) => setValue(provider.id, value)} placeholder={provider.inputKind === 'url' ? 'https://example.com' : 'Enter handle'} placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={editing} style={styles.input} /></View>)}</>}
      <Text style={styles.help}>Administrative changes can exceed the customer’s normal destination limit.</Text><Text style={styles.label}>Administrative reason (10–1,000 characters)</Text><TextInput accessibilityLabel="Administrative reason" value={reason} onChangeText={setReason} placeholder="Explain the reason for this change" placeholderTextColor="#5a6e6b" multiline maxLength={1000} editable={editing} style={styles.input} />
      <Text style={styles.label}>Administrator password</Text><PasswordInput accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} placeholder="Enter your administrator password" placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={editing} style={styles.input} />
      <AppButton label={phase === 'saving' ? 'Saving...' : 'Save changes'} disabled={!editing} onPress={submit} /><AppButton label="Cancel" secondary disabled={!editing} onPress={() => router.back()} />
    </>}
  </ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, heading: { color: '#172b2b', fontSize: 19, fontWeight: '700' }, name: { color: '#172b2b', fontWeight: '600', fontSize: 16 }, label: { color: '#5a6e6b' }, value: { color: '#172b2b', lineHeight: 22 }, help: { color: '#5a6e6b', lineHeight: 22 }, warning: { color: '#734a0b', lineHeight: 22 }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, gap: 10 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, error: { color: '#a22', padding: 12, lineHeight: 22 }, notice: { color: '#146c73' } });
