import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';

export default function RoleSelectScreen() {
  function openRole(role) {
    if (role === 'user') {
      router.push('/login');
      return;
    }
    router.replace('/admin-login');
  }
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>CAREOFID</Text>
        <Text style={styles.title}>Choose a view</Text>
        <Text style={styles.description}>Sign in as a customer or an administrator.</Text>
        <View style={styles.buttons}>
          <AppButton label="Customer login" onPress={() => openRole('user')} />
          <AppButton label="Admin sign in" secondary onPress={() => openRole('admin')} />
        </View>
        <Text style={styles.note}>Administrator access requires an active account and multi-factor authentication.</Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flex: 1, justifyContent: 'center', padding: 24, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 34, fontWeight: '700', marginTop: 12 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24, marginTop: 12 },
  buttons: { gap: 12, marginTop: 32 },
  note: { color: '#71817e', fontSize: 13, lineHeight: 20, marginTop: 20 },
});
