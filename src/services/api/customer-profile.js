import { encodeBase64, decodeBase64, base64ByteLength } from '@/utils/base64';
import { Platform } from 'react-native';

import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024;
export async function getCustomerProfile() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/profile` });
  const profile = response.data?.profile ?? response.data?.data?.profile;
  if (response.data?.success !== true || !profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Invalid profile response');
  }
  return profile;
}

export async function updateCustomerProfile(changes) {
  const response = await customerRequest({ method: 'patch', url: `${apiPrefix()}/me/profile`, data: changes });
  if (response.data?.success !== true) throw new Error('Invalid profile update response');
}

export async function getCustomerProfileImage() {
  const response = await customerRequest({
    method: 'get',
    url: `${apiPrefix()}/me/profile/image`,
    responseType: 'arraybuffer',
  });
  const contentType = response.headers?.['content-type']?.split(';')[0]?.trim().toLowerCase();
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  let bytes;
  if (response.data instanceof ArrayBuffer) {
    bytes = new Uint8Array(response.data);
  } else if (ArrayBuffer.isView(response.data)) {
    bytes = new Uint8Array(response.data.buffer, response.data.byteOffset, response.data.byteLength);
  }
  if (!allowedTypes.includes(contentType)
    || !bytes?.length
    || bytes.length > MAX_PROFILE_IMAGE_BYTES) {
    throw new Error('Invalid profile image response');
  }
  return `data:${contentType};base64,${encodeBase64(bytes)}`;
}

export async function uploadCustomerProfileImage(image) {
  if (!image?.uri
    || typeof image.base64 !== 'string'
    || image.base64.length === 0
    || base64ByteLength(image.base64) > MAX_PROFILE_IMAGE_BYTES
    || !Number.isInteger(image.width)
    || !Number.isInteger(image.height)
    || image.width < 64
    || image.height < 64
    || image.width > 4096
    || image.height > 4096) {
    throw new Error('The selected profile image does not meet upload limits.');
  }
  const data = new FormData();
  if (Platform.OS === 'web') {
    const blob = new Blob([decodeBase64(image.base64)], { type: 'image/jpeg' });
    data.append('profileImage', blob, 'profile.jpg');
  } else {
    data.append('profileImage', { uri: image.uri, name: 'profile.jpg', type: 'image/jpeg' });
  }
  const response = await customerRequest({
    method: 'post',
    url: `${apiPrefix()}/me/profile/image`,
    data,
    headers: Platform.OS === 'web' ? {} : { 'Content-Type': 'multipart/form-data' },
  });
  if (response.data?.success !== true) throw new Error('Invalid profile image upload response');
}

export function removeCustomerProfileImage() {
  return updateCustomerProfile({ removeImage: true, isProfileImagePublic: false });
}

export function changeCustomerPassword(currentPassword, newPassword) {
  return customerRequest({ method: 'post', url: `${apiPrefix()}/me/password`, data: { currentPassword, newPassword } });
}
