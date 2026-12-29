import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getProviders } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { getCoidQueuesRevision, subscribeCoidQueues } from '@/services/admin/coid-refresh';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';

function StatusPicker({ value, onChange }) {
 const [open, setOpen] = useState(false);
 const options = ['all','pending','active','disabled','rejected'];
 return <><Pressable onPress={() => setOpen(true)} style={styles.picker}><Text>{value === 'all' ? 'All statuses' : value[0].toUpperCase()+value.slice(1)}</Text><Text>⌄</Text></Pressable><Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}><Pressable style={styles.backdrop} onPress={() => setOpen(false)}><View style={styles.menu}>{options.map(x=><Pressable key={x} style={[styles.option,value===x&&styles.selected]} onPress={()=>{onChange(x);setOpen(false)}}><Text style={value===x?styles.selectedText:styles.meta}>{x==='all'?'All statuses':x[0].toUpperCase()+x.slice(1)}</Text><Text style={styles.selectedText}>{value===x?'✓':''}</Text></Pressable>)}</View></Pressable></Modal></>;
}

const blank = { owner: null, rows: null, page: 0, total: 0, perPage: 25, loading: false, error: '', moreError: '', needsRefresh: false };

export default function PendingProvidersScreen() {
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}` : null;
  const [result, setResult] = useState(blank);
  const [status, setStatus] = useState('all');
  const [filter, setFilter] = useState('all');
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const revision = useRef(getCoidQueuesRevision());

  const load = useCallback(async (page = 1) => {
    if (!owner || pending.current) return;
    const id = ++sequence.current;
    pending.current = { owner, id, page };
    setResult((current) => ({ ...(current.owner === owner ? current : blank), owner, loading: true, loadingPage: page, error: '', moreError: '' }));
    try {
      const data = await getProviders(page, status);
      if (!active.current || id !== sequence.current || generation !== getAdminGeneration()) return;
      setResult((current) => {
        const previous = page > 1 && current.owner === owner ? current.rows || [] : [];
        const existing = new Set(previous.map((item) => item.id));
        const rows = [...previous, ...data.providers.filter((item) => { if (existing.has(item.id)) return false; existing.add(item.id); return true; })];
        return { owner, rows, page: data.page, total: data.total, perPage: data.perPage, loading: false, error: '', moreError: '', needsRefresh: false };
      });
    } catch (error) {
      if (active.current && id === sequence.current && generation === getAdminGeneration()) {
        const forbidden = error.response?.status === 403;
        setResult((current) => ({ ...(current.owner === owner && !forbidden ? current : blank), owner, loading: false, error: page === 1 || forbidden ? (forbidden ? 'You do not have access to providers.' : 'Could not load providers. Please try again.') : '', moreError: page > 1 && !forbidden ? 'Could not load more providers. Please try again.' : '' }));
      }
    } finally { if (pending.current?.id === id) pending.current = null; }
  }, [owner, generation, status]);

  useEffect(() => {
    let current = true;
    active.current = true;
    Promise.resolve().then(() => { if (current && owner) { setResult(blank); load(); } });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  useFocusEffect(useCallback(() => {
    function refreshIfChanged() {
      if (revision.current === getCoidQueuesRevision()) return;
      revision.current = getCoidQueuesRevision();
      sequence.current += 1; pending.current = null;
      setResult((current) => current.owner === owner ? { ...current, needsRefresh: true } : current);
      Promise.resolve().then(() => { if (active.current) load(1); });
    }
    refreshIfChanged();
    return subscribeCoidQueues(refreshIfChanged);
  }, [load, owner]));

  const visible = owner && result.owner === owner ? result : { ...blank, loading: !!owner };
  const hasMore = visible.page * visible.perPage < visible.total;
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
      <AppLayout header="none" scrollable><Card style={{margin:4}}><Text style={styles.link} onPress={()=>router.dismissTo('/admin')}>← Administrator dashboard</Text>{['admin','superadmin'].includes(session.admin?.role)&&<PrimaryButton label="Create provider" onPress={()=>router.push('/admin/providers/new')} style={{alignSelf:'flex-end'}}/>}<Text style={styles.title}>Providers</Text><Text style={styles.description}>Viewer access is read-only. Disabled providers immediately stop generating public links.</Text><Text style={styles.label}>Moderation status</Text><StatusPicker value={status} onChange={setStatus}/><PrimaryButton label="Apply filter" onPress={()=>{setStatus(filter);setResult(blank);load(1)}}/><FlatList data={visible.rows||[]} keyExtractor={x=>String(x.id)} scrollEnabled={false} refreshing={!!visible.rows&&visible.loading} onRefresh={()=>load(1)} ListHeaderComponent={visible.loading&&!visible.rows?<ActivityIndicator/>:null} ListEmptyComponent={!visible.loading?<Text>No providers found.</Text>:null}
      ListEmptyComponent={!visible.loading && !visible.error && visible.rows ? <Text style={styles.description}>No providers found for this status.</Text> : null}
      ListFooterComponent={visible.rows && hasMore && !visible.needsRefresh ? <View style={styles.errorBox}>{!!visible.moreError && <Text accessibilityRole="alert" style={styles.error}>{visible.moreError}</Text>}<AppButton label={visible.loading ? 'Loading...' : visible.moreError ? 'Retry loading more' : 'Load more'} onPress={() => load(visible.page + 1)} disabled={visible.loading} /></View> : null}
      renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.displayName || 'Unnamed provider'}, ${item.moderationStatus}`} onPress={() => router.push({ pathname: '/admin/providers/[id]', params: { id: String(item.id) } })} style={styles.card}>
        <Text style={styles.name}>{item.displayName} ({item.slug})</Text><Text style={styles.meta}>{item.provenance} · {item.inputKind} · {item.moderationStatus}</Text>
      </Pressable>}
    /></Card></AppLayout></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' }, content: { flexGrow: 1, padding: 4, gap: 8 },
  title: { color: '#142334', fontSize: 22, fontWeight: '700' }, description: { color: '#142334', fontSize: 14, lineHeight: 18, marginVertical: 8 },
  card: { backgroundColor: '#fff', borderRadius: 10, borderWidth:1,borderColor:'#D0D1D8',padding:10,marginTop:8 }, name: { color: '#005A9C', fontSize: 14, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#cbdad6' }, filterSelected: { backgroundColor: '#146c73' }, filterTextSelected: { color: '#fff' },
  meta: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, errorBox: { gap: 12, marginBottom: 12 }, error: { color: '#a22', lineHeight: 22 },
  link:{color:'#005A9C',textDecorationLine:'underline'},label:{fontSize:14,fontWeight:'700',marginTop:12},picker:{height:44,borderWidth:1,borderColor:'#8395AA',borderRadius:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:10},backdrop:{flex:1,justifyContent:'center',padding:24,backgroundColor:'#0008'},menu:{backgroundColor:'#fff',borderWidth:1,borderColor:'#aaa',borderRadius:8},option:{height:44,paddingHorizontal:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},selected:{backgroundColor:'#E8F0FE'},selectedText:{color:'#0866D9',fontWeight:'700'}
});
