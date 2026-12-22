import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';

import { AppButton } from '@/components/AppButton';
import {
  getCustomerProfileImage,
  removeCustomerProfileImage,
  uploadCustomerProfileImage,
} from '@/services/api/customer-profile';
import { prepareProfileImage } from '@/services/profile/profile-image';
import { getCustomerGeneration } from '@/services/auth/customer-session';

function responseMessage(error, fallback) {
  const message = error.response?.data?.error?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

export function CustomerProfileImage({ profile, onProfileChange, refreshKey }) {
  const [imageUri, setImageUri] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [imageReloadKey, setImageReloadKey] = useState(0);
  const active = useRef(false);
  const imageRequestId = useRef(0);
  const operationInFlight = useRef(false);
  const uploadRefreshPending = useRef(false);

  const loadImage = useCallback(async (hasImage, wasUploaded = false) => {
    const id = ++imageRequestId.current;
    const generation = getCustomerGeneration();
    const isCurrent = () => active.current
      && id === imageRequestId.current
      && generation === getCustomerGeneration();
    setError('');
    setImageLoadFailed(false);
    if (!hasImage) {
      if (isCurrent()) {
        setImageUri(null);
        setImageLoading(false);
      }
      return true;
    }

    setImageLoading(true);
    try {
      const nextImage = await getCustomerProfileImage();
      if (!isCurrent()) return false;
      setImageUri(nextImage);
      setImageLoadFailed(false);
      if (wasUploaded) setNotice('Profile image uploaded and refreshed.');
      return true;
    } catch (failure) {
      if (isCurrent()) {
        setImageUri(null);
        setImageLoadFailed(true);
        setError(responseMessage(failure, 'Could not load your profile image. Please try again.'));
        if (wasUploaded) setNotice('Profile image uploaded, but the displayed image could not be refreshed.');
      }
      return false;
    } finally {
      if (isCurrent()) setImageLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    active.current = true;
    const wasUploaded = uploadRefreshPending.current;
    uploadRefreshPending.current = false;
    Promise.resolve().then(() => {
      if (current && active.current) loadImage(profile.hasProfileImage === true, wasUploaded);
    });
    return () => {
      current = false;
      active.current = false;
      imageRequestId.current += 1;
    };
  }, [imageReloadKey, loadImage, profile.hasProfileImage, refreshKey]);

  async function chooseAndUpload() {
    if (operationInFlight.current || working) return;
    operationInFlight.current = true;
    setWorking(true);
    setError('');
    setImageLoadFailed(false);
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError(permission.canAskAgain
            ? 'Photo library access is required to choose a profile image.'
            : 'Photo library access was denied. Enable it in your device settings to choose an image.');
          return;
        }
      }

      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
        preferredAssetRepresentationMode: 'compatible',
      });
      if (selection.canceled || !selection.assets?.length) {
        setNotice('Image selection cancelled. Your current profile image was kept.');
        return;
      }

      const prepared = await prepareProfileImage(selection.assets[0]);
      if (!active.current || generation !== getCustomerGeneration()) return;
      await uploadCustomerProfileImage(prepared);
      if (!active.current || generation !== getCustomerGeneration()) return;

      uploadRefreshPending.current = true;
      setImageUri(null);
      onProfileChange({ ...profile, hasProfileImage: true });
      setNotice('Profile image uploaded. Refreshing...');
      setImageReloadKey((current) => current + 1);
    } catch (failure) {
      if (active.current && generation === getCustomerGeneration()) {
        setError(responseMessage(failure, failure instanceof Error
          ? failure.message
          : 'Could not upload your profile image. Please try again.'));
      }
    } finally {
      operationInFlight.current = false;
      if (active.current) setWorking(false);
    }
  }

  async function removeImage() {
    if (operationInFlight.current || working || !profile.hasProfileImage) return;
    operationInFlight.current = true;
    setWorking(true);
    setError('');
    setImageLoadFailed(false);
    setNotice('');
    const generation = getCustomerGeneration();
    try {
      await removeCustomerProfileImage();
      if (!active.current || generation !== getCustomerGeneration()) return;
      uploadRefreshPending.current = false;
      setImageUri(null);
      onProfileChange({ ...profile, hasProfileImage: false, isProfileImagePublic: false });
      setNotice('Profile image removed.');
      setImageReloadKey((current) => current + 1);
    } catch (failure) {
      if (active.current && generation === getCustomerGeneration()) {
        setError(responseMessage(failure, 'Could not remove your profile image. Please try again.'));
      }
    } finally {
      operationInFlight.current = false;
      if (active.current) setWorking(false);
    }
  }

  const buttonsDisabled = working;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Profile image</Text>
      {imageUri ? (
        <Image
          accessibilityLabel="Your profile image"
          cachePolicy="none"
          contentFit="cover"
          source={{ uri: imageUri }}
          style={styles.image}
        />
      ) : (
        <View
          accessibilityLabel={profile.hasProfileImage ? 'Profile image unavailable' : 'No profile image'}
          style={styles.placeholder}
        >
          <Text style={styles.placeholderText}>{profile.hasProfileImage ? 'Image unavailable' : 'No image'}</Text>
        </View>
      )}
      {imageLoading && <ActivityIndicator accessibilityLabel="Loading profile image" color="#146c73" />}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
      <AppButton
        label={working ? 'Please wait...' : profile.hasProfileImage ? 'Change profile image' : 'Upload profile image'}
        onPress={chooseAndUpload}
        disabled={buttonsDisabled}
      />
      {profile.hasProfileImage && (
        <AppButton label="Remove profile image" secondary onPress={removeImage} disabled={buttonsDisabled} />
      )}
      {profile.hasProfileImage && imageLoadFailed && !imageLoading && (
        <AppButton
          label="Retry loading image"
          secondary
          onPress={() => loadImage(true)}
          disabled={buttonsDisabled}
        />
      )}
      <Text style={styles.help}>JPEG, PNG, or WebP; at most 2 MiB and 64-4096 pixels per side.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 22, gap: 12, marginVertical: 12 },
  title: { color: '#172b2b', fontSize: 20, fontWeight: '700' },
  image: { width: 120, height: 120, borderRadius: 60, alignSelf: 'center', backgroundColor: '#e6efed' },
  placeholder: { width: 120, height: 120, borderRadius: 60, alignSelf: 'center', backgroundColor: '#e6efed', alignItems: 'center', justifyContent: 'center', padding: 12 },
  placeholderText: { color: '#5a6e6b', fontSize: 14, textAlign: 'center' },
  help: { color: '#5a6e6b', fontSize: 14, lineHeight: 20 },
  notice: { color: '#146c73', lineHeight: 22 },
  error: { color: '#a22', lineHeight: 22 },
});
