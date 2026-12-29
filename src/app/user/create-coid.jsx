import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { createCustomerCoid, getCustomerCoid } from '@/services/api/customer-coid';
import { getCustomerGeneration } from '@/services/auth/customer-session';

export default function CreateCoidScreen() {
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function submit() {
    if (lock.current) return;
    const coid = value.trim();
    if (!/^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(coid)) {
      setError('Start with a letter and use 3–32 letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    lock.current = true;
    setPending(true); setError('');
    const generation = getCustomerGeneration();
    const current = () => active.current && generation === getCustomerGeneration();
    try {
      await createCustomerCoid(coid);
      if (current()) router.replace('/user/dashboard');
    } catch (failure) {
      if (!current()) return;
      if (!failure.response || failure.response.status >= 500) {
        // Creation may have succeeded before the connection was interrupted.
        try {
          const existing = await getCustomerCoid();
          if (current() && existing) { router.replace('/user/dashboard'); return; }
        } catch { /* Keep the entered value if the outcome cannot be checked. */ }
        if (current()) setError('Could not confirm creation. Check your dashboard before trying again.');
      } else {
        const message = failure.response?.data?.error?.message;
        setError(typeof message === 'string' && message.trim()
          ? message : 'Could not create your COID. Please try again.');
      }
    } finally {
      lock.current = false;
      if (current()) setPending(false);
    }
  }

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <Text style={styles.title}>Create your COID</Text>
        <Text style={styles.description}>Your COID becomes your public CareOfID address. Display capitalization is preserved, but availability is case-insensitive.</Text>
        <Text style={styles.label}>Choose your COID</Text>
        <Text style={styles.helper}>3–32 characters. Start with a letter. Use letters, numbers, dots, underscores, or hyphens.</Text>
        <PublicInput accessibilityLabel="Choose your COID" value={value} maxLength={32}
          autoCapitalize="none" autoCorrect={false} spellCheck={false} editable={!pending}
          onChangeText={text => { setValue(text); setError(''); }} onSubmitEditing={submit}
          style={styles.input} />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <View style={styles.actions}>
          <PrimaryButton label={pending ? 'Creating...' : 'Create COID'} onPress={submit} disabled={pending} />
          <Text accessibilityRole="link" disabled={pending} style={[styles.cancel, pending && styles.disabled]}
            onPress={() => { if (!lock.current) router.dismissTo('/user/dashboard'); }}>Cancel</Text>
        </View>
      </Card>
    </AppLayout>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 2, marginTop: 8 },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700' },
  description: { color: '#142334', fontSize: 14, lineHeight: 17, marginTop: 9 },
  label: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700', marginTop: 14 },
  helper: { color: '#52647A', fontSize: 12, lineHeight: 16, marginTop: 3 },
  input: { marginTop: 5 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 13 },
  cancel: { color: '#005A9C', fontSize: 14, textDecorationLine: 'underline' },
  disabled: { opacity: 0.65 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 8 },
});
