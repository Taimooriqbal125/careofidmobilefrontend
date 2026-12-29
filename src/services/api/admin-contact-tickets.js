import { adminRequest } from '@/services/auth/admin-session';

export const ticketStatuses = ['new', 'open', 'in_progress', 'resolved', 'spam'];
export const openTicketStatuses = ['new', 'open', 'in_progress'];
export function ticketStatusLabel(status) {
  return ({ new: 'New', open: 'Open', in_progress: 'In progress', resolved: 'Resolved', spam: 'Spam' })[status] || 'Unavailable';
}

export async function searchContactTickets(status = 'all', query = '') {
  const response = await adminRequest({ method: 'get', url: '/contact-tickets', params: { status, q: query.trim() || undefined } });
  const data = response.data?.data;
  if (response.data?.success !== true || !Array.isArray(data?.tickets)
    || !data.tickets.every(validTicket) || data.count !== data.tickets.length) throw new Error('Invalid ticket list response');
  return data.tickets;
}

function validTicket(ticket) {
  return Number.isSafeInteger(ticket?.id) && ticket.id > 0
    && ['referenceCode', 'name', 'email', 'subject', 'message'].every((key) => typeof ticket[key] === 'string')
    && ticketStatuses.includes(ticket.status)
    && ['resolutionNote', 'assignedEmail', 'submittedAt'].every((key) => ticket[key] === null || typeof ticket[key] === 'string');
}

export async function getOpenContactTickets() {
  const pages = await Promise.all(openTicketStatuses.map(async (status) => {
    const response = await adminRequest({ method: 'get', url: '/contact-tickets', params: { status } });
    const data = response.data?.data;
    if (response.data?.success !== true || !Array.isArray(data?.tickets) || !data.tickets.every((ticket) => validTicket(ticket) && ticket.status === status) || data.count !== data.tickets.length) throw new Error('Invalid ticket list response');
    return data.tickets;
  }));
  const rows = new Map();
  pages.flat().forEach((ticket) => rows.set(ticket.id, ticket));
  return [...rows.values()].sort((a, b) => b.id - a.id);
}

export async function getContactTicket(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid ticket ID');
  const response = await adminRequest({ method: 'get', url: `/contact-tickets/${id}` });
  const ticket = response.data?.data?.ticket;
  if (response.data?.success !== true || !validTicket(ticket) || ticket.id !== id) throw new Error('Invalid ticket response');
  return ticket;
}

export async function updateContactTicket(id, status, note) {
  if (!Number.isSafeInteger(id) || id < 1 || !ticketStatuses.includes(status) || typeof note !== 'string') throw new Error('Invalid ticket update');
  const response = await adminRequest({ method: 'patch', url: `/contact-tickets/${id}`, data: { status, note } }, { retryUnauthorized: false });
  const ticket = response.data?.data?.ticket;
  if (response.data?.success !== true || !validTicket(ticket) || ticket.id !== id || ticket.status !== status) throw new Error('Ticket update could not be confirmed');
  return ticket;
}
