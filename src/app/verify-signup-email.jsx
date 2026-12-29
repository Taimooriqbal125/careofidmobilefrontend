import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { resendSignupVerification, verifySignupEmail } from '@/services/api/customer-auth';

export default function VerifySignupEmailScreen() {
  const params = useLocalSearchParams();
  const email = typeof params.email === 'string' ? params.email.trim() : '';
  const [code, setCode] = useState('');
  const [pending, setPending] = useState('');
  const [feedback, setFeedback] = useState('');
  const [verified, setVerified] = useState(false);
  const inFlight = useRef(false);

  async function verify() {
    if (inFlight.current || !email || verified) return;
    if (!code.trim()) { setFeedback('Please enter your verification code.'); return; }
    inFlight.current = true;
    setPending('verify');
    setFeedback('');
    let accepted = false;
    try {
      const response = await verifySignupEmail(email, code);
      if (response.status !== 200 || response.data?.success !== true) {
        setFeedback('We could not confirm email verification. Please try again.');
        return;
      }
      accepted = true;
      setCode('');
      setVerified(true);
      setFeedback('Your email is verified. You can now sign in.');
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.error?.code === 'verification_failed') {
        setFeedback('The code is invalid or has expired. Please try again or request another code.');
      } else {
        setFeedback('We could not verify the code. Check your connection and try again.');
      }
    } finally {
      if (!accepted) inFlight.current = false;
      setPending('');
    }
  }

  async function resend() {
    if (inFlight.current || !email) return;
    inFlight.current = true;
    setPending('resend');
    setFeedback('');
    try {
      await resendSignupVerification(email);
      setFeedback('If verification is available for this email, a code has been requested.');
    } catch {
      setFeedback('We could not request another code. Please try again.');
    } finally {
      inFlight.current = false;
      setPending('');
    }
  }

  function back() { if (router.canGoBack()) router.back(); else router.replace('/signup'); }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Pressable accessibilityRole="button" onPress={back} disabled={!!pending} style={styles.back}><Text style={styles.link}>Back</Text></Pressable>
          <Text style={styles.title}>Verify email</Text>
          {email ? (
            <View style={styles.form}>
              {verified ? (
                <>
                  <Text accessibilityLiveRegion="polite" style={styles.description}>{feedback}</Text>
                  <PrimaryButton label="Sign in" style={styles.button} onPress={() => router.replace('/login')} />
                </>
              ) : (
                <>
              <Text style={styles.description}>If the address can be registered, a verification code has been sent to {email}.</Text>
              <Text style={styles.label}>Verification code</Text>
              <PublicInput placeholderTextColor="#7A8797" placeholder="Enter your verification code" accessibilityLabel="Verification code" value={code} onChangeText={(value) => { setCode(value); setFeedback(''); }} onSubmitEditing={verify} editable={!pending} autoCapitalize="none" autoCorrect={false} autoComplete="one-time-code" />
              {!!feedback && <Text accessibilityRole="alert" style={styles.feedback}>{feedback}</Text>}
              <PrimaryButton label={pending === 'verify' ? 'Verifying...' : 'Verify email'} style={styles.button} onPress={verify} disabled={!!pending} />
              <Pressable accessibilityRole="button" onPress={resend} disabled={!!pending} style={styles.resend}>
                <Text style={[styles.link, !!pending && styles.disabled]}>{pending === 'resend' ? 'Sending...' : 'Resend code'}</Text>
              </Pressable>
                </>
              )}
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.description}>Start account creation to provide your email address.</Text>
              <PrimaryButton label="Go to signup" style={styles.button} onPress={() => router.replace('/signup')} />
            </View>
          )}
        </Card>
        </AppLayout>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8 },
  back: { alignSelf: 'flex-start', marginBottom: 12 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700' },
  description: { color: '#142334', fontSize: 14, lineHeight: 19 },
  form: { gap: 10, marginTop: 10 },
  label: { color: '#142334', fontSize: 14, fontWeight: '700', marginTop: 4 },
  feedback: { color: '#52647A', fontSize: 13, lineHeight: 18 },
  button: { alignSelf: 'flex-start' },
  resend: { alignSelf: 'flex-start', paddingVertical: 3 },
  disabled: { opacity: 0.65 },
});
