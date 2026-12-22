import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { restoreCustomerSession } from '@/services/auth/customer-session';

export function CustomerSessionStatus({ status }) {
  return (
    <View style={styles.container}>
      {status === 'restoring' ? <ActivityIndicator size="large" color="#146c73" /> : (
        <>
          <Text style={styles.text}>Could not restore or clear your session. Check your connection and try again.</Text>
          <AppButton label="Try again" onPress={restoreCustomerSession} />
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 24, backgroundColor: '#f6f8f7' },
  text: { color: '#5a6e6b', textAlign: 'center', lineHeight: 22 },
});
