import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { ExternalLink } from '@/components/external-link';
import { getCustomerCoid } from '@/services/api/customer-coid';
import { getCustomerGeneration, signOutCustomer } from '@/services/auth/customer-session';
import { clearProfileTransfer } from '@/services/profile/profile-transfer';

const footerRows = [
  [ ['About', 'https://careofid.com/about'], ['Contact', 'https://careofid.com/contact'], ['Terms', 'https://careofid.com/terms'], ['Privacy', 'https://careofid.com/privacy'], ['Account deletion', 'https://careofid.com/account-deletion'] ],
  [ ['COID Policy', 'https://careofid.com/coid-policy'], ['Report infringement', 'https://careofid.com/report-infringement'], ['Administrator', 'https://careofid.com/admin'] ],
];

function DashboardLink({ children, onPress, danger = false }) {
  return <View style={styles.listItem}><Text style={styles.bullet}>•</Text><Pressable accessibilityRole="link" onPress={onPress}><Text style={[styles.link, styles.linkEmphasis, danger && styles.danger]}>{children}</Text></Pressable></View>;
}

export default function DashboardScreen() {
  const [coid, setCoid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    // Re-run the focused load after a retry.
    void attempt;
    const generation = getCustomerGeneration();
    setLoading(true);
    setError(false);
    getCustomerCoid().then((result) => {
      if (active && generation === getCustomerGeneration()) setCoid(result);
    }).catch(() => {
      if (active && generation === getCustomerGeneration()) setError(true);
    }).finally(() => {
      if (active && generation === getCustomerGeneration()) setLoading(false);
    });
    return () => { active = false; };
  }, [attempt]));

  function signOut() {
    clearProfileTransfer();
    signOutCustomer().catch(() => {});
  }

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}><Text style={styles.brand}>CareOfID</Text></View>
      <View style={styles.card}>
        <Text style={styles.title}>Your dashboard</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}><Text style={styles.bold}>Your COID:</Text> {loading ? 'Loading…' : error ? 'Unavailable' : coid?.value || 'Not yet assigned'}</Text>
          {loading && <ActivityIndicator size="small" color="#14532D" />}
        </View>
        {error && <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)}><Text style={styles.link}>Retry</Text></Pressable>}
        <View style={styles.primaryList}>
          <DashboardLink onPress={() => router.push('/user/edit-profile')}>Update profile</DashboardLink>
          <DashboardLink onPress={() => router.push('/user/destinations')}>Manage provider handles</DashboardLink>
          <DashboardLink onPress={() => router.push('/user/coid-change-request')}>Request COID change</DashboardLink>
          <DashboardLink onPress={() => router.push('/user/public-profile')}>View COID Profile</DashboardLink>
        </View>
        <Text style={styles.section}>Plan</Text>
        <Text style={styles.plan}>Free plan</Text>
        <Pressable accessibilityRole="link" onPress={() => router.push('/user/subscription')}><Text style={[styles.link, styles.linkEmphasis]}>View CareOfID Plus</Text></Pressable>
        <Text style={styles.security}>Account and security</Text>
        <View style={styles.accountList}>
          <DashboardLink onPress={() => router.push('/user/change-email')}>Change email address</DashboardLink>
          <DashboardLink onPress={() => router.push('/user/change-password')}>Change password</DashboardLink>
          <DashboardLink onPress={signOut}>Sign out</DashboardLink>
          <DashboardLink danger onPress={() => router.push('/user/delete-account')}>Delete my account</DashboardLink>
        </View>
      </View>
      <View style={styles.footer}>
        {footerRows.map((row, index) => <View key={index} style={styles.footerRow}>{row.map(([label, href]) => <ExternalLink key={label} href={href} style={styles.footerLink}>{label}</ExternalLink>)}</View>)}
        <Text style={styles.copyright}>© 2026 CareOfID™</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { flexGrow: 1 },
  header: { height: 35, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D0D2D4', justifyContent: 'center', paddingHorizontal: 9 },
  brand: { color: '#142334', fontSize: 15, fontWeight: '800', includeFontPadding: false },
  card: { marginHorizontal: 3, marginTop: 8, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 24, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D1D8', borderRadius: 12, shadowColor: '#64748b', shadowOpacity: 0.10, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  title: { color: '#142334', fontSize: 22, fontWeight: '700', lineHeight: 27, marginBottom: 8, includeFontPadding: false },
  banner: { minHeight: 36, backgroundColor: '#EDFEF4', borderLeftWidth: 4, borderLeftColor: '#1C643E', borderRadius: 5, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerText: { color: '#14532D', fontSize: 13 },
  bold: { fontWeight: '700' },
  primaryList: { marginTop: 12, marginBottom: 14 },
  listItem: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  bullet: { width: 20, color: '#142334', fontSize: 16, lineHeight: 20 },
  link: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  linkEmphasis: { fontWeight: '600' },
  danger: { color: '#A12626' },
  section: { color: '#142334', fontSize: 17, fontWeight: '700', lineHeight: 22 },
  plan: { color: '#142334', fontSize: 13, lineHeight: 19, marginTop: 11, marginBottom: 8 },
  security: { color: '#142334', fontSize: 17, fontWeight: '700', lineHeight: 22, marginTop: 13 },
  accountList: { marginTop: 10 },
  footer: { marginTop: 25, alignItems: 'center', paddingHorizontal: 8, gap: 7 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 15, rowGap: 5 },
  footerLink: { color: '#005A9C', fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
  copyright: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
