import { formatTimestamp } from '@/utils/format-timestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppButton } from '@/components/AppButton';
import { getContactTicket, ticketStatusLabel, ticketStatuses, updateContactTicket } from '@/services/api/admin-contact-tickets';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { markCoidQueuesChanged } from '@/services/admin/coid-refresh';

function Row({ label, value }) {
  return <View style={styles.row}><Text style={styles.label}>{label}</Text><Text selectable style={styles.value}>{typeof value === 'string' && value.trim() ? value : 'Not provided'}</Text></View>;
}

export default function ContactTicketDetailScreen() {
  const params = useLocalSearchParams();
  const rawId = typeof params.id === 'string' ? params.id : '';
  const parsed = /^[1-9]\d*$/.test(rawId) ? Number(rawId) : 0;
  const id = Number.isSafeInteger(parsed) ? parsed : 0;
  const session = useSelector((state) => state.adminSession);
  const generation = getAdminGeneration();
  const owner = session.authenticated && session.admin ? `${generation}:${session.admin.id}:${session.admin.role}:${id}` : null;
  const canUpdate = ['admin', 'superadmin'].includes(session.admin?.role);
  const [result, setResult] = useState({ owner: null, ticket: null, error: '', loading: false });
  const [phase, setPhase] = useState('idle');
  const [notice, setNotice] = useState('');
  const active = useRef(false);
  const sequence = useRef(0);
  const pending = useRef(null);
  const updateLock = useRef(null);

  const load = useCallback(async () => {
    if (!owner || pending.current?.owner === owner || updateLock.current) return;
    if (!id) { setResult({ owner, ticket: null, error: 'This ticket ID is invalid.', loading: false }); return; }
    const requestId = ++sequence.current;
    pending.current = { owner, id: requestId };
    setResult((current) => ({ owner, ticket: current.owner === owner ? current.ticket : null, error: '', loading: true }));
    try {
      const ticket = await getContactTicket(id);
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) setResult({ owner, ticket, error: '', loading: false });
    } catch (error) {
      if (active.current && requestId === sequence.current && generation === getAdminGeneration()) {
        const unavailable = error.response?.status === 404 || error.response?.status === 403;
        setResult((current) => ({ owner, ticket: !unavailable && current.owner === owner ? current.ticket : null, error: unavailable ? 'This ticket is unavailable or you do not have access.' : 'Could not load this ticket. Please try again.', loading: false }));
      }
    } finally { if (pending.current?.id === requestId) pending.current = null; }
  }, [owner, generation, id]);

  useEffect(() => {
    let current = true;
    active.current = true; updateLock.current = null;
    Promise.resolve().then(() => { if (!current) return; setPhase('idle'); setNotice(''); if (owner) load(); });
    return () => { current = false; active.current = false; sequence.current += 1; pending.current = null; };
  }, [owner, load]);

  const visible = owner && result.owner === owner ? result : { ticket: null, error: '', loading: !!owner };
  const ticket = visible.ticket;
  function backToList() { if (router.canGoBack()) router.back(); else router.replace('/admin/contact-tickets'); }

  async function checkStatus(message) {
    setPhase('checking');
    try {
      const updated = await getContactTicket(id);
      if (!active.current || generation !== getAdminGeneration()) return;
      setResult({ owner, ticket: updated, error: '', loading: false });
      setNotice(message || `Current status: ${ticketStatusLabel(updated.status)}.`);
      setPhase('idle');
    } catch {
      if (active.current && generation === getAdminGeneration()) {
        setPhase('unknown');
        setNotice('The update outcome is unknown. Check status before changing it again.');
      }
    }
  }

  async function changeStatus(status) {
    if (!canUpdate || !ticket || status === ticket.status || !ticketStatuses.includes(status) || phase !== 'idle' || pending.current || updateLock.current) return;
    const lock = {}; updateLock.current = lock;
    sequence.current += 1; pending.current = null;
    setPhase('submitting'); setNotice('');
    try {
      const updated = await updateContactTicket(ticket.id, status, ticket.resolutionNote ?? '');
      if (generation !== getAdminGeneration()) return;
      markCoidQueuesChanged();
      if (!active.current) return;
      setResult({ owner, ticket: updated, error: '', loading: false });
      setNotice(`Status updated to ${ticketStatusLabel(updated.status)}.`);
      setPhase('idle');
    } catch (error) {
      if (generation !== getAdminGeneration()) return;
      const statusCode = error.response?.status;
      if (!error.response || statusCode >= 500) {
        markCoidQueuesChanged();
        if (active.current) await checkStatus('');
      } else if (active.current) {
        setNotice(statusCode === 403 ? 'You do not have permission to update this ticket.' : statusCode === 404 ? 'This ticket is no longer available. Return to the list.' : 'Could not update this ticket. Please try again.');
        setPhase(statusCode === 404 ? 'unknown' : 'idle');
      }
    } finally { if (updateLock.current === lock) updateLock.current = null; }
  }

  async function retryStatus() {
    if (updateLock.current) return;
    const lock = {}; updateLock.current = lock;
    try { await checkStatus(''); } finally { if (updateLock.current === lock) updateLock.current = null; }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={!!ticket && visible.loading} onRefresh={phase === 'idle' ? load : undefined} enabled={phase === 'idle'} tintColor="#146c73" colors={['#146c73']} />}>
        <Text style={styles.title}>Support ticket</Text>
        {visible.loading && !ticket && <ActivityIndicator accessibilityLabel="Loading ticket" color="#146c73" size="large" />}
        {!!visible.error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.error}>{ticket ? 'Could not refresh. Showing the last loaded details.' : visible.error}</Text><AppButton label="Retry" onPress={load} disabled={visible.loading} /><AppButton label="Back to tickets" secondary onPress={backToList} /></View>}
        {ticket && <><View style={styles.card}>
          <Row label="Reference" value={ticket.referenceCode || `Ticket #${ticket.id}`} /><Row label="Subject" value={ticket.subject} /><Row label="Status" value={ticketStatusLabel(ticket.status)} /><Row label="Sender" value={ticket.name} /><Row label="Email" value={ticket.email} /><Row label="Submitted" value={formatTimestamp(ticket.submittedAt)} /><Row label="Message" value={ticket.message} /><Row label="Internal note" value={ticket.resolutionNote} /><Row label="Assigned to" value={ticket.assignedEmail} />
        </View>
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
          {(phase === 'submitting' || phase === 'checking') && <ActivityIndicator accessibilityLabel={phase === 'submitting' ? 'Updating ticket' : 'Checking ticket status'} color="#146c73" />}
          {phase === 'unknown' && <><AppButton label="Check status" onPress={retryStatus} /><AppButton label="Back to tickets" secondary onPress={backToList} /></>}
          {canUpdate && phase === 'idle' && !visible.loading && <><Text style={styles.section}>Change status</Text>{ticketStatuses.filter((status) => status !== ticket.status).map((status) => <AppButton key={status} label={`Change status to ${ticketStatusLabel(status)}`} secondary onPress={() => changeStatus(status)} />)}</>}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' }, content: { flexGrow: 1, padding: 24, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  title: { color: '#172b2b', fontSize: 27, fontWeight: '700' }, section: { color: '#172b2b', fontSize: 19, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 20, gap: 16 }, row: { gap: 5 }, label: { color: '#5a6e6b', fontSize: 14, fontWeight: '600' },
  value: { color: '#172b2b', fontSize: 16, lineHeight: 24 }, errorBox: { gap: 12 }, error: { color: '#a22', lineHeight: 22 }, notice: { color: '#146c73', lineHeight: 22 },
});
