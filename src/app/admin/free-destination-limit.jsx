import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { HeaderKeyboardAvoidingView } from '@/components/HeaderKeyboardAvoidingView';
import { getFreeDestinationLimit, saveFreeDestinationLimit } from '@/services/api/admin-destination-limit';
import { getAdminGeneration } from '@/services/auth/admin-session';

function LimitForm() {
  const [settings, setSettings] = useState(null);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const active = useRef(false), sequence = useRef(0), lock = useRef(false);

  const load = useCallback(async () => {
    if (lock.current) return;
    const request = ++sequence.current, generation = getAdminGeneration();
    setLoading(true); setError('');
    try {
      const data = await getFreeDestinationLimit();
      if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
      setSettings(data); setValue(String(data.freeLimit));
    } catch (failure) {
      if (active.current && request === sequence.current && generation === getAdminGeneration()) {
        setError(failure.response?.status === 403 ? 'Superadmin access is required.' : 'Could not load the free destination limit. Please try again.');
      }
    } finally {
      if (active.current && request === sequence.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    active.current = true;
    load();
    return () => { active.current = false; sequence.current++; setPassword(''); setSaving(false); };
  }, [load]));

  async function save() {
    if (lock.current || loading || !settings) return;
    const limit = Number(value.trim()), trimmedReason = reason.trim();
    if (!/^[0-9]+$/.test(value.trim()) || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      setError('Enter a whole number from 1 to 100.'); return;
    }
    if (Array.from(trimmedReason).length < 10 || Array.from(trimmedReason).length > 1000) {
      setError('Enter a reason between 10 and 1,000 characters.'); return;
    }
    if (!password) { setError('Enter your current administrator password.'); return; }
    lock.current = true; setSaving(true); setError(''); setNotice('');
    const request = ++sequence.current, generation = getAdminGeneration();
    const current = () => active.current && request === sequence.current && generation === getAdminGeneration();
    try {
      const data = await saveFreeDestinationLimit(limit, trimmedReason, password);
      if (!current()) return;
      setSettings(data); setValue(String(data.freeLimit)); setReason(''); setNotice(data.message);
    } catch (failure) {
      if (!current()) return;
      const code = failure.response?.data?.error?.code;
      setError(code === 'current_password_required' ? 'Your administrator password is incorrect.'
        : failure.response?.status === 403 ? 'Superadmin access is required.'
        : failure.response?.status === 429 ? 'Too many requests. Please try again later.'
        : failure.response?.data?.error?.message || 'The save could not be confirmed. Refresh the saved limit before trying again.');
    } finally {
      lock.current = false;
      if (current()) { setSaving(false); setPassword(''); }
    }
  }

  return <SafeAreaView style={s.safe} edges={['bottom']}>
    <HeaderKeyboardAvoidingView><AppLayout header="none" scrollable contentContainerStyle={s.content}>
      <Card style={s.card}>
        <Text accessibilityRole="link" style={s.link} onPress={() => router.dismissTo('/admin')}>{'\u2190 Administrator dashboard'}</Text>
        <Text style={s.title}>Free destination limit</Text>
        <Text style={s.description}>Sets the default allowance for free COIDs. COID-specific overrides, grandfathered allowances, and paid-plan limits remain separate. Lowering this value does not remove existing destinations.</Text>
        {loading && <ActivityIndicator accessibilityLabel="Loading destination limit" color="#0866D9" />}
        {!!notice && <Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error} <Text accessibilityRole="button" style={s.link} disabled={saving} onPress={load}>Refresh</Text></Text>}
        {!!settings && <>
          <Field label="Maximum free handles and websites" value={value} onChangeText={setValue}
            keyboardType="number-pad" editable={!saving && !loading} placeholder="1–100" />
          <Field label="Reason for change" value={reason} onChangeText={setReason} multiline
            maxLength={1000} editable={!saving && !loading} placeholder="Explain why the free allowance is changing" />
          <Field label="Confirm administrator password" value={password} onChangeText={setPassword}
            secureTextEntry autoComplete="current-password" editable={!saving && !loading}
            placeholder="Enter your current administrator password" />
          <PrimaryButton label={saving ? 'Saving...' : 'Save free limit'} disabled={saving || loading} onPress={save} style={s.button} />
          <View style={s.divider} />
          <Text style={s.section}>Free-limit change history</Text>
          {settings.history.length === 0 ? <Text style={s.description}>No limit changes recorded.</Text> :
            settings.history.slice(0, Math.min(25, settings.historyLimit)).map(entry => <View key={entry.id} style={s.entry}>
              <Text style={[s.text, s.bold]}>{entry.oldLimit} {'\u2192'} {entry.newLimit}</Text>
              <Text style={s.text}>{entry.changedBy?.displayName || 'Administrator'}{entry.changedBy?.email ? ' · ' + entry.changedBy.email : ''}</Text>
              <Text style={s.text}>{new Date(entry.changedAt).toLocaleString()}</Text>
              <Text style={s.text}>{entry.reason}</Text>
            </View>)}
        </>}
      </Card>
    </AppLayout></HeaderKeyboardAvoidingView>
  </SafeAreaView>;
}

export default function FreeDestinationLimitScreen() {
  const session = useSelector(state => state.adminSession);
  return session.authenticated && session.admin?.role === 'superadmin' && session.admin.mfaEnabled
    ? <LimitForm key={getAdminGeneration() + ':' + session.admin.id} />
    : <Text>Superadmin access is required.</Text>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' }, content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 2, marginTop: 8 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  title: { fontSize: 22, lineHeight: 27, color: '#142334', fontWeight: '700', marginTop: 12 },
  description: { fontSize: 14, lineHeight: 19, color: '#142334', marginTop: 10 },
  text: { fontSize: 14, lineHeight: 19, color: '#142334' }, bold: { fontWeight: '700' },
  button: { alignSelf: 'flex-start', marginTop: 13 },
  divider: { height: 1, backgroundColor: '#A3A3A3', marginTop: 7, marginBottom: 14 },
  section: { fontSize: 17, lineHeight: 22, fontWeight: '700', color: '#142334' },
  entry: { marginTop: 14 }, error: { color: '#B91C1C', fontSize: 13, marginTop: 10 },
  notice: { color: '#14532D', fontSize: 13, marginTop: 10 },
});
