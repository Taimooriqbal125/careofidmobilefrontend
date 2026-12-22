import { useHeaderHeight } from 'expo-router/react-navigation';
import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { createAdminProvider, findProviderBySlug } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

const emptyDraft = { slug: '', displayName: '', urlTemplate: '', inputKind: 'handle', moderationStatus: 'pending', sample: '', reason: '', currentPassword: '' };
const kinds = [['handle', 'Username or handle'], ['url', 'Complete website URL']];
const statuses = ['pending', 'active', 'disabled', 'rejected'];

function Choices({ label, choices, selected, onChange, disabled }) {
  return <View style={styles.group}><Text style={styles.label}>{label}</Text><View style={styles.choices}>{choices.map(([key, title]) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: selected === key, disabled }} disabled={disabled} onPress={() => onChange(key)} style={[styles.choice, selected === key && styles.selected]}><Text style={styles.value}>{title}</Text></Pressable>)}</View></View>;
}

export default function NewProviderScreen() {
  const headerHeight = useHeaderHeight();
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const eligible = session.authenticated && ['admin', 'superadmin'].includes(session.admin?.role);
  const owner = eligible ? `${generation}:${session.admin.id}:${session.admin.role}` : null;
  const [draft, setDraft] = useState({ owner, ...emptyDraft });
  const [phase, setPhase] = useState('editing');
  const [error, setError] = useState('');
  const [slugError, setSlugError] = useState('');
  const [found, setFound] = useState(null);
  const active = useRef(false);
  const pending = useRef(null);

  useEffect(() => {
    let current = true;
    active.current = true; pending.current = null;
    Promise.resolve().then(() => { if (current) { setDraft({ owner, ...emptyDraft }); setPhase('editing'); setError(''); setSlugError(''); setFound(null); } });
    return () => { current = false; active.current = false; };
  }, [owner]);

  const current = owner && draft.owner === owner;
  function change(key, value) { setDraft((previous) => ({ ...previous, [key]: value })); setError(''); if (key === 'slug') setSlugError(''); }
  function backToList() { if (router.canGoBack()) router.back(); else router.replace('/admin/providers'); }
  function openProvider(provider) { router.replace({ pathname: '/admin/providers/[id]', params: { id: String(provider.id) } }); }

  async function submit() {
    if (!current || pending.current || phase !== 'editing') return;
    const slug = draft.slug.trim().toLowerCase();
    const displayName = draft.displayName.trim();
    const urlTemplate = draft.urlTemplate.trim();
    const sample = draft.sample.trim();
    const reason = draft.reason.trim();
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(slug)) { setSlugError('Use 2–64 lowercase letters, numbers or hyphens, starting with a letter.'); return; }
    if (!displayName || Array.from(displayName).length > 100) { setError('Enter a provider name of 100 characters or fewer.'); return; }
    if (draft.inputKind === 'url' ? urlTemplate !== '{handle}' : !urlTemplate.startsWith('https://') || urlTemplate.split('{handle}').length !== 2) { setError(draft.inputKind === 'url' ? 'Complete URL providers must use exactly {handle} as the template.' : 'Use an HTTPS template containing {handle} exactly once.'); return; }
    if (!sample) { setError('Enter a sample input for the provider.'); return; }
    if (Array.from(reason).length < 10 || Array.from(reason).length > 1000) { setError('Enter a reason between 10 and 1,000 characters.'); return; }
    if (!draft.currentPassword) { setError('Enter your current administrator password.'); return; }
    const lock = {}; pending.current = lock;
    setPhase('submitting'); setError(''); setSlugError('');
    try {
      const provider = await createAdminProvider({ slug, displayName, urlTemplate, inputKind: draft.inputKind, moderationStatus: draft.moderationStatus, sample, reason, currentPassword: draft.currentPassword });
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setDraft((previous) => ({ ...previous, currentPassword: '' }));
      openProvider(provider);
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return;
      setDraft((previous) => ({ ...previous, currentPassword: '' }));
      const status = failure.response?.status;
      const code = failure.response?.data?.error?.code;
      if (!failure.response || status >= 500) {
        markCoidQueuesChanged();
        setError('Creation may have succeeded. Check all providers before attempting another submission.'); setPhase('unknown');
      } else {
        if (status === 409 && code === 'provider_exists') setSlugError('This provider key is already in use.');
        else if (status === 403 && code === 'current_password_required') setError('Your administrator password is incorrect.');
        else if (status === 422 && code === 'validation_error' && typeof failure.response?.data?.error?.message === 'string') setError(failure.response.data.error.message);
        else setError('Could not create the provider. Please check your access and try again.');
        setPhase('editing');
      }
    } finally { if (pending.current === lock) pending.current = null; }
  }

  async function checkProviders() {
    if (!current || pending.current || phase !== 'unknown') return;
    const lock = {}; pending.current = lock;
    setPhase('checking'); setError('');
    try {
      const provider = await findProviderBySlug(draft.slug.trim().toLowerCase(), () => active.current && generation === getAdminGeneration());
      if (!active.current || generation !== getAdminGeneration()) return;
      setFound(provider); setPhase('checked');
    } catch {
      if (active.current && generation === getAdminGeneration()) { setError('Could not check providers. Please retry the read.'); setPhase('unknown'); }
    } finally { if (pending.current === lock) pending.current = null; }
  }

  if (!eligible) return <SafeAreaView style={styles.safe} edges={['bottom']}><View style={styles.content}><Text accessibilityRole="alert" style={styles.error}>Administrator access is required to create providers.</Text><AppButton label="Back to providers" onPress={backToList} /></View></SafeAreaView>;
  if (!current) return <SafeAreaView style={styles.safe} />;
  const editing = phase === 'editing' || phase === 'submitting';
  return <SafeAreaView style={styles.safe} edges={['bottom']}><KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Add provider</Text>
      {editing && <>
        <Text style={styles.label}>Provider key</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="e.g. example-platform" accessibilityLabel="Provider key" autoCapitalize="none" autoCorrect={false} value={draft.slug} onChangeText={(value) => change('slug', value)} editable={phase === 'editing'} style={styles.input} />{!!slugError && <Text accessibilityRole="alert" style={styles.error}>{slugError}</Text>}
        <Text style={styles.label}>Display name</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="e.g. Example Platform" accessibilityLabel="Display name" value={draft.displayName} onChangeText={(value) => change('displayName', value)} editable={phase === 'editing'} style={styles.input} />
        <Choices label="Input type" choices={kinds} selected={draft.inputKind} onChange={(value) => change('inputKind', value)} disabled={phase !== 'editing'} />
        <Text style={styles.label}>URL template</Text><Text style={styles.help}>{draft.inputKind === 'handle' ? 'Example: https://example.com/{handle}' : 'Use exactly {handle} for a complete website URL.'}</Text><TextInput placeholderTextColor="#5a6e6b" placeholder={draft.inputKind === 'handle' ? 'https://example.com/{handle}' : '{handle}'} accessibilityLabel="URL template" autoCapitalize="none" autoCorrect={false} value={draft.urlTemplate} onChangeText={(value) => change('urlTemplate', value)} editable={phase === 'editing'} style={styles.input} />
        <Text style={styles.label}>Sample input</Text><Text style={styles.help}>{draft.inputKind === 'handle' ? 'Enter a safe example username. Some providers may require a specific format.' : 'Enter a complete HTTPS example URL.'}</Text><TextInput placeholderTextColor="#5a6e6b" placeholder={draft.inputKind === 'handle' ? 'e.g. exampleuser' : 'https://example.com'} accessibilityLabel="Sample input" autoCapitalize="none" autoCorrect={false} value={draft.sample} onChangeText={(value) => change('sample', value)} editable={phase === 'editing'} style={styles.input} />
        <Choices label="Initial moderation status" choices={statuses.map((status) => [status, status])} selected={draft.moderationStatus} onChange={(value) => change('moderationStatus', value)} disabled={phase !== 'editing'} />
        <Text style={styles.label}>Administrative reason</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="Explain why you are adding this provider" accessibilityLabel="Administrative reason" multiline value={draft.reason} onChangeText={(value) => change('reason', value)} editable={phase === 'editing'} style={[styles.input, styles.reason]} />
        <Text style={styles.label}>Administrator password</Text><PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your administrator password" accessibilityLabel="Administrator password" autoCapitalize="none" autoCorrect={false} value={draft.currentPassword} onChangeText={(value) => change('currentPassword', value)} editable={phase === 'editing'} style={styles.input} />
      </>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Creating provider' : 'Checking providers'} color="#146c73" size="large" />}
      {phase === 'editing' && <><AppButton label="Create provider" onPress={submit} /><AppButton label="Cancel" secondary onPress={backToList} /></>}
      {phase === 'unknown' && <><AppButton label="Check all providers" onPress={checkProviders} /><AppButton label="Back to providers" secondary onPress={backToList} /></>}
      {phase === 'checked' && <>{found ? <><Text style={styles.notice}>A provider with this key exists: {found.displayName} ({found.moderationStatus}).</Text><AppButton label="Open provider" onPress={() => openProvider(found)} /></> : <><Text style={styles.help}>No matching key was found in the read. This does not prove creation failed; the list may have changed while it was checked.</Text><AppButton label="Edit draft" onPress={() => setPhase('editing')} /></>}<AppButton label="Back to providers" secondary onPress={backToList} /></>}
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, flex: { flex: 1 }, content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 27, fontWeight: '700' },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600', marginTop: 8 }, value: { color: '#172b2b', fontSize: 16, lineHeight: 23 }, help: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73', lineHeight: 22 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 }, reason: { minHeight: 100, textAlignVertical: 'top' }, group: { gap: 8 }, choices: { gap: 8 }, choice: { minHeight: 48, justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 12 }, selected: { borderColor: '#146c73', borderWidth: 2 },
});
