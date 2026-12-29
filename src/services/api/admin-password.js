import { adminRequest } from '@/services/auth/admin-session';

export async function changeAdminPassword(currentPassword, newPassword, newPasswordConfirmation) {
  const response = await adminRequest({
    method: 'post',
    url: '/me/password',
    data: { currentPassword, newPassword, newPasswordConfirmation },
  }, { retryUnauthorized: false });
  const data = response.data?.data;
  if (response.data?.success !== true || data?.reauthenticationRequired !== true || typeof data.message !== 'string') {
    throw new Error('Password change could not be confirmed.');
  }
  return data;
}
