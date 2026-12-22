import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppButton } from '@/components/AppButton';
import { restoreAdminSession } from '@/services/auth/admin-session';

export function AdminSessionStatus({ status, onSignIn }) {
  return (
    <View style={styles.container}>
      {status === 'restoring' ? (
        <>
          <ActivityIndicator size="large" color="#146c73" />
          <Text style={styles.text}>Checking your admin session...</Text>
        </>
      ) : (
        <>
          <Text accessibilityRole="alert" style={styles.text}>Could not restore the admin session. Check your connection and try again.</Text>
          <AppButton label="Try again" onPress={restoreAdminSession} />
          {onSignIn && <AppButton label="Sign in again" secondary onPress={onSignIn || (() => router.replace('/admin-login'))} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 24, backgroundColor: '#f6f8f7' },
  text: { color: '#5a6e6b', textAlign: 'center', lineHeight: 22 },
});
