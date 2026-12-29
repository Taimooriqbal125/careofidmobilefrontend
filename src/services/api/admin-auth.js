import { adminApiClient, adminApiPath } from '@/services/api/admin-client';
import { adminRequest } from '@/services/auth/admin-session';

export async function regenerateAdminRecoveryCodes(currentPassword, code) {
  const response = await adminRequest({
    method: 'post', url: '/me/mfa/recovery-codes/regenerate',
    data: { currentPassword, code },
  }, { retryUnauthorized: false });
  const data = responseData(response);
  if (!Array.isArray(data.recoveryCodes) || data.recoveryCodes.length !== 8
    || data.recoveryCodes.some(value => typeof value !== 'string' || !value.trim())
    || new Set(data.recoveryCodes).size !== 8 || typeof data.message !== 'string') {
    throw new Error('Recovery code regeneration could not be confirmed.');
  }
  return data;
}

const ADMIN_ROLES = new Set(['viewer', 'admin', 'superadmin']);

function responseData(response) {
  const data = response.data?.data;
  if (response.data?.success !== true || !data || typeof data !== 'object') {
    throw new Error('Invalid admin API response');
  }
  return data;
}

function publicRequest(config) {
  return adminApiClient.request({ ...config, headers: { ...config.headers, Authorization: null } });
}

export function validateAdminProfile(admin) {
  if (
    !admin || !Number.isInteger(admin.id) || admin.id < 1 ||
    typeof admin.email !== 'string' || typeof admin.displayName !== 'string' ||
    !ADMIN_ROLES.has(admin.role) || admin.mfaEnabled !== true
  ) {
    throw new Error('Invalid admin profile response');
  }

  return {
    id: admin.id,
    email: admin.email,
    displayName: admin.displayName,
    role: admin.role,
    mfaEnabled: true,
  };
}

export async function loginAdmin(email, password) {
  const response = await publicRequest({
    method: 'post',
    url: adminApiPath('/auth/login'),
    data: { email: email.trim(), password },
  });
  const data = responseData(response);
  if (data.mfaRequired !== true || typeof data.mfaEnrollmentRequired !== 'boolean') {
    throw new Error('Invalid admin login response');
  }
  if (data.mfaEnrollmentRequired && /^[a-f0-9]{64}$/i.test(data.enrollmentToken || '')) return data;
  if (!data.mfaEnrollmentRequired && /^[a-f0-9]{64}$/i.test(data.challengeToken || '')) return data;
  throw new Error('Invalid admin login response');
}

export async function getAdminMfaEnrollment(enrollmentToken) {
  const response = await publicRequest({
    method: 'post',
    url: adminApiPath('/auth/mfa/enrollment'),
    data: { enrollmentToken },
  });
  const data = responseData(response);
  if (typeof data.secret !== 'string' || data.secret.length === 0 || typeof data.otpauthUrl !== 'string' || !data.otpauthUrl.startsWith('otpauth://totp/')) {
    throw new Error('Invalid MFA enrollment response');
  }
  return data;
}

export async function verifyAdminMfaEnrollment(enrollmentToken, code) {
  const response = await publicRequest({
    method: 'post',
    url: adminApiPath('/auth/mfa/enrollment/verify'),
    data: { enrollmentToken, code },
  });
  const data = responseData(response);
  if (!Array.isArray(data.recoveryCodes) || data.recoveryCodes.length !== 8 || data.recoveryCodes.some((item) => typeof item !== 'string')) {
    throw new Error('Invalid MFA recovery-code response');
  }
  return data;
}

export async function verifyAdminMfa(challengeToken, code) {
  const response = await publicRequest({
    method: 'post',
    url: adminApiPath('/auth/verify-mfa'),
    data: { challengeToken, code },
  });
  return responseData(response);
}

export async function refreshAdminTokens(refreshToken) {
  const response = await publicRequest({
    method: 'post',
    url: adminApiPath('/auth/refresh'),
    data: { refreshToken },
  });
  const data = responseData(response);
  if (!data.tokens || typeof data.tokens !== 'object') throw new Error('Invalid admin refresh response');
  return data.tokens;
}

export async function getAdminMe(accessToken) {
  const response = await adminApiClient.get(adminApiPath('/me'), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return validateAdminProfile(responseData(response).admin);
}

export async function revokeAdminAccess(accessToken) {
  const response = await adminApiClient.post(adminApiPath('/auth/logout'), undefined, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  responseData(response);
}
