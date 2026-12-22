const BASE64_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeBase64(bytes) {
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

export function decodeBase64(value) {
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

export function base64ByteLength(value) {
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  return Math.floor((value.length * 3) / 4) - padding;
}
