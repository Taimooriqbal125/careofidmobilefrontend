import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout } from '@/components/AppLayout';
import { changeCustomerPassword } from '@/services/api/customer-profile';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';
import { customerPasswordChanged } from '@/store/slices/customer-session-slice';
import { useDispatch } from 'react-redux';

export default function ChangePasswordScreen() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);
  const inFlight = useRef(false);
  const dispatch = useDispatch();
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function submit() {
    if (inFlight.current || uncertain) return;
    if (!currentPassword || !newPassword || !confirmation) { setError('Enter your current password and confirm your new password.'); return; }
    if (newPassword.length < 12 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) { setError('At least 12 characters containing a letter and number. Do not base it on your email address.'); return; }
    if (newPassword !== confirmation) { setError('New passwords do not match.'); return; }
    inFlight.current = true; setPending(true); setError('');
    const generation = getCustomerGeneration();
    try {
      const response = await changeCustomerPassword(currentPassword, newPassword);
      if (generation !== getCustomerGeneration()) return;
      if (response.status !== 200 || response.data?.success !== true) { if (active.current) { setUncertain(true); setError('We could not confirm whether your password changed. Sign in with your new password before trying again.'); } return; }
      if (active.current) { setCurrentPassword(''); setNewPassword(''); setConfirmation(''); }
      dispatch(customerPasswordChanged()); await signOutCustomer();
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      const detail = failure.response?.data?.error;
      if (failure.response?.status === 422 && detail?.code === 'password_change_failed') setError(typeof detail.message === 'string' && detail.message.trim() ? detail.message : 'Please check your passwords and try again.');
      else { setUncertain(true); setError('We could not confirm whether your password changed. Sign in with your new password before trying again.'); }
    } finally { inFlight.current = false; if (active.current) setPending(false); }
  }
  return <SafeAreaView style={styles.safe} edges={['top']}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><AppLayout navigation="dashboard"><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><View style={styles.card}>
    <Pressable accessibilityRole="link" onPress={() => router.replace('/user/dashboard')}><Text style={styles.link}>{String.fromCharCode(8592)} Dashboard</Text></Pressable>
    <Text style={styles.title}>Change password</Text>
    <Text style={styles.description}>This changes only your password; your email address remains the same. Success signs out every existing session.</Text>
    <View style={styles.form}>
      <Text style={styles.label}>Current password</Text><TextInput accessibilityLabel="Current password" placeholder="Enter your current password" value={currentPassword} onChangeText={(value) => { setCurrentPassword(value); setError(''); }} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" style={styles.input} />
      <Text style={styles.label}>New password</Text><TextInput accessibilityLabel="New password" placeholder="Enter your new password" value={newPassword} onChangeText={(value) => { setNewPassword(value); setError(''); }} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
      <Text style={styles.help}>At least 12 characters containing a letter and number. Do not base it on your email address.</Text>
      <Text style={styles.label}>Confirm new password</Text><TextInput accessibilityLabel="Confirm new password" placeholder="Confirm your new password" value={confirmation} onChangeText={(value) => { setConfirmation(value); setError(''); }} onSubmitEditing={submit} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {uncertain ? <View style={styles.actions}><Pressable style={styles.button} onPress={() => signOutCustomer().catch(() => {})}><Text style={styles.buttonText}>Sign out and sign in</Text></Pressable><Pressable onPress={() => { setUncertain(false); setError(''); }}><Text style={styles.link}>Edit and retry</Text></Pressable></View> : <Pressable style={[styles.button, pending && styles.disabled]} disabled={pending} onPress={submit}><Text style={styles.buttonText}>{pending ? 'Updating...' : 'Change password'}</Text></Pressable>}
    </View>
  </View></ScrollView></AppLayout></KeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},content:{flexGrow:1,paddingTop:6,paddingBottom:16},card:{marginHorizontal:2,padding:13,backgroundColor:'#fff',borderWidth:1,borderColor:'#D0D1D8',borderRadius:12,shadowColor:'#64748b',shadowOpacity:0.1,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2,gap:7},link:{color:'#005A9C',fontSize:13,lineHeight:19,textDecorationLine:'underline'},title:{color:'#142334',fontSize:22,lineHeight:27,fontWeight:'700',marginTop:8},description:{color:'#142334',fontSize:13,lineHeight:19},form:{gap:7},label:{color:'#142334',fontSize:14,fontWeight:'700',marginTop:4},input:{height:44,borderWidth:1,borderColor:'#8395aa',borderRadius:8,paddingHorizontal:10,color:'#142334',backgroundColor:'#fff',fontSize:14},help:{color:'#52647a',fontSize:12,lineHeight:17},button:{width:139,height:44,backgroundColor:'#0866D9',borderRadius:8,alignItems:'center',justifyContent:'center',marginTop:6},buttonText:{color:'#fff',fontSize:13,fontWeight:'700'},actions:{gap:10},disabled:{opacity:0.65},error:{color:'#a12626',fontSize:13,lineHeight:18}});
