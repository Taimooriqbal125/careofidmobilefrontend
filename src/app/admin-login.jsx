import { useEffect, useRef, useState } from 'react';
import { RecoveryCodes } from '@/components/RecoveryCodes';
import { Redirect, router, useNavigation } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { AdminSessionStatus } from '@/components/AdminSessionStatus';
import {
  getAdminMfaEnrollment,
  loginAdmin,
  verifyAdminMfa,
  verifyAdminMfaEnrollment,
} from '@/services/api/admin-auth';
import {
  beginAdminLogin,
  cancelAdminLogin,
  completeAdminLogin,
} from '@/services/auth/admin-session';

function errorMessage(error, flow) {
  const code = error.response?.data?.error?.code;
  if (code === 'rate_limited') return 'Sign-in is temporarily unavailable. Try again later.';
  if (code === 'invalid_credentials') return 'Unable to sign in. Check your email and password.';
  if (code === 'invalid_mfa_code' || code === 'invalid_challenge') {
    return 'That sign-in challenge has expired or the code was not accepted. Start again.';
  }
  if (error.serverRevocationFailed && error.storageCleanupFailed) return 'The session could not be stored securely. Device cleanup and server-side sign-out could not be confirmed.';
  if (error.serverRevocationFailed) return 'The session could not be stored securely, and server-side sign-out could not be confirmed.';
  if (error.storageCleanupFailed) return 'The session could not be stored securely. Local credential cleanup also failed; retry sign-in after checking device storage.';
  if (flow === 'session') return 'Your credentials were accepted, but the admin session could not be saved securely.';
  if (flow === 'enrollment') return 'MFA setup could not be loaded. Start sign-in again.';
  return 'We could not sign you in. Check your connection and try again.';
}

