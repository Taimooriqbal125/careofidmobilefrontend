import { apiClient } from '@/services/api/client';
import { apiPrefix } from '@/services/api/api-path';

export async function searchPublicCoids(query, page = 1) {
  const response = await apiClient.get(`${apiPrefix()}/search`, { params: { q: query, page } });
  const body = response.data?.data ?? response.data;
  if (!Array.isArray(body?.results)) throw new Error('Invalid public search response');
  return { results: body.results, page: body.page ?? page, hasMore: body.hasMore === true };
}

export async function getPublicCoid(coid) {
  const response = await apiClient.get(`${apiPrefix()}/coids/${encodeURIComponent(coid)}`);
  const body = response.data;
  const profile = body?.data && typeof body.data === 'object' ? body.data : body;
  if (!profile || typeof profile !== 'object' || typeof profile.coid !== 'string') throw new Error('Invalid public COID response');
  return profile;
}
