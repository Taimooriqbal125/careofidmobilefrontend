import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Field } from '@/components/AdminCoidFields';
import { PrimaryButton } from '@/components/AppLayout';
import { mutateInvitation } from '@/services/api/pilot-invitations';
import { getAdminGeneration } from '@/services/auth/admin-session';

export function InvitationCard({ invitation, onUpdated, onRefresh }) {
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const confirming = useRef(false);
  const active = useRef(false);
  const version = useRef(0);
  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => { active.current = false; version.current++; setPassword(''); };
  }, []));

  async function revoke() {
    if (lock.current || invitation.status !== 'available') return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    const generation = getAdminGeneration(), request = version.current;
    const current = () => active.current && version.current === request && generation === getAdminGeneration();
    try {
      const result = await mutateInvitation(invitation.id, 'revoke', { reason: reason.trim(), currentPassword: password });
      if (!current()) return;
      if (result.invitation?.id !== invitation.id || result.invitation.status !== 'revoked') throw new Error('Unconfirmed revocation');
      setReason(''); setPassword(''); setMessage(result.message);
      await onUpdated(result.invitation, result.message);
    } catch (failure) {
      if (!current()) return;
      const status = failure.response?.status;
      const code = failure.response?.data?.error?.code;
      setError(status === 403 && code === 'current_password_required'
        ? 'Your Superadmin password is incorrect.'
        : status === 403 ? 'Superadmin access is required.'
        : status === 429 ? 'Too many requests. Please try again later.'
        : failure.response?.data?.error?.message || 'Revocation could not be confirmed. Refresh the list before trying again.');
      if (status === 404 || status === 409 || !status || status >= 500) await onRefresh();
    } finally {
      lock.current = false;
      if (current()) { setBusy(false); setPassword(''); }
    }
  }

  function confirm() {
    if (lock.current || confirming.current || invitation.status !== 'available') return;
    const length = Array.from(reason.trim()).length;
    if (length < 10 || length > 1000) { setError('Enter a reason between 10 and 1,000 characters.'); return; }
    if (!password) { setError('Enter your current Superadmin password.'); return; }
    confirming.current = true;
    Alert.alert('Revoke this invitation?', 'The recipient will no longer be able to register using this link.', [
      { text: 'Cancel', style: 'cancel', onPress: () => { confirming.current = false; } },
      { text: 'Revoke invitation', style: 'destructive', onPress: () => { confirming.current = false; if (active.current) revoke(); } },
    ], { cancelable: true, onDismiss: () => { confirming.current = false; } });
  }

  return <View style={styles.card}>
    <Text accessibilityRole="link" style={styles.email} onPress={() => router.push({
      pathname: '/admin/pilot-invitations', params: { id: String(invitation.id) },
    })}>{invitation.email}</Text>
    <Text style={styles.meta}>{invitation.status[0].toUpperCase() + invitation.status.slice(1)} · expires {new Date(invitation.expiresAt).toLocaleString()} · invited by {invitation.createdBy?.displayName || 'Unknown'}</Text>
    {invitation.status === 'available' && <>
      <Field label="Reason for revocation" value={reason} onChangeText={setReason} editable={!busy}
        maxLength={1000} placeholder="Explain why this invitation is being revoked" />
      <Field label="Confirm Superadmin password" value={password} onChangeText={setPassword}
        editable={!busy} secureTextEntry autoComplete="current-password" placeholder="Enter your current Superadmin password" />
      <PrimaryButton label={busy ? 'Revoking...' : 'Revoke invitation'} disabled={busy} onPress={confirm} style={styles.button} />
    </>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!!message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 10, borderWidth: 1, borderColor: '#D0D1D8', borderRadius: 10, marginTop: 8, backgroundColor: '#fff' },
  email: { fontSize: 14, lineHeight: 19, color: '#142334', fontWeight: '700' },
  meta: { fontSize: 13, lineHeight: 19, color: '#52647A', marginTop: 5 },
  button: { backgroundColor: '#AD2020', marginTop: 8, width: '100%' },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 8 },
  message: { color: '#14532D', fontSize: 13, lineHeight: 18, marginTop: 8 },
});
