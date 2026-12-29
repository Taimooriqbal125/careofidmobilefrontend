import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { Alert, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { changeAdminPassword } from '@/services/api/admin-password';
import { clearAdminSessionAfterPasswordChange, getAdminGeneration } from '@/services/auth/admin-session';

export default function AdminChangePasswordScreen() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);

  async function submit() {
    if (lock.current || uncertain) return;
    if (!currentPassword || !newPassword || !confirmation) {
      setError('Enter your current password and confirm your new password.');
      return;
    }
    const bytes = Array.from(newPassword).reduce((total, char) => {
      const code = char.codePointAt(0);
      return total + (code <= 127 ? 1 : code <= 2047 ? 2 : code <= 65535 ? 3 : 4);
    }, 0);
    if (bytes < 12 || bytes > 1024 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('At least 12 characters containing a letter and number. Do not base it on your email address.');
      return;
    }
    if (newPassword !== confirmation) {
      setError('New passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Choose a password different from your current password.');
      return;
    }
    lock.current = true;
    setPending(true);
    setError('');
    const generation = getAdminGeneration();
    let changed = false;
    try {
      const result = await changeAdminPassword(currentPassword, newPassword, confirmation);
      if (generation !== getAdminGeneration()) return;
      changed = true;
      setCurrentPassword(''); setNewPassword(''); setConfirmation('');
      await clearAdminSessionAfterPasswordChange(generation);
      router.replace('/admin-login');
      Alert.alert('Password changed', result.message);
    } catch (failure) {
      if (changed) {
        setUncertain(true);
        setError('Your password was changed. Local session cleanup could not be completed. Restart the app and sign in again.');
        return;
      }
      if (generation !== getAdminGeneration()) return;
      const status = failure.response?.status;
      const details = failure.response?.data?.error;
      if (!status || status >= 500) {
        setUncertain(true);
        setCurrentPassword(''); setNewPassword(''); setConfirmation('');
        setError('The password change could not be confirmed. Sign in again to check your password.');
      } else if (status === 403 && details?.code === 'current_password_incorrect') {
        setCurrentPassword('');
        setError('Your current administrator password is incorrect.');
      } else {
        setError(typeof details?.message === 'string' ? details.message : 'Could not change your password. Please try again.');
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.card}>
          <Text accessibilityRole="link" style={styles.link} onPress={() => router.dismissTo('/admin')}>{'\u2190 Dashboard'}</Text>
          <Text style={styles.title}>Change administrator password</Text>
          <Text style={styles.description}>This changes only your password; your email address remains the same. Success signs out every existing session.</Text>
          <Field label="Current password" value={currentPassword} onChangeText={setCurrentPassword}
            secureTextEntry editable={!pending && !uncertain} autoComplete="current-password" />
          <Field label="New password" value={newPassword} onChangeText={setNewPassword}
            secureTextEntry editable={!pending && !uncertain} autoComplete="new-password"
            hint="At least 12 characters containing a letter and number. Do not base it on your email address." />
          <Field label="Confirm new password" value={confirmation} onChangeText={setConfirmation}
            secureTextEntry editable={!pending && !uncertain} autoComplete="new-password" />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <PrimaryButton label={pending ? 'Changing...' : 'Change password'} disabled={pending || uncertain} onPress={submit} style={styles.button} />
          {uncertain && <Text accessibilityRole="link" style={styles.link} onPress={async () => {
            try { await clearAdminSessionAfterPasswordChange(getAdminGeneration()); router.replace('/admin-login'); }
            catch { setError('Could not clear your local session. Restart the app and sign in again.'); }
          }}>Sign in again</Text>}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 6, marginTop: 8 },
  link: { fontSize: 13, lineHeight: 18, color: '#005A9C', textDecorationLine: 'underline' },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', color: '#142334', marginTop: 12 },
  description: { fontSize: 14, lineHeight: 17, color: '#142334', marginTop: 9 },
  button: { alignSelf: 'flex-start', marginTop: 13 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 10 },
});
