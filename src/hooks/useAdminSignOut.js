import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { signOutAdmin } from '@/services/auth/admin-session';

export function useAdminSignOut() {
  const [signingOut, setSigningOut] = useState(false);
  const signOutLock = useRef(false);

  async function signOut() {
    if (signOutLock.current) return;
    signOutLock.current = true;
    setSigningOut(true);
    try {
      await signOutAdmin();
      router.replace('/role-select');
    } catch (error) {
      Alert.alert('Admin sign out', error.message || 'Could not sign out.');
      if (error.localSignOutCompleted) router.replace('/role-select');
    } finally {
      signOutLock.current = false;
      setSigningOut(false);
    }
  }

  return { signingOut, signOut };
}
