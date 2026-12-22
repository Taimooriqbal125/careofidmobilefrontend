import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { listAdminCustomers } from '@/services/api/admin-customers';
import { getAdminGeneration } from '@/services/auth/admin-session';

const defaults = { q: '', coid: 'all', verification: 'all', lifecycle: 'all', sort: 'createdAt', direction: 'desc' };
const empty = { owner: null, rows: [], page: 0, perPage: 25, total: 0, loading: false, loaded: false, error: '', failedPage: 1 };
const names = { all: 'All', with: 'With COID', without: 'Without COID', verified: 'Verified', unverified: 'Unverified', active: 'Active', pending_verification: 'Pending verification', pending_claim: 'Pending claim', scheduled_deletion: 'Scheduled deletion', createdAt: 'Created', name: 'Name', email: 'Email', asc: 'Ascending', desc: 'Descending' };
export default function CustomerDirectoryScreen() {
  const admin = useSelector((state) => state.adminSession.admin);
  const allowed = ['admin', 'superadmin'].includes(admin?.role);
  const generation = getAdminGeneration();
  const owner = allowed ? `${generation}:${admin.id}:${admin.role}` : null;
  const [query, setQuery] = useState(''); const [filters, setFilters] = useState(defaults); const [result, setResult] = useState(empty);
  const filtersRef = useRef(defaults); const sequence = useRef(0);
  const load = useCallback(async (page, selected) => {
    if (!owner) return;
    const request = ++sequence.current;
    setResult((previous) => ({ ...(page === 1 || previous.owner !== owner ? empty : previous), owner, loading: true, error: '', failedPage: page }));
    try {
      const data = await listAdminCustomers({ ...selected, page, perPage: 25 });
      if (request !== sequence.current || generation !== getAdminGeneration()) return;
      setResult((previous) => {
        const prior = page === 1 || previous.owner !== owner ? [] : previous.rows;
        const seen = new Set(prior.map((item) => item.id));
        return { ...data, owner, rows: [...prior, ...data.rows.filter((item) => !seen.has(item.id))], loading: false, loaded: true, error: '', failedPage: page };
      });
    } catch (error) {
      if (request !== sequence.current || generation !== getAdminGeneration()) return;
      const forbidden = error.response?.status === 403;
      setResult((previous) => ({ ...(forbidden ? empty : previous), owner, loading: false, failedPage: page, error: forbidden ? 'You do not have access to customer accounts.' : 'Could not load customer accounts. Please try again.' }));
    }
  }, [owner, generation]);
  useFocusEffect(useCallback(() => { let active = true; Promise.resolve().then(() => { if (active) load(1, filtersRef.current); }); return () => { active = false; sequence.current += 1; }; }, [load]));
  if (!allowed) return <Text style={styles.error}>Administrator access is required to view customer accounts.</Text>;
  const visible = result.owner === owner ? result : { ...empty, loading: true };
  function apply(next) { filtersRef.current = next; setFilters(next); load(1, next); }
  function choices(label, key, values) {
    return <View style={styles.group}><Text style={styles.label}>{label}</Text><View style={styles.options}>{values.map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: filters[key] === value }} onPress={() => apply({ ...filters, [key]: value })} style={[styles.chip, filters[key] === value && styles.selected]}><Text style={filters[key] === value ? styles.selectedText : styles.label}>{names[value]}</Text></Pressable>)}</View></View>;
  }
  return <HeaderKeyboardAvoidingView><FlatList data={visible.rows} keyExtractor={(item) => String(item.id)} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshing={visible.loaded && visible.loading && visible.failedPage === 1} onRefresh={() => load(1, filters)}
    ListHeaderComponent={<><Text style={styles.title}>Customer accounts</Text><Text style={styles.help}>Normal customer accounts with or without a COID. Placeholder and deleted accounts are excluded.</Text><Text style={styles.label}>Search name or email</Text><TextInput accessibilityLabel="Search customer accounts" placeholder="Enter name or email" placeholderTextColor="#5a6e6b" value={query} onChangeText={setQuery} maxLength={254} autoCapitalize="none" onSubmitEditing={() => apply({ ...filters, q: query.trim() })} style={styles.input} /><AppButton label="Search" secondary onPress={() => apply({ ...filters, q: query.trim() })} />{choices('COID', 'coid', ['all', 'with', 'without'])}{choices('Email verification', 'verification', ['all', 'verified', 'unverified'])}{choices('Account lifecycle', 'lifecycle', ['all', 'pending_verification', 'active', 'pending_claim', 'scheduled_deletion'])}{choices('Sort by', 'sort', ['createdAt', 'name', 'email'])}{choices('Order', 'direction', ['desc', 'asc'])}{visible.loading && !visible.loaded && <ActivityIndicator color="#146c73" accessibilityLabel="Loading customer accounts" />}{!!visible.error && <View style={styles.group}><Text accessibilityRole="alert" style={styles.error}>{visible.error}</Text><AppButton label="Retry" secondary disabled={visible.loading} onPress={() => load(visible.failedPage, filters)} /></View>}{visible.loaded && <Text style={styles.help}>{visible.total} accounts</Text>}</>}
    ListEmptyComponent={visible.loaded && !visible.loading && !visible.error ? <Text style={styles.help}>No matching customer accounts.</Text> : null}
    ListFooterComponent={visible.loaded && visible.page * visible.perPage < visible.total && !visible.error ? <AppButton label={visible.loading ? 'Loading...' : 'Load more'} disabled={visible.loading} onPress={() => load(visible.page + 1, filters)} /> : null}
    renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.firstName} ${item.lastName || ''}, customer account`} style={styles.card} onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(item.id) } })}><Text style={styles.name}>{[item.firstName, item.lastName].filter(Boolean).join(' ')}</Text><Text style={styles.help}>{item.email || 'Email unavailable'}</Text><Text style={styles.help}>{item.hasCoid ? `COID: ${item.coid.value} (${item.coid.status})` : 'No COID'} · {item.emailVerified ? 'Email verified' : 'Email unverified'}</Text></Pressable>} />
  </HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, help: { color: '#5a6e6b', lineHeight: 22 }, label: { color: '#5a6e6b' }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, group: { gap: 8 }, options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { borderWidth: 1, borderColor: '#cbdad6', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }, selected: { backgroundColor: '#146c73' }, selectedText: { color: '#fff' }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 6 }, name: { color: '#146c73', fontSize: 18, fontWeight: '700' }, error: { color: '#a22', padding: 12 } });
