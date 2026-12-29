import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { StaffAccountForm } from '@/components/StaffAccountForm';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { PasswordInput } from '@/components/PasswordInput';
import { getAdministrator, promoteStaff, resetAdministratorMfa, updateStaff } from '@/services/api/admin-staff';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { formatTimestamp } from '@/utils/format-timestamp';

export default function AdministratorDetailScreen() {
  const params = useLocalSearchParams();
  const id = typeof params.id === 'string' && /^[1-9]\d*$/.test(params.id) ? Number(params.id) : 0;
  if (params.kind === 'superadmins') return <AdministratorDetail />;
  if (!Number.isSafeInteger(id) || id < 1) return <Text>Invalid staff account.</Text>;
  return <StaffAccountForm key={id} id={id} />;
}

function AdministratorDetail() {
  const params = useLocalSearchParams(); const id = Number(params.id); const kind = params.kind === 'superadmins' ? 'superadmins' : 'staff'; const admin = useSelector((state) => state.adminSession.admin); const allowed = admin?.role === 'superadmin';
  const [account, setAccount] = useState(null); const [mode, setMode] = useState(''); const [name, setName] = useState(''); const [staffRole, setStaffRole] = useState('viewer'); const [status, setStatus] = useState('active'); const [newPassword, setNewPassword] = useState(''); const [password, setPassword] = useState(''); const [reason, setReason] = useState(''); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [uncertain, setUncertain] = useState(false); const sequence = useRef(0); const lock = useRef(false);
  const load = useCallback(async () => { if (!allowed || !Number.isSafeInteger(id) || id < 1) { setLoading(false); return; } const seq = ++sequence.current; const generation = getAdminGeneration(); setLoading(true); setError(''); try { const item = await getAdministrator(kind, id); if (seq === sequence.current && generation === getAdminGeneration()) setAccount(item); } catch { if (seq === sequence.current && generation === getAdminGeneration()) { setAccount(null); setError('Could not load this administrator. The account may have changed role or become unavailable.'); } } finally { if (seq === sequence.current && generation === getAdminGeneration()) setLoading(false); } }, [allowed, id, kind]);
  useEffect(() => { let active = true; Promise.resolve().then(() => { if (active) load(); }); return () => { active = false; sequence.current += 1; }; }, [load]);
  if (!allowed) return <Text style={styles.error}>Superadministrator access is required.</Text>;
  function begin(next) { setMode(next); setName(account.displayName); setStaffRole(account.role); setStatus(account.status); setPassword(''); setNewPassword(''); setReason(''); setError(''); setNotice(''); setUncertain(false); }
  async function submit() {
    if (lock.current || !password || reason.trim().length < 10 || reason.trim().length > 1000) return;
    const generation = getAdminGeneration(); lock.current = true; setBusy(true); setError('');
    try {
      const common = { currentPassword: password, reason: reason.trim() };
      if (mode === 'edit') { const changes = {}; if (name.trim() !== account.displayName) changes.displayName = name.trim(); if (staffRole !== account.role) changes.role = staffRole; if (status !== account.status) changes.status = status; if (newPassword) changes.newPassword = newPassword; if (!Object.keys(changes).length) { setError('Change at least one field before saving.'); return; } await updateStaff(id, { ...common, ...changes }); }
      else if (mode === 'promote') await promoteStaff(id, common);
      else await resetAdministratorMfa(kind, id, common);
      if (generation !== getAdminGeneration()) return; setPassword(''); setNewPassword(''); setMode('');
      if (mode === 'promote') { router.replace({ pathname: '/admin/staff/[id]', params: { id: String(id), kind: 'superadmins' } }); return; }
      setNotice(mode === 'reset' ? 'MFA was reset. The administrator must enroll again.' : 'Account updated. Existing sessions were revoked.'); await load();
    } catch (failure) { if (generation !== getAdminGeneration()) return; setPassword(''); setNewPassword(''); if (!failure.response || failure.response.status >= 500) { setUncertain(true); setError('The result could not be confirmed. Return to the list and inspect the account before deciding what to do. A password change or MFA reset cannot be confirmed reliably from the current status.'); } else setError(failure.response?.data?.error?.message || 'The operation could not be completed.'); }
    finally { lock.current = false; if (generation === getAdminGeneration()) setBusy(false); }
  }
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Administrator details</Text>{loading && <ActivityIndicator color="#146c73" />}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{!!notice && <Text style={styles.notice}>{notice}</Text>}
    {account && !mode && <><View style={styles.card}>{[['Name', account.displayName], ['Email', account.email], ['Role', account.role], ['Status', account.status], ['MFA', account.mfaEnabled ? 'Enabled' : 'Not enrolled'], ['Last sign-in', formatTimestamp(account.lastLoginAt)]].map(([label, value]) => <View key={label}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>)}</View>{kind === 'staff' && <><AppButton label="Edit staff account" onPress={() => begin('edit')} />{account.status === 'active' && <AppButton label="Promote to superadministrator" secondary onPress={() => begin('promote')} />}</>}{account.id !== admin.id && <AppButton label="Reset MFA" secondary onPress={() => begin('reset')} />}</>}
    {!account && !loading && <AppButton label="Retry" onPress={load} />}
    {mode === 'edit' && <View style={styles.card}><Text style={styles.heading}>Edit staff account</Text><Text style={styles.help}>Saving revokes the administrator’s existing sessions.</Text><Text style={styles.label}>Display name</Text><TextInput accessibilityLabel="Display name" placeholder="Enter display name" placeholderTextColor="#5a6e6b" value={name} onChangeText={setName} editable={!busy && !uncertain} style={styles.input} /><Text style={styles.label}>Role: {staffRole}</Text><AppButton label="Viewer" secondary onPress={() => setStaffRole('viewer')} disabled={busy || uncertain} /><AppButton label="Admin" secondary onPress={() => setStaffRole('admin')} disabled={busy || uncertain} /><Text style={styles.label}>Status: {status}</Text>{['active', 'suspended', 'disabled'].map((value) => <AppButton key={value} label={value} secondary onPress={() => setStatus(value)} disabled={busy || uncertain} />)}<Text style={styles.label}>New password (optional)</Text><PasswordInput accessibilityLabel="New password" placeholder="At least 12 characters, with a letter and number" placeholderTextColor="#5a6e6b" value={newPassword} onChangeText={setNewPassword} editable={!busy && !uncertain} autoCapitalize="none" style={styles.input} /></View>}
    {mode === 'promote' && <View style={styles.card}><Text style={styles.heading}>Promote to superadministrator</Text><Text style={styles.help}>This grants full superadministrator access and revokes existing sessions. This API cannot undo the promotion.</Text></View>}
    {mode === 'reset' && <View style={styles.card}><Text style={styles.heading}>Reset MFA</Text><Text style={styles.help}>The existing authenticator and recovery codes will stop working, and sessions will be revoked. The administrator must enroll MFA again.</Text></View>}
    {!!mode && <View style={styles.card}><Text style={styles.label}>Reason (10–1,000 characters)</Text><TextInput accessibilityLabel="Reason" placeholder="Explain the reason for this action" placeholderTextColor="#5a6e6b" value={reason} onChangeText={setReason} maxLength={1000} multiline editable={!busy && !uncertain} style={styles.input} /><Text style={styles.label}>Your superadministrator password</Text><PasswordInput accessibilityLabel="Your superadministrator password" placeholder="Enter your password" placeholderTextColor="#5a6e6b" value={password} onChangeText={setPassword} editable={!busy && !uncertain} autoCapitalize="none" style={styles.input} /><AppButton label={busy ? 'Saving...' : mode === 'edit' ? 'Save changes' : mode === 'promote' ? 'Confirm promotion' : 'Confirm MFA reset'} disabled={busy || uncertain || !password || reason.trim().length < 10 || (mode === 'edit' && (!name.trim() || (newPassword && (newPassword.length < 12 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)))))} onPress={submit} /><AppButton label={uncertain ? 'Return to administrator list' : 'Cancel'} secondary disabled={busy} onPress={() => { setPassword(''); setNewPassword(''); if (uncertain) router.back(); else { setMode(''); setError(''); } }} /></View>}
  </ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center' }, title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, heading: { color: '#172b2b', fontSize: 19, fontWeight: '700' }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 12 }, label: { color: '#5a6e6b' }, value: { color: '#172b2b', fontSize: 16 }, help: { color: '#5a6e6b', lineHeight: 22 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73' } });
