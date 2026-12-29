import { adminRequest } from '@/services/auth/admin-session';
import { apiClient } from '@/services/api/client';
import { apiPrefix } from '@/services/api/api-path';

function data(response) {
  if (response.data?.success !== true || !response.data.data) throw new Error('Invalid invitation response');
  return response.data.data;
}
export async function listInvitations(params) {
  const result = data(await adminRequest({ method: 'get', url: '/pilot-invitations', params }));
  if (!Array.isArray(result.invitations) || !result.pagination || typeof result.invitationOnly !== 'boolean') throw new Error('Invalid invitation list');
  return result;
}
export async function invitationDetail(id) {
  return data(await adminRequest({ method: 'get', url: '/pilot-invitations/' + id })).invitation;
}
export async function mutateInvitation(id, action, payload) {
  return data(await adminRequest({ method: 'post', url: '/pilot-invitations' + (id ? '/' + id + '/' + action : ''), data: payload }, { retryUnauthorized: false }));
}
export async function registrationPolicy() {
  const result = data(await apiClient.get(apiPrefix() + '/registration-policy', { headers: { Authorization: null } }));
  if (typeof result.invitationOnly !== 'boolean') throw new Error('Invalid registration policy');
  return result;
}
export async function validateInvitation(email, invitationToken) {
  const result = data(await apiClient.post(apiPrefix() + '/pilot-invitations/validate', { email, invitationToken }, { headers: { Authorization: null } }));
  if (result.valid !== true || typeof result.email !== 'string') throw new Error('Invitation unavailable');
  return result;
}
