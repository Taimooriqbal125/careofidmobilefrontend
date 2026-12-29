import { useEffect, useRef, useState } from 'react';
import { Link, Redirect, router, useNavigation } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import { loginCustomer } from '@/services/api/customer-auth';
import { beginCustomerLogin, cancelCustomerLogin, completeCustomerLogin } from '@/services/auth/customer-session';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';
import { clearPasswordChangedNotice } from '@/store/slices/customer-session-slice';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const active = useRef(true);
  const loginVersion = useRef(null);
  const status = useSelector((state) => state.customerSession.status);
  const passwordChanged = useSelector((state) => state.customerSession.passwordChanged);
  const dispatch = useDispatch();
  const navigation = useNavigation();

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; if (loginVersion.current !== null) cancelCustomerLogin(loginVersion.current); };
  }, []);

  useEffect(() => navigation.addListener('beforeRemove', () => { active.current = false; if (loginVersion.current !== null) cancelCustomerLogin(loginVersion.current); }), [navigation]);

  async function submit() {
    if (inFlight.current) return;
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || !password) {
      setError('Enter a valid email address and your password.');
      return;
    }
    inFlight.current = true;
    dispatch(clearPasswordChangedNotice());
    const version = beginCustomerLogin();
    loginVersion.current = version;
    setPending(true);
    setError('');
    let stage = 'login';
    let signedIn = false;
    try {
      const response = await loginCustomer(trimmedEmail, password);
      if (!active.current) return;
      stage = 'session';
      await completeCustomerLogin(response, version);
      if (!active.current) return;
      setPassword('');
      signedIn = true;
      loginVersion.current = null;
      router.replace('/user/dashboard');
    } catch (failure) {
      if (!active.current) return;
      if (stage === 'login' && (failure.response?.status === 401 || failure.response?.status === 422)) {
        setError('Unable to sign in. Check your email and password and try again.');
      } else if (stage === 'session') {
        setError('We could not verify your session. Please try signing in again.');
      } else {
        setError('We could not sign you in. Check your connection and try again.');
      }
    } finally {
      if (!signedIn) inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  function goBack() {
    active.current = false;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (status === 'restoring' || status === 'error') return <CustomerSessionStatus status={status} />;
  if (status === 'authenticated') return <Redirect href="/user/dashboard" />;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.header}><Text style={styles.brand}>CareOfID</Text></View>
          <View style={styles.card}>
            <Pressable accessibilityRole="link" disabled={pending} onPress={goBack}><Text style={styles.link}>Home</Text></Pressable>
            <Text style={styles.title}>Sign in</Text>
            {passwordChanged && <Text style={styles.notice}>Your password was changed. Sign in with your new password.</Text>}
            <Text style={styles.label}>Email address</Text>
            <TextInput accessibilityLabel="Email address" autoCapitalize="none" autoCorrect={false} autoComplete="email" placeholder="you@example.com" placeholderTextColor="#7A8797" editable={!pending} keyboardType="email-address" onChangeText={(value) => { setEmail(value); setError(''); }} style={styles.input} value={email} />
            <Text style={styles.label}>Password</Text>
            <TextInput accessibilityLabel="Password" autoCapitalize="none" autoCorrect={false} autoComplete="current-password" placeholder="Enter your password" placeholderTextColor="#7A8797" secureTextEntry editable={!pending} onChangeText={(value) => { setPassword(value); setError(''); }} onSubmitEditing={submit} style={styles.input} value={password} />
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={pending} onPress={submit} style={styles.button}><Text style={styles.buttonText}>{pending ? 'Signing in...' : 'Sign in'}</Text></Pressable>
            {!pending && <Link href="/forgot-password" style={styles.formLink}>Forgot your password?</Link>}
            {!pending && <Link href="/signup" style={styles.formLink}>Create an account</Link>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f1f5f9' },
  header: { height: 40, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#c4d2e2' },
  brand: { color: '#09203d', fontSize: 16, fontWeight: '900' },
  card: { margin: 6, marginTop: 9, padding: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#c4d2e2', borderRadius: 11, gap: 0 },
  link: { color: '#0057bd', textDecorationLine: 'underline', fontSize: 13 },
  title: { color: '#09203d', fontSize: 22, fontWeight: '700', marginTop: 12, marginBottom: 12 },
  label: { color: '#09203d', fontSize: 13, fontWeight: '700', marginBottom: 5 },
  input: { height: 44, borderWidth: 1, borderColor: '#8395aa', borderRadius: 7, paddingHorizontal: 9, color: '#09203d', backgroundColor: '#fff', marginBottom: 14, fontSize: 13 },
  button: { backgroundColor: '#075cdb', borderRadius: 7, paddingHorizontal: 12, height: 44, justifyContent: 'center', alignSelf: 'flex-start', marginBottom: 10 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  formLink: { color: '#0057bd', textDecorationLine: 'underline', fontSize: 13, marginBottom: 10, alignSelf: 'flex-start' },
  notice: { color: '#09203d', marginBottom: 10 },
  error: { color: '#a22', marginBottom: 10 },
});
