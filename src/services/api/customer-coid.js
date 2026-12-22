import { apiClient } from '@/services/api/client';
import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

function isProvider(provider) {
  return Number.isInteger(provider?.id)
    && typeof provider.slug === 'string'
    && typeof provider.displayName === 'string'
    && ['handle', 'url'].includes(provider.inputKind);
}

function isNullableString(value) {
  return value === null || typeof value === 'string';
}

function isChangeRequest(item) {
  return !!item
    && typeof item.requestedCoid === 'string'
    && typeof item.reason === 'string'
    && typeof item.status === 'string'
    && typeof item.submittedAt === 'string'
    && isNullableString(item.decisionReason)
    && isNullableString(item.processedAt);
}

function isPendingChangeRequest(item) {
  return !!item
    && Number.isInteger(item.id)
    && typeof item.requestedCoid === 'string'
    && typeof item.reason === 'string'
    && typeof item.submittedAt === 'string';
}

function isClaim(item) {
  return !!item
    && Number.isInteger(item.id)
    && typeof item.coid === 'string'
    && typeof item.status === 'string'
    && typeof item.statement === 'string'
    && typeof item.submittedAt === 'string'
    && isNullableString(item.decisionReason)
    && isNullableString(item.processedAt);
}

export async function getCustomerCoid() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/coid` });
  const coid = response.data?.data?.coid;
  if (response.data?.success !== true
    || (coid !== null && (!coid
      || typeof coid !== 'object'
      || typeof coid.value !== 'string'
      || typeof coid.status !== 'string'))) {
    throw new Error('Invalid COID response');
  }
  return coid;
}

export async function createCustomerCoid(value) {
  const response = await customerRequest({
    method: 'post',
    url: `${apiPrefix()}/me/coid`,
    data: { coid: value },
  });
  const coid = response.data?.data?.coid;
  if (response.status !== 201 || response.data?.success !== true || typeof coid !== 'string') {
    throw new Error('Invalid COID creation response');
  }
  return coid;
}

export async function getCustomerProviders() {
  const response = await apiClient.get(`${apiPrefix()}/providers`);
  const providers = response.data?.data?.providers;
  if (response.data?.success !== true || !Array.isArray(providers) || !providers.every(isProvider)) {
    throw new Error('Invalid providers response');
  }
  return providers;
}

export async function getCustomerDestinations() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/destinations` });
  const data = response.data?.data;
  if (response.data?.success !== true
    || !data
    || !Array.isArray(data.items)
    || !data.items.every((item) => Number.isInteger(item?.providerId) && typeof item.value === 'string')
    || (data.limit !== null && (!Number.isInteger(data.limit) || data.limit < 0))) {
    throw new Error('Invalid destinations response');
  }
  return data;
}

export async function saveCustomerDestinations(items) {
  const response = await customerRequest({
    method: 'put',
    url: `${apiPrefix()}/me/destinations`,
    data: { items },
  });
  if (response.data?.success !== true) throw new Error('Invalid destinations update response');
}

export async function getCustomerCoidChangeRequests() {
  const response = await customerRequest({
    method: 'get',
    url: `${apiPrefix()}/me/coid/change-requests`,
  });
  const data = response.data?.data;
  if (response.data?.success !== true
    || !data
    || !(data.pending === null || isPendingChangeRequest(data.pending))
    || !Array.isArray(data.history)
    || !data.history.every(isChangeRequest)) {
    throw new Error('Invalid COID change request response');
  }
  return data;
}

export async function submitCustomerCoidChangeRequest(requestedCoid, reason) {
  const response = await customerRequest({
    method: 'post',
    url: `${apiPrefix()}/me/coid/change-requests`,
    data: { requestedCoid, reason },
  });
  if (response.status !== 202
    || response.data?.success !== true
    || typeof response.data?.data?.message !== 'string') {
    throw new Error('Invalid COID change request response');
  }
  return response.data.data.message;
}

export async function getCustomerClaims() {
  const response = await customerRequest({
    method: 'get',
    url: `${apiPrefix()}/me/claims`,
  });
  const claims = response.data?.data?.claims;
  if (response.data?.success !== true || !Array.isArray(claims) || !claims.every(isClaim)) {
    throw new Error('Invalid COID claims response');
  }
  return claims;
}

export async function submitCustomerClaim(coid, statement, evidence) {
  const response = await customerRequest({
    method: 'post',
    url: `${apiPrefix()}/me/claims`,
    data: { coid, statement, evidence },
  });
  if (response.status !== 202
    || response.data?.success !== true
    || typeof response.data?.data?.message !== 'string') {
    throw new Error('Invalid COID claim response');
  }
  return response.data.data.message;
}
