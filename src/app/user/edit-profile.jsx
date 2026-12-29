import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import * as ImagePicker from 'expo-image-picker';
import { ExternalLink } from '@/components/external-link';
import { prepareProfileImage } from '@/services/profile/profile-image';
import { getCustomerProfile, updateCustomerProfile, uploadCustomerProfileImage } from '@/services/api/customer-profile';
import { getCustomerGeneration } from '@/services/auth/customer-session';
import { clearProfileSeed, getProfileSeed, setSavedProfile } from '@/services/profile/profile-transfer';

function toDraft(profile) {
  return {
    firstName: profile.firstName ?? '', lastName: profile.lastName ?? '', phone: profile.phone ?? '',
    isPhonePublic: typeof profile.isPhonePublic === 'boolean' ? profile.isPhonePublic : null,
    isProfileImagePublic: typeof profile.isProfileImagePublic === 'boolean' ? profile.isProfileImagePublic : null,
    hasProfileImage: profile.hasProfileImage === true,
  };
}

export default function EditProfileScreen() {
  const [initial] = useState(getProfileSeed);
  const [original, setOriginal] = useState(() => initial ? toDraft(initial) : null);
  const [draft, setDraft] = useState(() => initial ? toDraft(initial) : null);
  const [loading, setLoading] = useState(!initial);
  const [phase, setPhase] = useState('editing');
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const active = useRef(false);
  const inFlight = useRef(false);
  const sequence = useRef(0);

  const readInitial = useCallback(async () => {
    const id = ++sequence.current;
    const generation = getCustomerGeneration();
    try {
      const profile = await getCustomerProfile();
      if (!active.current || id !== sequence.current || generation !== getCustomerGeneration()) return;
      const next = toDraft(profile);
      setOriginal(next);
      setDraft(next);
      setError('');
    } catch {
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setError('Could not load your profile. Please try again.');
    } finally {
      if (active.current && id === sequence.current && generation === getCustomerGeneration()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    active.current = true;
    clearProfileSeed();
    if (!initial) Promise.resolve().then(() => { if (current) readInitial(); });
    return () => { current = false; active.current = false; sequence.current += 1; clearProfileSeed(); };
  }, [initial, readInitial]);

  function change(key, value) { setDraft((current) => ({ ...current, [key]: value })); setError(''); }
  async function chooseImage() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, preferredAssetRepresentationMode: 'compatible' });
    if (result.canceled || !result.assets?.[0]) return;
    try { setSelectedImage(await prepareProfileImage(result.assets[0])); setRemoveImage(false); setError(''); } catch (failure) { setError(failure.message || 'Could not prepare the selected image.'); }
  }
  function cancel() {
    clearProfileSeed();
    if (router.canGoBack()) router.back(); else router.replace('/user/profile');
  }

  async function reloadSaved(generation) {
    setPhase('reloading');
    try {
      const profile = await getCustomerProfile();
      if (!active.current || generation !== getCustomerGeneration()) return;
      setSavedProfile(profile);
      router.replace('/user/profile');
    } catch {
      if (active.current && generation === getCustomerGeneration()) {
        setPhase('reloadFailed');
        setError('Your changes were saved, but the updated profile could not be loaded. Try again.');
      }
    }
  }

  async function save() {
    if (inFlight.current || !draft || !original || phase !== 'editing') return;
    if (!draft.firstName.trim()) { setError('First name is required.'); return; }
    const changes = {};
    for (const key of ['firstName', 'lastName', 'phone', 'isPhonePublic', 'isProfileImagePublic']) {
      if (draft[key] !== original[key]) changes[key] = draft[key];
    }
    if (!Object.keys(changes).length && !selectedImage && !removeImage) { cancel(); return; }
    inFlight.current = true;
    setPhase('saving');
    setError('');
    const generation = getCustomerGeneration();
    try {
      if (removeImage && original.hasProfileImage) changes.removeImage = true;
      if (removeImage) changes.isProfileImagePublic = false;
      if (Object.keys(changes).length) await updateCustomerProfile(changes);
      if (selectedImage) await uploadCustomerProfileImage(selectedImage);
      if (!active.current || generation !== getCustomerGeneration()) return;
      await reloadSaved(generation);
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      const detail = failure.response?.data?.error;
      setError(failure.response?.status === 422 && detail?.code === 'profile_update_failed' && typeof detail.message === 'string'
        ? detail.message : 'Could not save your changes. Please try again.');
      setPhase('editing');
    } finally {
      inFlight.current = false;
    }
  }


  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}><Text style={styles.brand}>CareOfID</Text></View>
          {loading ? <ActivityIndicator accessibilityLabel="Loading profile" color="#0866D9" size="large" /> : !draft ? (
            <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable onPress={readInitial}><Text style={styles.link}>Try again</Text></Pressable></View>
          ) : (
            <View style={styles.card}>
              <Pressable accessibilityRole="link" onPress={() => router.replace('/user/dashboard')}><Text style={styles.link}>Back to dashboard</Text></Pressable>
              <Text style={styles.title}>Update profile</Text>
              <Text style={styles.description}>Your picture and phone remain private unless you explicitly make them public.</Text>
              <View style={styles.form}>
                <Text style={styles.label}>First or display name</Text>
                <TextInput accessibilityLabel="First or display name" placeholder="First or display name" value={draft.firstName} onChangeText={(value) => change('firstName', value)} editable={phase === 'editing'} style={styles.input} />
                <Text style={styles.label}>Last name or suffix <Text style={styles.optional}>(optional)</Text></Text>
                <TextInput accessibilityLabel="Last name or suffix" placeholder="Last name or suffix" value={draft.lastName} onChangeText={(value) => change('lastName', value)} editable={phase === 'editing'} style={styles.input} />
                <Text style={styles.label}>Profile picture <Text style={styles.optional}>(optional)</Text></Text>
                <Pressable accessibilityRole="button" onPress={chooseImage} disabled={phase !== 'editing'} style={styles.filePicker}><Text style={styles.fileButton}>Choose File</Text><Text style={styles.fileName}>{selectedImage ? 'Image selected' : 'No file chosen'}</Text></Pressable>
                <Text style={styles.hint}>JPEG, PNG, or WebP; 2 MB maximum; 64{String.fromCharCode(215)}64 to 4096{String.fromCharCode(215)}4096 pixels.</Text>
                {draft.hasProfileImage && <Text style={styles.hint}>A profile picture is currently stored.</Text>}
                {draft.hasProfileImage && <View style={styles.checkRow}><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: removeImage, disabled: phase !== 'editing' }} accessibilityLabel="Remove current picture" onPress={() => setRemoveImage((value) => !value)} disabled={phase !== 'editing'} style={[styles.checkbox, removeImage && styles.checkboxChecked]}>{removeImage && <Text style={styles.checkmark}>{"\u2713"}</Text>}</Pressable><Text style={styles.checkLabel}>Remove current picture</Text></View>}
                <View style={styles.checkRow}><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.isProfileImagePublic === true && !removeImage, disabled: phase !== 'editing' || draft.isProfileImagePublic === null || (!draft.hasProfileImage && !selectedImage) }} accessibilityLabel="Show my profile picture on my public COID Profile" onPress={() => change('isProfileImagePublic', !(draft.isProfileImagePublic === true && !removeImage))} disabled={phase !== 'editing' || draft.isProfileImagePublic === null || (!draft.hasProfileImage && !selectedImage)} style={[styles.checkbox, draft.isProfileImagePublic === true && !removeImage && styles.checkboxChecked]}>{draft.isProfileImagePublic === true && !removeImage && <Text style={styles.checkmark}>{"\u2713"}</Text>}</Pressable><Text style={styles.checkLabel}>Show my profile picture on my public COID Profile</Text></View>
                <Text style={styles.label}>Phone number <Text style={styles.optional}>(optional)</Text></Text>
                <TextInput accessibilityLabel="Phone number" placeholder="+12125550123" placeholderTextColor="#64748b" value={draft.phone} onChangeText={(value) => change('phone', value)} editable={phase === 'editing'} keyboardType="phone-pad" style={styles.input} />
                <Text style={styles.hint}>Use international E.164 format beginning with + and country code, without spaces.</Text>
                <View style={styles.checkRow}><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.isPhonePublic === true, disabled: phase !== 'editing' || draft.isPhonePublic === null }} accessibilityLabel="Show my phone number on my public COID Profile" onPress={() => change('isPhonePublic', draft.isPhonePublic !== true)} disabled={phase !== 'editing' || draft.isPhonePublic === null} style={[styles.checkbox, draft.isPhonePublic === true && styles.checkboxChecked]}>{draft.isPhonePublic === true && <Text style={styles.checkmark}>{"\u2713"}</Text>}</Pressable><Text style={styles.checkLabel}>Show my phone number on my public COID Profile</Text></View>
                {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                <Pressable accessibilityRole="button" onPress={save} disabled={phase !== 'editing'} style={[styles.saveButton, phase !== 'editing' && styles.disabled]}><Text style={styles.saveText}>{phase === 'saving' ? 'Saving...' : 'Save profile'}</Text></Pressable>
              </View>
            </View>
          )}
          <View style={styles.footer}>
            <View style={styles.footerRow}>{[['About','https://careofid.com/about'],['Contact','https://careofid.com/contact'],['Terms','https://careofid.com/terms'],['Privacy','https://careofid.com/privacy'],['Account deletion','https://careofid.com/account-deletion']].map(([label,href])=><ExternalLink key={label} href={href} style={styles.footerLink}>{label}</ExternalLink>)}</View>
            <View style={styles.footerRow}>{[['COID Policy','https://careofid.com/coid-policy'],['Report infringement','https://careofid.com/report-infringement'],['Administrator','https://careofid.com/admin']].map(([label,href])=><ExternalLink key={label} href={href} style={styles.footerLink}>{label}</ExternalLink>)}</View>
            <Text style={styles.copyright}>{String.fromCharCode(169)} 2026 CareOfID{String.fromCharCode(8482)}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { flexGrow: 1, paddingBottom: 20 },
  header: { height: 35, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D0D2D4', justifyContent: 'center', paddingHorizontal: 9, marginBottom: 8 },
  brand: { color: '#142334', fontSize: 15, fontWeight: '800', includeFontPadding: false },
  card: { marginHorizontal: 4, padding: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D1D8', borderRadius: 12, shadowColor: '#64748b', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 7, includeFontPadding: false },
  description: { color: '#142334', fontSize: 13, lineHeight: 19, marginBottom: 12 },
  form: { gap: 7 },
  label: { color: '#142334', fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 1 },
  optional: { color: '#64748b', fontSize: 12, fontWeight: '400' },
  input: { height: 44, borderWidth: 1, borderColor: '#8395aa', borderRadius: 8, paddingHorizontal: 9, color: '#142334', backgroundColor: '#fff', fontSize: 13 },
  filePicker: { height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 5, borderWidth: 1, borderColor: '#8395aa', borderRadius: 8, backgroundColor: '#fff' },
  fileButton: { borderWidth: 1, borderColor: '#767676', color: '#111', backgroundColor: '#efefef', paddingHorizontal: 7, paddingVertical: 3, fontSize: 13 },
  fileName: { color: '#142334', fontSize: 13 },
  hint: { color: '#52647a', fontSize: 12, lineHeight: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 22, gap: 5 },
  checkbox: { width: 14, height: 14, borderWidth: 1, borderColor: '#8793a1', borderRadius: 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#0866D9', borderColor: '#0866D9' },
  checkmark: { color: '#fff', fontSize: 11, lineHeight: 13, fontWeight: '700' },
  checkLabel: { flex: 1, color: '#142334', fontSize: 13, lineHeight: 18 },
  saveButton: { width: 102, height: 44, backgroundColor: '#0866D9', borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  disabled: { opacity: 0.65 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  error: { color: '#a12626', fontSize: 13, lineHeight: 19 },
  footer: { alignItems: 'center', marginTop: 24, paddingHorizontal: 8, gap: 7 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 15, rowGap: 5 },
  footerLink: { color: '#005A9C', fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
  copyright: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
