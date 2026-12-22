import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={back} disabled={!!pending} style={styles.back}><Text style={styles.link}>Back</Text></Pressable>
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Verify email</Text>
          {email ? (
            <View style={styles.form}>
              {verified ? (
                <>
                  <Text accessibilityLiveRegion="polite" style={styles.description}>{feedback}</Text>
                  <AppButton label="Sign in" onPress={() => router.replace('/login')} />
                </>
              ) : (
                <>
              <Text style={styles.description}>If the address can be registered, a verification code has been sent to {email}.</Text>
              <Text style={styles.label}>Verification code</Text>
              <TextInput placeholderTextColor="#5a6e6b" placeholder="Enter your verification code" accessibilityLabel="Verification code" value={code} onChangeText={(value) => { setCode(value); setFeedback(''); }} onSubmitEditing={verify} editable={!pending} autoCapitalize="none" autoCorrect={false} style={styles.input} />
              {!!feedback && <Text accessibilityRole="alert" style={styles.feedback}>{feedback}</Text>}
              <AppButton label={pending === 'verify' ? 'Verifying...' : 'Verify email'} onPress={verify} disabled={!!pending} />
              <AppButton label={pending === 'resend' ? 'Sending...' : 'Resend code'} secondary onPress={resend} disabled={!!pending} />
                </>
              )}
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.description}>Start account creation to provide your email address.</Text>
              <AppButton label="Go to signup" onPress={() => router.replace('/signup')} />
            </View>
          )}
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
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  feedback: { color: '#5a6e6b', lineHeight: 20 },
});
