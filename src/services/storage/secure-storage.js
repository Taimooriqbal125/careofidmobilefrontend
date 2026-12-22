import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// SecureStore has no web implementation. Never silently fall back to unencrypted storage.
function assertSupported() {
  if (Platform.OS === 'web') {
    throw new Error('Secure storage is not available on web.');
  }
}

export const secureStorage = {
  async get(key) {
    assertSupported();
    return SecureStore.getItemAsync(key);
  },
  async set(key, value) {
    assertSupported();
    return SecureStore.setItemAsync(key, value);
  },
  async remove(key) {
    assertSupported();
    return SecureStore.deleteItemAsync(key);
  },
};
