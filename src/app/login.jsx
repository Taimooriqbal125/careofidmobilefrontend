import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useRef, useState } from 'react';
import { Link, Redirect, router, useNavigation } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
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
      router.replace('/user');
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
    else router.replace('/role-select');
  }

  if (status === 'restoring' || status === 'error') return <CustomerSessionStatus status={status} />;
  if (status === 'authenticated') return <Redirect href="/user" />;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" disabled={pending} onPress={goBack} style={styles.back}><Text style={styles.link}>Back</Text></Pressable>
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Customer login</Text>
          <Text style={styles.description}>Sign in to continue.</Text>
          {passwordChanged && <Text accessibilityLiveRegion="polite" style={styles.description}>Your password was changed. Sign in with your new password.</Text>}
          <View style={styles.form}>
            <Text style={styles.label}>Email address</Text>
            <TextInput placeholderTextColor="#5a6e6b" placeholder="you@example.com" accessibilityLabel="Email address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!pending} keyboardType="email-address" onChangeText={(value) => { setEmail(value); setError(''); }} style={styles.input} value={email} />
            <Text style={styles.label}>Password</Text>
            <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your password" accessibilityLabel="Password" autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!pending} onChangeText={(value) => { setPassword(value); setError(''); }} onSubmitEditing={submit} style={styles.input} value={password} />
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <AppButton label={pending ? 'Signing in...' : 'Sign in'} onPress={submit} disabled={pending} />
            {!pending && <Link href="/forgot-password" style={styles.link}>Forgot password?</Link>}
            {!pending && <Link href="/signup" style={styles.link}>Create account</Link>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, maxWidth: 650, width: '100%', alignSelf: 'center', justifyContent: 'center' },
  back: { alignSelf: 'flex-start', paddingVertical: 12, marginBottom: 24 },
  link: { color: '#146c73', fontSize: 16, fontWeight: '600' },
  eyebrow: { color: '#146c73', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 34, fontWeight: '700', marginTop: 12 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24, marginTop: 12 },
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  error: { color: '#a22', lineHeight: 20 },
});
