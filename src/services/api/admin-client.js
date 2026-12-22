import { create } from 'axios';

export const adminApiClient = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15000,
});

export function adminApiPath(path) {
  const baseURL = adminApiClient.defaults.baseURL?.replace(/\/+$/, '');
  if (!baseURL) throw new Error('API URL is not configured');
  const suffix = `/${String(path).replace(/^\/+/, '')}`;
  if (/\/api\/v1\/admin$/i.test(baseURL)) return suffix;
  if (/\/api\/v1$/i.test(baseURL)) return `/admin${suffix}`;
  return `/api/v1/admin${suffix}`;
}
