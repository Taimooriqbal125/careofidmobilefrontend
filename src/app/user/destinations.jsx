import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { router } from 'expo-router';
import { ExternalLink } from '@/components/external-link';
import {
  getCustomerCoid,
  getCustomerDestinations,
  getCustomerProviders,
  saveCustomerDestinations,
} from '@/services/api/customer-coid';
import { getCustomerGeneration } from '@/services/auth/customer-session';

function responseMessage(error, fallback) {
  const message = error.response?.data?.error?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

function isUncertainFailure(error) {
  return !error.response || error.response.status >= 500;
}

function validateDestination(provider, rawValue) {
  const value = rawValue.trim();
  if (!value) return 'Enter a destination or remove it.';

  if (provider.inputKind === 'url') {
    if (value.length > 500 || !/^https:\/\/[^\s]+$/i.test(value)) {
      return 'Enter a complete HTTPS website address (up to 500 characters).';
    }
    return '';
  }

  if (provider.slug === 'linkedin') {
    return /^(in|company)\/[\p{L}\p{N}._-]{1,100}$/u.test(value)
      ? ''
      : 'For LinkedIn, use in/username or company/company-name.';
  }
  return /^[\p{L}\p{N}._-]{1,100}$/u.test(value)
    ? ''
    : 'Use 1-100 letters, numbers, periods, underscores, or hyphens.';
}

function normalizedValue(provider, value) {
  const trimmed = value.trim();
  return provider.inputKind === 'url' ? trimmed : trimmed.replace(/^@+/, '');
}

export default function CustomerCoidScreen() {
  const [phase, setPhase] = useState('loading');
  const [coid, setCoid] = useState(null);
  const [providers, setProviders] = useState([]);
  const [destinationLimit, setDestinationLimit] = useState(null);
  const [savedValues, setSavedValues] = useState({});
  const [draftValues, setDraftValues] = useState({});
  const [selectedProviderIds, setSelectedProviderIds] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const active = useRef(false);
  const sequence = useRef(0);
  const readInFlight = useRef(false);
  const actionInFlight = useRef(false);

  const readData = useCallback(async ({
    loadingPhase = 'loading',
    failurePhase = 'loadFailed',
    failureMessage = 'Could not load your COID and destinations. Please try again.',
    successNotice = '',
  } = {}) => {
    if (readInFlight.current) return;
    readInFlight.current = true;
    const id = ++sequence.current;
    const generation = getCustomerGeneration();
    const isCurrent = () => active.current && id === sequence.current && generation === getCustomerGeneration();
    setPhase(loadingPhase);
    setError('');
    try {
      const [nextCoid, nextProviders, nextDestinations] = await Promise.all([
        getCustomerCoid(),
        getCustomerProviders(),
        getCustomerDestinations(),
      ]);
      if (!isCurrent()) return;

      const providerIds = new Set(nextProviders.map((provider) => provider.id));
      if (nextDestinations.items.some((item) => !providerIds.has(item.providerId))) {
        throw new Error('The provider list changed while destinations were loading. Refresh before editing.');
      }

      const values = {};
      nextDestinations.items.forEach((item) => { values[String(item.providerId)] = item.value; });
      setCoid(nextCoid);
      setProviders(nextProviders);
      setDestinationLimit(nextDestinations.limit);
      setSavedValues(values);
      setDraftValues(values);
      setSelectedProviderIds(nextDestinations.items
        .filter((item) => item.value.trim() !== '')
        .map((item) => String(item.providerId)));
      setError('');
      setNotice(successNotice);
      setPhase('editing');
    } catch (failure) {
      if (isCurrent()) {
        setError(failure instanceof Error && failure.message.startsWith('The provider list changed')
          ? failure.message
          : responseMessage(failure, failureMessage));
        setPhase(failurePhase);
      }
    } finally {
      if (id === sequence.current) readInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    active.current = true;
    Promise.resolve().then(() => {
      if (active.current) readData();
    });
    return () => {
      active.current = false;
      sequence.current += 1;
    };
  }, [readData]);

  const providerById = useMemo(
    () => new Map(providers.map((provider) => [String(provider.id), provider])),
    [providers],
  );
  const selectedSet = useMemo(() => new Set(selectedProviderIds), [selectedProviderIds]);
  const hasChanges = providers.some((provider) => {
    const id = String(provider.id);
    const current = selectedSet.has(id) ? (draftValues[id] ?? '').trim() : '';
    return current !== (savedValues[id] ?? '').trim();
  });

  function updateDestination(id, value) {
    setDraftValues((current) => ({ ...current, [id]: value }));
    setError('');
  }

  async function saveDestinations() {
    if (actionInFlight.current || phase !== 'editing' || !coid || coid.status !== 'active' || !hasChanges) return;
    if (destinationLimit !== null && selectedProviderIds.length > destinationLimit) {
      setError(`Remove destinations until you are within your limit of ${destinationLimit}.`);
      return;
    }

    const submittedIds = new Set(selectedProviderIds);
    for (const id of selectedProviderIds) {
      const provider = providerById.get(id);
      const value = provider ? normalizedValue(provider, draftValues[id] ?? '') : '';
      const validationError = provider ? validateDestination(provider, value) : 'A selected provider is no longer available.';
      if (validationError) {
        setError(`${provider?.displayName ?? 'Destination'}: ${validationError}`);
        return;
      }
    }

    // The backend replaces the whole destination set; blank values explicitly remove entries.
    const items = providers.map((provider) => {
      const id = String(provider.id);
      return {
        providerId: provider.id,
        value: submittedIds.has(id) ? normalizedValue(provider, draftValues[id] ?? '') : '',
      };
    });

    actionInFlight.current = true;
    setPhase('saving');
    setError('');
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      await saveCustomerDestinations(items);
      if (!active.current || generation !== getCustomerGeneration()) return;
      setNotice('Your destinations were saved. Refreshing the saved list...');
      await readData({
        loadingPhase: 'reloading',
        failurePhase: 'reloadFailed',
        failureMessage: 'Your destinations were saved, but the updated list could not be loaded. Refresh to continue.',
        successNotice: 'Your destinations were saved.',
      });
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      if (isUncertainFailure(failure)) {
        setNotice('We could not confirm whether your destinations were saved. Reloading the saved list...');
        await readData({
          loadingPhase: 'reloading',
          failurePhase: 'reloadFailed',
          failureMessage: 'We could not confirm whether your destinations were saved. Refresh before editing again.',
          successNotice: 'Your saved destinations were refreshed.',
        });
      } else {
        setError(responseMessage(failure, 'Could not save your destinations. Please try again.'));
        setPhase('editing');
      }
    } finally {
      actionInFlight.current = false;
    }
  }

  const retry = () => readData({
    loadingPhase: coid ? 'reloading' : 'loading',
    failurePhase: coid ? 'reloadFailed' : 'loadFailed',
    failureMessage: coid
      ? 'Could not refresh your saved COID and destinations. Please try again.'
      : 'Could not load your COID. Please try again.',
  });

  const canEdit = phase === 'editing';
  const canManageDestinations = coid?.status === 'active';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}><Text style={styles.brand}>CareOfID</Text></View>
          <View style={styles.card}>
            <View style={styles.topNav}>
              <Pressable accessibilityRole="link" onPress={() => router.replace('/user/dashboard')}><Text style={styles.link}>? Back to dashboard</Text></Pressable>
              {coid?.value && <ExternalLink href={`https://careofid.com/${encodeURIComponent(coid.value)}`} style={styles.link}>View COID Profile</ExternalLink>}
            </View>
            <Text style={styles.title}>Profile destinations</Text>
            <Text style={styles.description}>Your current COID limit is {destinationLimit ?? 'unlimited'} destinations. Social handles and up to three complete HTTPS website addresses all count toward this limit.</Text>
            {phase === 'loading' ? <ActivityIndicator accessibilityLabel="Loading destinations" color="#0866D9" /> : phase === 'loadFailed' ? <><Text style={styles.error}>{error}</Text><Pressable onPress={retry}><Text style={styles.link}>Try again</Text></Pressable></> : <>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              {!!notice && <Text style={styles.help}>{notice}</Text>}
              {phase === 'reloadFailed' && <Pressable onPress={retry}><Text style={styles.link}>Refresh saved data</Text></Pressable>}
              {!coid?.value && <Text style={styles.help}>Create a COID before adding destinations.</Text>}
              <View style={styles.form}>
                {providers.filter((provider) => provider.inputKind === 'handle').map((provider) => {
                  const id = String(provider.id);
                  return <View key={id} style={styles.fieldGroup}>
                    <Text style={styles.label}>{provider.displayName}</Text>
                    <TextInput accessibilityLabel={provider.displayName} autoCapitalize="none" autoCorrect={false} editable={canEdit && canManageDestinations} maxLength={provider.slug === 'linkedin' ? 108 : 100} onChangeText={(value) => updateDestination(id, value)} placeholder={provider.slug === 'linkedin' ? 'in/username or company/company-name' : 'username'} style={styles.input} value={draftValues[id] ?? ''} />
                    {provider.slug === 'linkedin' && <Text style={styles.help}>Use in/username for a personal profile or company/company-name for a company page.</Text>}
                  </View>;
                })}
                {providers.filter((provider) => provider.inputKind === 'url').slice(0, 3).map((provider, index) => {
                  const id = String(provider.id);
                  return <View key={id} style={styles.fieldGroup}>
                    <Text style={styles.label}>Website {index + 1}</Text>
                    <TextInput accessibilityLabel={`Website ${index + 1}`} autoCapitalize="none" autoCorrect={false} editable={canEdit && canManageDestinations} maxLength={500} onChangeText={(value) => updateDestination(id, value)} placeholder="https://example.com/complete-address" style={styles.input} value={draftValues[id] ?? ''} />
                  </View>;
                })}
                <Pressable accessibilityRole="button" onPress={saveDestinations} disabled={!canEdit || !canManageDestinations || !hasChanges} style={[styles.saveButton, (!canEdit || !canManageDestinations || !hasChanges) && styles.disabled]}><Text style={styles.saveText}>{phase === 'saving' ? 'Saving...' : 'Save destinations'}</Text></Pressable>
                <Pressable accessibilityRole="link" onPress={() => router.replace('/user/dashboard')}><Text style={styles.link}>Back to dashboard</Text></Pressable>
              </View>
            </>}
          </View>
          <View style={styles.footer}>
            <View style={styles.footerRow}>{[['About','https://careofid.com/about'],['Contact','https://careofid.com/contact'],['Terms','https://careofid.com/terms'],['Privacy','https://careofid.com/privacy'],['Account deletion','https://careofid.com/account-deletion']].map(([label,href])=><ExternalLink key={label} href={href} style={styles.footerLink}>{label}</ExternalLink>)}</View>
            <View style={styles.footerRow}>{[['COID Policy','https://careofid.com/coid-policy'],['Report infringement','https://careofid.com/report-infringement'],['Administrator','https://careofid.com/admin']].map(([label,href])=><ExternalLink key={label} href={href} style={styles.footerLink}>{label}</ExternalLink>)}</View>
            <Text style={styles.copyright}>{String.fromCharCode(169)} 2026 CareOfID{String.fromCharCode(8482)}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { flexGrow: 1, paddingBottom: 20 },
  header: { height: 35, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D0D2D4', justifyContent: 'center', paddingHorizontal: 9, marginBottom: 8 },
  brand: { color: '#142334', fontSize: 15, fontWeight: '800' },
  card: { marginHorizontal: 4, padding: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D1D8', borderRadius: 12, shadowColor: '#64748b', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  topNav: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 7 },
  description: { color: '#142334', fontSize: 13, lineHeight: 19, marginBottom: 12 },
  form: { gap: 12 },
  fieldGroup: { gap: 5 },
  label: { color: '#142334', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  input: { height: 44, borderWidth: 1, borderColor: '#8395aa', borderRadius: 8, paddingHorizontal: 10, color: '#142334', backgroundColor: '#fff', fontSize: 13 },
  help: { color: '#52647a', fontSize: 12, lineHeight: 16 },
  saveButton: { width: 139, height: 44, backgroundColor: '#0866D9', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  error: { color: '#a12626', fontSize: 13, lineHeight: 19 },
  disabled: { opacity: 0.65 },
  footer: { alignItems: 'center', marginTop: 24, paddingHorizontal: 8, gap: 7 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 15, rowGap: 5 },
  footerLink: { color: '#005A9C', fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
  copyright: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
