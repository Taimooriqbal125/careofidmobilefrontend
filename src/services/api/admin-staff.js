import { adminRequest } from '@/services/auth/admin-session';

function validateAccount(account, kind, created = false) {
  const roles = kind === 'staff' ? ['admin', 'viewer'] : ['superadmin'];
  if (!Number.isSafeInteger(account?.id) || account.id < 1 || typeof account.email !== 'string' || typeof account.displayName !== 'string' || !roles.includes(account.role) || !['active', 'suspended', 'disabled'].includes(account.status) || typeof account.mfaEnabled !== 'boolean' || (!created && account.lastLoginAt !== null && typeof account.lastLoginAt !== 'string')) throw new Error('Invalid administrator response');
  return account;
}
export async function listAdministrators(kind, q, page) {
  const response = await adminRequest({ method: 'get', url: `/${kind}`, params: { q, page } });
  const data = response.data?.data; const pagination = data?.pagination;
  if (response.data?.success !== true || !Array.isArray(data?.[kind]) || pagination?.page !== page || !Number.isSafeInteger(pagination?.perPage) || pagination.perPage < 1 || !Number.isSafeInteger(pagination?.total) || pagination.total < 0) throw new Error('Invalid administrator list');
  return { rows: data[kind].map((item) => validateAccount(item, kind)), ...pagination };
}
export async function getAdministrator(kind, id) {
  const response = await adminRequest({ method: 'get', url: `/${kind}/${id}` });
  const item = response.data?.data?.[kind === 'staff' ? 'staff' : 'superadmin'];
  if (response.data?.success !== true || item?.id !== id) throw new Error('Invalid administrator response');
  return validateAccount(item, kind);
}
export async function createAdministrator(kind, data) {
  const response = await adminRequest({ method: 'post', url: `/${kind}`, data }, { retryUnauthorized: false });
  const item = response.data?.data?.[kind === 'staff' ? 'staff' : 'superadmin'];
  if (response.status !== 201 || response.data?.success !== true) throw new Error('Creation could not be confirmed');
  return validateAccount(item, kind, true);
}
export async function updateStaff(id, data) {
  const response = await adminRequest({ method: 'patch', url: `/staff/${id}`, data }, { retryUnauthorized: false });
  const item = response.data?.data?.staff;
  if (response.data?.success !== true || item?.id !== id) throw new Error('Update could not be confirmed');
  return validateAccount(item, 'staff');
}
export async function promoteStaff(id, data) {
  const response = await adminRequest({ method: 'put', url: `/superadmins/${id}`, data }, { retryUnauthorized: false });
  const item = response.data?.data?.superadmin;
  if (response.data?.success !== true || item?.id !== id) throw new Error('Promotion could not be confirmed');
  return validateAccount(item, 'superadmins');
}
export async function resetAdministratorMfa(kind, id, data) {
  const response = await adminRequest({ method: 'post', url: `/${kind}/${id}/reset-mfa`, data }, { retryUnauthorized: false });
  if (response.data?.success !== true || typeof response.data?.data?.message !== 'string') throw new Error('MFA reset could not be confirmed');
}
