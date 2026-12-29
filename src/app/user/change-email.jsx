import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout } from '@/components/AppLayout';
import { emailChangeAction, getPendingEmailChange } from '@/services/api/customer-email';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';

export default function ChangeEmailScreen() {
  const [request, setRequest] = useState(null); const [loading, setLoading] = useState(true); const [loaded, setLoaded] = useState(false);
  const [newEmail, setNewEmail] = useState(''); const [password, setPassword] = useState(''); const [reason, setReason] = useState(''); const [code, setCode] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false); const lock = useRef(false); const active = useRef(true);
  const load = useCallback(async () => { const generation = getCustomerGeneration(); setLoading(true); try { const pending = await getPendingEmailChange(); if (active.current && generation === getCustomerGeneration()) { setRequest(pending); setLoaded(true); } } catch { if (active.current && generation === getCustomerGeneration()) { setLoaded(false); setError('Could not load the email change status.'); } } finally { if (active.current && generation === getCustomerGeneration()) setLoading(false); } }, []);
  useEffect(() => { active.current = true; Promise.resolve().then(() => { if (active.current) load(); }); return () => { active.current = false; }; }, [load]);
  async function action(path, data) {
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); setNotice('');
    try { const result = await emailChangeAction(path, data); if (!active.current) return; setPassword(''); setCode(''); if (result.reauthenticationRequired === true) { await signOutCustomer(); return; } setNotice(result.message); await load(); }
    catch (failure) { if (active.current) { setPassword(''); setError(failure.response?.data?.error?.message || 'Could not confirm the result. Refresh the status before trying again.'); await load(); } }
    finally { lock.current = false; if (active.current) setBusy(false); }
  }
  return <SafeAreaView style={styles.safe} edges={['top']}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><AppLayout navigation="change-email"><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {loading && <ActivityIndicator color="#0866D9" />}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{!!notice && <Text style={styles.help}>{notice}</Text>}
    {!loading && loaded && request && <View style={styles.card}><Text style={styles.title}>Change email address</Text><Text style={styles.label}>New email address</Text><Text style={styles.pending}>{request.newEmail}</Text><Text style={styles.help}>{request.status === 'pending_current' ? `Enter the code sent to ${request.oldEmail}.` : `Enter the code sent to ${request.newEmail}.`}</Text><TextInput accessibilityLabel="Verification code" style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" /><Pressable style={styles.button} disabled={busy || !/^\d{6}$/.test(code)} onPress={() => action('verify', { code })}><Text style={styles.buttonText}>Verify code</Text></Pressable></View>}
    {!loading && loaded && !request && <View style={styles.card}>
      <Text style={styles.title}>Change email address</Text>
      <Text style={styles.label}>New email address</Text><TextInput accessibilityLabel="New email address" style={styles.input} placeholder="you@example.com" value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" editable={!busy} />
      <Text style={styles.label}>Reason for change</Text><TextInput accessibilityLabel="Reason for change" style={[styles.input, styles.multiline]} placeholder="Explain why you are changing your email." value={reason} onChangeText={setReason} multiline textAlignVertical="top" editable={!busy} />
      <Text style={styles.label}>Current password</Text><TextInput accessibilityLabel="Current password" style={styles.input} placeholder="Enter your current password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" editable={!busy} />
      <Pressable style={styles.button} disabled={busy || !newEmail.trim() || !password || reason.trim().length < 10 || reason.trim().length > 1000} onPress={() => action('change-requests', { newEmail: newEmail.trim(), currentPassword: password, reason: reason.trim() })}><Text style={styles.buttonText}>{busy ? 'Starting...' : 'Start email change'}</Text></Pressable>
    </View>}
    {!loading && !loaded && <Pressable onPress={load}><Text style={styles.link}>Retry</Text></Pressable>}
  </ScrollView></AppLayout></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},content:{flexGrow:1,paddingTop:6,paddingBottom:16},card:{marginHorizontal:3,padding:13,backgroundColor:'#fff',borderWidth:1,borderColor:'#D0D1D8',borderRadius:12,shadowColor:'#64748b',shadowOpacity:0.1,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2,gap:6},title:{color:'#142334',fontSize:22,fontWeight:'700',lineHeight:27,marginBottom:4},label:{color:'#142334',fontSize:14,fontWeight:'700',marginTop:3},input:{height:44,borderWidth:1,borderColor:'#8395aa',borderRadius:8,paddingHorizontal:10,color:'#142334',backgroundColor:'#E8F0FE',fontSize:14},multiline:{height:96,paddingTop:9,backgroundColor:'#fff'},button:{height:44,alignSelf:'flex-start',marginTop:7,paddingHorizontal:11,backgroundColor:'#0866D9',borderRadius:8,alignItems:'center',justifyContent:'center'},buttonText:{fontSize:13,fontWeight:'700',color:'#fff'},pending:{color:'#142334',fontSize:14},help:{color:'#52647a',fontSize:12,lineHeight:17},link:{color:'#005A9C',fontSize:13,textDecorationLine:'underline'},error:{color:'#a12626',fontSize:13}});
