import { PasswordInput } from '@/components/PasswordInput';
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { signupCustomer } from '@/services/api/customer-auth';

export default function SignupScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invitation, setInvitation] = useState('');
  const [terms, setTerms] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  async function submit() {
    if (inFlight.current) return;
    if (!firstName.trim() || !lastName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter your name and a valid email address.'); return;
    }
    if (!password || !confirmation || password !== confirmation) {
      setError('Enter matching passwords.'); return;
    }
    if (!terms) { setError('Please accept the terms to continue.'); return; }
    inFlight.current = true;
    setPending(true);
    setError('');
    let accepted = false;
    try {
      const response = await signupCustomer({ email, password, passwordConfirmation: confirmation, firstName, lastName, termsAccepted: terms, invitationToken: invitation.trim() || null });
      if (response.status !== 202 || response.data?.success !== true || response.data?.data?.nextStep !== 'verify_email') {
        setError('We could not confirm the next step. Please try again.');
        return;
      }
      accepted = true;
      setPassword('');
      setConfirmation('');
      router.replace({ pathname: '/verify-signup-email', params: { email: email.trim() } });
    } catch {
      setError('We could not submit your request. Please check your details and try again.');
    } finally {
      if (!accepted) inFlight.current = false;
      setPending(false);
    }
  }

  function back() { if (router.canGoBack()) router.back(); else router.replace('/login'); }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={back} disabled={pending} style={styles.back}><Text style={styles.link}>Back</Text></Pressable>
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Create account</Text>
            <View style={styles.form}>
              <Text style={styles.description}>An invitation may be required depending on your account setup.</Text>
              <Text style={styles.label}>First name</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter your first name" accessibilityLabel="First name" value={firstName} onChangeText={setFirstName} editable={!pending} autoComplete="given-name" style={styles.input} />
              <Text style={styles.label}>Last name</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter your last name" accessibilityLabel="Last name" value={lastName} onChangeText={setLastName} editable={!pending} autoComplete="family-name" style={styles.input} />
              <Text style={styles.label}>Email address</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="you@example.com" accessibilityLabel="Email address" value={email} onChangeText={setEmail} editable={!pending} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" style={styles.input} />
              <Text style={styles.label}>Password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your password" accessibilityLabel="Password" value={password} onChangeText={setPassword} editable={!pending} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
              <Text style={styles.label}>Confirm password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Confirm your password" accessibilityLabel="Confirm password" value={confirmation} onChangeText={setConfirmation} editable={!pending} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
              <Text style={styles.label}>Invitation token</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter invitation token (optional)" accessibilityLabel="Invitation token" value={invitation} onChangeText={setInvitation} editable={!pending} autoCapitalize="none" autoCorrect={false} style={styles.input} />
              <View style={styles.terms}><Text style={styles.label}>I accept the terms</Text><Switch accessibilityLabel="Accept the terms" value={terms} onValueChange={setTerms} disabled={pending} /></View>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <AppButton label={pending ? 'Submitting...' : 'Create account'} onPress={submit} disabled={pending} />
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
  description: { color: '#5a6e6b', fontSize: 15, lineHeight: 22 },
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  terms: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  error: { color: '#a22', lineHeight: 20 },
});
