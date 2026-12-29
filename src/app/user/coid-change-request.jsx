import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card } from '@/components/AppLayout';
import { getCustomerCoid } from '@/services/api/customer-coid';
import { getCustomerGeneration } from '@/services/auth/customer-session';
import { CustomerCoidRequests } from '@/components/CustomerCoidRequests';

export default function CoidChangeRequestScreen() {
  const [coid, setCoid] = useState(undefined);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    void attempt; // Re-run the focused request after an explicit retry.
    let active = true;
    const generation = getCustomerGeneration();
    setCoid(undefined); setError('');
    getCustomerCoid().then(value => {
      if (active && generation === getCustomerGeneration()) setCoid(value);
    }).catch(() => {
      if (active && generation === getCustomerGeneration()) setError('Could not load your COID. Please try again.');
    });
    return () => { active = false; };
  }, [attempt]));

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
        {error ? <Card style={styles.card}>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          <Text accessibilityRole="button" style={styles.link} onPress={() => setAttempt(value => value + 1)}>Retry</Text>
        </Card> : coid === undefined ? <Card style={styles.card}>
          <ActivityIndicator accessibilityLabel="Loading your COID" color="#0866D9" />
        </Card> : coid ? <CustomerCoidRequests coid={coid} /> : <Card style={styles.card}>
          <Text style={styles.text}>Create a COID before requesting a change.</Text>
          <Text accessibilityRole="link" style={styles.link} onPress={() => router.replace('/user/create-coid')}>Create your COID</Text>
        </Card>}
      </AppLayout>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8, gap: 10 },
  text: { color: '#142334', fontSize: 14 },
  link: { color: '#005A9C', textDecorationLine: 'underline', fontSize: 13 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18 },
});
