import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = '@careofid/onboarding-completed';

export const onboardingStorage = {
  async isCompleted() {
    return (await AsyncStorage.getItem(ONBOARDING_KEY)) === 'true';
  },
  async setCompleted(completed) {
    await AsyncStorage.setItem(ONBOARDING_KEY, completed ? 'true' : 'false');
  },
  async clear() {
    await AsyncStorage.removeItem(ONBOARDING_KEY);
  },
};
