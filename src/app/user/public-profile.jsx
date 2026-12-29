import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { getCustomerProfile } from '@/services/api/customer-profile';
import { apiClient } from '@/services/api/client';
import { customerRequest } from '@/services/api/customer-client';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';
import { encodeBase64 } from '@/utils/base64';
import { Header, Footer, Card, CoidProfileContent } from '@/components/AppLayout';

function absolutePath(path) {
  if (!path) return null;
  try { return new URL(path, `${apiClient.defaults.baseURL?.replace(/\/+$/, '')}/`).toString(); } catch { return path; }
}
export default function PublicCoidProfileScreen() {
  const [profile, setProfile] = useState(null);
  const [qrUri, setQrUri] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    const id = ++sequence.current;
    const generation = getCustomerGeneration();
    (async () => {
      setLoading(true); setError('');
      try {
        const result = await getCustomerProfile();
        if (!active || generation !== getCustomerGeneration() || id !== sequence.current) return;
        setProfile(result);
        if (result.qrCodePath) {
          const path = absolutePath(result.qrCodePath);
          try {
            const response = await customerRequest({ method: 'get', url: path, responseType: 'arraybuffer' });
            const type = response.headers?.['content-type']?.split(';')[0] || 'image/png';
            const bytes = new Uint8Array(response.data);
            setQrUri(`data:${type};base64,${encodeBase64(bytes)}`);
          } catch { setQrUri(path); }
        } else setQrUri(null);
      } catch { if (active && generation === getCustomerGeneration()) setError('Could not load this COID profile.'); }
      finally { if (active && id === sequence.current) setLoading(false); }
    })();
    return () => { active = false; sequence.current += 1; };
  }, []));
  const signOut = () => signOutCustomer().catch(() => {});
  return <SafeAreaView style={styles.safe} edges={['top']}>
    <ScrollView contentContainerStyle={styles.content}>
      <Header mode="profile" rightActions={[signOut]} />
      {loading ? <ActivityIndicator style={styles.loading} color="#0866D9" /> : error ? <Card style={styles.errorCard}><Text style={styles.error}>{error}</Text></Card> : <CoidProfileContent profile={profile} resolvePath={absolutePath} qrUri={qrUri} />}
      <Footer />
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F4F8FB'},content:{flexGrow:1,paddingBottom:20},loading:{margin:24},errorCard:{marginHorizontal:4,marginTop:8},error:{color:'#a12626',fontSize:13}});
