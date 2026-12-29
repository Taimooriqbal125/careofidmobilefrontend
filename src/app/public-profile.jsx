
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import {
  Header,
  Footer,
  Card,
  CoidProfileContent,
} from '@/components/AppLayout';

import { getPublicCoid } from '@/services/api/public-coids';
import { apiClient } from '@/services/api/client';
import { encodeBase64 } from '@/utils/base64';

function resolvePath(path) {
  if (!path) return null;

  try {
    return new URL(
      path,
      `${apiClient.defaults.baseURL?.replace(/\/+$/, '')}/`
    ).toString();
  } catch {
    return path;
  }
}

export default function PublicCoidProfileScreen() {
  const { coid: rawCoid } = useLocalSearchParams();

  const coid = Array.isArray(rawCoid)
    ? rawCoid[0]
    : rawCoid;

  const [profile, setProfile] = useState(null);
  const [qrUri, setQrUri] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingQr, setLoadingQr] = useState(false);
  const [error, setError] = useState('');

  const sequence = useRef(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const id = ++sequence.current;

      const isCurrent = () =>
        active && id === sequence.current;

      async function loadProfile() {
        setProfile(null);
        setQrUri(null);
        setError('');
        setLoading(true);
        setLoadingQr(false);

        if (!coid) {
          setError('COID is unavailable.');
          setLoading(false);
          return;
        }

        try {
          const result = await getPublicCoid(coid);

          if (!isCurrent()) return;

          if (!result) {
            throw new Error('Profile not found');
          }

          setProfile(result);

          if (result.qrCodePath) {
            setLoadingQr(true);
          }

          setLoading(false);

          if (!result.qrCodePath) return;

          const path = resolvePath(result.qrCodePath);

          try {
            const response = await apiClient.get(path, {
              responseType: 'arraybuffer',
            });

            if (!isCurrent()) return;

            const type =
              response.headers?.['content-type']
                ?.split(';')[0] || 'image/svg+xml';

            const bytes = new Uint8Array(response.data);

            setQrUri(
              `data:${type};base64,${encodeBase64(bytes)}`
            );
          } catch {
            if (isCurrent()) {
              setQrUri(path);
            }
          } finally {
            if (isCurrent()) {
              setLoadingQr(false);
            }
          }
        } catch (failure) {
          if (isCurrent()) {
            setError(
              failure.response?.data?.error?.code === 'profile_not_found'
                ? 'This COID profile is not publicly available.'
                : 'Could not load this COID profile.'
            );
          }
        } finally {
          if (isCurrent()) {
            setLoading(false);
          }
        }
      }

      loadProfile();

      return () => {
        active = false;
        sequence.current += 1;
      };
    }, [coid])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header mode="public-profile" />

        {loading ? (
          <ActivityIndicator
            style={styles.loading}
            color="#0866D9"
          />
        ) : error ? (
          <Card style={styles.errorCard}>
            <Text style={styles.error}>{error}</Text>
          </Card>
        ) : profile ? (
          <CoidProfileContent
            key={coid}
            profile={profile}
            resolvePath={resolvePath}
            qrUri={qrUri}
            loadingQr={loadingQr}
          />
        ) : null}

        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F4F8FB',
  },
  content: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  loading: {
    margin: 24,
  },
  errorCard: {
    marginHorizontal: 2,
    marginTop: 8,
  },
  error: {
    fontSize: 13,
    color: '#A12626',
  },
});
