import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { AppButton } from '@/components/AppButton';
import { PasswordInput } from '@/components/PasswordInput';
import { deleteAdminCoidImage, getAdminCoidImage, uploadAdminCoidImage } from '@/services/api/admin-coid-image';
import { prepareProfileImage } from '@/services/profile/profile-image';
import { getAdminGeneration } from '@/services/auth/admin-session';

export function AdminCoidImage({ coid, canEdit, onUpdated, onRefresh }) {
  const [uri, setUri] = useState(null); const [selected, setSelected] = useState(null); const [mode, setMode] = useState(''); const [reason, setReason] = useState(''); const [password, setPassword] = useState(''); const [loading, setLoading] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [uncertain, setUncertain] = useState(false); const active = useRef(false); const sequence = useRef(0); const lock = useRef(false);
  const load = useCallback(async () => {
    const seq = ++sequence.current; const generation = getAdminGeneration(); setUri(null);
    if (!coid.hasProfileImage) { setLoading(false); return; }
    setLoading(true);
    try { const image = await getAdminCoidImage(coid.id); if (active.current && seq === sequence.current && generation === getAdminGeneration()) setUri(image); }
    catch { if (active.current && seq === sequence.current && generation === getAdminGeneration()) setError('Could not load the profile image. It may no longer be available.'); }
    finally { if (active.current && seq === sequence.current && generation === getAdminGeneration()) setLoading(false); }
  }, [coid.id, coid.hasProfileImage]);
  useEffect(() => { let current = true; active.current = true; Promise.resolve().then(() => { if (current) load(); }); return () => { current = false; active.current = false; sequence.current += 1; }; }, [load]);
  async function choose() {
    if (lock.current || busy) return; lock.current = true; setBusy(true); setError(''); setNotice(''); const generation = getAdminGeneration();
    try {
      if (Platform.OS !== 'web') { const permission = await ImagePicker.requestMediaLibraryPermissionsAsync(); if (!permission.granted) { if (active.current && generation === getAdminGeneration()) setError('Photo library access is required to select an image.'); return; } }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, preferredAssetRepresentationMode: 'compatible' });
      if (result.canceled || !result.assets?.length) return;
      const image = await prepareProfileImage(result.assets[0]);
      if (active.current && generation === getAdminGeneration()) { setSelected(image); setReason(''); setPassword(''); setMode('upload'); }
    } catch (failure) { if (active.current && generation === getAdminGeneration()) setError(failure.message || 'Could not prepare the selected image.'); }
    finally { lock.current = false; if (active.current && generation === getAdminGeneration()) setBusy(false); }
  }
  async function submit() {
    if (lock.current || uncertain || busy) return;
    if (reason.trim().length < 10 || reason.trim().length > 1000 || !password || (mode === 'upload' && !selected)) { setError('Enter a reason of 10–1,000 characters and your administrator password.'); return; }
    lock.current = true; setBusy(true); setError(''); const generation = getAdminGeneration();
    try {
      const updated = mode === 'upload' ? await uploadAdminCoidImage(coid.id, selected, reason.trim(), password) : await deleteAdminCoidImage(coid.id, reason.trim(), password);
      if (!active.current || generation !== getAdminGeneration()) return;
      const uploaded = mode === 'upload'; setPassword(''); setSelected(null); setMode(''); setUri(null); onUpdated(updated); setNotice(uploaded ? 'Image uploaded.' : 'Image removed.');
      if (uploaded && coid.hasProfileImage === updated.hasProfileImage) await load();
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return; setPassword('');
      if (!failure.response || failure.response.status >= 500) { setUncertain(true); setSelected(null); setError('The result could not be confirmed. Refresh the COID and image before deciding whether to try again.'); }
      else setError(failure.response?.data?.error?.message || 'Image update could not be completed.');
    } finally { lock.current = false; if (active.current && generation === getAdminGeneration()) setBusy(false); }
  }
  return <View style={styles.card}><Text style={styles.heading}>Profile image</Text><Text style={styles.help}>Administrators can view this image even when it is private.</Text>{loading && <ActivityIndicator color="#146c73" accessibilityLabel="Loading profile image" />}{uri && <Image source={{ uri }} style={styles.image} contentFit="cover" cachePolicy="none" accessibilityLabel="COID profile image" />}{!loading && !uri && <Text style={styles.help}>{coid.hasProfileImage ? 'Image unavailable.' : 'No profile image.'}</Text>}{!!notice && <Text style={styles.notice}>{notice}</Text>}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!mode && canEdit && <><AppButton label={busy ? 'Preparing image...' : coid.hasProfileImage ? 'Replace image' : 'Upload image'} secondary disabled={busy} onPress={choose} />{coid.hasProfileImage && <AppButton label="Remove image" secondary disabled={busy} onPress={() => { setError(''); setNotice(''); setReason(''); setPassword(''); setMode('remove'); }} />}</>}
    {!!mode && <><Text style={styles.help}>{mode === 'remove' ? 'The image will be removed and its public visibility turned off.' : 'The selected image will replace the current image.'}</Text>{mode === 'upload' && selected && <Image source={{ uri: selected.uri }} style={styles.image} contentFit="cover" cachePolicy="none" accessibilityLabel="Selected image preview" />}<Text style={styles.label}>Administrative reason (10–1,000 characters)</Text><TextInput accessibilityLabel="Image change reason" value={reason} onChangeText={setReason} placeholder="Explain the reason for this change" placeholderTextColor="#5a6e6b" multiline maxLength={1000} editable={!busy && !uncertain} style={styles.input} /><Text style={styles.label}>Administrator password</Text><PasswordInput accessibilityLabel="Administrator password" value={password} onChangeText={setPassword} placeholder="Enter your administrator password" placeholderTextColor="#5a6e6b" autoCapitalize="none" autoCorrect={false} editable={!busy && !uncertain} style={styles.input} /><AppButton label={busy ? 'Saving...' : mode === 'upload' ? 'Confirm upload' : 'Confirm removal'} onPress={submit} disabled={busy || uncertain} /><AppButton label={uncertain ? 'Refresh COID and image' : 'Cancel'} secondary disabled={busy} onPress={() => { setPassword(''); setSelected(null); setMode(''); setError(''); if (uncertain) { setUncertain(false); onRefresh(); load(); } }} /></>}
  </View>;
}
const styles = StyleSheet.create({ card: { backgroundColor: '#fff', padding: 20, borderRadius: 18, gap: 12 }, heading: { color: '#172b2b', fontWeight: '700', fontSize: 18 }, help: { color: '#5a6e6b', lineHeight: 22 }, label: { color: '#5a6e6b' }, input: { borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 14, color: '#172b2b' }, image: { width: 120, height: 120, borderRadius: 12, backgroundColor: '#e6efed' }, notice: { color: '#146c73' }, error: { color: '#a22', lineHeight: 22 } });
