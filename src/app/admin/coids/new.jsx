import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { DestinationFields, Field, Label } from '@/components/AdminCoidFields';
import { AdminSelect } from '@/components/AdminCoidFilters';
import { loadProviderFields } from '@/services/admin/manage-coid';
import { createAdminPlaceholder } from '@/services/api/admin-coids';
import { getAdminGeneration } from '@/services/auth/admin-session';

const claims = [[true, 'Allow ownership claims'], [false, 'Do not allow ownership claims']];

export default function CreatePlaceholderScreen() {
  const admin = useSelector((state) => state.adminSession.admin);
  const allowed = ['admin', 'superadmin'].includes(admin?.role);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.card}>
          <Text accessibilityRole="link" style={styles.link} onPress={() => router.dismissTo('/admin')}>
            {'\u2190 Administrator dashboard'}
          </Text>
          <Text style={styles.title}>Create administrative COID</Text>
          {allowed ? <CreateForm key={admin.id} /> : <Text style={styles.error}>Administrator access is required.</Text>}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

function CreateForm() {
  const [coid, setCoid] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isClaimable, setIsClaimable] = useState(true);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [fields, setFields] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [created, setCreated] = useState(null);
  const active = useRef(false);
  const lock = useRef(false);
  const generation = getAdminGeneration();

  useEffect(() => {
    active.current = true;
    let live = true;
    const current = () => live && generation === getAdminGeneration();
    loadProviderFields(current).then((result) => {
      if (current()) setFields(result);
    }).catch(() => {
      if (current()) setFields([]);
    });
    return () => { live = false; active.current = false; };
  }, [attempt, generation]);

  async function submit() {
    if (lock.current || busy || uncertain || created || !fields || generation !== getAdminGeneration()) return;
    const requested = coid.trim();
    const why = reason.trim();
    if (!/^[A-Za-z][A-Za-z0-9._-]{2,31}$/.test(requested)) {
      setError('COID must be 3 to 32 characters, start with a letter, and contain only letters, numbers, dots, underscores or hyphens.');
      return;
    }
    if (!firstName.trim() || !password || why.length < 10 || why.length > 1000) {
      setError('Enter a first name, administrator password and a reason of 10 to 1,000 characters.');
      return;
    }
    const destinations = fields
      .filter(({ providerId }) => providerId)
      .map(({ providerId, slug }) => ({ providerId, value: (values[slug] || '').trim() }))
      .filter((item) => item.value);

    lock.current = true;
    setBusy(true);
    setError('');
    setOpen(false);
    try {
      const result = await createAdminPlaceholder({
        coid: requested, firstName: firstName.trim(), lastName: lastName.trim(),
        isClaimable, destinations, reason: why, currentPassword: password,
      });
      if (!active.current || generation !== getAdminGeneration()) return;
      setCreated(result);
    } catch (failure) {
      if (!active.current || generation !== getAdminGeneration()) return;
      if (!failure.response || failure.response.status >= 500) {
        setUncertain(true);
        setError('Creation could not be confirmed. Search Manage all COIDs for this COID before trying again.');
      } else {
        setError(failure.response?.data?.error?.message || 'Could not create the placeholder. Please review the details.');
      }
    } finally {
      lock.current = false;
      if (active.current && generation === getAdminGeneration()) {
        setPassword('');
        setBusy(false);
      }
    }
  }

  if (created) {
    return (
      <>
        <Text style={styles.heading}>Placeholder created</Text>
        <Text style={styles.body}>{created.coid}</Text>
        <Text style={styles.help}>{created.isClaimable ? 'Eligible owners can submit a claim for review.' : 'This placeholder is not claimable.'}</Text>
        <PrimaryButton label="View COID" style={styles.button}
          onPress={() => router.replace({ pathname: '/admin/coids/[id]', params: { id: String(created.id) } })} />
      </>
    );
  }

  const editable = !busy && !uncertain;
  return (
    <>
      <Text style={styles.body}>Create an email-less public COID under administrative custody and choose whether users may submit ownership claims.</Text>
      <Field label="COID" placeholder="Example: AcmeStudio" value={coid} onChangeText={setCoid} editable={editable} maxLength={32} />
      <Field label="First or display name" placeholder="Enter first or display name" value={firstName} onChangeText={setFirstName} editable={editable} maxLength={100} autoCapitalize="words" />
      <Field label="Last name or organization suffix" optional placeholder="Enter last name or organization suffix" value={lastName} onChangeText={setLastName} editable={editable} maxLength={100} autoCapitalize="words" />
      <View style={styles.dropdown} pointerEvents={editable ? 'auto' : 'none'}>
        <Label>Ownership claims</Label>
        <AdminSelect label="Ownership claims" options={claims} valueSelected={isClaimable}
          onChange={setIsClaimable} open={open} setOpen={setOpen} />
      </View>

      <Text style={styles.heading}>Initial destinations</Text>
      <Text style={styles.help}>Optional. Website fields require complete HTTPS addresses.</Text>
      {!fields ? (
        <ActivityIndicator color="#0866D9" accessibilityLabel="Loading providers" />
      ) : fields.length === 0 ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>Could not load providers. Retry, or create the placeholder without destinations.</Text>
          {editable && <Text accessibilityRole="link" style={styles.link}
            onPress={() => { setFields(null); setAttempt((count) => count + 1); }}>Retry</Text>}
        </>
      ) : (
        <DestinationFields initial fields={fields} editable={editable} values={values} setValues={setValues} />
      )}

      <Field label="Administrative reason" placeholder="Explain why this COID is needed (at least 10 characters)" multiline style={styles.reason} value={reason}
        onChangeText={setReason} maxLength={1000} editable={editable} />
      <Field label="Confirm administrator password" placeholder="Enter your administrator password" secureTextEntry autoComplete="off"
        value={password} onChangeText={setPassword} editable={editable} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <PrimaryButton label={busy ? 'Creating...' : 'Create administrative COID'}
        style={styles.button} disabled={!editable || !fields} onPress={submit} />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8 },
  link: { alignSelf: 'flex-start', color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 8 },
  body: { color: '#142334', fontSize: 14, lineHeight: 19 },
  dropdown: { marginTop: 14, gap: 5 },
  heading: { color: '#142334', fontSize: 17, lineHeight: 22, fontWeight: '700', marginTop: 16, marginBottom: 5 },
  help: { color: '#52647A', fontSize: 12, lineHeight: 16 },
  reason: { height: 98 },
  error: { color: '#A12626', fontSize: 13, lineHeight: 19, marginTop: 10 },
  button: { alignSelf: 'flex-start', marginTop: 14 },
});
