import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { AppLayout, Card } from '@/components/AppLayout';
import { useAdminSignOut } from '@/hooks/useAdminSignOut';

const sections = [
  {
    title: 'COIDs and identity',
    links: [
      ['View complete COID profiles', '/admin/users'],
      ['Manage all COIDs', '/admin/manage-coids'],
      ['Create claimable COID', '/admin/coids/new'],
      ['Review pending claims', '/admin/claims'],
      ['Review COID change requests', '/admin/coid-change-requests'],
    ],
  },
  {
    title: 'Support and providers',
    links: [
      ['Contact requests', '/admin/contact-tickets'],
      ['Manage providers', '/admin/providers'],
    ],
  },
  {
    title: 'Account and security',
    links: [
      ['Change password', '/admin/settings'],
      ['Regenerate MFA recovery codes', '/admin/recovery-codes'],
    ],
  },
];

const superadminSections = [
  {
    title: 'Billing',
    links: [
      ['Payments and subscriptions', null],
      ['Review refund requests', null],
    ],
  },
  {
    title: 'System administration',
    links: [
      ['Pilot invitations', '/admin/pilot-invitations'],
      ['Manage Admins and Viewers', { pathname: '/admin/staff', params: { kind: 'staff' } }],
      ['Free destination limit', '/admin/free-destination-limit'],
    ],
  },
];

function DashboardSection({ title, links, onSignOut, signingOut }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {links.map(([label, route]) => (
        <View key={label} style={styles.linkRow}>
          <View style={styles.bullet} />
          <Pressable accessibilityRole="link" disabled={!route} accessibilityState={{ disabled: !route }}
            onPress={() => { if (route) router.push(route); }}>
            <Text style={styles.link}>{label}</Text>
          </Pressable>
        </View>
      ))}
      {title === 'Account and security' && (
        <View style={styles.linkRow}>
          <View style={styles.bullet} />
          <Pressable accessibilityRole="link" disabled={signingOut} onPress={onSignOut}>
            <Text style={styles.link}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function AdminDashboardScreen() {
  const session = useSelector((state) => state.adminSession);
  const admin = session.admin;
  const visibleSections = session.authenticated && admin?.role === 'superadmin'
    ? [...sections.slice(0, 2), ...superadminSections, ...sections.slice(2)]
    : sections;
  const { signingOut, signOut } = useAdminSignOut();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.card}>
          <Text style={styles.identity}>
            Administration {'\u00b7'} {admin?.displayName || 'Administrator'} {'\u00b7'} {admin?.role || 'admin'}
          </Text>
          <Text style={styles.title}>Administrator dashboard</Text>
          <View style={styles.sections}>
            {visibleSections.map((section) => (
              <DashboardSection
                key={section.title}
                {...section}
                onSignOut={signOut}
                signingOut={signingOut}
              />
            ))}
          </View>
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  card: {
    width: 'auto',
    marginHorizontal: 4,
    marginTop: 8,
    padding: 13,
  },
  identity: {
    color: '#142334',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    includeFontPadding: false,
  },
  title: {
    color: '#142334',
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 12,
    includeFontPadding: false,
  },
  sections: { gap: 16 },
  section: {
    padding: 16,
    borderWidth: 1,
    borderColor: '#D0D1D8',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  sectionTitle: {
    color: '#142334',
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    marginBottom: 4,
    includeFontPadding: false,
  },
  linkRow: {
    minHeight: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#142334',
  },
  link: {
    color: '#005A9C',
    fontSize: 14,
    lineHeight: 20,
    textDecorationLine: 'underline',
    includeFontPadding: false,
  },
});
