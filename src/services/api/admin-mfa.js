import { adminRequest } from '@/services/auth/admin-session';

export async function regenerateAdminRecoveryCodes(currentPassword, code) {
  const response = await adminRequest({
    method: 'post',
    url: '/me/mfa/recovery-codes/regenerate',
    data: { currentPassword, code },
  }, { retryUnauthorized: false });
  const data = response.data?.data;
  if (response.data?.success !== true || !Array.isArray(data?.recoveryCodes)
    || data.recoveryCodes.length !== 8
    || data.recoveryCodes.some(value => typeof value !== 'string' || !value.trim())
    || new Set(data.recoveryCodes).size !== 8 || typeof data.message !== 'string') {
    throw new Error('Recovery code regeneration could not be confirmed.');
  }
  return data;
}
