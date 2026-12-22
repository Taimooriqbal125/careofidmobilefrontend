import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { createSupportTicket, getMySupportTickets, supportCategories, supportStatusLabel } from '@/services/api/customer-support';
import { getCustomerGeneration } from '@/services/auth/customer-session';

export default function NewSupportTicketScreen() {
  const headerHeight = useHeaderHeight();
  const authenticated = useSelector((state) => state.customerSession.authenticated);
  const generation = getCustomerGeneration();
  const owner = authenticated ? generation : null;
  const [draft, setDraft] = useState({ owner, category: 'general', subject: '', message: '' });
  const [phase, setPhase] = useState('editing');
  const [error, setError] = useState('');
  const [reference, setReference] = useState(null);
  const [checkedTickets, setCheckedTickets] = useState(null);
  const active = useRef(false);
  const pending = useRef(null);

  useEffect(() => {
    let current = true;
    active.current = true; pending.current = null;
    Promise.resolve().then(() => {
      if (!current) return;
      setDraft({ owner, category: 'general', subject: '', message: '' }); setPhase('editing'); setError(''); setReference(null); setCheckedTickets(null);
    });
    return () => { current = false; active.current = false; };
  }, [owner]);

  const current = owner !== null && draft.owner === owner;
  function backToTickets() { if (router.canGoBack()) router.back(); else router.replace('/user/support'); }
  function change(key, value) { setDraft((previous) => ({ ...previous, [key]: value })); setError(''); }

  async function readTickets(afterSuccess) {
    setPhase(afterSuccess ? 'refreshing' : 'checking');
    try {
      const tickets = await getMySupportTickets();
      if (!active.current || generation !== getCustomerGeneration()) return;
      setCheckedTickets(tickets);
      setError('');
      setPhase(afterSuccess ? 'success' : 'checked');
    } catch {
      if (!active.current || generation !== getCustomerGeneration()) return;
      setError(afterSuccess ? 'Your ticket was submitted, but My tickets could not be refreshed. Try again.' : 'Could not check My tickets. Please try again before submitting another ticket.');
      setPhase(afterSuccess ? 'refreshFailed' : 'unknown');
    }
  }

  async function submit() {
    if (!current || pending.current || phase !== 'editing') return;
    const subject = draft.subject.trim().replace(/\s+/gu, ' ');
    const message = draft.message.trim();
    if (Array.from(subject).length < 3 || Array.from(subject).length > 150) { setError('Enter a subject between 3 and 150 characters.'); return; }
    if (Array.from(message).length < 20 || Array.from(message).length > 5000) { setError('Enter a message between 20 and 5,000 characters.'); return; }
    const lock = {}; pending.current = lock;
    setPhase('submitting'); setError('');
    try {
      const result = await createSupportTicket({ category: draft.category, subject, message });
      if (!active.current || generation !== getCustomerGeneration()) return;
      setReference(result.reference);
      setDraft((previous) => ({ ...previous, subject: '', message: '' }));
      await readTickets(true);
    } catch (failure) {
      if (!active.current || generation !== getCustomerGeneration()) return;
      const status = failure.response?.status;
      if (!failure.response || status >= 500) {
        setError('We could not confirm whether your ticket was sent. Check My tickets before submitting again.'); setPhase('unknown');
      } else {
        const detail = failure.response?.data?.error;
        setError(status === 422 && detail?.code === 'contact_ticket_rejected' && typeof detail.message === 'string' ? detail.message : 'Could not submit your ticket. Please try again.');
        setPhase('editing');
      }
    } finally { if (pending.current === lock) pending.current = null; }
  }

  async function check(afterSuccess) {
    if (pending.current) return;
    const lock = {}; pending.current = lock;
    try { await readTickets(afterSuccess); } finally { if (pending.current === lock) pending.current = null; }
  }

  if (!current) return <SafeAreaView style={styles.safe} />;
  const editing = phase === 'editing' || phase === 'submitting';
  return <SafeAreaView style={styles.safe} edges={['bottom']}>
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>New support ticket</Text>
        {editing && <>
          <Text style={styles.label}>Category</Text>
          <View style={styles.categories}>{supportCategories.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: draft.category === key, disabled: phase !== 'editing' }} disabled={phase !== 'editing'} onPress={() => change('category', key)} style={[styles.category, draft.category === key && styles.selected]}><Text style={styles.value}>{label}</Text></Pressable>)}</View>
          <Text style={styles.label}>Subject</Text><TextInput accessibilityLabel="Subject" value={draft.subject} onChangeText={(value) => change('subject', value)} editable={phase === 'editing'} style={styles.input} />
          <Text style={styles.label}>Message</Text><TextInput accessibilityLabel="Message" value={draft.message} onChangeText={(value) => change('message', value)} editable={phase === 'editing'} multiline textAlignVertical="top" style={[styles.input, styles.message]} />
          <Text style={styles.help}>Please do not include passwords or identity document numbers.</Text>
        </>}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {(phase === 'submitting' || phase === 'refreshing' || phase === 'checking') && <><ActivityIndicator color="#146c73" accessibilityLabel={phase === 'submitting' ? 'Sending ticket' : 'Checking tickets'} /><Text style={styles.help}>{phase === 'submitting' ? 'Sending ticket...' : 'Checking My tickets...'}</Text></>}
        {phase === 'editing' && <AppButton label="Send ticket" onPress={submit} />}
        {(phase === 'refreshFailed' || phase === 'success') && <><Text accessibilityLiveRegion="polite" style={styles.notice}>Ticket submitted.{reference ? ` Reference: ${reference}` : ''}</Text>{phase === 'refreshFailed' && <AppButton label="Retry loading My tickets" onPress={() => check(true)} />}<AppButton label="My tickets" secondary onPress={backToTickets} /></>}
        {phase === 'unknown' && <><AppButton label="Check My tickets" onPress={() => check(false)} /><AppButton label="Back to My tickets" secondary onPress={backToTickets} /></>}
        {phase === 'checked' && <><Text style={styles.help}>Review your recent tickets before deciding whether to submit again. A matching subject alone cannot confirm delivery.</Text>{checkedTickets.length === 0 ? <Text style={styles.help}>No tickets found.</Text> : checkedTickets.map((ticket, index) => <View key={ticket.reference || String(index)} style={styles.ticket}><Text style={styles.value}>{ticket.subject}</Text><Text style={styles.help}>{ticket.reference || 'Reference unavailable'} · {supportStatusLabel(ticket.status)}</Text></View>)}<AppButton label="Return to My tickets" onPress={backToTickets} /><AppButton label="Edit draft and retry" secondary onPress={() => { setError(''); setPhase('editing'); }} /></>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, flex: { flex: 1 }, content: { flexGrow: 1, padding: 24, gap: 12, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, label: { color: '#172b2b', fontSize: 15, fontWeight: '600', marginTop: 8 }, value: { color: '#172b2b', fontSize: 16, lineHeight: 23 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 14, padding: 16, color: '#172b2b', fontSize: 16 }, message: { minHeight: 150 },
  categories: { gap: 8 }, category: { minHeight: 48, justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbdad6', borderRadius: 12, padding: 12 }, selected: { borderColor: '#146c73', borderWidth: 2 },
  help: { color: '#5a6e6b', fontSize: 14, lineHeight: 21 }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73', lineHeight: 22 }, ticket: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 5 },
});
