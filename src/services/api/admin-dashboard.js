import { adminRequest } from '@/services/auth/admin-session';

const validCount = (value) => Number.isSafeInteger(value) && value >= 0;

export async function getAdminDashboard() {
  const response = await adminRequest({ method: 'get', url: '/dashboard' });
  const data = response.data?.data;
  if (response.data?.success !== true || !data?.summary || typeof data.summary !== 'object' || Array.isArray(data.summary)
    || !Number.isInteger(data.admin?.id) || !['viewer', 'admin', 'superadmin'].includes(data.admin?.role)) {
    throw new Error('Invalid admin dashboard response');
  }
  const summary = data.summary;
  const count = (key) => validCount(summary[key]) ? summary[key] : null;
  const hasPaid = data.admin.role === 'superadmin'
    && (Object.prototype.hasOwnProperty.call(summary, 'paidSubscriptions') || Object.prototype.hasOwnProperty.call(summary, 'activePaidSubscriptions'));
  return {
    admin: data.admin,
    pendingClaims: count('pendingClaims'),
    pendingCoidChanges: count('pendingCoidChanges'),
    openContactTickets: count('openContactTickets'),
    providersPendingReview: count('providersPendingReview'),
    paid: hasPaid ? { total: count('paidSubscriptions'), active: count('activePaidSubscriptions') } : null,
  };
}
