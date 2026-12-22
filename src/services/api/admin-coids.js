import { adminRequest } from '@/services/auth/admin-session';

function validCoid(item) {
  return Number.isSafeInteger(item?.id) && item.id > 0 && typeof item.coid === 'string'
    && typeof item.firstName === 'string' && typeof item.status === 'string'
    && typeof item.isMasked === 'boolean' && typeof item.isClaimable === 'boolean';
}
export async function listAdminCoids({ q, status, type, visibility, page }) {
  const response = await adminRequest({ method: 'get', url: '/coids', params: { q, status, type, visibility, page, perPage: 25 } });
  const data = response.data?.data;
  if (response.data?.success !== true || !Array.isArray(data?.coids) || !data.coids.every(validCoid) || data.pagination?.page !== page || !Number.isSafeInteger(data.pagination?.total) || !Number.isSafeInteger(data.pagination?.perPage)) throw new Error('Invalid COID list response');
  return { rows: data.coids, ...data.pagination };
}
export async function getAdminCoid(id) {
  const response = await adminRequest({ method: 'get', url: `/coids/${id}` });
  const coid = response.data?.data?.coid;
  if (response.data?.success !== true || !validCoid(coid) || coid.id !== id) throw new Error('Invalid COID response');
  return coid;
}
export async function getAdminCoidHistory(id) {
  const response = await adminRequest({ method: 'get', url: `/coids/${id}/history` });
  const data = response.data?.data;
  if (response.data?.success !== true || data?.coidId !== id || !Array.isArray(data.history) || !data.history.every((item) => typeof item?.action === 'string' && typeof item?.createdAt === 'string')) throw new Error('Invalid history response');
  return data.history;
}
function parseDestinations(response, id, requireVersion = false) {
  const data = response.data?.data;
  const nullableString = (value) => value === null || typeof value === 'string';
  if (response.data?.success !== true || data?.coidId !== id || !Array.isArray(data.items)
    || !data.items.every((item) => Number.isSafeInteger(item?.providerId) && item.providerId > 0
      && typeof item.value === 'string' && typeof item.destinationStatus === 'string'
      && ['slug', 'displayName', 'inputKind', 'providerStatus'].every((key) => nullableString(item[key])))) {
    throw new Error('Invalid destinations response');
  }
  if (requireVersion && (!Number.isSafeInteger(data.version) || data.version < 0 || !/^[a-f0-9]{64}$/i.test(data.providerRulesVersion || ''))) throw new Error('Versioned destination editing is unavailable');
  return { coidId: id, items: data.items, version: data.version, providerRulesVersion: data.providerRulesVersion };
}
export async function getAdminCoidDestinations(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid COID ID');
  const response = await adminRequest({ method: 'get', url: `/coids/${id}/destinations` });
  return parseDestinations(response, id).items;
}
export async function getAdminCoidDestinationSnapshot(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid COID ID');
  const response = await adminRequest({ method: 'get', url: `/coids/${id}/destinations` });
  return parseDestinations(response, id, true);
}
export async function updateAdminCoidDestinations(id, snapshot, edits, reason, currentPassword) {
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(snapshot?.version) || snapshot.version < 0
    || !/^[a-f0-9]{64}$/i.test(snapshot.providerRulesVersion || '') || !Array.isArray(edits) || !edits.length) throw new Error('Invalid destination update');
  const response = await adminRequest({ method: 'patch', url: `/coids/${id}/destinations`, data: { version: snapshot.version, providerRulesVersion: snapshot.providerRulesVersion, edits, reason, currentPassword } }, { retryUnauthorized: false });
  return parseDestinations(response, id, true);
}
export async function updateAdminCoid(id, data) {
  const response = await adminRequest({ method: 'patch', url: `/coids/${id}`, data }, { retryUnauthorized: false });
  if (response.data?.success !== true || !validCoid(response.data?.data?.coid) || response.data.data.coid.id !== id) throw new Error('Update could not be confirmed');
  return response.data.data.coid;
}
export async function deactivateAdminCoid(id, data) {
  const response = await adminRequest({ method: 'delete', url: `/coids/${id}/deactivate`, data }, { retryUnauthorized: false });
  if (response.data?.success !== true || typeof response.data?.data?.message !== 'string') throw new Error('Deactivation could not be confirmed');
}

export async function createAdminPlaceholder(data) {
  const response = await adminRequest({ method: 'post', url: '/placeholders', data }, { retryUnauthorized: false });
  const placeholder = response.data?.data?.placeholder;
  if (response.status !== 201 || response.data?.success !== true || !Number.isSafeInteger(placeholder?.id) || placeholder.id < 1 || typeof placeholder.coid !== 'string' || typeof placeholder.isClaimable !== 'boolean') throw new Error('Creation could not be confirmed');
  return placeholder;
}
