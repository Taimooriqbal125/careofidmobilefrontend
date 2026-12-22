import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MIN_SIDE = 64;
const MAX_SIDE = 4096;
const MAX_BYTES = 2 * 1024 * 1024;
const JPEG_QUALITIES = [0.82, 0.62, 0.42];

function byteLength(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function dimensionsAtScale(width, height, scale) {
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

export async function prepareProfileImage(asset) {
  const sourceWidth = asset?.width;
  const sourceHeight = asset?.height;
  if (!asset?.uri || !Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error('Could not read the selected image dimensions. Please choose another image.');
  }

  const minimumScale = Math.max(MIN_SIDE / sourceWidth, MIN_SIDE / sourceHeight);
  const maximumScale = Math.min(MAX_SIDE / sourceWidth, MAX_SIDE / sourceHeight);
  if (minimumScale > maximumScale) {
    throw new Error('This image cannot fit the supported 64-4096 pixel dimensions. Please choose another image.');
  }

  let scale = Math.max(minimumScale, Math.min(1, maximumScale));
  while (true) {
    const dimensions = dimensionsAtScale(sourceWidth, sourceHeight, scale);
    const context = ImageManipulator.manipulate(asset.uri, {
      maxWidth: dimensions.width,
      maxHeight: dimensions.height,
    });
    context.resize(dimensions);
    const rendered = await context.renderAsync();
    if (rendered.width < MIN_SIDE || rendered.height < MIN_SIDE
      || rendered.width > MAX_SIDE || rendered.height > MAX_SIDE) {
      throw new Error('This image is outside the supported 64-4096 pixel dimensions.');
    }

    for (const compress of JPEG_QUALITIES) {
      const result = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress,
        base64: true,
      });
      if (typeof result.base64 !== 'string') {
        throw new Error('Could not prepare the selected image. Please choose another image.');
      }
      if (byteLength(result.base64) <= MAX_BYTES) {
        return {
          uri: result.uri,
          base64: result.base64,
          width: result.width,
          height: result.height,
        };
      }
    }

    const nextScale = Math.max(minimumScale, scale * 0.8);
    if (nextScale === scale) break;
    scale = nextScale;
  }

  throw new Error('Could not reduce this image below 2 MiB. Please choose a smaller image.');
}
