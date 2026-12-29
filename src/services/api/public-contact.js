import { apiClient } from '@/services/api/client';
import { apiPrefix } from '@/services/api/api-path';
import { supportCategories } from '@/services/api/customer-support';

export async function createPublicContactTicket(payload) {
  if (!supportCategories.some(([value]) => value === payload.requestType)) throw new Error('Invalid request type');
  const response = await apiClient.post(`${apiPrefix()}/public/contact-tickets`, payload, { headers: { Authorization: null } });
  const data = response.data?.data;
  if (response.data?.success !== true || typeof data?.message !== 'string' || typeof data?.reference !== 'string') throw new Error('Invalid public contact response');
  return data;
}
