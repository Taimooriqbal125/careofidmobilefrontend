import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

export async function getPendingEmailChange() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/email/change-requests` });
  const request = response.data?.data?.request;
  if (response.data?.success !== true || !(request === null || (request && typeof request.newEmail === 'string' && typeof request.oldEmail === 'string' && ['pending_current', 'pending_new'].includes(request.status) && typeof request.createdAt === 'string'))) throw new Error('Invalid email change response');
  return request;
}

export async function emailChangeAction(path, data) {
  const response = await customerRequest({ method: 'post', url: `${apiPrefix()}/me/email/${path}`, data }, { retryUnauthorized: false });
  if (response.data?.success !== true || typeof response.data?.data?.message !== 'string') throw new Error('Response could not be confirmed');
  return response.data.data;
}
export async function deleteCustomerAccount(currentPassword) {
  const response = await customerRequest({ method: 'delete', url: `${apiPrefix()}/me`, data: { currentPassword, confirmation: 'DELETE' } }, { retryUnauthorized: false });
  if (response.data?.success !== true || typeof response.data?.data?.message !== 'string') throw new Error('Response could not be confirmed');
  return response.data.data;
}
