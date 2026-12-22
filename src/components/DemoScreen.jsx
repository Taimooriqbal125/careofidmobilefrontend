import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { signOutAdmin } from '@/services/auth/admin-session';
import { signOutCustomer } from '@/services/auth/customer-session';

export function DemoScreen({ role, title, description, items }) {
  const admin = useSelector((state) => state.adminSession.admin);
  const [pending, setPending] = useState(false);
  const active = useRef(true);
  const signOutPending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  function switchRole() {
    if (role === 'user') {
      signOutCustomer().catch(() => {});
      return;
    }
    if (signOutPending.current) return;
    signOutPending.current = true;
    setPending(true);
    signOutAdmin().then(() => router.replace('/role-select')).catch((error) => {
      Alert.alert('Admin sign out', error.message);
      if (error.localSignOutCompleted) router.replace('/role-select');
    }).finally(() => {
      signOutPending.current = false;
      if (active.current) setPending(false);
    });
  }
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>CAREOFID  /  {role.toUpperCase()}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        {role === 'admin' && admin && <Text style={styles.identity}>Signed in as {admin.displayName} ({admin.role})</Text>}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Getting started</Text>
          {items.map((item) => <Text key={item} style={styles.item}>?  {item}</Text>)}
        </View>
        <AppButton label={role === 'user' ? 'Sign out' : pending ? 'Signing out...' : 'Sign out admin'} secondary disabled={pending} onPress={switchRole} />
        <Text style={styles.footnote}>{role === 'admin' ? 'Admin authentication is active; management tools are still placeholders.' : 'This screen contains demo content.'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 32, fontWeight: '700', marginTop: 8 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  identity: { color: '#146c73', fontSize: 14, fontWeight: '600', marginTop: 12 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 14, marginVertical: 12 },
  cardTitle: { color: '#172b2b', fontSize: 18, fontWeight: '700' },
  item: { color: '#5a6e6b', fontSize: 15, lineHeight: 22 },
  footnote: { color: '#71817e', fontSize: 13, lineHeight: 20 },
});
