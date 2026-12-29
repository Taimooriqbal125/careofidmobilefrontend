import { Redirect, Stack, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AdminSessionStatus } from '@/components/AdminSessionStatus';

function adminScreenLayout({ route, children }) {
  // These screens already handle the top inset around their CareOfID header.
  if (route.name === '(tabs)' || route.name === 'coids/[id]') return children;
  return <SafeAreaView edges={['top']} style={{ flex: 1 }}>{children}</SafeAreaView>;
}

export default function AdminLayout() {
  const { authenticated, status } = useSelector((state) => state.adminSession);
  if (status === 'restoring' || status === 'error') {
    return <AdminSessionStatus status={status} onSignIn={() => router.replace('/admin-login')} />;
  }
  if (!authenticated) return <Redirect href="/admin-login" />;
  return <Stack screenOptions={{ headerShown: false }} screenLayout={adminScreenLayout} />;
}
