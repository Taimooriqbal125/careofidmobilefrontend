import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';

import { AppLayout, Card } from '@/components/AppLayout';
import { ExternalLink } from '@/components/external-link';
import { getAdminCoid, getAdminCoidDestinations, getAdminCoidHistory } from '@/services/api/admin-coids';
import { getAdminCoidImage } from '@/services/api/admin-coid-image';
import { getAdminProvider } from '@/services/api/admin-providers';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { formatTimestamp } from '@/utils/format-timestamp';

function InfoField({ label, value, email = false }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {email && value ? (
        <ExternalLink href={`mailto:${value}`} style={styles.fieldLink}>{value}</ExternalLink>
      ) : (
        <Text selectable style={styles.fieldValue}>{value || 'Not provided'}</Text>
      )}
    </View>
  );
}

function displayName(coid) {
  return [coid.firstName, coid.lastName].filter(Boolean).join(' ') || 'Name unavailable';
}

function emailVerifiedAt(value) {
  if (!value) return 'Not verified';
  return String(value).replace('T', ' ').replace(/Z$/, '');
}

async function resolveDestinationUrls(items) {
  const providers = new Map();
  return Promise.all(items.map(async (item) => {
    if (/^https:\/\//i.test(item.value)) return { ...item, destinationUrl: item.value };
    try {
      if (!providers.has(item.providerId)) providers.set(item.providerId, getAdminProvider(item.providerId));
      const provider = await providers.get(item.providerId);
      if (provider.inputKind === 'url' || !provider.urlTemplate.includes('{handle}')) {
        return { ...item, destinationUrl: item.value };
      }
      const encodedHandle = item.value.split('/').map(encodeURIComponent).join('/');
      return { ...item, destinationUrl: provider.urlTemplate.replace('{handle}', encodedHandle) };
    } catch {
      return { ...item, destinationUrl: item.value };
    }
  }));
}

export default function AdminCoidDetail() {
  const params = useLocalSearchParams();
  const id = Number(params.id);
  const fromManagement = params.from === 'manage';
  const [coid, setCoid] = useState(null);
  const [destinations, setDestinations] = useState(null);
  const [history, setHistory] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(true);
  const [imageLoading, setImageLoading] = useState(false);
  const [error, setError] = useState('');
  const [destinationsError, setDestinationsError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const sequence = useRef(0);

  const load = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id < 1) {
      setError('Invalid COID ID.');
      setLoading(false);
      return;
    }

    const requestId = ++sequence.current;
    const generation = getAdminGeneration();
    setCoid(null);
    setDestinations(null);
    setHistory(null);
    setImageUri(null);
    setImageLoading(false);
    setLoading(true);
    setError('');
    setDestinationsError('');
    setHistoryError('');

    const [record, savedDestinations, events] = await Promise.allSettled([
      getAdminCoid(id),
      getAdminCoidDestinations(id),
      getAdminCoidHistory(id),
    ]);
    if (requestId !== sequence.current || generation !== getAdminGeneration()) return;

    if (record.status === 'rejected') {
      setCoid(null);
      setError('Could not load this COID. Please try again.');
      setLoading(false);
      return;
    }

    const profile = record.value;
    setCoid(profile);
    if (savedDestinations.status === 'fulfilled') {
      const resolved = await resolveDestinationUrls(savedDestinations.value);
      if (requestId !== sequence.current || generation !== getAdminGeneration()) return;
      setDestinations(resolved);
    } else {
      setDestinations(null);
      setDestinationsError('Could not load destinations.');
    }
    if (events.status === 'fulfilled') setHistory(events.value);
    else {
      setHistory(null);
      setHistoryError('Could not load admin history.');
    }

    if (profile.hasProfileImage) {
      setImageLoading(true);
      setImageUri(null);
      getAdminCoidImage(id).then((uri) => {
        if (requestId === sequence.current && generation === getAdminGeneration()) setImageUri(uri);
      }).catch(() => {
        if (requestId === sequence.current && generation === getAdminGeneration()) setImageUri(null);
      }).finally(() => {
        if (requestId === sequence.current && generation === getAdminGeneration()) setImageLoading(false);
      });
    } else {
      setImageUri(null);
      setImageLoading(false);
    }

    setLoading(false);
  }, [id]);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { sequence.current += 1; };
  }, [load]));

  const retryLink = (label) => (
    <Pressable accessibilityRole="link" onPress={load} style={styles.retryWrap}>
      <Text style={styles.retryLink}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.card}>
          <Pressable accessibilityRole="link" onPress={() => router.dismissTo(fromManagement ? '/admin/manage-coids' : '/admin/users')}>
            <Text style={styles.backLink}>{'\u2190'} {fromManagement ? 'Manage all COIDs' : 'COID directory'}</Text>
          </Pressable>

          {loading && !coid && (
            <ActivityIndicator accessibilityLabel="Loading administrative COID profile" color="#0866D9" style={styles.loading} />
          )}
          {!!error && (
            <View style={styles.errorBlock}>
              <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
              {retryLink('Retry')}
            </View>
          )}

          {coid && (
            <>
              <Text style={styles.title}>{coid.coid}</Text>
              <View style={styles.banner}>
                <Text style={styles.bannerText}>Read-only complete administrative profile</Text>
              </View>

              <View style={styles.avatarBlock}>
                <View style={styles.avatarFrame}>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} contentFit="cover" style={styles.avatar} accessibilityLabel={`${displayName(coid)} profile image`} />
                  ) : (
                    <Text style={styles.avatarFallback}>{(coid.firstName || coid.coid || '?').slice(0, 1).toUpperCase()}</Text>
                  )}
                </View>
                {imageLoading && <ActivityIndicator color="#0866D9" size="small" style={styles.imageLoading} accessibilityLabel="Loading profile image" />}
                <Text style={styles.visibility}>{coid.isProfileImagePublic ? 'Public' : 'Private'}</Text>
              </View>

              <View style={styles.fields}>
                <InfoField label="Name" value={displayName(coid)} />
                <InfoField label="Email" value={coid.email} email />
                <InfoField label="Email verified" value={emailVerifiedAt(coid.emailVerifiedAt)} />
                <InfoField label="Phone" value={coid.phone ? `${coid.phone} (${coid.isPhonePublic ? 'Public' : 'Private'})` : 'Not provided (Private)'} />
                <InfoField label="Account type" value={coid.accountType} />
                <InfoField label="Account lifecycle" value={coid.lifecycleState} />
                <InfoField label="COID status" value={coid.status} />
                <InfoField label="Public masking" value={coid.isMasked ? 'Masked' : 'Visible'} />
                <InfoField label="Claimable" value={coid.isClaimable ? 'Yes' : 'No'} />
              </View>

              <Text style={styles.sectionTitle}>All stored destinations</Text>
              {destinationsError && (
                <View style={styles.errorBlock}>
                  <Text accessibilityRole="alert" style={styles.error}>{destinationsError}</Text>
                  {retryLink('Retry destinations')}
                </View>
              )}
              {destinations?.length === 0 && <Text style={styles.secondaryText}>No stored destinations.</Text>}
              {destinations?.map((item) => {
                const provider = item.displayName || item.slug || `Provider ${item.providerId}`;
                const value = item.destinationUrl || item.value || 'Empty value';
                const isWebUrl = /^https:\/\//i.test(value);
                return (
                  <View key={String(item.providerId)} style={styles.destinationRow}>
                    <Text style={styles.destinationBullet}>{'\u2022'}</Text>
                    <Text style={styles.destinationText}>
                      <Text style={styles.providerName}>{provider}: </Text>
                      {isWebUrl ? (
                        <ExternalLink href={value} style={styles.destinationLink}>{value}</ExternalLink>
                      ) : (
                        <Text selectable style={styles.destinationLink}>{value}</Text>
                      )}
                    </Text>
                  </View>
                );
              })}

              <Text style={styles.sectionTitle}>Admin history</Text>
              {historyError && (
                <View style={styles.errorBlock}>
                  <Text accessibilityRole="alert" style={styles.error}>{historyError}</Text>
                  {retryLink('Retry history')}
                </View>
              )}
              {history?.length === 0 && <Text style={styles.secondaryText}>No admin history found.</Text>}
              {history?.map((entry, index) => (
                <View key={`${entry.createdAt}-${index}`} style={styles.historyItem}>
                  <InfoField label="Action" value={entry.action} />
                  <InfoField label="Administrator" value={entry.administratorEmail} />
                  <InfoField label="Date" value={formatTimestamp(entry.createdAt)} />
                  {!!entry.reason && <InfoField label="Reason" value={entry.reason} />}
                </View>
              ))}
            </>
          )}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8, padding: 13 },
  backLink: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 10, includeFontPadding: false },
  banner: { borderLeftWidth: 4, borderLeftColor: '#142334', padding: 12, marginBottom: 14, backgroundColor: '#FFFFFF' },
  bannerText: { color: '#142334', fontSize: 13, lineHeight: 18, fontWeight: '700', includeFontPadding: false },
  avatarBlock: { alignItems: 'flex-start', marginBottom: 16 },
  avatarFrame: { width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: '#0866D9', padding: 5, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  avatar: { width: '100%', height: '100%', borderRadius: 28 },
  avatarFallback: { color: '#0866D9', fontSize: 28, lineHeight: 34, fontWeight: '700' },
  imageLoading: { position: 'absolute', left: 76, top: 8 },
  visibility: { color: '#52647A', fontSize: 13, lineHeight: 18, marginTop: 5 },
  fields: { gap: 16 },
  field: { gap: 6 },
  fieldLabel: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700', includeFontPadding: false },
  fieldValue: { color: '#142334', fontSize: 14, lineHeight: 20, includeFontPadding: false },
  fieldLink: { color: '#005A9C', fontSize: 14, lineHeight: 20, textDecorationLine: 'underline', includeFontPadding: false },
  sectionTitle: { color: '#142334', fontSize: 17, lineHeight: 22, fontWeight: '700', marginTop: 24, marginBottom: 8, includeFontPadding: false },
  destinationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginBottom: 7 },
  destinationBullet: { color: '#142334', fontSize: 16, lineHeight: 20 },
  destinationText: { flex: 1, color: '#142334', fontSize: 14, lineHeight: 20, includeFontPadding: false },
  providerName: { color: '#142334', fontWeight: '700' },
  destinationLink: { color: '#005A9C', textDecorationLine: 'underline' },
  secondaryText: { color: '#52647A', fontSize: 14, lineHeight: 20 },
  historyItem: { gap: 10, paddingTop: 8, paddingBottom: 8 },
  loading: { marginVertical: 20 },
  errorBlock: { gap: 4, marginVertical: 8 },
  error: { color: '#A12626', fontSize: 13, lineHeight: 19 },
  retryWrap: { alignSelf: 'flex-start' },
  retryLink: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
});
