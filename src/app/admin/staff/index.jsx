import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { listAdministrators } from '@/services/api/admin-staff';
import { getAdminGeneration } from '@/services/auth/admin-session';

export default function StaffListScreen() {
  const params = useLocalSearchParams(); const kind = params.kind === 'superadmins' ? 'superadmins' : 'staff'; const role = useSelector((state) => state.adminSession.admin?.role); const [query, setQuery] = useState(''); const [submitted, setSubmitted] = useState(''); const [result, setResult] = useState({ rows: [], page: 0, perPage: 25, total: 0, loading: true, loaded: false, error: '' }); const sequence = useRef(0); const searchRef = useRef('');
  const load = useCallback(async (page, q) => { if (role !== 'superadmin') return; const seq = ++sequence.current; const generation = getAdminGeneration(); setResult((prev) => ({ ...(page === 1 ? { rows: [], page: 0, perPage: 25, total: 0, loaded: false } : prev), loading: true, error: '' })); try { const data = await listAdministrators(kind, q, page); if (seq !== sequence.current || generation !== getAdminGeneration()) return; setResult((prev) => { const prior = page === 1 ? [] : prev.rows; const ids = new Set(prior.map((item) => item.id)); return { ...data, rows: [...prior, ...data.rows.filter((item) => !ids.has(item.id))], loading: false, loaded: true, error: '' }; }); } catch { if (seq === sequence.current && generation === getAdminGeneration()) setResult((prev) => ({ ...prev, loading: false, error: 'Could not load administrators. Please try again.' })); } }, [kind, role]);
  useFocusEffect(useCallback(() => { let active = true; Promise.resolve().then(() => { if (active) load(1, searchRef.current); }); return () => { active = false; sequence.current += 1; }; }, [load]));
  if (role !== 'superadmin') return <Text style={styles.error}>Superadministrator access is required.</Text>;
  function search() { const q = query.trim(); searchRef.current = q; setSubmitted(q); load(1, q); }
  return <SafeAreaView style={styles.safe} edges={['bottom']}><HeaderKeyboardAvoidingView><AppLayout header="none" scrollable><Card style={styles.main}>
<View style={styles.top}><Text style={styles.link} onPress={()=>router.dismissTo('/admin')}>← Administrator dashboard</Text><PrimaryButton label="Create staff account" onPress={()=>router.push({pathname:'/admin/staff/new',params:{kind}})}/></View>
<Text style={styles.title}>Manage Admins and Viewers</Text><Text style={styles.label}>Email or display name</Text><PublicInput value={query} onChangeText={setQuery} onSubmitEditing={search} accessibilityLabel="Email or display name"/><PrimaryButton label="Search" style={{marginTop:8}} onPress={search} disabled={result.loading}/>
{result.loading&&<ActivityIndicator color="#0866D9"/>}{!!result.error&&<Text style={styles.error} onPress={()=>load(1,submitted)}>{result.error} Retry</Text>}
{result.loaded&&!result.loading&&!result.rows.length&&<Text style={styles.help}>No matching staff accounts.</Text>}
{result.rows.map(item=><Pressable key={item.id} style={styles.card} onPress={()=>router.push({pathname:'/admin/staff/[id]',params:{id:String(item.id),kind}})}><Text style={styles.name}>{item.email}</Text><Text style={styles.help}>{item.displayName} · {item.role} · {item.status} · MFA {item.mfaEnabled ? 'enabled' : 'pending'}</Text></Pressable>)}
{result.page*result.perPage<result.total&&<PrimaryButton label="Load more" disabled={result.loading} onPress={()=>load(result.page+1,submitted)}/>}
</Card></AppLayout></HeaderKeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},main:{width:'auto',marginHorizontal:3,marginTop:8},top:{flexDirection:'row',justifyContent:'space-between',gap:8,alignItems:'flex-start'},title:{fontSize:22,lineHeight:27,fontWeight:'700',color:'#142334',marginTop:14},label:{fontSize:14,fontWeight:'700',color:'#142334',marginTop:14,marginBottom:5},link:{fontSize:13,color:'#005A9C',textDecorationLine:'underline'},help:{fontSize:14,color:'#142334',lineHeight:19,marginTop:14},card:{borderWidth:1,borderColor:'#D0D1D8',padding:10,borderRadius:10,marginTop:8},name:{fontSize:14,fontWeight:'700',color:'#005A9C'},buttons:{flexDirection:'row',gap:16,marginTop:5},error:{fontSize:13,color:'#B91C1C',marginTop:10}});

