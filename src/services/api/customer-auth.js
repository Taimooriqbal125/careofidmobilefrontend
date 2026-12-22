import { apiClient } from '@/services/api/client';
import { apiPrefix } from '@/services/api/api-path';

function postRecoveryRequest(endpoint, payload) {
  return apiClient.post(`${apiPrefix()}/auth/${endpoint}`, payload, {
    headers: { Authorization: null },
  });
}

export function loginCustomer(email, password) {
  return apiClient.post(`${apiPrefix()}/auth/login`, { email: email.trim(), password }, {
    headers: { Authorization: null },
  });
}

export function refreshCustomerToken(refreshToken) {
  return apiClient.post(`${apiPrefix()}/auth/refresh`, { refreshToken }, { headers: { Authorization: null } });
}

export function getCustomerMe(accessToken) {
  return apiClient.get(`${apiPrefix()}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function signupCustomer({ email, password, passwordConfirmation, firstName, lastName, termsAccepted, invitationToken }) {
  return apiClient.post(`${apiPrefix()}/auth/signup`, {
    email: email.trim(), password, passwordConfirmation, firstName: firstName.trim(),
    lastName: lastName.trim(), termsAccepted, invitationToken,
  }, { headers: { Authorization: null } });
}

export function verifySignupEmail(email, code) {
  return postRecoveryRequest('verify-email', { email: email.trim(), code: String(code) });
}

export function resendSignupVerification(email) {
  return postRecoveryRequest('resend-verification', { email: email.trim() });
}

export function requestPasswordReset(email) {
  return postRecoveryRequest('forgot-password', { email: email.trim() });
}

export function verifyPasswordResetCode(email, code) {
  return postRecoveryRequest('verify-reset-code', { email: email.trim(), code: String(code) });
}

export function resendPasswordResetCode(email) {
  return postRecoveryRequest('resend-reset-code', { email: email.trim() });
}

export function resetPassword({ resetToken, password, passwordConfirmation }) {
  return postRecoveryRequest('reset-password', { resetToken, password, passwordConfirmation });
}
