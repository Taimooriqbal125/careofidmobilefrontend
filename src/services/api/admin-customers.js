import { adminRequest } from '@/services/auth/admin-session';

function validCustomer(item) {
  const nullableString = (value) => value === null || typeof value === 'string';
  return Number.isSafeInteger(item?.id) && item.id > 0 && typeof item.firstName === 'string'
    && nullableString(item.lastName) && nullableString(item.email) && item.accountType === 'normal'
    && typeof item.lifecycleState === 'string' && typeof item.emailVerified === 'boolean'
    && typeof item.hasCoid === 'boolean' && typeof item.createdAt === 'string'
    && (item.hasCoid ? Number.isSafeInteger(item.coid?.id) && item.coid.id > 0
      && typeof item.coid.value === 'string' && typeof item.coid.status === 'string' : item.coid === null);
}

export async function listAdminCustomers(params) {
  const response = await adminRequest({ method: 'get', url: '/customers', params });
  const data = response.data?.data; const pagination = data?.pagination;
  if (response.data?.success !== true || !Array.isArray(data?.customers) || !data.customers.every(validCustomer)
    || pagination?.page !== params.page || !Number.isSafeInteger(pagination?.perPage) || pagination.perPage < 1
    || !Number.isSafeInteger(pagination?.total) || pagination.total < 0 || data.customers.length > pagination.perPage) throw new Error('Invalid customer directory response');
  return { rows: data.customers, page: pagination.page, perPage: pagination.perPage, total: pagination.total };
}

export async function getAdminCustomer(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid customer ID');
  const response = await adminRequest({ method: 'get', url: `/customers/${id}` });
  const customer = response.data?.data?.customer;
  if (response.data?.success !== true || !validCustomer(customer) || customer.id !== id) throw new Error('Invalid customer response');
  return customer;
}
