import { apiClient } from '@/services/api/client';
import { getCustomerGeneration, getCustomerToken, refreshCustomerSession } from '@/services/auth/customer-session';

function responseErrorCode(error) {
  const data = error.response?.data;
  if (typeof data?.error?.code === 'string') return data.error.code;

  const contentType = error.response?.headers?.['content-type'];
  if (typeof contentType !== 'string' || !contentType.toLowerCase().includes('application/json')) return null;

  let bytes;
  if (data instanceof ArrayBuffer) {
    bytes = new Uint8Array(data);
  } else if (ArrayBuffer.isView(data)) {
    bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  } else {
    return null;
  }

  let body = '';
  for (let index = 0; index < bytes.length; index += 1) body += String.fromCharCode(bytes[index]);
  try {
    return JSON.parse(body)?.error?.code ?? null;
  } catch {
    return null;
  }
}

// Use for protected customer requests only; public and admin calls use apiClient.
export async function customerRequest(config, { retryUnauthorized = true } = {}) {
  const version = getCustomerGeneration();
  const originalToken = getCustomerToken();
  if (!originalToken) throw new Error('Customer session unavailable');
  const send = (token) => apiClient.request({ ...config, headers: { ...config.headers, Authorization: `Bearer ${token}` } });
  try {
    return await send(originalToken);
  } catch (error) {
    if (!retryUnauthorized || error.response?.status !== 401 || responseErrorCode(error) !== 'unauthorized' || version !== getCustomerGeneration()) throw error;
    const current = getCustomerToken();
    const replacement = current && current !== originalToken ? current : await refreshCustomerSession();
    if (version !== getCustomerGeneration()) throw error;
    return send(replacement);
  }
}
