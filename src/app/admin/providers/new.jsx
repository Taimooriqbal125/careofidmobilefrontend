import { useHeaderHeight } from 'expo-router/react-navigation';
import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { createAdminProvider, findProviderBySlug, getAdminProvider, updateAdminProvider } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';

const emptyDraft = { slug: '', displayName: '', urlTemplate: 'https://example.com/{handle}', inputKind: 'handle', moderationStatus: 'pending', sample: 'sample-user', reason: '', currentPassword: '' };
const kinds = [['handle', 'Username or handle'], ['url', 'Complete website URL']];
const statuses = ['pending', 'active', 'disabled', 'rejected'];

function Choices({ label, choices, selected, onChange, disabled }) {
  const [open,setOpen]=useState(false);
  return <View style={styles.group}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={disabled} onPress={()=>setOpen(!open)} style={[styles.input,styles.dropdown]}>
      <Text numberOfLines={1} style={styles.dropdownValue}>{choices.find(x=>x[0]===selected)?.[1]}</Text><Text style={styles.chevron}>{open?'⌃':'⌄'}</Text>
    </Pressable>
    {open&&<View style={styles.choices}>{choices.map(([key,title])=><Pressable accessibilityRole="radio" accessibilityState={{selected:key===selected}} key={key} onPress={()=>{onChange(key);setOpen(false)}} style={[styles.choice,selected===key&&styles.selected]}><Text style={selected===key?styles.selectedText:styles.value}>{title}</Text><Text style={selected===key?styles.selectedText:styles.check}>{selected===key?'✓':''}</Text></Pressable>)}</View>}
  </View>;
}

