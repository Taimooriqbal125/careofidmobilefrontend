import { apiClient } from '@/services/api/client';

export function apiPrefix() {
  const baseURL = apiClient.defaults.baseURL?.replace(/\/+$/, '');
  if (!baseURL) throw new Error('API URL is not configured');
  return /\/api\/v1$/i.test(baseURL) ? '' : '/api/v1';
}
