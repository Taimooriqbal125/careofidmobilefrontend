import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { deleteCustomerAccount } from '@/services/api/customer-email';
import { signOutCustomer } from '@/services/auth/customer-session';

export default function DeleteAccountScreen() {
  const [password, setPassword] = useState(''); const [confirmation, setConfirmation] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [uncertain, setUncertain] = useState(false); const lock = useRef(false);
  async function submit() {
    if (lock.current || confirmation !== 'DELETE' || !password) return;
    lock.current = true; setBusy(true); setError('');
    try { await deleteCustomerAccount(password); setPassword(''); await signOutCustomer(); }
    catch (failure) { setPassword(''); if (failure.response) setError(failure.response.data?.error?.message || 'Account deletion was not confirmed.'); else { setUncertain(true); setError('We could not confirm whether your account was deleted. Do not submit again; try signing in or contact support.'); } }
    finally { lock.current = false; setBusy(false); }
  }
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Delete account</Text><Text style={styles.help}>Deletion is immediate and permanent. Your account and public profile will be deleted. An unresolved paid service can prevent deletion; contact support if needed.</Text><Text style={styles.help}>Enter your password and type DELETE to confirm.</Text><TextInput accessibilityLabel="Current password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Current password" style={styles.input} /><TextInput accessibilityLabel="Type DELETE to confirm" value={confirmation} onChangeText={setConfirmation} autoCapitalize="characters" placeholder="DELETE" style={styles.input} />{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}<AppButton label={busy ? 'Deleting...' : 'Permanently delete account'} disabled={busy || uncertain || confirmation !== 'DELETE' || !password} onPress={submit} /></ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 16 }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, help: { color: '#5a6e6b', lineHeight: 22 }, input: { borderWidth: 1, borderColor: '#cbdad6', backgroundColor: '#fff', borderRadius: 12, padding: 14 }, error: { color: '#a22' } });