export default function AdminLoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [enrollmentToken, setEnrollmentToken] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [step, setStep] = useState('credentials');
  const [flowStarted, setFlowStarted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const active = useRef(true);
  const loginVersion = useRef(null);
  const { authenticated, status } = useSelector((state) => state.adminSession);
  const navigation = useNavigation();

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (loginVersion.current !== null) cancelAdminLogin(loginVersion.current);
    };
  }, []);

  useEffect(() => navigation.addListener('beforeRemove', () => {
    active.current = false;
    if (loginVersion.current !== null) cancelAdminLogin(loginVersion.current);
  }), [navigation]);

  function clearChallenge() {
    setCode('');
    setSecret('');
    setEnrollmentToken('');
    setChallengeToken('');
    setRecoveryCodes([]);
  }

  function startOver(message = '') {
    if (loginVersion.current !== null) cancelAdminLogin(loginVersion.current);
    loginVersion.current = null;
    setFlowStarted(false);
    clearChallenge();
    setStep('credentials');
    setError(message);
  }

  async function submitCredentials() {
    if (inFlight.current) return;
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || !password) {
      setError('Enter a valid email address and password.');
      return;
    }
    inFlight.current = true;
    setPending(true);
    setError('');
    let flow = 'login';
    try {
      const version = await beginAdminLogin();
      loginVersion.current = version;
      setFlowStarted(true);
      if (!active.current) {
        cancelAdminLogin(version);
        return;
      }
      const submittedPassword = password;
      setPassword('');
      const response = await loginAdmin(trimmedEmail, submittedPassword);
      if (!active.current) return;
      if (response.mfaEnrollmentRequired) {
        flow = 'enrollment';
        setEnrollmentToken(response.enrollmentToken);
        const enrollment = await getAdminMfaEnrollment(response.enrollmentToken);
        if (!active.current) return;
        setSecret(enrollment.secret);
        setStep('enrollment');
      } else {
        setChallengeToken(response.challengeToken);
        setStep('challenge');
      }
    } catch (failure) {
      if (!active.current) return;
      if (loginVersion.current !== null) cancelAdminLogin(loginVersion.current);
      loginVersion.current = null;
      setFlowStarted(false);
      clearChallenge();
      setError(errorMessage(failure, flow));
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  async function submitCode() {
    if (inFlight.current) return;
    const submittedCode = code.trim().toUpperCase();
    const validCode = step === 'enrollment'
      ? /^\d{6}$/.test(submittedCode)
      : /^(?:\d{6}|[A-F0-9]{8})$/.test(submittedCode);
    if (!validCode) {
      setError(step === 'enrollment' ? 'Enter the 6-digit code from your authenticator.' : 'Enter a 6-digit authenticator code or 8-character recovery code.');
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError('');
    setCode('');
    const submittingEnrollment = step === 'enrollment';
    let flow = submittingEnrollment ? 'enrollment' : 'challenge';
    try {
      const response = submittingEnrollment
        ? await verifyAdminMfaEnrollment(enrollmentToken, submittedCode)
        : await verifyAdminMfa(challengeToken, submittedCode);
      if (!active.current) return;
      flow = 'session';
      await completeAdminLogin(response.admin, response.tokens, loginVersion.current);
      if (!active.current) return;
      loginVersion.current = null;
      clearChallenge();
      if (submittingEnrollment) {
        setRecoveryCodes(response.recoveryCodes);
        setStep('recovery');
      } else {
        setFlowStarted(false);
        router.replace('/admin');
      }
    } catch (failure) {
      if (!active.current) return;
      if (loginVersion.current !== null) cancelAdminLogin(loginVersion.current);
      loginVersion.current = null;
      setFlowStarted(false);
      clearChallenge();
      setStep('credentials');
      setError(errorMessage(failure, flow));
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  function continueAfterRecovery() {
    setRecoveryCodes([]);
    setFlowStarted(false);
    router.replace('/admin');
  }

  if (status === 'restoring') return <AdminSessionStatus status={status} />;
  if (authenticated && !flowStarted) return <Redirect href="/admin" />;
  if (step === 'recovery') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <AppLayout header="none" scrollable>
          <Card style={styles.authCard}>
          <RecoveryCodes codes={recoveryCodes} onSaved={continueAfterRecovery} />
          </Card>
        </AppLayout>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.authCard}>
          {step === 'credentials' && (
            <>
              <Text style={styles.title}>Administrator sign in</Text>
              {status === 'error' && <Text accessibilityRole="alert" style={styles.notice}>Your previous admin session could not be restored. Sign in again to continue.</Text>}
              <Text style={styles.label}>Email address</Text>
              <TextInput
                accessibilityLabel="Administrator email address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!pending}
                keyboardType="email-address"
                onChangeText={(value) => { setEmail(value); setError(''); }}
                style={styles.input}
                value={email}
              />
              <Text style={[styles.label, styles.passwordLabel]}>Password</Text>
              <TextInput
                accessibilityLabel="Administrator password"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                editable={!pending}
                onChangeText={(value) => { setPassword(value); setError(''); }}
                onSubmitEditing={submitCredentials}
                secureTextEntry
                style={styles.input}
                value={password}
              />
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <PrimaryButton
                label={pending ? 'Signing in...' : 'Sign in'}
                disabled={pending}
                onPress={submitCredentials}
                style={styles.signInButton}
              />
              <Pressable accessibilityRole="link" style={styles.recoveryLinkWrap}>
                <Text style={styles.recoveryLink}>Forgot administrator password?</Text>
              </Pressable>
            </>
          )}

          {step === 'enrollment' && (
            <View style={styles.form}>
              <Text style={styles.title}>Set up your authenticator</Text>
              <Text style={styles.description}>Add this key manually in an authenticator app configured for 6-digit codes.</Text>
              <Text style={styles.label}>Setup key</Text>
              <Text selectable style={styles.secret}>{secret}</Text>
              <Text style={[styles.label, styles.codeLabel]}>Authenticator code</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter 6-digit code" accessibilityLabel="Authenticator code" autoCapitalize="none" autoCorrect={false} editable={!pending} keyboardType="number-pad" maxLength={6} onChangeText={(value) => { setCode(value.replace(/\D/g, '')); setError(''); }} style={styles.input} value={code} />
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <PrimaryButton label={pending ? 'Verifying...' : 'Verify and enable MFA'} disabled={pending} onPress={submitCode} style={styles.flowButton} />
              <Pressable accessibilityRole="link" disabled={pending} onPress={() => startOver()} style={styles.recoveryLinkWrap}>
                <Text style={styles.recoveryLink}>Start over</Text>
              </Pressable>
            </View>
          )}

          {step === 'challenge' && (
            <View style={styles.form}>
              <Text style={styles.title}>Multi-factor authentication</Text>
              <Text style={styles.description}>Enter a 6-digit authenticator code or an 8-character recovery code.</Text>
              <Text style={styles.label}>Authenticator or recovery code</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter authenticator or recovery code" accessibilityLabel="Authenticator or recovery code" autoCapitalize="characters" autoCorrect={false} editable={!pending} maxLength={8} onChangeText={(value) => { setCode(value.replace(/\s/g, '')); setError(''); }} style={styles.input} value={code} />
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <PrimaryButton label={pending ? 'Verifying...' : 'Verify and sign in'} disabled={pending} onPress={submitCode} style={styles.flowButton} />
              <Pressable accessibilityRole="link" disabled={pending} onPress={() => startOver()} style={styles.recoveryLinkWrap}>
                <Text style={styles.recoveryLink}>Start over</Text>
              </Pressable>
            </View>
          )}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  authCard: { width: 'auto', marginHorizontal: 4, marginTop: 8, padding: 13 },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginBottom: 12, includeFontPadding: false },
  description: { color: '#142334', fontSize: 14, lineHeight: 19, marginBottom: 8 },
  label: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700', marginBottom: 5, includeFontPadding: false },
  passwordLabel: { marginTop: 14 },
  input: { width: '100%', height: 44, borderWidth: 1, borderColor: '#8395AA', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 0, color: '#142334', backgroundColor: '#E8F0FE', fontSize: 14 },
  signInButton: { alignSelf: 'flex-start', minWidth: 69, marginTop: 14 },
  recoveryLinkWrap: { alignSelf: 'flex-start', marginTop: 10 },
  recoveryLink: { color: '#005A9C', fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  error: { color: '#A12626', lineHeight: 19, marginTop: 10 },
  notice: { color: '#7c5b00', backgroundColor: '#fff6d8', borderRadius: 8, padding: 10, lineHeight: 18, marginBottom: 12 },
  form: { gap: 8 },
  codeLabel: { marginTop: 6 },
  flowButton: { alignSelf: 'flex-start', marginTop: 8 },
  secret: { color: '#142334', backgroundColor: '#E8F0FE', borderWidth: 1, borderColor: '#8395AA', borderRadius: 8, padding: 10, fontSize: 14, lineHeight: 20 },
  codeCard: { backgroundColor: '#E8F0FE', borderWidth: 1, borderColor: '#8395AA', borderRadius: 8, padding: 12, gap: 10, marginVertical: 14 },
  recoveryCode: { color: '#142334', fontSize: 18, fontWeight: '700', letterSpacing: 2, textAlign: 'center' },
});
