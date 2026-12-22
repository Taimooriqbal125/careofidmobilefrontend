import { Platform } from 'react-native';
import { getCustomerMe, refreshCustomerToken } from '@/services/api/customer-auth';
import { secureStorage } from '@/services/storage/secure-storage';
import { store } from '@/store';
import { customerRestoring, customerRestoreFailed, customerSignedIn, customerSignedOut } from '@/store/slices/customer-session-slice';

const REFRESH_KEY = 'customer.refreshToken';
let accessToken = null;
let refreshToken = null;
let generation = 0;
let storageQueue = Promise.resolve();
let refreshInFlight = null;
let restoreInFlight = null;
let clearPending = false;

function queueStorage(operation) {
  const result = storageQueue.then(operation);
  storageQueue = result.catch(() => {});
  return result;
}
function ensureCurrent(version) {
  if (version !== generation) throw new Error('Customer session changed');
}
function tokenPair(response) {
  const pair = response.data?.data;
  if (response.data?.success !== true || typeof pair?.accessToken !== 'string' || !pair.accessToken.trim() || typeof pair.refreshToken !== 'string' || !pair.refreshToken.trim()) throw new Error('Invalid customer session response');
  return pair;
}
async function saveRefresh(token, version) {
  ensureCurrent(version);
  refreshToken = token;
  if (Platform.OS !== 'web') {
    await queueStorage(async () => { ensureCurrent(version); await secureStorage.set(REFRESH_KEY, token); });
  }
  ensureCurrent(version);
  refreshToken = token;
}
export function getCustomerToken() { return accessToken; }
export function getCustomerGeneration() { return generation; }
export function beginCustomerLogin() {
  generation += 1;
  accessToken = null;
  refreshToken = null;
  return generation;
}
export function cancelCustomerLogin(version) {
  if (version === generation) generation += 1;
}
export async function completeCustomerLogin(response, version) {
  const pair = tokenPair(response);
  ensureCurrent(version);
  await getCustomerMe(pair.accessToken);
  ensureCurrent(version);
  await saveRefresh(pair.refreshToken, version);
  ensureCurrent(version);
  accessToken = pair.accessToken;
  clearPending = false;
  store.dispatch(customerSignedIn());
}
export async function signOutCustomer() {
  const version = ++generation;
  clearPending = true;
  accessToken = null;
  refreshToken = null;
  store.dispatch(customerRestoring());
  try {
    if (Platform.OS !== 'web') await queueStorage(() => secureStorage.remove(REFRESH_KEY));
    ensureCurrent(version);
    clearPending = false;
    store.dispatch(customerSignedOut());
  } catch (error) {
    if (version === generation) store.dispatch(customerRestoreFailed());
    throw error;
  }
}
async function rotate(version, credential) {
  try {
    const response = await refreshCustomerToken(credential);
    ensureCurrent(version);
    const pair = tokenPair(response);
    // Rotation consumes the old credential. Save the replacement before /me.
    await saveRefresh(pair.refreshToken, version);
    await getCustomerMe(pair.accessToken);
    ensureCurrent(version);
    accessToken = pair.accessToken;
    store.dispatch(customerSignedIn());
    return accessToken;
  } catch (error) {
    if (version !== generation) throw error;
    if (error.response?.status === 401 && error.response?.data?.error?.code === 'invalid_refresh_token') await signOutCustomer();
    throw error;
  }
}
export function refreshCustomerSession() {
  const version = generation;
  if (refreshInFlight?.version === version) return refreshInFlight.promise;
  const credential = refreshToken;
  if (!credential) return Promise.reject(new Error('Customer refresh credential unavailable'));
  const promise = rotate(version, credential).finally(() => {
    if (refreshInFlight?.promise === promise) refreshInFlight = null;
  });
  refreshInFlight = { version, promise };
  return promise;
}
export function restoreCustomerSession() {
  if (restoreInFlight) return restoreInFlight;
  if (clearPending) return signOutCustomer().catch(() => {});
  const version = generation;
  store.dispatch(customerRestoring());
  const promise = (async () => {
    try {
      const credential = refreshToken || (Platform.OS === 'web' ? null : await queueStorage(() => secureStorage.get(REFRESH_KEY)));
      ensureCurrent(version);
      if (!credential) { store.dispatch(customerSignedOut()); return; }
      refreshToken = credential;
      await refreshCustomerSession();
    } catch {
      if (version === generation) store.dispatch(customerRestoreFailed());
    }
  })().finally(() => { if (restoreInFlight === promise) restoreInFlight = null; });
  restoreInFlight = promise;
  return promise;
}
