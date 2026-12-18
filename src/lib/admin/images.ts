import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export const uploads = join(process.cwd(), 'storage', 'uploads');
export const imageName = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(-sm)?\.webp$/;
export const maxBytes = 6 * 1024 * 1024;

export async function encodePhoto(bytes: Buffer) {
  const image = sharp(bytes, { limitInputPixels: 24_000_000, failOn: 'warning' });
  const { format, pages } = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(format) || (pages && pages > 1)) {
    throw new Error('Ожидается одно изображение JPEG, PNG или WebP.');
  }
  const resize = (width: number) => image.clone().rotate()
    .resize(width, width, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 86 }).toBuffer();
  return { full: await resize(1440), small: await resize(480) };
}

export async function storePhoto(bytes: Buffer) {
  const photo = await encodePhoto(bytes);
  const id = randomUUID();
  await mkdir(uploads, { recursive: true });
  await writeFile(join(uploads, id + '-sm.webp'), photo.small, { flag: 'wx' });
  await writeFile(join(uploads, id + '.webp'), photo.full, { flag: 'wx' });
  return '/media/' + id + '.webp';
}