export default function NewProviderScreen() {
  const params=useLocalSearchParams();
  const providerId=typeof params.providerId==='string'&&/^[1-9]\d*$/.test(params.providerId)?Number(params.providerId):0;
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
    Promise.resolve().then(async () => { if (!current) return; setDraft({ owner, ...emptyDraft }); setPhase(providerId?'loading':'editing'); setError(''); setSlugError(''); setFound(null); if(providerId){try{const p=await getAdminProvider(providerId);if(current){setDraft({owner,slug:p.slug,displayName:p.displayName,urlTemplate:p.urlTemplate,inputKind:p.inputKind,moderationStatus:p.moderationStatus,sample:p.inputKind==='url'?'https://example.com/sample':'sample-user',reason:'',currentPassword:''});setPhase('editing')}}catch{if(current){setError('Could not load provider details.');setPhase('editing')}}} });
    return () => { current = false; active.current = false; };
  }, [owner,providerId]);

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
      const payload={ slug, displayName, urlTemplate, inputKind: draft.inputKind, moderationStatus: draft.moderationStatus, sample, reason, currentPassword: draft.currentPassword };
      const provider = providerId ? await updateAdminProvider(providerId,payload) : await createAdminProvider(payload);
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
  return <SafeAreaView style={styles.safe} edges={['bottom']}><AppLayout header="none" scrollable><Card style={styles.card}><Text style={styles.link} onPress={backToList}>← Providers</Text><KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{providerId?'Provider details':'Create provider'}</Text>
      {editing && <>
        <Text style={styles.label}>Provider key</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="e.g. example-platform" accessibilityLabel="Provider key" autoCapitalize="none" autoCorrect={false} value={draft.slug} onChangeText={(value) => change('slug', value)} editable={phase === 'editing'} style={styles.input} />{!!slugError && <Text accessibilityRole="alert" style={styles.error}>{slugError}</Text>}
        <Text style={styles.label}>Display name</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="e.g. Example Platform" accessibilityLabel="Display name" value={draft.displayName} onChangeText={(value) => change('displayName', value)} editable={phase === 'editing'} style={styles.input} />
        <Text style={styles.label}>HTTPS URL template</Text><TextInput accessibilityLabel="HTTPS URL template" autoCapitalize="none" value={draft.urlTemplate} onChangeText={(value)=>change('urlTemplate',value)} editable={phase==='editing'} style={styles.input}/><Text style={styles.help}>Handle templates contain {'{handle}'} exactly once. Complete-address providers use exactly {'{handle}'}.</Text>
        <Choices label="Input type" choices={kinds} selected={draft.inputKind} onChange={(value) => change('inputKind', value)} disabled={phase !== 'editing'} />
        <Choices label="Moderation status" choices={statuses.map((status) => [status, status[0].toUpperCase()+status.slice(1)])} selected={draft.moderationStatus} onChange={(value) => change('moderationStatus', value)} disabled={phase !== 'editing'} />
        <Text style={styles.label}>Safe sample input</Text><TextInput placeholder="sample-user" value={draft.sample} onChangeText={v=>change('sample',v)} editable={phase==='editing'} style={styles.input}/><Text style={styles.help}>For complete-address providers, enter a full HTTPS sample URL.</Text>
        <Text style={styles.label}>Administrative reason</Text><TextInput placeholderTextColor="#5a6e6b" placeholder="Explain why you are adding this provider" accessibilityLabel="Administrative reason" multiline value={draft.reason} onChangeText={(value) => change('reason', value)} editable={phase === 'editing'} style={[styles.input, styles.reason]} />
        <Text style={styles.label}>Confirm administrator password</Text><PasswordInput accessibilityLabel="Confirm administrator password" autoCapitalize="none" value={draft.currentPassword} onChangeText={(value) => change('currentPassword', value)} editable={phase === 'editing'} style={styles.input} />
      </>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Creating provider' : 'Checking providers'} color="#146c73" size="large" />}
      {phase === 'editing' && <PrimaryButton label="Save provider" onPress={submit} style={{alignSelf:'flex-start'}} />}
      {phase === 'unknown' && <><AppButton label="Check all providers" onPress={checkProviders} /><AppButton label="Back to providers" secondary onPress={backToList} /></>}
      {phase === 'checked' && <>{found ? <><Text style={styles.notice}>A provider with this key exists: {found.displayName} ({found.moderationStatus}).</Text><AppButton label="Open provider" onPress={() => openProvider(found)} /></> : <><Text style={styles.help}>No matching key was found in the read. This does not prove creation failed; the list may have changed while it was checked.</Text><AppButton label="Edit draft" onPress={() => setPhase('editing')} /></>}<AppButton label="Back to providers" secondary onPress={backToList} /></>}
    </ScrollView>
  </KeyboardAvoidingView></Card></AppLayout></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' }, flex: { flex: 1 }, card:{marginHorizontal:4,marginTop:8},content: { flexGrow: 1, paddingTop:12, gap: 8 }, title: { color: '#142334', fontSize: 22, fontWeight: '700' },link:{fontSize:13,color:'#005A9C',textDecorationLine:'underline'},
  label: { color: '#142334', fontSize: 14, fontWeight: '700', marginTop: 8 }, value: { color: '#142334', fontSize: 14 }, help: { color: '#52647A', fontSize: 12, lineHeight: 16 }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73', lineHeight: 22 },
  input: { height:44,backgroundColor: '#fff', borderWidth: 1, borderColor: '#8395AA', borderRadius: 8, paddingHorizontal: 10, color: '#142334', fontSize: 14 }, dropdown:{width:'100%',flexDirection:'row',alignItems:'center',justifyContent:'space-between'},dropdownValue:{flex:1,color:'#142334',fontSize:14},chevron:{width:24,textAlign:'right',fontSize:16,color:'#52647A'},reason: { minHeight: 98, textAlignVertical: 'top' }, group: { gap: 5,marginTop:4 }, choices: { width:'100%',marginTop:2,backgroundColor:'#fff',borderWidth:1,borderColor:'#D0D1D8',borderRadius:8,elevation:3,overflow:'hidden' }, choice: { minHeight:40,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:12 }, selected: { backgroundColor:'#E8F0FE' },selectedText:{color:'#0866D9',fontWeight:'700'},check:{width:20,textAlign:'right',color:'#142334'},
});
