import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { Field } from '@/components/AdminCoidFields';
import { createAdministrator, getAdministrator, updateStaff } from '@/services/api/admin-staff';
import { getAdminGeneration } from '@/services/auth/admin-session';

export function StaffAccountForm({ id = null }) {
  const [status,setStatus]=useState('active');
  const [statusOpen,setStatusOpen]=useState(false);
  const [loading,setLoading]=useState(!!id);
  const [loadError,setLoadError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [roleOpen,setRoleOpen]=useState(false);
  const params = useLocalSearchParams(); const kind = params.kind === 'superadmins' ? 'superadmins' : 'staff'; const role = useSelector((state) => state.adminSession.admin?.role);
  const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [staffRole, setStaffRole] = useState('viewer'); const [initialPassword, setInitialPassword] = useState(''); const [password, setPassword] = useState(''); const [reason, setReason] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [uncertain, setUncertain] = useState(false); const lock = useRef(false);
  useEffect(() => {
    let active = true;
    const generation = getAdminGeneration();
    if (id && role === 'superadmin') {
      Promise.resolve().then(async () => {
        if (!active) return;
        setLoading(true); setLoadError('');
        try {
          const account = await getAdministrator('staff', id);
          if (!active || generation !== getAdminGeneration()) return;
          setEmail(account.email); setName(account.displayName); setStaffRole(account.role); setStatus(account.status);
          setReason(''); setPassword(''); setInitialPassword('');
        } catch {
          if (active && generation === getAdminGeneration()) setLoadError('Could not load staff account.');
        } finally { if (active && generation === getAdminGeneration()) setLoading(false); }
      });
    }
    return () => { active = false; };
  }, [id, role, attempt]);
  if (role !== 'superadmin') return <Text style={styles.error}>Superadministrator access is required.</Text>;
  async function submit() { if (lock.current || uncertain || loading || loadError) return; const problems = []; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) problems.push('Enter a valid email address.'); if (!name.trim()) problems.push('Enter a display name.'); if ((!id || initialPassword) && (initialPassword.length < 12 || !/[A-Za-z]/.test(initialPassword) || !/[0-9]/.test(initialPassword))) problems.push('Initial password must be at least 12 characters and include a letter and a number.'); if (reason.trim().length < 10 || reason.trim().length > 1000) problems.push('Reason must be 10?1,000 characters.'); if (!password) problems.push('Enter your superadministrator password.'); if (problems.length) { setError(problems.join('\n')); return; } lock.current = true; setBusy(true); setError(''); const generation = getAdminGeneration(); try { if (id) await updateStaff(id, { displayName: name.trim(), role: staffRole, status, ...(initialPassword ? { newPassword: initialPassword } : {}), currentPassword: password, reason: reason.trim() }); else await createAdministrator(kind, { email: email.trim(), displayName: name.trim(), ...(kind === 'staff' ? { role: staffRole } : {}), initialPassword, currentPassword: password, reason: reason.trim() }); if (generation !== getAdminGeneration()) return; setPassword(''); setInitialPassword(''); router.dismissTo({pathname:'/admin/staff',params:{kind}}); } catch (failure) { if (generation !== getAdminGeneration()) return; if (!failure.response || failure.response.status >= 500) { setPassword(''); setInitialPassword(''); setUncertain(true); setError('The operation could not be confirmed. Return to staff accounts and inspect the account before retrying.'); } else setError(failure.response?.data?.error?.message || 'Could not create account.'); } finally { lock.current = false; if (generation === getAdminGeneration()) setBusy(false); } }
  return <SafeAreaView style={styles.safe} edges={['bottom']}><HeaderKeyboardAvoidingView><AppLayout header="none" scrollable><Card style={styles.main}>
<Text style={styles.link} onPress={()=>router.dismissTo({pathname:'/admin/staff',params:{kind}})}>← Staff accounts</Text><Text style={styles.title}>{id ? 'Update staff account' : 'Create staff account'}</Text>
{loading ? <Text style={styles.help}>Loading...</Text> : loadError ? <Text style={styles.error} onPress={()=>setAttempt(v=>v+1)}>{loadError} Retry</Text> : null}
{id ? <Text style={styles.help}><Text style={{fontWeight:'700'}}>Email:</Text> {email}</Text> : <Field placeholder="staff@example.com" label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" editable={!busy&&!uncertain&&!loading&&!loadError}/>}
<Field placeholder="Enter the staff member’s display name" label="Display name" value={name} onChangeText={setName} editable={!busy&&!uncertain&&!loading&&!loadError}/>
{kind==='staff'&&<><Text style={styles.label}>Role</Text><Pressable disabled={busy||uncertain||loading||!!loadError} onPress={()=>setRoleOpen(!roleOpen)} style={{height:44,borderWidth:1,borderColor:'#8395AA',borderRadius:8,paddingHorizontal:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text>{staffRole==='admin'?'Admin':'Viewer'}</Text><Text>{roleOpen?'⌃':'⌄'}</Text></Pressable>{roleOpen&&['admin','viewer'].map(v=><Pressable key={v} onPress={()=>{setStaffRole(v);setRoleOpen(false)}} style={{padding:10,backgroundColor:staffRole===v?'#E8F0FE':'#fff'}}><Text>{v==='admin'?'Admin':'Viewer'}</Text></Pressable>)}</>}
{id&&<><Text style={styles.label}>Status</Text><Pressable disabled={busy||uncertain||loading||!!loadError} onPress={()=>setStatusOpen(!statusOpen)} style={{height:44,borderWidth:1,borderColor:'#8395AA',borderRadius:8,paddingHorizontal:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text>{status[0].toUpperCase()+status.slice(1)}</Text><Text>{statusOpen?'⌃':'⌄'}</Text></Pressable>{statusOpen&&['active','suspended','disabled'].map(v=><Pressable key={v} onPress={()=>{setStatus(v);setStatusOpen(false)}} style={{padding:10,backgroundColor:status===v?'#E8F0FE':'#fff'}}><Text>{v[0].toUpperCase()+v.slice(1)}</Text></Pressable>)}</>}
<Field placeholder={id ? "Leave blank to keep the current password" : "Enter an initial password"} label={id ? "New password (leave blank to retain current password)" : "Initial password"} secureTextEntry value={initialPassword} onChangeText={setInitialPassword} editable={!busy&&!uncertain&&!loading&&!loadError} hint="At least 12 characters with a letter and number. Share it securely; MFA enrollment follows first login."/>
<Field placeholder={id ? "Explain why you are updating this staff account" : "Explain why this staff account is needed"} label="Administrative reason" multiline value={reason} onChangeText={setReason} maxLength={1000} editable={!busy&&!uncertain&&!loading&&!loadError}/>
<Field placeholder="Enter your current superadmin password" label="Confirm your superadmin password" secureTextEntry value={password} onChangeText={setPassword} editable={!busy&&!uncertain&&!loading&&!loadError}/>
{!!error&&<Text style={styles.error}>{error}</Text>}<PrimaryButton style={{alignSelf:'flex-start',marginTop:13}} label={busy?'Saving...':id?'Update staff account':'Create staff account'} disabled={busy||uncertain||loading||!!loadError} onPress={submit}/>
</Card></AppLayout></HeaderKeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},main:{width:'auto',marginHorizontal:3,marginTop:8},top:{flexDirection:'row',justifyContent:'space-between',gap:8,alignItems:'flex-start'},title:{fontSize:22,lineHeight:27,fontWeight:'700',color:'#142334',marginTop:14},label:{fontSize:14,fontWeight:'700',color:'#142334',marginTop:14,marginBottom:5},link:{fontSize:13,color:'#005A9C',textDecorationLine:'underline'},help:{fontSize:14,color:'#142334',lineHeight:19,marginTop:14},card:{borderWidth:1,borderColor:'#D0D1D8',padding:10,borderRadius:10,marginTop:8},name:{fontSize:14,fontWeight:'700',color:'#005A9C'},buttons:{flexDirection:'row',gap:16,marginTop:5},error:{fontSize:13,color:'#B91C1C',marginTop:10}});
