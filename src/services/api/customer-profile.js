import { Platform } from 'react-native';

import { apiPrefix } from '@/services/api/api-path';
import { customerRequest } from '@/services/api/customer-client';

const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024;
const BASE64_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64(bytes) {
  const chunks = [];
  const blockSize = 3 * 16384;
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    const end = Math.min(offset + blockSize, bytes.length);
    let chunk = '';
    for (let index = offset; index < end; index += 3) {
      const first = bytes[index];
      const hasSecond = index + 1 < end;
      const hasThird = index + 2 < end;
      const second = hasSecond ? bytes[index + 1] : 0;
      const third = hasThird ? bytes[index + 2] : 0;
      const value = (first << 16) | (second << 8) | third;
      chunk += BASE64_CHARACTERS[(value >> 18) & 63];
      chunk += BASE64_CHARACTERS[(value >> 12) & 63];
      chunk += hasSecond ? BASE64_CHARACTERS[(value >> 6) & 63] : '=';
      chunk += hasThird ? BASE64_CHARACTERS[value & 63] : '=';
    }
    chunks.push(chunk);
  }
  return chunks.join('');
}

function decodeBase64(value) {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array(Math.floor((value.length * 3) / 4) - padding);
  let output = 0;
  for (let index = 0; index < value.length; index += 4) {
    const first = BASE64_CHARACTERS.indexOf(value[index]);
    const second = BASE64_CHARACTERS.indexOf(value[index + 1]);
    const third = value[index + 2] === '=' ? 0 : BASE64_CHARACTERS.indexOf(value[index + 2]);
    const fourth = value[index + 3] === '=' ? 0 : BASE64_CHARACTERS.indexOf(value[index + 3]);
    const chunk = (first << 18) | (second << 12) | (third << 6) | fourth;
    if (output < bytes.length) bytes[output++] = (chunk >> 16) & 255;
    if (output < bytes.length) bytes[output++] = (chunk >> 8) & 255;
    if (output < bytes.length) bytes[output++] = chunk & 255;
  }
  return bytes;
}

function base64ByteLength(value) {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return Math.floor((value.length * 3) / 4) - padding;
}

export async function getCustomerProfile() {
  const response = await customerRequest({ method: 'get', url: `${apiPrefix()}/me/profile` });
  const profile = response.data?.data?.profile;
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
