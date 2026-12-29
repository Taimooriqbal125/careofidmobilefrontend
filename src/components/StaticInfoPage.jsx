import { Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { AppLayout, Card } from '@/components/AppLayout';
import pages from '@/constants/footer-pages.json';

const routes = {
  '/about': '/about', '/terms': '/terms', '/privacy': '/privacy',
  '/coid-policy': '/coid-policy', '/rights': '/report-infringement',
  '/report-infringement': '/report-infringement', '/contact': '/contact',
  '/account-deletion': '/account-deletion', '/account/delete': '/user/delete-account',
};

export function StaticInfoPage({ page }) {
  const content = pages[page];
  const [error, setError] = useState('');
  async function follow(href) {
    setError('');
    if (routes[href]) { router.push(routes[href]); return; }
    try { await Linking.openURL(href.startsWith('/') ? 'https://careofid.com' + href : href); }
    catch { setError('Could not open this link. Please try again.'); }
  }
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text accessibilityRole="link" style={styles.link}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>{'\u2190 Back'}</Text>
          <Text accessibilityRole="header" style={styles.title}>{content.title}</Text>
          {content.blocks.map((block, index) => (
            <View key={index} style={block.type === 'li' && styles.listRow}>
              {block.prefix && <Text style={styles.prefix}>{block.prefix}</Text>}
              <Text accessibilityRole={block.type.startsWith('h') ? 'header' : undefined}
                style={[styles.text, block.type.startsWith('h') && styles.heading, block.type === 'li' && styles.listText]}>
                {block.segments.map((segment, position) => (
                  <Text key={position} accessibilityRole={segment.href ? 'link' : undefined}
                    onPress={segment.href ? () => follow(segment.href) : undefined}
                    style={[segment.bold && styles.bold, segment.href && styles.link]}>{segment.text}</Text>
                ))}
              </Text>
            </View>
          ))}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  content: { paddingBottom: 20 },
  card: { width: 'auto', marginHorizontal: 4, marginTop: 8, gap: 10 },
  link: { color: '#005A9C', textDecorationLine: 'underline' },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '700', color: '#142334' },
  text: { fontSize: 14, lineHeight: 20, color: '#142334' },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700', marginTop: 6 },
  bold: { fontWeight: '700' },
  listRow: { flexDirection: 'row', gap: 4 },
  prefix: { fontSize: 14, lineHeight: 20, color: '#142334', minWidth: 18 },
  listText: { flex: 1 },
  error: { fontSize: 13, color: '#B91C1C' },
});
