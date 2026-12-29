import { Platform } from 'react-native';

import { adminApiClient, adminApiPath } from '@/services/api/admin-client';
import { getAdminMe, refreshAdminTokens, revokeAdminAccess, validateAdminProfile } from '@/services/api/admin-auth';
import { secureStorage } from '@/services/storage/secure-storage';
import { store } from '@/store';
import { adminRestoreFailed, adminRestoring, adminSignedIn, adminSignedOut } from '@/store/slices/admin-session-slice';

const ACCESS_KEY = 'admin.accessToken';
const REFRESH_KEY = 'admin.refreshToken';
let accessToken = null;
let refreshToken = null;
let generation = 0;
let storageQueue = Promise.resolve();
let refreshInFlight = null;
let restoreInFlight = null;
let signOutInFlight = null;

function queueStorage(operation) {
  const result = storageQueue.then(operation);
  storageQueue = result.catch(() => {});
  return result;
}

function ensureCurrent(version) {
  if (version !== generation) throw new Error('Admin session changed');
}

function tokenPair(tokens) {
  if (
    !tokens || !/^[a-f0-9]{64}$/i.test(tokens.accessToken || '') ||
    !/^[a-f0-9]{64}$/i.test(tokens.refreshToken || '') ||
    tokens.tokenType !== 'Bearer' || !Number.isInteger(tokens.expiresIn) || tokens.expiresIn <= 0
  ) {
    throw new Error('Invalid admin token response');
  }
  return tokens;
}

function isInvalidRefresh(error) {
  return error.response?.status === 401 && error.response?.data?.error?.code === 'invalid_refresh_token';
}

function needsRefresh(error) {
  return error.response?.status === 401 && error.response?.data?.error?.code === 'unauthorized';
}

async function saveTokens(tokens, version) {
  ensureCurrent(version);
  if (Platform.OS !== 'web') {
    await queueStorage(async () => {
      ensureCurrent(version);
      await secureStorage.set(ACCESS_KEY, tokens.accessToken);
      ensureCurrent(version);
      await secureStorage.set(REFRESH_KEY, tokens.refreshToken);
    });
  }
  ensureCurrent(version);
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
}

async function removeRefresh(version) {
  ensureCurrent(version);
  if (Platform.OS !== 'web') {
    await queueStorage(async () => {
      ensureCurrent(version);
      const results = await Promise.allSettled([
        secureStorage.remove(ACCESS_KEY),
        secureStorage.remove(REFRESH_KEY),
      ]);
      ensureCurrent(version);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) throw failed.reason;
    });
  }
  ensureCurrent(version);
}

async function expireRefresh(version) {
  accessToken = null;
  refreshToken = null;
  try {
    await removeRefresh(version);
    store.dispatch(adminSignedOut());
  } catch (error) {
    if (version === generation) store.dispatch(adminRestoreFailed());
    throw error;
  }
}

async function rejectUnstoredTokens(tokens, version) {
  accessToken = null;
  refreshToken = null;
  let storageCleanupFailed = false;
  let serverRevocationFailed = false;
  if (version === generation) {
    try {
      await removeRefresh(version);
    } catch {
      storageCleanupFailed = true;
    }
  }
  try {
    await revokeAdminAccess(tokens.accessToken);
  } catch {
    serverRevocationFailed = true;
  }
  if (version === generation) store.dispatch(adminRestoreFailed());
  const failure = new Error('The admin session could not be stored securely.');
  failure.storageCleanupFailed = storageCleanupFailed;
  failure.serverRevocationFailed = serverRevocationFailed;
  throw failure;
}

async function rotate(version, credential) {
  try {
    const pair = tokenPair(await refreshAdminTokens(credential));
    ensureCurrent(version);
    try {
      await saveTokens(pair, version);
    } catch {
      return await rejectUnstoredTokens(pair, version);
    }
    const admin = await getAdminMe(pair.accessToken);
    ensureCurrent(version);
    accessToken = pair.accessToken;
    store.dispatch(adminSignedIn(admin));
    return accessToken;
  } catch (error) {
    if (version !== generation) throw error;
    if (isInvalidRefresh(error)) {
      await expireRefresh(version);
    } else {
      store.dispatch(adminRestoreFailed());
    }
    throw error;
  }
}

export function getAdminToken() {
  return accessToken;
}

export function getAdminGeneration() {
  return generation;
}

