import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { router, useFocusEffect } from 'expo-router';

import { AppButton } from '@/components/AppButton';
import { CustomerProfileImage } from '@/components/CustomerProfileImage';
import { getCustomerProfile } from '@/services/api/customer-profile';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';
import { clearProfileTransfer, setProfileSeed, setSavedProfile, takeSavedProfile } from '@/services/profile/profile-transfer';

function displayText(value) {
  return typeof value === 'string' && value.trim() ? value : 'Not provided';
}

function ProfileRow({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const authenticated = useSelector((state) => state.customerSession.authenticated);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageRefreshKey, setImageRefreshKey] = useState(0);
  const mounted = useRef(false);
  const requestId = useRef(0);
  const hasSavedProfile = useRef(false);

  const requestProfile = useCallback(async () => {
    if (!authenticated) return;
    const id = ++requestId.current;
    const session = getCustomerGeneration();
    try {
      const result = await getCustomerProfile();
      if (mounted.current && id === requestId.current && session === getCustomerGeneration()) setProfile(result);
    } catch {
      if (mounted.current && id === requestId.current && session === getCustomerGeneration()) setError('Could not load your profile. Please try again.');
    } finally {
      if (mounted.current && id === requestId.current && session === getCustomerGeneration()) setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    Promise.resolve().then(() => { if (active && !hasSavedProfile.current) requestProfile(); });
    return () => { active = false; mounted.current = false; requestId.current += 1; };
  }, [requestProfile]);

  useFocusEffect(useCallback(() => {
    const saved = takeSavedProfile();
    if (saved) {
      hasSavedProfile.current = true;
      requestId.current += 1;
      setProfile(saved);
      setImageRefreshKey((current) => current + 1);
      setError('');
      setLoading(false);
    }
  }, []));

  function updateProfile(nextProfile) {
    setProfile(nextProfile);
    setSavedProfile(nextProfile);
    hasSavedProfile.current = true;
  }

  function load() {
    setLoading(true);
    setError('');
    setImageRefreshKey((current) => current + 1);
    requestProfile();
  }

  function signOut() {
    requestId.current += 1;
    setProfile(null);
    clearProfileTransfer();
    signOutCustomer().catch(() => {});
  }

  function edit() {
    setProfileSeed(profile);
    router.push('/user/edit-profile');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>CAREOFID</Text>
        <Text style={styles.title}>Your profile</Text>
        <Text style={styles.description}>Your account details.</Text>
        {loading && !profile ? <ActivityIndicator accessibilityLabel="Loading profile" color="#146c73" size="large" /> : null}
        {profile && (
          <CustomerProfileImage
            profile={profile}
            onProfileChange={updateProfile}
            refreshKey={imageRefreshKey}
          />
        )}
        {profile && (
          <View style={styles.card}>
            <ProfileRow label="First name" value={displayText(profile.firstName)} />
            <ProfileRow label="Last name" value={displayText(profile.lastName)} />
            <ProfileRow label="Email address" value={displayText(profile.email)} />
            <ProfileRow label="Phone" value={displayText(profile.phone)} />
            <ProfileRow label="Phone visibility" value={typeof profile.isPhonePublic === 'boolean' ? (profile.isPhonePublic ? 'Public' : 'Private') : 'Not available'} />
          </View>
        )}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {profile && <AppButton label="Edit profile" onPress={edit} disabled={loading} />}
        <AppButton label="Change email" secondary onPress={() => router.push('/user/change-email')} />
        <AppButton label="Change password" secondary onPress={() => router.push('/user/change-password')} />
        <AppButton label="Support - My tickets" secondary onPress={() => router.push('/user/support')} />
        <AppButton label="My Subscription" secondary onPress={() => router.push('/user/subscription')} />
        {error ? <AppButton label="Try again" onPress={load} disabled={loading} /> : profile ? <AppButton label={loading ? 'Refreshing...' : 'Refresh profile'} onPress={load} disabled={loading} /> : null}
        <AppButton label="Sign out" secondary onPress={signOut} />
        <AppButton label="Delete account" secondary onPress={() => router.push('/user/delete-account')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 32, fontWeight: '700', marginTop: 8 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 22, marginVertical: 12 },
  row: { paddingVertical: 10, gap: 4 },
  label: { color: '#5a6e6b', fontSize: 14 },
  value: { color: '#172b2b', fontSize: 16, lineHeight: 22 },
  error: { color: '#a22', lineHeight: 22 },
});
