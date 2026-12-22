import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

export const supportCategories = [
  ['general', 'General question'], ['account', 'Account or COID support'], ['privacy', 'Privacy request'],
  ['billing', 'Billing or payment'], ['rights', 'Impersonation or rights issue'],
];

export function supportStatusLabel(status) {
  return ({ new: 'New', open: 'Open', in_progress: 'In progress', resolved: 'Resolved', spam: 'Spam' })[status] || 'Status unavailable';
}

export async function getMySupportTickets() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/contact-tickets` });
  const tickets = response.data?.data?.tickets;
  const keys = ['reference', 'category', 'subject', 'status', 'submittedAt', 'updatedAt'];
  if (response.data?.success !== true || !Array.isArray(tickets) || !tickets.every((ticket) => ticket && keys.every((key) => typeof ticket[key] === 'string'))) throw new Error('Invalid support tickets response');
  return tickets.map(({ reference, category, subject, status, submittedAt, updatedAt }) => ({ reference, category, subject, status, submittedAt, updatedAt }));
}

export async function createSupportTicket({ category, subject, message }) {
  const response = await customerRequest({ method: 'post', url: `${apiPrefix()}/contact-tickets`, data: { category, subject, message } }, { retryUnauthorized: false });
  const data = response.data?.data;
  if (response.status !== 201 || response.data?.success !== true || !data || (data.reference !== null && typeof data.reference !== 'string')) throw new Error('Ticket creation could not be confirmed');
  return { reference: data.reference };
}
