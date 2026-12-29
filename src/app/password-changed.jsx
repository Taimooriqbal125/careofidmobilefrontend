import { Redirect, router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { AppLayout, Card } from '@/components/AppLayout';
import { CustomerSessionStatus } from '@/components/CustomerSessionStatus';

export default function PasswordChangedScreen() {
  const session = useSelector(state => state.customerSession);
  if (!session.passwordChanged) return <Redirect href="/login" />;
  if (session.status === 'restoring' || session.status === 'error') {
    return <CustomerSessionStatus status={session.status} />;
  }
  if (session.authenticated) return <Redirect href="/user/dashboard" />;

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Text style={styles.title}>Password changed</Text>
        <Text accessibilityLiveRegion="polite" style={styles.success}>Your password has been changed. Your email address was not changed. All sessions were signed out.</Text>
        <Text style={styles.description}>A security notification was sent to your email address.</Text>
        <Text accessibilityRole="link" style={styles.link} onPress={() => router.replace('/login')}>Sign in with the new password</Text>
      </Card>
    </AppLayout>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 2, marginTop: 8, paddingBottom: 20 },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700' },
  success: { backgroundColor: '#EDFEF4', borderLeftWidth: 4, borderLeftColor: '#1C643E', borderRadius: 5,
    color: '#14532D', fontSize: 13, lineHeight: 16, paddingHorizontal: 12, paddingVertical: 10, marginTop: 9 },
  description: { color: '#142334', fontSize: 14, lineHeight: 19, marginTop: 10 },
  link: { color: '#005A9C', textDecorationLine: 'underline', fontSize: 14, lineHeight: 19, marginTop: 7 },
});
