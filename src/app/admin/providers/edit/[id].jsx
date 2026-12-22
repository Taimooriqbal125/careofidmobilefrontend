import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { PasswordInput } from '@/components/PasswordInput';
import { getAdminProvider, updateAdminProvider } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

const fields = ['slug', 'displayName', 'urlTemplate', 'inputKind'];
function Field({ label, value, onChangeText, placeholder, editable = true, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#5a6e6b" editable={editable} style={styles.input} {...props} /></View>;
}
export default function EditProviderScreen() {
  const params = useLocalSearchParams();
  const rawId = typeof params.id === 'string' ? params.id : '';
  const id = /^[1-9]\d*$/.test(rawId) ? Number(rawId) : 0;
  const role = useSelector((state) => state.adminSession.admin?.role);
  const allowed = ['admin', 'superadmin'].includes(role);
  const [original, setOriginal] = useState(null); const [draft, setDraft] = useState(null);
  const [sample, setSample] = useState(''); const [reason, setReason] = useState(''); const [password, setPassword] = useState('');
  const [phase, setPhase] = useState('loading'); const [error, setError] = useState(''); const [current, setCurrent] = useState(null); const [intended, setIntended] = useState(null);
  const active = useRef(false); const lock = useRef(false); const sequence = useRef(0);
  const load = useCallback(async (checking = false) => {
    if (!allowed || !Number.isSafeInteger(id) || id < 1) { setError('Provider unavailable.'); setPhase('error'); return; }
    const request = ++sequence.current; const generation = getAdminGeneration(); setPhase(checking ? 'checking' : 'loading');
    try {
      const data = await getAdminProvider(id);
      if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
      if (checking) { setCurrent(data); setPhase('review'); }
      else { setOriginal(data); setDraft(Object.fromEntries(fields.map((key) => [key, data[key]]))); setPhase('editing'); setError(''); }
    } catch {
      if (active.current && request === sequence.current && generation === getAdminGeneration()) {
        setError(checking ? 'Could not reload the provider. Check current details before trying another update.' : 'Could not load provider details.');
        setPhase(checking ? 'unknown' : 'error');
      }
    }
  }, [allowed, id]);
  useEffect(() => { let mounted = true; active.current = true; Promise.resolve().then(() => { if (mounted) load(); }); return () => { mounted = false; active.current = false; sequence.current += 1; }; }, [load]);
  if (!allowed) return <Text style={styles.error}>Administrator access is required.</Text>;
  function change(key, value) { setDraft((old) => ({ ...old, [key]: value })); setError(''); }
  async function submit() {
    if (lock.current || phase !== 'editing' || !draft || !original) return;
    const normalized = { slug: draft.slug.trim().toLowerCase(), displayName: draft.displayName.trim(), urlTemplate: draft.urlTemplate.trim(), inputKind: draft.inputKind };
    const trimmedSample = sample.trim(); const trimmedReason = reason.trim();
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(normalized.slug)) { setError('Provider key must be 2–64 letters, numbers or hyphens and start with a letter.'); return; }
    if (!normalized.displayName || Array.from(normalized.displayName).length > 100) { setError('Enter a provider name of 100 characters or fewer.'); return; }
    if (normalized.urlTemplate.length > 1000 || (normalized.inputKind === 'url' ? normalized.urlTemplate !== '{handle}' : !normalized.urlTemplate.startsWith('https://') || normalized.urlTemplate.split('{handle}').length !== 2)) { setError('Use a valid HTTPS template containing {handle} once, or exactly {handle} for a complete URL.'); return; }
    if (!trimmedSample) { setError('Enter a sample destination to validate this template.'); return; }
    if (Array.from(trimmedReason).length < 10 || Array.from(trimmedReason).length > 1000 || !password) { setError('Enter a reason of 10–1,000 characters and your administrator password.'); return; }
    const changes = Object.fromEntries(fields.filter((key) => normalized[key] !== original[key]).map((key) => [key, normalized[key]]));
    if (!Object.keys(changes).length) { setError('Change at least one provider detail before saving.'); return; }
    lock.current = true; setPhase('saving'); setError(''); setIntended(normalized); const generation = getAdminGeneration();
    try {
      await updateAdminProvider(id, { ...changes, sample: trimmedSample, reason: trimmedReason, currentPassword: password });
      if (!active.current || generation !== getAdminGeneration()) return;
      setPassword(''); markCoidQueuesChanged(); router.back();
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return;
      setPassword('');
      if (!failure.response || failure.response.status >= 500) { markCoidQueuesChanged(); setError('The outcome is unknown. Reload the provider and review its current values before trying again.'); setPhase('unknown'); }
      else { setError(failure.response?.data?.error?.message || 'Could not save the provider.'); setPhase('editing'); }
    } finally { lock.current = false; }
  }
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Edit provider</Text>
    <Text style={styles.warning}>Changing the key can break existing shared links. Changing the template or input type can make customer destinations invalid or change where they lead. Existing destinations are not checked automatically.</Text>
    {(phase === 'loading' || phase === 'checking') && <ActivityIndicator color="#146c73" accessibilityLabel="Loading provider" />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {phase === 'error' && <AppButton label="Retry" onPress={() => load()} />}
    {phase === 'unknown' && <><AppButton label="Check current provider" onPress={() => load(true)} /><AppButton label="Back to provider" secondary onPress={() => router.back()} /></>}
    {phase === 'review' && current && <View style={styles.card}><Text style={styles.heading}>Current provider state</Text><Text style={styles.help}>A match does not prove which administrator made the change. The reason and sample cannot be verified here.</Text>{fields.map((key) => <View key={key}><Text style={styles.label}>{key}</Text><Text style={styles.value}>Current: {current[key]}</Text><Text style={styles.help}>Requested: {intended?.[key]}</Text></View>)}<AppButton label="Edit current details" onPress={() => { setOriginal(current); setDraft(Object.fromEntries(fields.map((key) => [key, current[key]]))); setPassword(''); setReason(''); setSample(''); setError(''); setPhase('editing'); }} /><AppButton label="Back to provider" secondary onPress={() => router.back()} /></View>}
    {(phase === 'editing' || phase === 'saving') && draft && <>
      <Field label="Provider key" value={draft.slug} onChangeText={(value) => change('slug', value)} placeholder="e.g. example-platform" autoCapitalize="none" autoCorrect={false} editable={phase === 'editing'} />
      <Field label="Display name" value={draft.displayName} onChangeText={(value) => change('displayName', value)} placeholder="Enter provider name" editable={phase === 'editing'} />
      <Text style={styles.label}>Input type: {draft.inputKind}</Text><View style={styles.options}><AppButton label="Username or handle" secondary disabled={phase !== 'editing'} onPress={() => change('inputKind', 'handle')} /><AppButton label="Complete website URL" secondary disabled={phase !== 'editing'} onPress={() => change('inputKind', 'url')} /></View>
      <Field label="URL template" value={draft.urlTemplate} onChangeText={(value) => change('urlTemplate', value)} placeholder={draft.inputKind === 'url' ? '{handle}' : 'https://example.com/{handle}'} autoCapitalize="none" autoCorrect={false} editable={phase === 'editing'} />
      <Text style={styles.help}>{draft.inputKind === 'url' ? 'Use exactly {handle}.' : 'Use an HTTPS URL containing {handle} exactly once.'}</Text>
      <Field label="Sample destination" value={sample} onChangeText={setSample} placeholder={draft.inputKind === 'url' ? 'https://example.com' : 'example-user'} autoCapitalize="none" autoCorrect={false} editable={phase === 'editing'} />
      <Text style={styles.help}>The sample validates the template and is not saved. For LinkedIn use in/example-user or company/example-company.</Text>
      <Field label="Administrative reason (10–1,000 characters)" value={reason} onChangeText={setReason} placeholder="Explain the reason for this change" multiline maxLength={1000} editable={phase === 'editing'} />
      <Text style={styles.label}>Administrator password</Text><PasswordInput accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} placeholder="Enter your administrator password" placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={phase === 'editing'} style={styles.input} />
      <AppButton label={phase === 'saving' ? 'Saving...' : 'Save provider'} onPress={submit} disabled={phase !== 'editing'} /><AppButton label="Cancel" secondary onPress={() => router.back()} disabled={phase !== 'editing'} />
    </>}
  </ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, heading: { color: '#172b2b', fontSize: 18, fontWeight: '700' }, field: { gap: 6 }, label: { color: '#5a6e6b' }, value: { color: '#172b2b', lineHeight: 22 }, help: { color: '#5a6e6b', lineHeight: 22 }, warning: { color: '#734a0b', lineHeight: 22 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, options: { gap: 8 }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 12 }, error: { color: '#a22', lineHeight: 22 } });
