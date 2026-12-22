import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { onboardingStorage } from '@/services/storage/onboarding-storage';
import { setOnboardingCompleted } from '@/store/slices/onboarding-slice';

export default function OnboardingScreen() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const dispatch = useDispatch();
  async function complete() {
    setSaving(true); setError(false);
    try {
      await onboardingStorage.setCompleted(true);
      dispatch(setOnboardingCompleted(true));
      router.replace('/role-select');
    } catch { setError(true); } finally { setSaving(false); }
  }
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <View style={styles.badge}><Text style={styles.badgeText}>C</Text></View>
        <Text style={styles.eyebrow}>WELCOME TO CAREOFID</Text>
        <Text style={styles.title}>Care, all in one place.</Text>
        <Text style={styles.description}>Get started with a simple space built for your care journey. Explore the user and admin demos next.</Text>
        <View style={styles.bottom}>
          {error && <Text accessibilityRole="alert" style={styles.error}>Could not save your preference. Please try again.</Text>}
          <AppButton label={saving ? 'Saving...' : 'Get started'} disabled={saving} onPress={complete} />
        </View>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flex: 1, padding: 24, width: '100%', maxWidth: 650, alignSelf: 'center', justifyContent: 'center' },
  badge: { width: 68, height: 68, borderRadius: 22, backgroundColor: '#146c73', justifyContent: 'center', alignItems: 'center', marginBottom: 32 },
  badgeText: { color: '#fff', fontSize: 34, fontWeight: '700' },
  eyebrow: { color: '#146c73', fontSize: 12, letterSpacing: 1.2, fontWeight: '700', marginBottom: 12 },
  title: { color: '#172b2b', fontSize: 38, lineHeight: 46, fontWeight: '700' },
  description: { color: '#5a6e6b', fontSize: 17, lineHeight: 26, marginTop: 16 },
  bottom: { marginTop: 36, gap: 12 }, error: { color: '#a22' },
});
