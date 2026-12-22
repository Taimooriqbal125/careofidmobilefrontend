import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { getCustomerProfile, updateCustomerProfile } from '@/services/api/customer-profile';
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
    if (!Object.keys(changes).length) { cancel(); return; }
    inFlight.current = true;
    setPhase('saving');
    setError('');
    const generation = getCustomerGeneration();
    try {
      await updateCustomerProfile(changes);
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

  async function retryReload() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError('');
    try { await reloadSaved(getCustomerGeneration()); } finally { inFlight.current = false; }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Edit profile</Text>
          {loading ? <ActivityIndicator accessibilityLabel="Loading profile" color="#146c73" size="large" /> : !draft ? (
            <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><AppButton label="Try again" onPress={() => { setLoading(true); setError(''); readInitial(); }} /><AppButton label="Cancel" secondary onPress={cancel} /></>
          ) : phase === 'reloadFailed' || phase === 'reloading' ? (
            <><Text accessibilityRole="alert" style={styles.error}>{error || 'Loading your saved profile...'}</Text><AppButton label={phase === 'reloading' ? 'Loading...' : 'Retry loading profile'} onPress={retryReload} disabled={phase === 'reloading'} /></>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>First name</Text>
              <TextInput accessibilityLabel="First name" value={draft.firstName} onChangeText={(value) => change('firstName', value)} editable={phase === 'editing'} style={styles.input} />
              <Text style={styles.label}>Last name</Text>
              <TextInput accessibilityLabel="Last name" value={draft.lastName} onChangeText={(value) => change('lastName', value)} editable={phase === 'editing'} style={styles.input} />
              <Text style={styles.label}>Phone (international format)</Text>
              <TextInput accessibilityLabel="Phone" value={draft.phone} onChangeText={(value) => change('phone', value)} editable={phase === 'editing'} keyboardType="phone-pad" style={styles.input} />
              <View style={styles.setting}><Text style={styles.label}>Make phone public</Text><Switch accessibilityLabel="Make phone public" value={draft.isPhonePublic === true} onValueChange={(value) => change('isPhonePublic', value)} disabled={phase !== 'editing' || draft.isPhonePublic === null} /></View>
              <View style={styles.setting}><Text style={styles.label}>Make profile image public</Text><Switch accessibilityLabel="Make profile image public" value={draft.isProfileImagePublic === true} onValueChange={(value) => change('isProfileImagePublic', value)} disabled={phase !== 'editing' || draft.isProfileImagePublic === null || (!draft.hasProfileImage && !draft.isProfileImagePublic)} /></View>
              {!draft.hasProfileImage && <Text style={styles.hint}>A profile image is required before it can be made public.</Text>}
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <AppButton label={phase === 'saving' ? 'Saving...' : 'Save'} onPress={save} disabled={phase !== 'editing'} />
              <AppButton label="Cancel" secondary onPress={cancel} disabled={phase !== 'editing'} />
            </View>
          )}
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
  setting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  hint: { color: '#5a6e6b', lineHeight: 20 },
  error: { color: '#a22', lineHeight: 22 },
});
