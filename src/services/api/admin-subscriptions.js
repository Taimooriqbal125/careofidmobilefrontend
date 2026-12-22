import { adminRequest } from '@/services/auth/admin-session';

function validSubscription(row) {
  return Number.isSafeInteger(row?.id) && row.id > 0 && Number.isSafeInteger(row.userId) && row.userId > 0
    && typeof row.status === 'string' && typeof row.cancelAtPeriodEnd === 'boolean'
    && ['email', 'coid', 'effectiveAt', 'expiresAt', 'graceEndsAt', 'refundStatus'].every((key) => row[key] === null || typeof row[key] === 'string');
}

export async function getAdminSubscriptions(status = 'all', page = 1) {
  if (!['all', 'active'].includes(status) || !Number.isSafeInteger(page) || page < 1) throw new Error('Invalid subscription filter');
  const response = await adminRequest({ method: 'get', url: '/subscriptions', params: { status, page } });
  const data = response.data?.data;
  const pagination = data?.pagination;
  if (response.data?.success !== true || !Array.isArray(data?.subscriptions)
    || !data.subscriptions.every((row) => validSubscription(row) && (status !== 'active' || row.status === 'active'))
    || pagination?.page !== page || !Number.isSafeInteger(pagination.perPage) || pagination.perPage < 1
    || !Number.isSafeInteger(pagination.total) || pagination.total < 0 || data.subscriptions.length > pagination.perPage) throw new Error('Invalid subscriptions response');
  return { rows: data.subscriptions.map(({ id, userId, email, coid, status: state, cancelAtPeriodEnd, effectiveAt, expiresAt, graceEndsAt, refundStatus }) => ({ id, userId, email, coid, status: state, cancelAtPeriodEnd, effectiveAt, expiresAt, graceEndsAt, refundStatus })), page, perPage: pagination.perPage, total: pagination.total };
}
