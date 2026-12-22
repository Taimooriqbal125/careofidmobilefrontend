import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { emailChangeAction, getPendingEmailChange } from '@/services/api/customer-email';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';

export default function ChangeEmailScreen() {
  const [request, setRequest] = useState(null); const [loading, setLoading] = useState(true); const [loaded, setLoaded] = useState(false);
  const [newEmail, setNewEmail] = useState(''); const [password, setPassword] = useState(''); const [reason, setReason] = useState(''); const [code, setCode] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false); const lock = useRef(false); const active = useRef(true);
  const load = useCallback(async () => { const generation = getCustomerGeneration(); setLoading(true); try { const pending = await getPendingEmailChange(); if (active.current && generation === getCustomerGeneration()) { setRequest(pending); setLoaded(true); } } catch { if (active.current && generation === getCustomerGeneration()) { setLoaded(false); setError('Could not load the email change status.'); } } finally { if (active.current && generation === getCustomerGeneration()) setLoading(false); } }, []);
  useEffect(() => { active.current = true; Promise.resolve().then(() => { if (active.current) load(); }); return () => { active.current = false; }; }, [load]);
  async function action(path, data) {
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); setNotice('');
    try { const result = await emailChangeAction(path, data); if (!active.current) return; setPassword(''); setCode(''); if (result.reauthenticationRequired === true) { await signOutCustomer(); return; } setNotice(result.message); await load(); }
    catch (failure) { if (active.current) { setPassword(''); setError(failure.response?.data?.error?.message || 'Could not confirm the result. Refresh the status before trying again.'); await load(); } }
    finally { lock.current = false; if (active.current) setBusy(false); }
  }
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Change email</Text><Text style={styles.help}>Confirm a code sent to your current email, then a code sent to your new email. You will sign in again after the change.</Text>
    {loading && <ActivityIndicator color="#146c73" />}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{!!notice && <Text style={styles.help}>{notice}</Text>}
    {!loading && loaded && request && <View style={styles.card}><Text style={styles.value}>New email: {request.newEmail}</Text><Text style={styles.help}>{request.status === 'pending_current' ? `Enter the code sent to ${request.oldEmail}.` : `Enter the code sent to ${request.newEmail}.`}</Text><TextInput accessibilityLabel="Verification code" style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" /><AppButton label="Verify code" disabled={busy || !/^\d{6}$/.test(code)} onPress={() => action('verify', { code })} /><AppButton label="Resend code" secondary disabled={busy} onPress={() => action('resend')} /></View>}
    {!loading && loaded && !request && <View style={styles.card}><TextInput accessibilityLabel="New email" style={styles.input} value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" placeholder="New email address" /><TextInput accessibilityLabel="Current password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="Current password" /><TextInput accessibilityLabel="Reason for change" style={styles.input} value={reason} onChangeText={setReason} placeholder="Reason (at least 10 characters)" multiline /><AppButton label="Request email change" disabled={busy || !newEmail.trim() || !password || reason.trim().length < 10 || reason.trim().length > 1000} onPress={() => action('change-requests', { newEmail: newEmail.trim(), currentPassword: password, reason: reason.trim() })} /></View>}
    <AppButton label="Refresh status" secondary disabled={loading || busy} onPress={load} />
  </ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 16 }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, help: { color: '#5a6e6b', lineHeight: 22 }, value: { color: '#172b2b', fontWeight: '600' }, card: { backgroundColor: '#fff', padding: 20, borderRadius: 20, gap: 12 }, input: { borderWidth: 1, borderColor: '#cbdad6', backgroundColor: '#fff', borderRadius: 12, padding: 14 }, error: { color: '#a22' } });
