import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, Redirect, router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppLayout, Card, PrimaryButton } from '@/components/AppLayout';
import { DestinationFields, Field, Label } from '@/components/AdminCoidFields';
import { AdminSelect } from '@/components/AdminCoidFilters';
import { getAdminCoid, getAdminCoidHistory, deactivateAdminCoid } from '@/services/api/admin-coids';
import { getAdminGeneration } from '@/services/auth/admin-session';
import { prepareProfileImage } from '@/services/profile/profile-image';
import { loadDestinationFields, planChanges, saveChanges } from '@/services/admin/manage-coid';

const empty = { reason: '', password: '' };
const statuses = [['active', 'Active'], ['inactive', 'Inactive']];

function Check({ label, checked, disabled, onChange }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked, disabled }}
      disabled={disabled} onPress={() => onChange(!checked)} style={[s.row, disabled && s.disabled]}>
      <View style={[s.box, checked && s.checked]}>{checked && <View style={s.tick} />}</View>
      <Text style={s.body}>{label}</Text>
    </Pressable>
  );
}

function Confirmation({ form, setForm, busy, deactivate, submit, message }) {
  const title = deactivate ? 'Deactivate COID' : 'Save all changes';
  return (
    <>
      <Field label={deactivate ? 'Deactivation reason' : 'Reason for change'} multiline
        value={form.reason} onChangeText={(reason) => setForm({ ...form, reason })} maxLength={1000} editable={!busy} />
      <Field label="Confirm administrator password" secureTextEntry autoComplete="off"
        value={form.password} onChangeText={(password) => setForm({ ...form, password })} editable={!busy} />
      {!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
      <PrimaryButton label={busy === title ? 'Please wait...' : title} disabled={!!busy}
        onPress={submit} style={[s.button, deactivate && s.red]} />
    </>
  );
}

export default function ManageCoidScreen() {
  const { id: param } = useLocalSearchParams();
  const id = Number(param);
  const admin = useSelector((state) => state.adminSession.admin);
  if (!['admin', 'superadmin'].includes(admin?.role)) return <Redirect href={{ pathname: '/admin/coids/[id]', params: { id: String(id), from: 'manage' } }} />;
  return <Editor key={[getAdminGeneration(), admin.id, admin.role, id].join('-')} id={id} />;
}

function Editor({ id }) {
  const [profile, setProfile] = useState(null);
  const [draft, setDraft] = useState({});
  const [destinations, setDestinations] = useState(null);
  const [values, setValues] = useState({});
  const [history, setHistory] = useState(null);
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState(null);
  const [remove, setRemove] = useState(false);
  const [save, setSave] = useState(empty);
  const [deactivation, setDeactivation] = useState(empty);
  const [busy, setBusy] = useState('loading');
  const [feedback, setFeedback] = useState({});
  const [reload, setReload] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(false);
  const generation = getAdminGeneration();
  const current = () => mounted.current && generation === getAdminGeneration();

  useEffect(() => {
    mounted.current = true;
    let live = true;
    const valid = () => live && generation === getAdminGeneration();
    async function load() {
      setBusy('loading');
      if (!Number.isSafeInteger(id) || id < 1) {
        setBusy('');
        return;
      }
      const [record, events, links] = await Promise.allSettled([
        getAdminCoid(id), getAdminCoidHistory(id), loadDestinationFields(id, valid),
      ]);
      if (!valid()) return;
      setProfile(record.value ?? null);
      setDraft(record.value ?? {});
      setDestinations(links.value ?? null);
      setHistory(events.value ?? null);
      setValues({});
      setImage(null);
      setRemove(false);
      setOpen(false);
      setUncertain(false);
      setBusy('');
    }
    void load();
    return () => { mounted.current = false; live = false; };
  }, [id, generation, reload]);

  function refresh() {
    setBusy('loading');
    setReload((n) => n + 1);
  }

  async function choose() {
    if (busy || lock.current) return;
    lock.current = true;
    setBusy('picker');
    setFeedback({});
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (!current() || result.canceled) return;
      const asset = result.assets[0];
      if ((asset.mimeType && !/^image\/(jpeg|png|webp)$/i.test(asset.mimeType)) ||
          asset.fileSize > 2097152 || Math.min(asset.width, asset.height) < 64 || Math.max(asset.width, asset.height) > 4096) {
        setFeedback({ picture: 'Choose a picture within the listed format, size and dimension limits.' });
        return;
      }
      const prepared = await prepareProfileImage(asset);
      if (!current()) return;
      setImage({ ...prepared, name: asset.fileName || 'profile.jpg' });
      setRemove(false);
    } catch {
      if (current()) setFeedback({ picture: 'Could not open this picture. Please try again.' });
    } finally {
      lock.current = false;
      if (current()) setBusy('');
    }
  }

  async function submit(deactivate) {
    if (busy || lock.current || uncertain || !current()) return;
    const form = deactivate ? deactivation : save;
    const reason = form.reason.trim();
    const currentPassword = form.password;
    const key = deactivate ? 'deactivate' : 'save';
    if (reason.length < 10 || reason.length > 1000 || !currentPassword) {
      setFeedback({ [key]: 'Enter a reason of 10 to 1,000 characters and your administrator password.' });
      return;
    }
    let plan;
    if (!deactivate) {
      try {
        plan = planChanges(profile, draft, destinations, values, image, remove);
      } catch (error) {
        setFeedback({ save: error.message });
        return;
      }
    }
    lock.current = true;
    setBusy(deactivate ? 'Deactivate COID' : 'Save all changes');
    setFeedback({});
    const completed = [];
    try {
      if (deactivate) {
        await deactivateAdminCoid(id, { reason, currentPassword });
      } else {
        await saveChanges({ id, plan, snapshot: destinations?.snapshot, image, remove, reason, currentPassword, current, completed });
      }
      if (!current()) return;
      setSave(empty);
      setDeactivation(empty);
      setFeedback({ success: deactivate ? 'COID deactivated.' : 'Changes saved.' });
      refresh();
    } catch (error) {
      if (!current()) return;
      const status = error.response?.status;
      const unknown = !status || status >= 500;
      const message = error.response?.data?.error?.message ||
        (unknown ? 'The result could not be confirmed.' : 'The request failed. Check your details.');
      const prefix = completed.length ? 'Already saved ' + completed.join(', ') + '. ' : '';
      const review = unknown || completed.length > 0 || status === 409;
      if (review) {
        setUncertain(true);
        setFeedback({ review: prefix + message + ' Reload the record and history before trying again.' });
      } else setFeedback({ [key]: message });
      (deactivate ? setDeactivation : setSave)({ ...form, password: '' });
      setBusy('');
    } finally {
      lock.current = false;
    }
  }

  const blocked = busy || (uncertain ? 'review' : '');
  const bind = (key) => ({
    value: draft[key] ?? '', editable: !blocked,
    onChangeText: (value) => setDraft({ ...draft, [key]: value }),
  });
  const check = (key, label, disabled = false) => (
    <Check label={label} checked={!!draft[key]} disabled={!!blocked || disabled}
      onChange={(value) => setDraft({ ...draft, [key]: value })} />
  );
  const retry = (
    <Text style={s.link} accessibilityRole="link" onPress={() => {
      if (busy) return;
      setFeedback({});
      setSave(empty);
      setDeactivation(empty);
      refresh();
    }}>Reload profile and history</Text>
  );
  const visible = busy !== 'loading' && profile;
  return (
    <SafeAreaView edges={['bottom']} style={s.safe}>
      <AppLayout header="none" scrollable>
        <Card style={s.card}>
          <View style={s.nav}>
            <Text style={s.link} accessibilityRole="link" onPress={() => router.dismissTo('/admin/manage-coids')}>{'\u2190 All COIDs'}</Text>
            {visible && (
              <Link push asChild href={{ pathname: '/public-profile', params: { coid: profile.coid } }}>
                <Pressable accessibilityRole="link" hitSlop={10}>
                  <Text style={s.link}>Public profile</Text>
                </Pressable>
              </Link>
            )}
          </View>
          {busy === 'loading' && <ActivityIndicator color="#0866D9" accessibilityLabel="Loading COID" />}
          {!!feedback.success && <Text accessibilityLiveRegion="polite" style={s.success}>{feedback.success}</Text>}
          {!profile && !busy && <><Text style={s.error}>Could not load this COID.</Text>{retry}</>}
          {visible && <>
            <Text style={s.title}>Manage {profile.coid}</Text>
            {uncertain && <><Text style={s.error} accessibilityRole="alert">{feedback.review}</Text>{retry}</>}
            <Field label="COID" {...bind('coid')} />
            <Field label="First/display name" {...bind('firstName')} />
            <Field label="Last name/suffix" optional {...bind('lastName')} />
            <View style={s.field} pointerEvents={blocked ? 'none' : 'auto'}>
              <Label>Status</Label>
              <AdminSelect label="Status" options={statuses} open={open} setOpen={setOpen}
                valueSelected={draft.status} onChange={(status) => setDraft({ ...draft, status })} />
            </View>
            {check('isMasked', 'Hide from public view')}
            {check('isClaimable', 'Claimable placeholder', profile.accountType !== 'placeholder')}
            <Field label="Phone number" optional placeholder="+12125550123" keyboardType="phone-pad"
              hint="Use international E.164 format beginning with + and country code, without spaces." {...bind('phone')} />
            {check('isPhonePublic', 'Show phone on public profile')}
            <View style={s.field}>
              <Label optional>Replace profile picture</Label>
              <Pressable accessibilityRole="button" disabled={!!blocked} style={s.file} onPress={choose}>
                <Text style={s.choose}>Choose File</Text>
                <Text numberOfLines={1} style={s.filename}>{busy === 'picker' ? 'Preparing...' : image?.name || 'No file chosen'}</Text>
              </Pressable>
              <Text style={s.help}>{'JPEG, PNG, or WebP; 2 MB maximum; 64\u00d764 to 4096\u00d74096 pixels.'}</Text>
              {!!feedback.picture && <Text style={s.error}>{feedback.picture}</Text>}
              {profile.hasProfileImage && <Text style={s.help}>A profile picture is currently stored.</Text>}
            </View>
            <Check label="Remove current picture" checked={remove} disabled={!!blocked || !profile.hasProfileImage}
              onChange={(value) => {
                setRemove(value);
                if (value) {
                  setImage(null);
                  setDraft({ ...draft, isProfileImagePublic: false });
                }
              }} />
            {check('isProfileImagePublic', 'Show picture on public profile', remove || (!image && !profile.hasProfileImage))}
            {!destinations && <><Text style={s.error}>Could not load destinations. Reloading discards unsaved edits.</Text>{retry}</>}
            {destinations && <DestinationFields fields={destinations.fields} values={values} setValues={setValues}
              editable={!blocked && process.env.EXPO_PUBLIC_ADMIN_DESTINATION_EDIT_ENABLED === 'true'} />}
            <Confirmation form={save} setForm={setSave} busy={blocked} submit={() => submit(false)} message={feedback.save} />
            {uncertain && <><Text style={s.error}>{feedback.review}</Text>{retry}</>}
            <Text style={s.heading}>Administrative history and reasons</Text>
            {!history && <><Text style={s.error}>Could not load history. Reloading discards unsaved edits.</Text>{retry}</>}
            {history?.length === 0 && <Text style={s.body}>No admin history found.</Text>}
            {history?.map((event, i) => (
              <View key={i} style={s.event}>
                <Text style={s.body}>{i + 1}. </Text>
                <View style={s.eventBody}>
                  <Text style={s.body}><Text style={s.label}>{event.action}</Text>
                    {' \u00b7 '}{event.administratorEmail || 'Unavailable'}{' \u00b7 '}{event.createdAt}</Text>
                  {!!event.reason && <Text style={s.body}>{event.reason}</Text>}
                </View>
              </View>
            ))}
            <Text style={s.heading}>Deactivate COID</Text>
            <Text style={s.body}>Immediately removes the COID from public view without destroying ownership or history.</Text>
            <Confirmation form={deactivation} setForm={setDeactivation} busy={blocked} deactivate
              submit={() => submit(true)} message={feedback.deactivate} />
            {uncertain && <><Text style={s.error}>{feedback.review}</Text>{retry}</>}
          </>}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 10 },
  link: { fontSize: 13, lineHeight: 19, color: '#005A9C', textDecorationLine: 'underline' },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', color: '#142334' },
  heading: { marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderColor: '#D0D1D8', fontSize: 17, lineHeight: 22, fontWeight: '700', color: '#142334', marginBottom: 8 },
  field: { marginTop: 14, gap: 5 },
  label: { color: '#142334', fontSize: 14, lineHeight: 18, fontWeight: '700' },
  help: { color: '#52647A', fontSize: 12, lineHeight: 16, fontWeight: '400' },
  body: { fontSize: 14, lineHeight: 20, color: '#142334', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 4, marginTop: 6, minHeight: 20 },
  box: { width: 13, height: 13, borderWidth: 1, borderColor: '#66758A', borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: '#0866D9', borderColor: '#0866D9' },
  tick: { width: 8, height: 4, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#fff', transform: [{ rotate: '-45deg' }], marginTop: -1 },
  disabled: { opacity: 0.6 },
  file: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: '#8395AA', borderRadius: 8, paddingHorizontal: 9 },
  choose: { borderWidth: 1, borderColor: '#888', borderRadius: 2, backgroundColor: '#EFEFEF', paddingHorizontal: 6, paddingVertical: 2, fontSize: 14 },
  filename: { flex: 1, color: '#142334', fontSize: 14 },
  button: { alignSelf: 'flex-start', minWidth: 133, marginTop: 14 },
  red: { backgroundColor: '#B91C1C', minWidth: 129 },
  event: { flexDirection: 'row', marginBottom: 8 },
  eventBody: { flex: 1 },
  error: { color: '#B91C1C', fontSize: 13, lineHeight: 19, marginTop: 8 },
  success: { color: '#14532D', marginBottom: 10 },
});
