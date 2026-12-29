import { adminRequest } from '@/services/auth/admin-session';

function validClaim(item) {
  return Number.isSafeInteger(item?.id) && item.id > 0
    && typeof item.coid === 'string' && typeof item.claimant === 'string'
    && typeof item.email === 'string' && typeof item.status === 'string';
}

async function getClaims(status) {
  const response = await adminRequest({ method: 'get', url: '/claims', params: { status } });
  const data = response.data?.data;
  if (response.data?.success !== true || !Array.isArray(data?.claims)
    || !data.claims.every((item) => validClaim(item) && item.status === status)
    || !Number.isInteger(data.count) || data.count !== data.claims.length) {
    throw new Error('Invalid claims response');
  }
  return data.claims;
}

export function getPendingClaims() {
  return getClaims('pending');
}

export async function getClaimDecisionHistory() {
  // The API caps each list, so fetch each final status separately.
  const groups = await Promise.all(['approved', 'rejected', 'superseded'].map(getClaims));
  return groups.flat().sort((a, b) =>
    (b.processedAt || '').localeCompare(a.processedAt || '') || b.id - a.id);
}

export async function getClaimDetail(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid claim ID');
  const response = await adminRequest({ method: 'get', url: `/claims/${id}` });
  const claim = response.data?.data?.claim;
  if (response.data?.success !== true || !validClaim(claim) || claim.id !== id) throw new Error('Invalid claim response');
  return claim;
}

export async function decideClaim(id, decision, reason, currentPassword) {
  if (!Number.isSafeInteger(id) || id < 1 || !['approve', 'reject'].includes(decision)) throw new Error('Invalid claim decision');
  const response = await adminRequest({ method: 'post', url: `/claims/${id}/${decision}`, data: { reason, currentPassword } }, { retryUnauthorized: false });
  const claim = response.data?.data?.claim;
  if (response.data?.success !== true || !validClaim(claim) || claim.id !== id || claim.status !== (decision === 'approve' ? 'approved' : 'rejected')) throw new Error('Claim decision could not be confirmed');
  return claim;
}
