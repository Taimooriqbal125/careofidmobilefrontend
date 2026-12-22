import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

export async function getCustomerSubscription() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/subscription` });
  const body = response.data;
  if (body?.success !== true || !body.data || !Object.prototype.hasOwnProperty.call(body.data, 'subscription')) throw new Error('Invalid subscription response');
  const subscription = body.data.subscription;
  if (subscription === null) return null;
  if (!subscription || !Number.isSafeInteger(subscription.id) || subscription.id < 1
    || typeof subscription.plan !== 'string' || typeof subscription.status !== 'string'
    || typeof subscription.cancelAtPeriodEnd !== 'boolean'
    || !['effectiveAt', 'expiresAt', 'graceEndsAt', 'refundStatus', 'refundRequestedAt'].every((key) => subscription[key] === null || typeof subscription[key] === 'string')) throw new Error('Invalid subscription response');
  const { id, plan, status, cancelAtPeriodEnd, effectiveAt, expiresAt, graceEndsAt, refundStatus, refundRequestedAt } = subscription;
  return { id, plan, status, cancelAtPeriodEnd, effectiveAt, expiresAt, graceEndsAt, refundStatus, refundRequestedAt };
}
