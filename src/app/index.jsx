
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Image } from 'expo-image';

import {
  Header,
  Footer,
  Card,
  PrimaryButton,
  CoidProfileContent,
} from '@/components/AppLayout';

import { CAREOFID_HOME_PROFILE } from '@/constants/careofid-home-profile';
import { apiClient } from '@/services/api/client';

const LOGO = require('../../assets/images/icon.png');
const CAREOFID_QR = require('../../assets/images/careofid-qr.png');

function resolvePath(path) {
  if (!path) return null;

  try {
    return new URL(
      path,
      `${apiClient.defaults.baseURL?.replace(/\/+$/, '')}/`
    ).toString();
  } catch {
    return path;
  }
}

export default function HomeScreen() {
  const [query, setQuery] = useState('');

  const runSearch = () => {
    const value = query.trim();

    if (!value) return;

    router.push({
      pathname: '/search',
      params: { q: value },
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Header mode="home" />

        <Card style={styles.hero}>
          <Image
            source={LOGO}
            contentFit="contain"
            style={styles.logo}
          />

          <Text style={styles.heroTitle}>
            One ID. Every Social Link.
          </Text>

          <Text style={styles.description}>
            Find a COID Profile or create your own memorable
            identity.
          </Text>

          <PrimaryButton
            label="Claim your COID free"
            onPress={() => router.push('/signup')}
            style={styles.claimButton}
          />

          <Text style={styles.label}>COID or name</Text>

          <TextInput
            accessibilityLabel="COID or name"
            placeholder="Example: cnn"
            placeholderTextColor="#737373"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <PrimaryButton
            label="Search"
            onPress={runSearch}
            style={styles.searchButton}
          />
        </Card>

        <CoidProfileContent
          profile={CAREOFID_HOME_PROFILE}
          resolvePath={resolvePath}
          imageSource={LOGO}
          qrSource={CAREOFID_QR}
          cardStyle={styles.profileCard}
        />

        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F4F8FB',
  },
  content: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  hero: {
    marginHorizontal: 2,
    marginTop: 8,
    padding: 13,
    alignItems: 'center',
    gap: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0D1D8',
  },
  logo: {
    width: 92,
    height: 92,
    marginTop: 1,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    color: '#142334',
    textAlign: 'center',
    marginTop: 6,
    includeFontPadding: false,
  },
  description: {
    fontSize: 14,
    lineHeight: 19,
    color: '#142334',
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 8,
    includeFontPadding: false,
  },
  claimButton: {
    alignSelf: 'center',
    width: 'auto',
    minHeight: 44,
    paddingHorizontal: 12,
    marginTop: 8,
    borderRadius: 8,
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#142334',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 4,
    includeFontPadding: false,
  },
  input: {
    width: '100%',
    height: 44,
    borderWidth: 1,
    borderColor: '#909090',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    color: '#142334',
    backgroundColor: '#FFFFFF',
  },
  searchButton: {
    width: '100%',
    minHeight: 44,
    marginTop: 8,
    borderRadius: 8,
  },
  profileCard: {
    marginHorizontal: 2,
    marginTop: 24,
  },
});
