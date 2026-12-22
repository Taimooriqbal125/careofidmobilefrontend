import { AdminCoidImage } from '@/components/AdminCoidImage';
import { AdminCoidDestinations } from '@/components/AdminCoidDestinations';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { PasswordInput } from '@/components/PasswordInput';
import { deactivateAdminCoid, getAdminCoid, getAdminCoidHistory, updateAdminCoid } from '@/services/api/admin-coids';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { formatTimestamp } from '@/utils/format-timestamp';

function Row({ label, value }) { return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value === null || value === undefined || value === '' ? 'Unavailable' : String(value)}</Text></View>; }
function Field({ label, value, onChangeText, placeholder, ...props }) { return <View style={styles.row}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor="#5a6e6b" value={value} onChangeText={onChangeText} style={styles.input} {...props} /></View>; }
function Toggle({ label, value, onValueChange }) { return <View style={styles.toggle}><Text style={styles.label}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onValueChange} /></View>; }
export default function AdminCoidDetail() {
  const params = useLocalSearchParams(); const id = Number(params.id); const role = useSelector((state) => state.adminSession.admin?.role); const canEdit = ['admin', 'superadmin'].includes(role);
  const [coid, setCoid] = useState(null); const [history, setHistory] = useState(null); const [error, setError] = useState(''); const [historyError, setHistoryError] = useState(false); const [loading, setLoading] = useState(true); const [mode, setMode] = useState(''); const [draft, setDraft] = useState(null); const [reason, setReason] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(''); const [uncertain, setUncertain] = useState(false); const seq = useRef(0); const lock = useRef(false);
  const load = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id < 1) { setError('Invalid COID ID.'); setLoading(false); return; }
    const version = ++seq.current; const generation = getAdminGeneration(); setLoading(true); setError(''); setHistoryError(false);
    const [record, events] = await Promise.allSettled([getAdminCoid(id), getAdminCoidHistory(id)]);
    if (version !== seq.current || generation !== getAdminGeneration()) return;
    if (record.status === 'fulfilled') setCoid(record.value); else { setCoid(null); setError('Could not load this COID. Please try again.'); }
    if (events.status === 'fulfilled') setHistory(events.value); else { setHistory(null); setHistoryError(true); }
    setLoading(false);
  }, [id]);
  useEffect(() => { Promise.resolve().then(load); return () => { seq.current += 1; }; }, [load]);
  function beginEdit() { setDraft({ coid: coid.coid, firstName: coid.firstName, lastName: coid.lastName || '', phone: coid.phone || '', email: coid.email || '', status: coid.status, isMasked: coid.isMasked, isClaimable: coid.isClaimable, isPhonePublic: coid.isPhonePublic, isProfileImagePublic: coid.isProfileImagePublic }); setReason(''); setPassword(''); setNotice(''); setUncertain(false); setMode('edit'); }
  function beginDeactivate() { setReason(''); setPassword(''); setNotice(''); setUncertain(false); setMode('deactivate'); }
  function change(key, value) { setDraft((current) => ({ ...current, [key]: value })); }
  async function submit() {
    if (lock.current || reason.trim().length < 10 || reason.trim().length > 1000 || !password) return;
    const generation = getAdminGeneration(); lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'deactivate') await deactivateAdminCoid(id, { currentPassword: password, reason: reason.trim() });
      else {
        const changes = {}; for (const key of ['coid', 'firstName', 'lastName', 'phone', 'status', 'isMasked', 'isClaimable', 'isPhonePublic', 'isProfileImagePublic']) { const original = coid[key] ?? ''; if (draft[key] !== original) changes[key] = draft[key]; }
        if (role === 'superadmin' && draft.email !== (coid.email || '')) changes.email = draft.email;
        if (!Object.keys(changes).length) { setError('Change at least one field before saving.'); return; }
        await updateAdminCoid(id, { ...changes, currentPassword: password, reason: reason.trim() });
      }
      if (generation !== getAdminGeneration()) return; setPassword(''); setMode(''); setNotice('Saved. The latest record is shown below.'); await load();
    } catch (failure) {
      if (generation !== getAdminGeneration()) return; setPassword('');
      if (!failure.response || failure.response.status >= 500) { setUncertain(true); setError('The result could not be confirmed. Refresh the record and history before deciding whether to retry.'); }
      else setError(failure.response?.data?.error?.message || 'The change could not be completed.');
    } finally { lock.current = false; if (generation === getAdminGeneration()) setBusy(false); }
  }
  return <HeaderKeyboardAvoidingView><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>COID details</Text>{loading && <ActivityIndicator color="#146c73" accessibilityLabel="Loading COID" />}{!!notice && <Text style={styles.notice}>{notice}</Text>}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{!mode && <AppButton label="Refresh" secondary disabled={loading} onPress={load} />}
    {coid && !mode && <><AdminCoidImage coid={coid} canEdit={canEdit} onUpdated={setCoid} onRefresh={load} /><View style={styles.card}><Row label="COID" value={coid.coid} /><Row label="Name" value={[coid.firstName, coid.lastName].filter(Boolean).join(' ')} /><Row label="Email" value={coid.email} /><Row label="Phone" value={coid.phone} /><Row label="Account type" value={coid.accountType} /><Row label="Account lifecycle" value={coid.lifecycleState} /><Row label="COID status" value={coid.status} /><Row label="Masked" value={coid.isMasked ? 'Yes' : 'No'} /><Row label="Claimable" value={coid.isClaimable ? 'Yes' : 'No'} /><Row label="Phone public" value={coid.isPhonePublic ? 'Yes' : 'No'} /><Row label="Profile image" value={coid.hasProfileImage ? 'Present' : 'None'} /><Row label="Profile image public" value={coid.isProfileImagePublic ? 'Yes' : 'No'} /><Row label="Active destinations" value={coid.activeDestinationCount} /><Row label="Created" value={formatTimestamp(coid.createdAt)} /><Row label="Email verified" value={formatTimestamp(coid.emailVerifiedAt)} /></View>
      <AdminCoidDestinations key={coid.id} coidId={coid.id} />
      {canEdit && <><AppButton label="Edit COID and profile" onPress={beginEdit} disabled={loading} />{(coid.status !== 'inactive' || !coid.isMasked) && <AppButton label="Deactivate COID" secondary onPress={beginDeactivate} disabled={loading} />}</>}
      <Text style={styles.heading}>Admin history</Text><Text style={styles.help}>Latest 100 COID audit events. This is not a complete customer activity history.</Text>{historyError && <Text style={styles.error}>Could not load history. Refresh to retry.</Text>}{history?.length === 0 && <Text style={styles.help}>No admin history found.</Text>}{history?.map((entry, index) => <View style={styles.card} key={`${entry.createdAt}-${index}`}><Row label="Action" value={entry.action} /><Row label="Administrator" value={entry.administratorEmail} /><Row label="Date" value={formatTimestamp(entry.createdAt)} />{!!entry.reason && <Row label="Reason" value={entry.reason} />}</View>)}</>}
    {mode === 'edit' && draft && <View style={styles.card}><Text style={styles.heading}>Edit COID and profile</Text><Text style={styles.help}>Saving also revalidates existing destinations. Changes may overwrite concurrent updates.</Text><Field label="COID" value={draft.coid} onChangeText={(v) => change('coid', v)} placeholder="Enter COID" autoCapitalize="none" /><Field label="First name" value={draft.firstName} onChangeText={(v) => change('firstName', v)} placeholder="Enter first name" /><Field label="Last name" value={draft.lastName} onChangeText={(v) => change('lastName', v)} placeholder="Enter last name" /><Field label="Phone" value={draft.phone} onChangeText={(v) => change('phone', v)} placeholder="e.g. +12125550123" keyboardType="phone-pad" />{role === 'superadmin' && <><Field label="Owner email" value={draft.email} onChangeText={(v) => change('email', v)} placeholder="Enter owner email" autoCapitalize="none" keyboardType="email-address" /><Text style={styles.help}>Changing email signs the customer out of existing sessions.</Text></>}<Toggle label="COID active" value={draft.status === 'active'} onValueChange={(v) => change('status', v ? 'active' : 'inactive')} /><Toggle label="Masked" value={draft.isMasked} onValueChange={(v) => change('isMasked', v)} />{coid.accountType === 'placeholder' && <Toggle label="Claimable" value={draft.isClaimable} onValueChange={(v) => change('isClaimable', v)} />}<Toggle label="Phone public" value={!!draft.isPhonePublic} onValueChange={(v) => change('isPhonePublic', v)} /><Toggle label="Profile image public" value={!!draft.isProfileImagePublic} onValueChange={(v) => change('isProfileImagePublic', v)} /></View>}
    {mode === 'deactivate' && <View style={styles.card}><Text style={styles.heading}>Deactivate COID</Text><Text style={styles.help}>This makes the COID inactive and masked, removing it from public view. It does not stop account login or cancel subscriptions.</Text></View>}
    {!!mode && <View style={styles.card}><Field label="Administrative reason (10–1,000 characters)" value={reason} onChangeText={setReason} placeholder="Explain the reason for this change" multiline maxLength={1000} /><Text style={styles.label}>Administrator password</Text><PasswordInput accessibilityLabel="Administrator password" placeholder="Enter your administrator password" placeholderTextColor="#5a6e6b" value={password} onChangeText={setPassword} editable={!busy} autoCapitalize="none" autoCorrect={false} style={styles.input} /><AppButton label={busy ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Confirm deactivation'} disabled={busy || uncertain || !password || reason.trim().length < 10} onPress={submit} /><AppButton label={uncertain ? 'Return and refresh' : 'Cancel'} secondary disabled={busy} onPress={() => { setMode(''); setPassword(''); setError(''); setUncertain(false); if (uncertain) load(); }} /></View>}
  </ScrollView></HeaderKeyboardAvoidingView>;
}
const styles = StyleSheet.create({ content: { padding: 24, gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center', backgroundColor: '#f6f8f7' }, title: { color: '#172b2b', fontSize: 28, fontWeight: '700' }, heading: { color: '#172b2b', fontWeight: '700', fontSize: 19 }, card: { backgroundColor: '#fff', padding: 20, borderRadius: 18, gap: 12 }, row: { gap: 4 }, label: { color: '#5a6e6b', fontSize: 14 }, value: { color: '#172b2b', fontSize: 16 }, help: { color: '#5a6e6b', lineHeight: 22 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, toggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73' } });
