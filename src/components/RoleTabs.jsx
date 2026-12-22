import { Redirect, router, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSelector } from 'react-redux';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';
import { AdminSessionStatus } from '@/components/AdminSessionStatus';

export function RoleTabs({ role, tabs }) {
  const customerSession = useSelector((state) => state.customerSession);
  const adminSession = useSelector((state) => state.adminSession);
  if (role === 'user' && (customerSession.status === 'restoring' || customerSession.status === 'error')) return <CustomerSessionStatus status={customerSession.status} />;
  if (role === 'user' && !customerSession.authenticated) return <Redirect href="/login" />;
  if (role === 'admin' && (adminSession.status === 'restoring' || adminSession.status === 'error')) {
    return <AdminSessionStatus status={adminSession.status} onSignIn={() => router.replace('/admin-login')} />;
  }
  if (role === 'admin' && !adminSession.authenticated) return <Redirect href="/admin-login" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#146c73', tabBarInactiveTintColor: '#81918e', tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#e5eeeb' } }}>
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>{icon}</Text> }} />
      ))}
    </Tabs>
  );
}
