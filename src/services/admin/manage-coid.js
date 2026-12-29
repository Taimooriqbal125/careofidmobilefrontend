import { getActiveProviders } from '@/services/api/admin-providers';
import { getAdminCoidDestinationSnapshot, updateAdminCoidDestinations, updateAdminCoid } from '@/services/api/admin-coids';
import { deleteAdminCoidImage, uploadAdminCoidImage } from '@/services/api/admin-coid-image';

const providers = [
  ['facebook', 'Facebook'], ['github', 'GitHub'], ['instagram', 'Instagram'],
  ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['twitter', 'X'], ['youtube', 'YouTube'],
  ['website-1', 'Website 1'], ['website-2', 'Website 2'], ['website-3', 'Website 3'],
];

export async function loadProviderFields(current, items = []) {
  const active = new Map();
  for (let page = 1; current(); page++) {
    const data = await getActiveProviders(page);
    for (const provider of data.providers) active.set(provider.slug, provider.id);
    if (page * data.perPage >= data.total) break;
    if (!data.providers.length) throw new Error('Incomplete provider list');
  }
  return providers.map(([slug, label]) => {
    const providerId = active.get(slug) ?? (slug === 'twitter' ? active.get('x') : undefined);
    const item = items.find((entry) => entry.providerId === providerId || (!providerId && entry.slug === slug));
    return { slug, label, providerId, value: item?.value ?? '' };
  });
}

export async function loadDestinationFields(id, current) {
  const snapshot = await getAdminCoidDestinationSnapshot(id);
  const fields = await loadProviderFields(current, snapshot.items);
  return { fields, snapshot };
}

export function planChanges(profile, draft, destinations, values, image, remove) {
  const changes = {};
  for (const key of ['coid', 'firstName', 'lastName', 'status', 'isMasked', 'isClaimable', 'phone', 'isPhonePublic', 'isProfileImagePublic']) {
    const value = typeof draft[key] === 'string' ? draft[key].trim() : draft[key] ?? '';
    if (value !== (profile[key] ?? '')) changes[key] = value;
  }
  const edits = [];
  for (const field of destinations?.fields ?? []) {
    const value = (values[field.slug] ?? field.value).trim();
    if (!field.providerId || value === field.value) continue;
    edits.push(value ? { providerId: field.providerId, operation: 'set', value }
      : { providerId: field.providerId, operation: 'remove' });
  }
  if (!draft.firstName.trim() || !draft.coid.trim()) throw new Error('Enter a COID and first/display name.');
  const phone = draft.phone?.trim();
  if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) throw new Error('Enter a valid international phone number.');
  if (!phone && draft.isPhonePublic) throw new Error('Enter a phone number before making it public.');
  if (!edits.length && !Object.keys(changes).length && !image && !remove) throw new Error('Change at least one field before saving.');
  return { changes, edits };
}

// Each endpoint commits separately. Never replay a completed step automatically.
export async function saveChanges({ id, plan, snapshot, image, remove, reason, currentPassword, current, completed }) {
  const { edits, changes } = plan;
  const confirmation = { reason, currentPassword };
  // Status changes increment the destination version.
  if (edits.length && current()) {
    await updateAdminCoidDestinations(id, snapshot, edits, reason, currentPassword);
    completed.push('destinations');
  }
  // Upload inherits current visibility. Make a replacement private before uploading it.
  if (image && changes.isProfileImagePublic === false && current()) {
    await updateAdminCoid(id, { ...confirmation, isProfileImagePublic: false });
    completed.push('picture privacy');
    delete changes.isProfileImagePublic;
  }
  if (remove && current()) {
    await deleteAdminCoidImage(id, reason, currentPassword);
    delete changes.isProfileImagePublic;
    completed.push('picture removal');
  } else if (image && current()) {
    await uploadAdminCoidImage(id, image, reason, currentPassword);
    completed.push('picture');
  }
  if (Object.keys(changes).length && current()) {
    await updateAdminCoid(id, { ...confirmation, ...changes });
    completed.push('profile');
  }
}
