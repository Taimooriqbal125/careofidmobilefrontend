import { Redirect, Stack, router } from 'expo-router';
import { useSelector } from 'react-redux';

import { AdminSessionStatus } from '@/components/AdminSessionStatus';

export default function AdminLayout() {
  const { authenticated, status } = useSelector((state) => state.adminSession);
  if (status === 'restoring' || status === 'error') {
    return <AdminSessionStatus status={status} onSignIn={() => router.replace('/admin-login')} />;
  }
  if (!authenticated) return <Redirect href="/admin-login" />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="coid-change-requests/index" options={{ headerShown: true, title: 'Pending COID changes' }} />
      <Stack.Screen name="coid-change-requests/[id]" options={{ headerShown: true, title: 'Request details' }} />
      <Stack.Screen name="claims/index" options={{ headerShown: true, title: 'Ownership claims' }} />
      <Stack.Screen name="claims/[id]" options={{ headerShown: true, title: 'Claim details' }} />
      <Stack.Screen name="contact-tickets/index" options={{ headerShown: true, title: 'Support tickets' }} />
      <Stack.Screen name="contact-tickets/[id]" options={{ headerShown: true, title: 'Ticket details' }} />
      <Stack.Screen name="providers/index" options={{ headerShown: true, title: 'Providers' }} />
      <Stack.Screen name="providers/new" options={{ headerShown: true, title: 'Add provider' }} />
      <Stack.Screen name="providers/[id]" options={{ headerShown: true, title: 'Provider details' }} />
      <Stack.Screen name="providers/edit/[id]" options={{ headerShown: true, title: 'Edit provider' }} />
      <Stack.Screen name="subscriptions" options={{ headerShown: true, title: 'Subscriptions' }} />
      <Stack.Screen name="coids/[id]" options={{ headerShown: true, title: 'COID details' }} />
      <Stack.Screen name="coids/new" options={{ headerShown: true, title: 'Create placeholder' }} />
      <Stack.Screen name="coids/destinations/[id]" options={{ headerShown: true, title: 'Edit destinations' }} />
      <Stack.Screen name="customers/index" options={{ headerShown: true, title: 'Customer accounts' }} />
      <Stack.Screen name="customers/[id]" options={{ headerShown: true, title: 'Customer details' }} />
      <Stack.Screen name="staff/index" options={{ headerShown: true, title: 'Administrators' }} />
      <Stack.Screen name="staff/new" options={{ headerShown: true, title: 'Create administrator' }} />
      <Stack.Screen name="staff/[id]" options={{ headerShown: true, title: 'Administrator details' }} />
    </Stack>
  );
}
