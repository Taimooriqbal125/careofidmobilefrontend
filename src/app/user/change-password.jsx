import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { changeCustomerPassword } from '@/services/api/customer-profile';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';
import { customerPasswordChanged } from '@/store/slices/customer-session-slice';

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

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function cancel() {
    if (router.canGoBack()) router.back(); else router.replace('/user/profile');
  }

  async function submit() {
    if (inFlight.current || uncertain) return;
    if (!currentPassword || !newPassword || !confirmation) {
      setError('Enter your current password and confirm your new password.'); return;
    }
    if (newPassword !== confirmation) { setError('New passwords do not match.'); return; }
    inFlight.current = true;
    setPending(true);
    setError('');
    const generation = getCustomerGeneration();
    try {
      const response = await changeCustomerPassword(currentPassword, newPassword);
      if (generation !== getCustomerGeneration()) return;
      if (response.status !== 200 || response.data?.success !== true) {
        if (active.current) { setUncertain(true); setError('We could not confirm whether your password changed. Sign in with your new password before trying again.'); }
        return;
      }
      if (active.current) { setCurrentPassword(''); setNewPassword(''); setConfirmation(''); }
      dispatch(customerPasswordChanged());
      await signOutCustomer();
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      const detail = failure.response?.data?.error;
      if (failure.response?.status === 422 && detail?.code === 'password_change_failed') {
        setError(typeof detail.message === 'string' && detail.message.trim() ? detail.message : 'Please check your passwords and try again.');
      } else {
        setUncertain(true);
        setError('We could not confirm whether your password changed. Sign in with your new password before trying again.');
      }
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Change password</Text>
          <View style={styles.form}>
            <Text style={styles.label}>Current password</Text>
            <TextInput accessibilityLabel="Current password" value={currentPassword} onChangeText={(value) => { setCurrentPassword(value); setError(''); }} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" style={styles.input} />
            <Text style={styles.label}>New password</Text>
            <TextInput accessibilityLabel="New password" value={newPassword} onChangeText={(value) => { setNewPassword(value); setError(''); }} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
            <Text style={styles.label}>Confirm new password</Text>
            <TextInput accessibilityLabel="Confirm new password" value={confirmation} onChangeText={(value) => { setConfirmation(value); setError(''); }} onSubmitEditing={submit} editable={!pending && !uncertain} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" style={styles.input} />
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            {uncertain ? (
              <>
                <AppButton label="Sign out and sign in" onPress={() => signOutCustomer().catch(() => {})} />
                <AppButton label="Edit and retry" secondary onPress={() => { setUncertain(false); setError(''); }} />
              </>
            ) : (
              <>
                <AppButton label={pending ? 'Updating...' : 'Change password'} onPress={submit} disabled={pending} />
                <AppButton label="Cancel" secondary onPress={cancel} disabled={pending} />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 32, fontWeight: '700', marginTop: 8 },
  form: { gap: 12, marginTop: 12 },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  error: { color: '#a22', lineHeight: 22 },
});
