import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card } from '@/components/AppLayout';

// Destination screens are intentionally limited to navigation until their
// forms and API requirements are supplied.
export function CoidSetupScreen({ title }) {
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <AppLayout header="none" scrollable>
      <Card style={styles.card}>
        <Text accessibilityRole="link" style={styles.link} onPress={() => router.dismissTo('/user/dashboard')}>{'\u2190 Dashboard'}</Text>
        <Text style={styles.title}>{title}</Text>
      </Card>
    </AppLayout>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8 },
  link: { color: '#005A9C', fontSize: 13, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, fontWeight: '700', marginTop: 12 },
});
