import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useRef, useState } from 'react';
import { router, useNavigation } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { resetPassword } from '@/services/api/customer-auth';
import { clearRecoveryToken, getRecoveryToken } from '@/services/recovery/recovery-session';

export default function ResetPasswordScreen() {
  const navigation = useNavigation();
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(false);
  const inFlight = useRef(false);
  const token = getRecoveryToken();

  useEffect(() => navigation.addListener('beforeRemove', clearRecoveryToken), [navigation]);

  function restart() {
    clearRecoveryToken();
    setPassword('');
    setPasswordConfirmation('');
    router.replace('/forgot-password');
  }

  async function submit() {
    if (inFlight.current || updated || !getRecoveryToken()) return;
    if (!password || !passwordConfirmation) {
      setError('Enter and confirm your new password.');
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Passwords do not match.');
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      const response = await resetPassword({ resetToken: getRecoveryToken(), password, passwordConfirmation });
      if (response.status !== 200 || response.data?.success !== true) {
        setError('We could not confirm the password update. Please try again.');
        return;
      }
      clearRecoveryToken();
      setPassword('');
      setPasswordConfirmation('');
      setUpdated(true);
    } catch (failure) {
      const response = failure.response;
      const detail = response?.data?.error;
      if (response?.status === 422 && detail?.code === 'password_reset_failed') {
        if (detail.message === 'This password-reset link is invalid or has expired.') {
          clearRecoveryToken();
          setPassword('');
          setPasswordConfirmation('');
          setError('This password-reset link is invalid or has expired.');
        } else {
          setError(typeof detail.message === 'string' && detail.message.trim()
            ? detail.message
            : 'Please check your new password and try again.');
        }
      } else {
        setError('We could not update your password. Please check your connection and try again.');
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>{updated ? 'Password updated' : 'Set new password'}</Text>
          {updated ? (
            <View style={styles.form}>
              <Text accessibilityLiveRegion="polite" style={styles.description}>Your password has been updated.</Text>
              <AppButton label="Sign in" onPress={() => router.replace('/login')} />
            </View>
          ) : !token ? (
            <View style={styles.form}>
              <Text accessibilityLiveRegion="polite" style={styles.description}>{error || 'Start password recovery to request a new reset code.'}</Text>
              <AppButton label="Restart password recovery" onPress={restart} />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>New password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Enter your new password" accessibilityLabel="New password" autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!pending} onChangeText={(value) => { setPassword(value); setError(''); }} style={styles.input} value={password} />
              <Text style={styles.label}>Confirm new password</Text>
              <PasswordInput placeholderTextColor="#5a6e6b" placeholder="Confirm your new password" accessibilityLabel="Confirm new password" autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!pending} onChangeText={(value) => { setPasswordConfirmation(value); setError(''); }} onSubmitEditing={submit} style={styles.input} value={passwordConfirmation} />
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <AppButton label={pending ? 'Updating...' : 'Update password'} onPress={submit} disabled={pending} />
              <AppButton label="Restart password recovery" secondary onPress={restart} disabled={pending} />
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
  eyebrow: { color: '#146c73', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 34, fontWeight: '700', marginTop: 12 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  form: { gap: 12, marginTop: 28 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  error: { color: '#a22', lineHeight: 20 },
});
