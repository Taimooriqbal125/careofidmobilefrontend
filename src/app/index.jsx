import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { onboardingStorage } from '@/services/storage/onboarding-storage';
import { setOnboardingCompleted } from '@/store/slices/onboarding-slice';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';
import { AdminSessionStatus } from '@/components/AdminSessionStatus';

export default function Index() {
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const completed = useSelector((state) => state.onboarding.completed);
  const session = useSelector((state) => state.customerSession);
  const adminSession = useSelector((state) => state.adminSession);
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;
    onboardingStorage.isCompleted().then((value) => {
      if (active) { dispatch(setOnboardingCompleted(value)); setStatus('ready'); }
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt, dispatch]);

  if (status === 'loading') return <View style={styles.center}><ActivityIndicator size="large" color="#146c73" /></View>;
  if (status === 'error') return <View style={styles.center}><Text>Could not load your preferences.</Text><AppButton label="Try again" onPress={() => { setStatus('loading'); setAttempt((n) => n + 1); }} /></View>;
  if (!completed) return <Redirect href="/onboarding" />;
  if (adminSession.status === 'restoring' || adminSession.status === 'error') return <AdminSessionStatus status={adminSession.status} onSignIn={() => router.replace('/admin-login')} />;
  if (adminSession.authenticated) return <Redirect href="/admin" />;
  if (session.status === 'restoring' || session.status === 'error') return <CustomerSessionStatus status={session.status} />;
  return <Redirect href={session.authenticated ? '/user' : '/role-select'} />;
}
const styles = { center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, backgroundColor: '#f6f8f7' } };
