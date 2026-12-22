import { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { AppButton } from '@/components/AppButton';
import { signOutAdmin } from '@/services/auth/admin-session';

export default function AdminSettingsScreen() {
  const admin = useSelector((state) => state.adminSession.admin); const [pending, setPending] = useState(false); const lock = useRef(false);
  async function signOut() { if (lock.current) return; lock.current = true; setPending(true); try { await signOutAdmin(); router.replace('/role-select'); } catch (error) { Alert.alert('Admin sign out', error.message || 'Could not sign out.'); if (error.localSignOutCompleted) router.replace('/role-select'); } finally { lock.current = false; setPending(false); } }
  return <SafeAreaView style={styles.safe} edges={['top']}><ScrollView contentContainerStyle={styles.content}><Text style={styles.eyebrow}>CAREOFID</Text><Text style={styles.title}>Admin settings</Text><Text style={styles.help}>Your administrator account and access.</Text><View style={styles.card}><Text style={styles.label}>Name</Text><Text style={styles.value}>{admin?.displayName}</Text><Text style={styles.label}>Email</Text><Text style={styles.value}>{admin?.email}</Text><Text style={styles.label}>Role</Text><Text style={styles.value}>{admin?.role}</Text><Text style={styles.label}>Multi-factor authentication</Text><Text style={styles.value}>{admin?.mfaEnabled ? 'Enabled' : 'Not enabled'}</Text></View>{admin?.role === 'superadmin' && <><Text style={styles.heading}>Administrator access</Text><AppButton label="Manage staff" onPress={() => router.push({ pathname: '/admin/staff', params: { kind: 'staff' } })} /><AppButton label="Manage superadmins" secondary onPress={() => router.push({ pathname: '/admin/staff', params: { kind: 'superadmins' } })} /></>}<AppButton label={pending ? 'Signing out...' : 'Sign out'} secondary disabled={pending} onPress={signOut} /></ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' }, eyebrow: { color: '#146c73', fontSize: 12, fontWeight: '700', letterSpacing: 1 }, title: { color: '#172b2b', fontSize: 32, fontWeight: '700' }, heading: { color: '#172b2b', fontSize: 19, fontWeight: '700' }, help: { color: '#5a6e6b', lineHeight: 22 }, card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 6 }, label: { color: '#5a6e6b', marginTop: 8 }, value: { color: '#172b2b', fontSize: 16 } });
