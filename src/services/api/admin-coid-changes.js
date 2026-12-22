import { adminRequest } from '@/services/auth/admin-session';

function validRequest(item) {
  return Number.isSafeInteger(item?.id) && item.id > 0
    && typeof item.currentCoid === 'string' && typeof item.requestedCoid === 'string'
    && typeof item.name === 'string' && typeof item.email === 'string'
    && typeof item.reason === 'string' && ['pending', 'approved', 'rejected', 'cancelled'].includes(item.status)
    && (item.submittedAt === null || typeof item.submittedAt === 'string')
    && (item.processedAt === null || typeof item.processedAt === 'string')
    && (item.processedBy === null || typeof item.processedBy === 'string')
    && (item.decisionReason === null || typeof item.decisionReason === 'string');
}

export async function getPendingCoidChanges() {
  const response = await adminRequest({ method: 'get', url: '/coid-change-requests', params: { status: 'pending' } });
  const data = response.data?.data;
  if (response.data?.success !== true || !Array.isArray(data?.requests) || !data.requests.every((item) => validRequest(item) && item.status === 'pending') || !Number.isInteger(data.count) || data.count !== data.requests.length) {
    throw new Error('Invalid COID change list response');
  }
  return data.requests;
}

export async function getCoidChangeDetail(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid request ID');
  const response = await adminRequest({ method: 'get', url: `/coid-change-requests/${id}` });
  const item = response.data?.data?.request;
  if (response.data?.success !== true || !validRequest(item) || item.id !== id) throw new Error('Invalid COID change detail response');
  return item;
}

export async function decideCoidChange(id, decision, reason, currentPassword) {
  if (!Number.isSafeInteger(id) || id < 1 || !['approve', 'reject'].includes(decision)) throw new Error('Invalid decision');
  const response = await adminRequest({ method: 'post', url: `/coid-change-requests/${id}/${decision}`, data: { reason, currentPassword } }, { retryUnauthorized: false });
  const item = response.data?.data?.request;
  if (response.data?.success !== true || !validRequest(item) || item.id !== id || item.status !== (decision === 'approve' ? 'approved' : 'rejected')) {
    throw new Error('Decision result could not be confirmed');
  }
  return item;
}
