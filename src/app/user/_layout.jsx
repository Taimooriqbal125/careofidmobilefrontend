import { Redirect, Stack } from 'expo-router';
import { useSelector } from 'react-redux';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';

export default function CustomerLayout() {
  const session = useSelector((state) => state.customerSession);
  if (session.status === 'restoring' || session.status === 'error') return <CustomerSessionStatus status={session.status} />;
  if (!session.authenticated) return <Redirect href={session.passwordChanged ? '/password-changed' : '/login'} />;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="dashboard" />
    <Stack.Screen name="create-coid" />
    <Stack.Screen name="claim-coid" />
    <Stack.Screen name="destinations" />
    <Stack.Screen name="activity" />
    <Stack.Screen name="profile" />
    <Stack.Screen name="coid-change-request" />
    <Stack.Screen name="public-profile" />
    <Stack.Screen name="edit-profile" />
    <Stack.Screen name="change-email" />
    <Stack.Screen name="change-password" />
    <Stack.Screen name="delete-account" />
    <Stack.Screen name="subscription" />
    <Stack.Screen name="support/index" />
    <Stack.Screen name="support/new" />
  </Stack>;
}
