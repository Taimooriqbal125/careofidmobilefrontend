import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { Field } from '@/components/AdminCoidFields';
import { RecoveryCodes } from '@/components/RecoveryCodes';
import { regenerateAdminRecoveryCodes } from '@/services/api/admin-auth';
import { getAdminGeneration } from '@/services/auth/admin-session';

function RecoveryForm() {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const sequence = useRef(0);
  const active = useRef(false);

  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => {
      active.current = false;
      sequence.current += 1;
      setCodes([]); setPassword(''); setCode(''); setMessage(''); setError('');
    };
  }, []));

  async function submit() {
    if (lock.current) return;
    if (!password) { setError('Enter your current administrator password.'); return; }
    if (!/^[0-9]{6}$/.test(code)) { setError('Enter a six-digit authenticator code.'); return; }
    lock.current = true;
    setPending(true); setError(''); setCodes([]);
    const request = ++sequence.current;
    const generation = getAdminGeneration();
    try {
      const result = await regenerateAdminRecoveryCodes(password, code);
      if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
      setPassword(''); setCode('');
      setCodes(result.recoveryCodes); setMessage(result.message);
    } catch (failure) {
      if (!active.current || request !== sequence.current || generation !== getAdminGeneration()) return;
      setCodes([]); setCode('');
      const key = failure.response?.data?.error?.code;
      if (failure.response?.status === 403 && key === 'current_password_incorrect') {
        setPassword(''); setError('Your current administrator password is incorrect.');
      } else if (failure.response?.status === 422 && key === 'invalid_mfa_code') {
        setError('The authenticator code was invalid or already used. Enter a new code.');
      } else {
        setPassword('');
        setError('Recovery code regeneration could not be confirmed. Old codes may have been revoked. Use a fresh authenticator code to try again.');
      }
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  function done() {
    setCodes([]); setMessage('');
    router.dismissTo('/admin');
  }

  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <AppLayout header="none" scrollable>
      <Card style={styles.card}>
        <Text accessibilityRole="link" style={styles.link} onPress={done}>{'\u2190 Administrator dashboard'}</Text>
        {codes.length ? <>
          <Text style={styles.message}>{message}</Text>
          <RecoveryCodes codes={codes} onSaved={done} />
        </> : <>
          <Text style={styles.title}>Regenerate recovery codes</Text>
          <Text style={styles.warning}>All existing recovery codes will stop working immediately.</Text>
          <Field label="Current administrator password" value={password} onChangeText={setPassword}
            secureTextEntry editable={!pending} autoComplete="current-password" />
          <Field label="Current six-digit authenticator code" value={code}
            onChangeText={value => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="number-pad" maxLength={6} editable={!pending} autoComplete="one-time-code" />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <PrimaryButton label={pending ? 'Generating...' : 'Revoke old codes and generate new codes'}
            disabled={pending} onPress={submit} style={styles.button} />
        </>}
      </Card>
    </AppLayout>
  </SafeAreaView>;
}

export default function RecoveryCodesScreen() {
  const admin = useSelector(state => state.adminSession.admin);
  return <RecoveryForm key={String(getAdminGeneration()) + ':' + admin?.id} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8 },
  link: { color: '#005A9C', textDecorationLine: 'underline', fontSize: 13, lineHeight: 18 },
  title: { color: '#142334', fontSize: 22, lineHeight: 27, fontWeight: '700', marginTop: 12 },
  warning: { marginTop: 12, padding: 12, borderLeftWidth: 4, borderLeftColor: '#991B1B',
    backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  button: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 14 },
  message: { color: '#142334', fontSize: 14, lineHeight: 19, marginVertical: 12 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 18, marginTop: 10 },
});
