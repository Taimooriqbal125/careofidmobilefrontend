
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Image } from 'expo-image';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ExternalLink } from '@/components/external-link';

const DISCLAIMER =
  'A COID is a user-selected platform identifier—not proof of identity, trademark ownership, endorsement, or affiliation.';

const PROVIDER_ICONS = {
  facebook: 'logo-facebook',
  github: 'logo-github',
  instagram: 'logo-instagram',
  linkedin: 'logo-linkedin',
  tiktok: 'logo-tiktok',
  x: 'logo-x',
  twitter: 'logo-twitter',
  youtube: 'logo-youtube',
  website: 'link',
  web: 'link',
};

function ProviderIcon({ provider }) {
  const name = String(provider || '').toLowerCase();

  return (
    <View style={styles.iconContainer}>
      <Ionicons
        name={PROVIDER_ICONS[name] || 'link'}
        size={22}
        color="#111111"
        style={styles.iconGlyph}
      />
    </View>
  );
}

export function CoidProfileContent({
  profile,
  resolvePath = (path) => path,
  qrUri,
  qrSource,
  imageSource,
  loadingQr = false,
  cardStyle,
}) {
  const [large, setLarge] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const masked = profile?.isCoidMasked === true;
  const coid = masked ? null : profile?.coid;

  const available =
    !masked &&
    (profile?.coidStatus == null ||
      profile?.coidStatus === 'active');

  const links = available
    ? (profile?.links || []).filter(
        (item) =>
          item?.url &&
          item?.forwardPath &&
          (item.status == null ||
            item.status === 'active') &&
          (item.providerStatus == null ||
            item.providerStatus === 'active')
      )
    : [];

  const resolvedImage =
    !masked &&
    profile?.isProfileImagePublic !== false
      ? imageSource ||
        (profile?.profileImagePath
          ? { uri: resolvePath(profile.profileImagePath) }
          : null)
      : null;

  const resolvedQr = available
    ? qrSource ||
      (qrUri
        ? { uri: qrUri }
        : profile?.qrCodePath
          ? { uri: resolvePath(profile.qrCodePath) }
          : null)
    : null;

  const profileLink =
    available && profile?.profilePath
      ? resolvePath(profile.profilePath)
      : null;

  const download =
    available && profile?.qrCodeDownloadPath
      ? resolvePath(profile.qrCodeDownloadPath)
      : null;

  const showPhone =
    available &&
    Boolean(profile?.phone) &&
    profile?.isPhonePublic !== false;


  const openDestination = async (path) => {
    const url = resolvePath(path);

    if (!url) return;

    try {
      await Linking.openURL(url);
    } catch (error) {
      console.warn('Could not open destination', error);
    }
  };

  if (!profile) return null;

  return (
    <View style={[styles.card, cardStyle]}>
      <View style={styles.profileTop}>
        <View style={styles.avatarFrame}>
          {resolvedImage && !imageFailed ? (
            <Image
              source={resolvedImage}
              contentFit="cover"
              style={styles.avatarImage}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <Text style={styles.fallbackText}>
              {(profile.name || 'C')
                .slice(0, 1)
                .toUpperCase()}
            </Text>
          )}
        </View>

        <Text style={styles.eyebrow}>COID PROFILE</Text>

        <Text style={styles.name}>
          {profile.name || 'CareOfID'}
        </Text>

        <Text style={styles.coid}>
          {coid ? `@${coid}` : 'COID unavailable'}
        </Text>
      </View>

      <View style={styles.divider} />

      <Text style={styles.disclaimer}>
        {DISCLAIMER}
      </Text>

      {showPhone && (
        <Text style={styles.phone}>{profile.phone}</Text>
      )}

      <Text style={styles.heading}>Links</Text>

      <View style={styles.linkList}>
        {links.map((item, index) => (
          <Pressable
            key={`${item.provider}-${index}`}
            accessibilityRole="link"
            accessibilityLabel={
              item.displayName || item.url
            }
            onPress={() =>
              openDestination(item.forwardPath)
            }
            style={styles.destination}
          >
            <ProviderIcon provider={item.provider} />

            <Text
              numberOfLines={2}
              style={styles.destinationText}
            >
              {item.url}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.shareHeading}>
        Share this COID
      </Text>

      {loadingQr && (
        <ActivityIndicator
          color="#0866D9"
          style={styles.qrLoading}
        />
      )}

      {resolvedQr && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enlarge QR code"
            onPress={() => setLarge(true)}
            style={styles.qrFrame}
          >
            <Image
              source={resolvedQr}
              contentFit="contain"
              style={styles.qr}
            />
          </Pressable>

          <Text style={styles.qrHint}>
            Tap QR code to enlarge
          </Text>

          <Modal
            visible={large}
            transparent
            animationType="fade"
            onRequestClose={() => setLarge(false)}
          >
            <Pressable
              accessibilityLabel="Close enlarged QR code"
              style={styles.modal}
              onPress={() => setLarge(false)}
            >
              <View style={styles.largeQrFrame}>
                <Image
                  source={resolvedQr}
                  contentFit="contain"
                  style={styles.largeQr}
                />
              </View>
            </Pressable>
          </Modal>
        </>
      )}

      {!!download && (
        <ExternalLink
          href={download}
          style={styles.profileLink}
        >
          Download COID QR code
        </ExternalLink>
      )}

      {!!profileLink && (
        <ExternalLink
          href={profileLink}
          style={styles.profileLink}
        >
          Permanent COID Profile link
        </ExternalLink>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 2,
    marginTop: 8,
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0D1D8',
    borderRadius: 12,
    shadowColor: '#64748B',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  profileTop: {
    alignItems: 'center',
  },
  avatarFrame: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: '#0866D9',
    padding: 5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
  },
  fallbackText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0866D9',
  },
  eyebrow: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#52647A',
    marginTop: 7,
    includeFontPadding: false,
  },
  name: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    color: '#142334',
    marginTop: 2,
    textAlign: 'center',
    includeFontPadding: false,
  },
  coid: {
    fontSize: 14,
    lineHeight: 19,
    color: '#142334',
    textAlign: 'center',
    includeFontPadding: false,
  },
  divider: {
    height: 1,
    backgroundColor: '#D0D1D8',
    marginTop: 22,
    marginBottom: 10,
  },
  disclaimer: {
    fontSize: 12,
    lineHeight: 16,
    color: '#52647A',
    textAlign: 'center',
    includeFontPadding: false,
  },
  phone: {
    fontSize: 12,
    color: '#52647A',
    textAlign: 'center',
    marginTop: 6,
  },
  heading: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    color: '#142334',
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 3,
    includeFontPadding: false,
  },
  linkList: {
    gap: 5,
  },
  destination: {
    width: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#D0D1D8',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  iconContainer: {
    width: 24,
    height: 24,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: {
    width: 24,
    height: 24,
    lineHeight: 24,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  destinationText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: '#52647A',
    includeFontPadding: false,
  },
  shareHeading: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    color: '#142334',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 5,
  },
  qrFrame: {
    width: 133,
    height: 160,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#111111',
    backgroundColor: '#FFFFFF',
    padding: 4,
  },
  qr: {
    width: '100%',
    height: '100%',
  },
  qrLoading: {
    marginVertical: 12,
  },
  qrHint: {
    fontSize: 11,
    lineHeight: 16,
    color: '#52647A',
    textAlign: 'center',
    marginTop: 6,
  },
  profileLink: {
    alignSelf: 'center',
    fontSize: 12,
    lineHeight: 20,
    color: '#005A9C',
    textDecorationLine: 'underline',
  },
  modal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  largeQrFrame: {
    width: '100%',
    maxWidth: 350,
    aspectRatio: 0.83,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
  },
  largeQr: {
    width: '100%',
    height: '100%',
  },
});
