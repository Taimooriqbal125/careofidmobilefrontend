import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { CustomerCoidRequests } from '@/components/CustomerCoidRequests';
import {
  createCustomerCoid,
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
  const [showProviderPicker, setShowProviderPicker] = useState(false);
  const [coidInput, setCoidInput] = useState('');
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
      setShowProviderPicker(false);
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
  const availableProviders = providers.filter((provider) => !selectedSet.has(String(provider.id)));
  const canAddDestination = destinationLimit === null || selectedProviderIds.length < destinationLimit;
  const hasChanges = providers.some((provider) => {
    const id = String(provider.id);
    const current = selectedSet.has(id) ? (draftValues[id] ?? '').trim() : '';
    return current !== (savedValues[id] ?? '').trim();
  });

  function updateDestination(id, value) {
    setDraftValues((current) => ({ ...current, [id]: value }));
    setError('');
  }

  function addDestination(provider) {
    const id = String(provider.id);
    if (actionInFlight.current || selectedSet.has(id) || !canAddDestination) return;
    setSelectedProviderIds((current) => [...current, id]);
    setDraftValues((current) => ({ ...current, [id]: current[id] ?? '' }));
    setShowProviderPicker(false);
    setError('');
  }

  function removeDestination(id) {
    if (actionInFlight.current) return;
    setSelectedProviderIds((current) => current.filter((providerId) => providerId !== id));
    setError('');
  }

  async function submitCoid() {
    if (actionInFlight.current || phase !== 'editing' || coid) return;
    const value = coidInput.trim();
    if (value.length < 3 || value.length > 32 || !/^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(value)) {
      setError('Start with a letter and use 3-32 letters, numbers, dots, underscores, or hyphens.');
      return;
    }

    actionInFlight.current = true;
    setPhase('creating');
    setError('');
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      const createdValue = await createCustomerCoid(value);
      if (!active.current || generation !== getCustomerGeneration()) return;
      setCoid({ value: createdValue, status: 'active' });
      setCoidInput('');
      setNotice('Your COID was created. Loading available destinations...');
      await readData({
        loadingPhase: 'reloading',
        failurePhase: 'reloadFailed',
        failureMessage: 'Your COID was created, but destinations could not be loaded. Refresh to continue.',
        successNotice: 'Your COID was created.',
      });
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      if (isUncertainFailure(failure)) {
        setNotice('We could not confirm the result. Checking your saved COID...');
        await readData({
          loadingPhase: 'reloading',
          failurePhase: 'reloadFailed',
          failureMessage: 'We could not confirm whether your COID was created. Refresh before trying again.',
          successNotice: 'Your saved COID state was refreshed.',
        });
      } else {
        setError(responseMessage(failure, 'Could not create your COID. Please try again.'));
        setPhase('editing');
      }
    } finally {
      actionInFlight.current = false;
    }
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

  const isBusy = ['loading', 'creating', 'reloading', 'saving'].includes(phase);
  const canEdit = phase === 'editing';
  const canManageDestinations = coid?.status === 'active';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>CAREOFID</Text>
          <Text style={styles.title}>Your COID</Text>
          <Text style={styles.description}>Create your identity and manage the destinations connected to it.</Text>

          {phase === 'loading' ? (
            <ActivityIndicator accessibilityLabel="Loading your COID" color="#146c73" size="large" />
          ) : phase === 'loadFailed' ? (
            <View style={styles.form}>
              <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
              <AppButton label="Try again" onPress={retry} disabled={isBusy} />
            </View>
          ) : (
            <>
              {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              {phase === 'reloadFailed' && <AppButton label="Refresh saved data" onPress={retry} disabled={isBusy} />}

              {!coid ? (
                <View style={styles.form}>
                  <Text style={styles.sectionTitle}>Create your COID</Text>
                  <Text style={styles.help}>Use 3–32 characters, starting with a letter. Availability and reserved names are checked when you submit.</Text>
                  <Text style={styles.label}>COID</Text>
                  <TextInput
                    accessibilityLabel="COID"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={canEdit}
                    maxLength={32}
                    onChangeText={(value) => { setCoidInput(value); setError(''); }}
                    onSubmitEditing={submitCoid}
                    placeholder="yourname"
                    style={styles.input}
                    value={coidInput}
                  />
                  <AppButton label={phase === 'creating' ? 'Creating...' : 'Create COID'} onPress={submitCoid} disabled={isBusy} />
                </View>
              ) : (
                <>
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Your identity</Text>
                    <Text selectable style={styles.coidValue}>{coid.value}</Text>
                    {!!coid.status && <Text style={styles.help}>Status: {coid.status}</Text>}
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Destinations</Text>
                    {!canManageDestinations && (
                      <Text style={styles.help}>Destinations can only be changed while your COID is active.</Text>
                    )}
                    <Text style={styles.help}>
                      {destinationLimit === null
                        ? `${selectedProviderIds.length} destination${selectedProviderIds.length === 1 ? '' : 's'}`
                        : `${selectedProviderIds.length} of ${destinationLimit} destinations used`}
                    </Text>
                    {destinationLimit !== null && selectedProviderIds.length > destinationLimit && (
                      <Text style={styles.error}>Remove destinations to meet the current limit before saving.</Text>
                    )}

                    {selectedProviderIds.length === 0 && (
                      <Text style={styles.empty}>
                        {providers.length
                          ? 'No destinations yet. Add a provider to get started.'
                          : 'No providers are currently available.'}
                      </Text>
                    )}

                    {selectedProviderIds.map((id) => {
                      const provider = providerById.get(id);
                      if (!provider) return null;
                      const isUrl = provider.inputKind === 'url';
                      const placeholder = isUrl
                        ? 'https://example.com/your-profile'
                        : provider.slug === 'linkedin' ? 'in/username or company/company-name' : 'username';
                      return (
                        <View key={id} style={styles.destinationCard}>
                          <Text style={styles.label}>{provider.displayName}</Text>
                          <TextInput
                            accessibilityLabel={`${provider.displayName} destination`}
                            autoCapitalize="none"
                            autoCorrect={false}
                            editable={canEdit && canManageDestinations}
                            maxLength={isUrl ? 500 : provider.slug === 'linkedin' ? 108 : 100}
                            onChangeText={(value) => updateDestination(id, value)}
                            placeholder={placeholder}
                            style={styles.input}
                            value={draftValues[id] ?? ''}
                          />
                          <Text style={styles.help}>
                            {isUrl
                              ? 'Enter a complete HTTPS address.'
                              : provider.slug === 'linkedin'
                                ? 'Use in/username or company/company-name.'
                                : 'Enter the username or handle for this provider.'}
                          </Text>
                          <Pressable
                            accessibilityRole="button"
                            disabled={!canEdit || !canManageDestinations}
                            onPress={() => removeDestination(id)}
                            style={styles.removeButton}
                          >
                            <Text style={[styles.removeText, !canEdit && styles.disabledText]}>Remove destination</Text>
                          </Pressable>
                        </View>
                      );
                    })}

                    <AppButton
                      label={showProviderPicker ? 'Close provider list' : 'Add destination'}
                      secondary
                      onPress={() => { setShowProviderPicker((shown) => !shown); setError(''); }}
                      disabled={!canEdit || !canManageDestinations || !canAddDestination || availableProviders.length === 0}
                    />
                    {!canAddDestination && destinationLimit !== null && (
                      <Text style={styles.help}>Remove a destination before adding another one.</Text>
                    )}
                    {showProviderPicker && availableProviders.map((provider) => (
                      <Pressable
                        key={provider.id}
                        accessibilityRole="button"
                        disabled={!canEdit || !canManageDestinations}
                        onPress={() => addDestination(provider)}
                        style={({ pressed }) => [styles.providerOption, pressed && styles.pressed, isBusy && styles.disabled]}
                      >
                        <Text style={styles.providerOptionText}>+ {provider.displayName}</Text>
                      </Pressable>
                    ))}
                    {availableProviders.length === 0 && providers.length > 0 && (
                      <Text style={styles.help}>All available providers are already listed.</Text>
                    )}
                    <AppButton
                      label={phase === 'saving' ? 'Saving...' : 'Save destinations'}
                      onPress={saveDestinations}
                      disabled={!canEdit || !canManageDestinations || !hasChanges}
                    />
                  </View>
                </>
              )}
              <CustomerCoidRequests coid={coid} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#146c73', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#172b2b', fontSize: 32, fontWeight: '700', marginTop: 8 },
  description: { color: '#5a6e6b', fontSize: 16, lineHeight: 24 },
  form: { gap: 12, marginTop: 12 },
  section: { gap: 12, marginTop: 8 },
  sectionTitle: { color: '#172b2b', fontSize: 20, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 8, marginVertical: 8 },
  destinationCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 10 },
  coidValue: { color: '#172b2b', fontSize: 24, fontWeight: '700' },
  label: { color: '#172b2b', fontSize: 15, fontWeight: '600' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 },
  help: { color: '#5a6e6b', fontSize: 14, lineHeight: 20 },
  empty: { color: '#5a6e6b', lineHeight: 22, paddingVertical: 8 },
  notice: { color: '#146c73', lineHeight: 22 },
  error: { color: '#a22', lineHeight: 22 },
  removeButton: { alignSelf: 'flex-start', paddingVertical: 8 },
  removeText: { color: '#a22', fontSize: 15, fontWeight: '600' },
  disabledText: { opacity: 0.5 },
  providerOption: { backgroundColor: '#fff', borderColor: '#cbdad6', borderWidth: 1, borderRadius: 12, padding: 15 },
  providerOptionText: { color: '#146c73', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.6 },
});
