import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { ExternalLink } from '@/components/external-link';
import { resendSignupVerification, signupCustomer } from '@/services/api/customer-auth';
import { registrationPolicy, validateInvitation } from '@/services/api/pilot-invitations';

export default function SignupScreen() {
  const params = useLocalSearchParams();
  const invitationToken = typeof params.invite === 'string' ? params.invite : null;
  const [signupPolicy, setSignupPolicy] = useState(null);
  useEffect(() => {
    let active = true;
    registrationPolicy().then(result => { if (active) setSignupPolicy(result); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);

  async function submit() {
    if (inFlight.current) return;
    if (!firstName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter your first name and a valid email address.');
      return;
    }
    if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Use at least 12 characters, including a letter and a number.');
      return;
    }
    if (!terms) {
      setError('Please accept the Terms of Service and COID Identifier Policy to continue.');
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError('');
    let accepted = false;
    try {
      const policy = await registrationPolicy();
      setSignupPolicy(policy);
      if (policy.invitationOnly && !invitationToken) {
        setError('Registration requires an invitation. Please contact your administrator for an invitation link.');
        return;
      }
      const validated = invitationToken ? await validateInvitation(email.trim(), invitationToken) : null;
      const registrationEmail = validated ? validated.email : email.trim();
      const response = await signupCustomer({
        email: registrationEmail,
        password,
        // The current API requires passwordConfirmation. This screen intentionally
        // has no confirmation field, so submit the validated password for both.
        passwordConfirmation: password,
        firstName,
        lastName,
        termsAccepted: terms,
        invitationToken,
      });
      if (response.status !== 202 || response.data?.success !== true || response.data?.data?.nextStep !== 'verify_email') {
        setError('We could not confirm the next step. Please try again.');
        return;
      }
      accepted = true;
      setPassword('');
      router.replace({ pathname: '/verify-signup-email', params: { email: registrationEmail } });
    } catch (failure) {
      setError(failure.response?.data?.error?.code === 'invalid_invitation'
        ? 'This invitation is unavailable. Please ask your administrator for a replacement.'
        : failure.response?.data?.error?.message || 'We could not submit your request. Please check your details and try again.');
    } finally {
      if (!accepted) inFlight.current = false;
      setPending(false);
    }
  }

  async function openResend() {
    if (inFlight.current) return;
    const value = email.trim();
    if (!value) {
      setError('Enter your email address first to resend the verification email.');
      return;
    }
    inFlight.current = true;
    setResending(true);
    setError('');
    setNotice('');
    try {
      await resendSignupVerification(value);
      setNotice('If verification is available for this email, a code has been requested.');
    } catch {
      setError('We could not request another verification email. Please try again.');
    } finally {
      inFlight.current = false;
      setResending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
          <Card style={styles.card}>
            <Text style={styles.title}>Create your CareOfID account</Text>
            <Text style={styles.description}>
              {signupPolicy?.invitationOnly
                ? 'Registration requires an invitation. Open your invitation link, verify your email, then create your unique COID.'
                : 'Register free, verify your email, then create your unique COID.'}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>First name</Text>
              <TextInput
                accessibilityLabel="First name"
                placeholder="Enter your first name"
                placeholderTextColor="#7A8797"
                value={firstName}
                onChangeText={setFirstName}
                editable={!pending}
                autoComplete="given-name"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                Last name or suffix <Text style={styles.optional}>(optional)</Text>
              </Text>
              <TextInput
                accessibilityLabel="Last name or suffix (optional)"
                placeholder="Enter your last name"
                placeholderTextColor="#7A8797"
                value={lastName}
                onChangeText={setLastName}
                editable={!pending}
                autoComplete="family-name"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email address</Text>
              <TextInput
                accessibilityLabel="Email address"
                placeholder="you@example.com"
                placeholderTextColor="#7A8797"
                value={email}
                onChangeText={setEmail}
                editable={!pending}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>

            <View style={styles.passwordGroup}>
              <Text style={styles.label}>Password</Text>
              <Text style={styles.helper}>
                Use at least 12 characters, including a letter and a number.
              </Text>
              <TextInput
                accessibilityLabel="Password"
                placeholder="Enter your password"
                placeholderTextColor="#7A8797"
                value={password}
                onChangeText={setPassword}
                editable={!pending}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                secureTextEntry
                style={styles.input}
              />
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: terms, disabled: pending }}
              accessibilityLabel="Agree to the Terms of Service and COID Identifier Policy"
              onPress={() => setTerms((value) => !value)}
              disabled={pending}
              style={styles.termsRow}
            >
              <View style={[styles.checkbox, terms && styles.checkboxChecked]}>
                {terms ? <View style={styles.checkmark} /> : null}
              </View>
              <Text style={styles.termsText}>
                I agree to the{' '}
                <ExternalLink href="https://careofid.com/terms" style={styles.inlineLink}>
                  Terms of Service
                </ExternalLink>
                {' '}and{' '}
                <ExternalLink href="https://careofid.com/coid-policy" style={styles.inlineLink}>
                  COID Identifier Policy
                </ExternalLink>
                {", including CareOfID's authority to restrict, rename, transfer, or cancel identifiers under that policy."}
              </Text>
            </Pressable>

            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

            <PrimaryButton
              label={pending ? 'Creating account...' : 'Create account'}
              onPress={submit}
              disabled={pending || resending}
              style={styles.submit}
            />

            <Pressable onPress={openResend} disabled={pending || resending} style={styles.textLinkWrap}>
              <Text style={styles.link}>{resending ? 'Sending...' : "Didn't receive your verification email? Resend it"}</Text>
            </Pressable>
            {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
            <Pressable onPress={() => router.push('/login')} disabled={pending || resending} style={styles.textLinkWrap}>
              <Text style={styles.link}>Already registered? Sign in</Text>
            </Pressable>
          </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: {
    width: 'auto',
    marginHorizontal: 3,
    marginTop: 8,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 24,
  },
  title: {
    color: '#142334',
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    includeFontPadding: false,
  },
  description: {
    color: '#142334',
    fontSize: 14,
    lineHeight: 19,
    marginTop: 8,
    includeFontPadding: false,
  },
  fieldGroup: { marginTop: 14 },
  passwordGroup: { marginTop: 14 },
  label: {
    color: '#142334',
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    marginBottom: 5,
    includeFontPadding: false,
  },
  optional: { color: '#68778A', fontSize: 12, fontWeight: '400' },
  helper: {
    color: '#66758A',
    fontSize: 12,
    lineHeight: 16,
    marginTop: -1,
    marginBottom: 5,
    includeFontPadding: false,
  },
  input: {
    width: '100%',
    height: 44,
    paddingHorizontal: 10,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: '#8395AA',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    color: '#142334',
    fontSize: 14,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 13,
  },
  checkbox: {
    width: 13,
    height: 13,
    marginTop: 2,
    marginRight: 7,
    borderWidth: 1,
    borderColor: '#66758A',
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#0866D9', borderColor: '#0866D9' },
  checkmark: {
    width: 7,
    height: 4,
    borderLeftWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '-45deg' }],
    marginTop: -1,
  },
  termsText: {
    flex: 1,
    color: '#142334',
    fontSize: 13,
    lineHeight: 18,
    includeFontPadding: false,
  },
  inlineLink: { color: '#005A9C', textDecorationLine: 'underline' },
  submit: { alignSelf: 'flex-start', minWidth: 122, marginTop: 13 },
  textLinkWrap: { alignSelf: 'flex-start', marginTop: 10 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  error: { color: '#B42318', fontSize: 13, lineHeight: 18, marginTop: 10 },
  notice: { color: '#176B3A', fontSize: 13, lineHeight: 18, marginTop: 10 },
});
