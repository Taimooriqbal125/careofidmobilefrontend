import { Redirect, Stack } from 'expo-router';
import { useSelector } from 'react-redux';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';

export default function CustomerLayout() {
  const session = useSelector((state) => state.customerSession);
  if (session.status === 'restoring' || session.status === 'error') return <CustomerSessionStatus status={session.status} />;
  if (!session.authenticated) return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="support/index" options={{ headerShown: true, title: 'My tickets' }} />
    <Stack.Screen name="support/new" options={{ headerShown: true, title: 'New support ticket' }} />
    <Stack.Screen name="change-email" options={{ headerShown: true, title: 'Change email' }} />
    <Stack.Screen name="delete-account" options={{ headerShown: true, title: 'Delete account' }} />
    <Stack.Screen name="subscription" options={{ headerShown: true, title: 'My Subscription' }} />
  </Stack>;
}
