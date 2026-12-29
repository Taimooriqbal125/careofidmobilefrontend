import { adminRequest } from '@/services/auth/admin-session';

function settings(response) {
  const data = response.data?.data;
  if (response.data?.success !== true || !Number.isInteger(data?.freeLimit)
    || data.freeLimit < 1 || data.freeLimit > 100 || !Array.isArray(data.history)
    || !Number.isInteger(data.historyLimit) || data.historyLimit < 0
    || !data.history.every(entry => Number.isSafeInteger(entry?.id)
      && Number.isInteger(entry.oldLimit) && Number.isInteger(entry.newLimit)
      && typeof entry.changedAt === 'string' && typeof entry.reason === 'string')) {
    throw new Error('Invalid destination limit response');
  }
  return data;
}

export async function getFreeDestinationLimit() {
  return settings(await adminRequest({ method: 'get', url: '/settings/destination-limit' }));
}

export async function saveFreeDestinationLimit(limit, reason, currentPassword) {
  const data = settings(await adminRequest({
    method: 'post', url: '/settings/destination-limit',
    data: { limit, reason, currentPassword },
  }, { retryUnauthorized: false }));
  if (typeof data.message !== 'string') throw new Error('The save could not be confirmed.');
  return data;
}
