import { Stack } from 'expo-router';
import { Provider } from 'react-redux';
import { useEffect } from 'react';

import { store } from '@/store';
import { restoreCustomerSession } from '@/services/auth/customer-session';
import { restoreAdminSession } from '@/services/auth/admin-session';

function AppNavigator() {
  useEffect(() => {
    restoreCustomerSession();
    restoreAdminSession();
  }, []);
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <AppNavigator />
    </Provider>
  );
}
