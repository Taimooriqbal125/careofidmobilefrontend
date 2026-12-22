import { Platform } from 'react-native';
import { adminRequest } from '@/services/auth/admin-session';
import { encodeBase64, decodeBase64, base64ByteLength } from '@/utils/base64';
const MAX_BYTES = 2 * 1024 * 1024;
function imageResponse(response, id) {
  const item = response.data?.data?.coid;
  if (response.data?.success !== true || item?.id !== id || typeof item.hasProfileImage !== 'boolean' || typeof item.isProfileImagePublic !== 'boolean') throw new Error('Image update could not be confirmed');
  return item;
}
export async function getAdminCoidImage(id) {
  const response = await adminRequest({ method: 'get', url: `/coids/${id}/profile-image`, responseType: 'arraybuffer' });
  const type = response.headers?.['content-type']?.split(';')[0]?.trim().toLowerCase();
  let bytes;
  if (response.data instanceof ArrayBuffer) bytes = new Uint8Array(response.data);
  else if (ArrayBuffer.isView(response.data)) bytes = new Uint8Array(response.data.buffer, response.data.byteOffset, response.data.byteLength);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) || !bytes?.length || bytes.length > MAX_BYTES) throw new Error('Invalid image response');
  return `data:${type};base64,${encodeBase64(bytes)}`;
}
export async function uploadAdminCoidImage(id, image, reason, currentPassword) {
  if (!image?.uri || typeof image.base64 !== 'string' || !image.base64 || base64ByteLength(image.base64) > MAX_BYTES || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 64 || image.height < 64 || image.width > 4096 || image.height > 4096) throw new Error('Select a valid image before uploading.');
  const data = new FormData();
  if (Platform.OS === 'web') data.append('image', new Blob([decodeBase64(image.base64)], { type: 'image/jpeg' }), 'profile.jpg');
  else data.append('image', { uri: image.uri, name: 'profile.jpg', type: 'image/jpeg' });
  data.append('reason', reason); data.append('currentPassword', currentPassword);
  const response = await adminRequest({ method: 'post', url: `/coids/${id}/profile-image`, data, headers: Platform.OS === 'web' ? {} : { 'Content-Type': 'multipart/form-data' } }, { retryUnauthorized: false });
  const updated = imageResponse(response, id);
  if (!updated.hasProfileImage) throw new Error('Image upload could not be confirmed');
  return updated;
}
export async function deleteAdminCoidImage(id, reason, currentPassword) {
  const response = await adminRequest({ method: 'delete', url: `/coids/${id}/profile-image`, data: { reason, currentPassword } }, { retryUnauthorized: false });
  const updated = imageResponse(response, id);
  if (updated.hasProfileImage || updated.isProfileImagePublic) throw new Error('Image removal could not be confirmed');
  return updated;
}
