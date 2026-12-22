import { adminRequest, getAdminGeneration } from '@/services/auth/admin-session';

function validProvider(provider) {
  return Number.isSafeInteger(provider?.id) && provider.id > 0
    && ['slug', 'displayName', 'urlTemplate', 'inputKind', 'provenance', 'moderationStatus'].every((key) => typeof provider[key] === 'string')
    && (provider.reviewedAt === null || typeof provider.reviewedAt === 'string');
}

export async function getPendingProviders(page = 1) {
  if (!Number.isSafeInteger(page) || page < 1) throw new Error('Invalid provider page');
  const response = await adminRequest({ method: 'get', url: '/providers', params: { status: 'pending', page } });
  const data = response.data?.data;
  const pagination = data?.pagination;
  if (response.data?.success !== true || !Array.isArray(data?.providers)
    || !data.providers.every((provider) => validProvider(provider) && provider.moderationStatus === 'pending')
    || pagination?.page !== page || !Number.isSafeInteger(pagination.perPage) || pagination.perPage < 1
    || !Number.isSafeInteger(pagination.total) || pagination.total < 0 || data.providers.length > pagination.perPage) {
    throw new Error('Invalid provider queue response');
  }
  return { providers: data.providers, page, perPage: pagination.perPage, total: pagination.total };
}

export async function getAdminProvider(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid provider ID');
  const response = await adminRequest({ method: 'get', url: `/providers/${id}` });
  const provider = response.data?.data?.provider;
  if (response.data?.success !== true || !validProvider(provider) || provider.id !== id) throw new Error('Invalid provider response');
  return provider;
}

export async function updateProviderModeration(id, moderationStatus, reason, currentPassword) {
  if (!Number.isSafeInteger(id) || id < 1 || !['pending', 'active', 'disabled', 'rejected'].includes(moderationStatus)) throw new Error('Invalid provider decision');
  const response = await adminRequest({ method: 'patch', url: `/providers/${id}`, data: { moderationStatus, reason, currentPassword } }, { retryUnauthorized: false });
  const provider = response.data?.data?.provider;
  if (response.data?.success !== true || !validProvider(provider) || provider.id !== id || provider.moderationStatus !== moderationStatus) throw new Error('Provider update could not be confirmed');
  return provider;
}

export async function createAdminProvider({ slug, displayName, urlTemplate, inputKind, moderationStatus, sample, reason, currentPassword }) {
  const response = await adminRequest({ method: 'post', url: '/providers', data: { slug, displayName, urlTemplate, inputKind, moderationStatus, sample, reason, currentPassword } }, { retryUnauthorized: false });
  const provider = response.data?.data?.provider;
  if (response.status !== 201 || response.data?.success !== true || !validProvider(provider)) throw new Error('Provider creation could not be confirmed');
  return provider;
}

// The admin API has no slug lookup. Scan all-status pages, not only the pending queue.
export async function findProviderBySlug(slug, shouldContinue = () => true) {
  const generation = getAdminGeneration();
  let page = 1;
  while (true) {
    if (!shouldContinue() || generation !== getAdminGeneration()) throw new Error('Session changed');
    const response = await adminRequest({ method: 'get', url: '/providers', params: { status: 'all', page } });
    if (!shouldContinue() || generation !== getAdminGeneration()) throw new Error('Session changed');
    const data = response.data?.data;
    const pagination = data?.pagination;
    if (response.data?.success !== true || !Array.isArray(data?.providers) || !data.providers.every(validProvider) || pagination?.page !== page || !Number.isSafeInteger(pagination.perPage) || pagination.perPage < 1 || !Number.isSafeInteger(pagination.total) || pagination.total < 0 || data.providers.length > pagination.perPage) throw new Error('Invalid provider list');
    const match = data.providers.find((provider) => provider.slug.toLowerCase() === slug.toLowerCase());
    if (match) return match;
    if (page * pagination.perPage >= pagination.total) return null;
    if (!data.providers.length) throw new Error('Incomplete provider list');
    page += 1;
  }
}