export async function beginAdminLogin() {
  const version = ++generation;
  accessToken = null;
  refreshToken = null;
  store.dispatch(adminSignedOut());
  try {
    await removeRefresh(version);
  } catch (error) {
    if (version === generation) store.dispatch(adminRestoreFailed());
    throw error;
  }
  return version;
}

export function cancelAdminLogin(version) {
  if (version !== generation) return;
  generation += 1;
  accessToken = null;
  refreshToken = null;
  store.dispatch(adminSignedOut());
}

export async function completeAdminLogin(adminResponse, tokensResponse, version) {
  const admin = validateAdminProfile(adminResponse);
  const tokens = tokenPair(tokensResponse);
  ensureCurrent(version);
  try {
    await saveTokens(tokens, version);
  } catch {
    return rejectUnstoredTokens(tokens, version);
  }
  ensureCurrent(version);
  accessToken = tokens.accessToken;
  store.dispatch(adminSignedIn(admin));
}

export function refreshAdminSession() {
  const version = generation;
  if (refreshInFlight?.version === version) return refreshInFlight.promise;
  const credential = refreshToken;
  if (!credential) return Promise.reject(new Error('Admin refresh credential unavailable'));
  const promise = rotate(version, credential).finally(() => {
    if (refreshInFlight?.promise === promise) refreshInFlight = null;
  });
  refreshInFlight = { version, promise };
  return promise;
}

export function restoreAdminSession() {
  if (restoreInFlight) return restoreInFlight;
  const version = generation;
  store.dispatch(adminRestoring());
  const promise = (async () => {
    try {
      const credential = refreshToken || (Platform.OS === 'web' ? null : await queueStorage(() => secureStorage.get(REFRESH_KEY)));
      ensureCurrent(version);
      if (!credential) {
        store.dispatch(adminSignedOut());
        return;
      }
      refreshToken = credential;
      await refreshAdminSession();
    } catch (error) {
      if (version === generation && !isInvalidRefresh(error)) store.dispatch(adminRestoreFailed());
    }
  })().finally(() => {
    if (restoreInFlight === promise) restoreInFlight = null;
  });
  restoreInFlight = promise;
  return promise;
}

async function sendAdminRequest(config, token, version) {
  ensureCurrent(version);
  const headers = { ...config.headers, Authorization: `Bearer ${token}` };
  return adminApiClient.request({ ...config, url: adminApiPath(config.url), headers });
}

export async function adminRequest(config, { retryUnauthorized = true } = {}) {
  const version = generation;
  let token = accessToken;
  if (!token && refreshToken) token = await refreshAdminSession();
  if (!token) throw new Error('Admin session is unavailable');
  try {
    return await sendAdminRequest(config, token, version);
  } catch (error) {
    if (!retryUnauthorized || !needsRefresh(error) || version !== generation) throw error;
    // A different request may already have rotated the token while this 401
    // was in flight. Reuse that token instead of rotating the new pair again.
    token = accessToken && accessToken !== token ? accessToken : await refreshAdminSession();
    ensureCurrent(version);
    return sendAdminRequest(config, token, version);
  }
}

async function performAdminSignOut(localOnly = false) {
  let remoteError = null;
  try {
    if (!localOnly && (accessToken || refreshToken)) {
      if (!accessToken && refreshToken) await refreshAdminSession();
      await adminRequest({ method: 'post', url: '/auth/logout' });
    }
  } catch (error) {
    remoteError = error;
  }

  const version = ++generation;
  accessToken = null;
  refreshToken = null;
  store.dispatch(adminRestoring());
  try {
    await removeRefresh(version);
    store.dispatch(adminSignedOut());
  } catch (error) {
    if (version === generation) store.dispatch(adminRestoreFailed());
    throw error;
  }

  if (remoteError) {
    const failure = new Error('Signed out on this device, but the server could not confirm logout.');
    failure.localSignOutCompleted = true;
    throw failure;
  }
}

export function signOutAdmin() {
  if (signOutInFlight) return signOutInFlight;
  const promise = performAdminSignOut().finally(() => {
    if (signOutInFlight === promise) signOutInFlight = null;
  });
  signOutInFlight = promise;
  return promise;
}

// Password changes revoke the server tokens before this local cleanup runs.
export function clearAdminSessionAfterPasswordChange(version) {
  ensureCurrent(version);
  return performAdminSignOut(true);
}
