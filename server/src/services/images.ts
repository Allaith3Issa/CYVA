import { randomUUID } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import multer from 'multer';
import { HttpError } from '../http.js';
import { getPrisma } from '../prisma.js';

export const uploadRoot = resolve(
  process.env.UPLOAD_DIR ?? fileURLToPath(new URL('../../uploads', import.meta.url)),
);
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5, fields: 1, parts: 6 },
});
export const validStorageKey = /^(categories|products)\/[a-f0-9-]+\.webp$/;
export const imageUrl = (key: string) => '/uploads/' + key;

export async function saveImage(input: Buffer, kind: 'categories' | 'products') {
  if (input.length > 5 * 1024 * 1024)
    throw new HttpError(413, 'IMAGE_TOO_LARGE', 'Image exceeds 5 MB.');
  let image: Buffer;
  let width: number;
  let height: number;
  try {
    const source = sharp(input, { failOn: 'warning', limitInputPixels: 25000000 });
    const data = await source.metadata();
    if (!data.format || !['jpeg', 'png', 'webp'].includes(data.format) || (data.pages ?? 1) > 1)
      throw new Error('Unsupported image');
    const result = await source
      .autoOrient()
      .resize({
        width: kind === 'products' ? 1600 : 1920,
        height: kind === 'products' ? 1600 : 1080,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    image = result.data;
    width = result.info.width;
    height = result.info.height;
  } catch {
    throw new HttpError(
      400,
      'INVALID_IMAGE',
      'Use a valid non-animated JPEG, PNG, or WebP up to 25 megapixels.',
    );
  }
  const storageKey = kind + '/' + randomUUID() + '.webp';
  await mkdir(join(uploadRoot, kind), { recursive: true });
  const { writeFile } = await import('node:fs/promises');
  await writeFile(join(uploadRoot, storageKey), image, { flag: 'wx' });
  return { storageKey, width, height, sizeBytes: image.length };
}

export async function removeUnreferenced(key: string | null) {
  if (!key || !validStorageKey.test(key)) return;
  const db = getPrisma();
  const [images, categories, history] = await Promise.all([
    db.productImage.count({ where: { storageKey: key } }),
    db.category.count({ where: { imageStorageKey: key } }),
    db.orderItem.count({ where: { imageStorageKey: key } }),
  ]);
  if (images || categories || history) return;
  await unlink(join(uploadRoot, key)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
}

export async function cleanImages(keys: (string | null)[]) {
  const results = await Promise.allSettled(keys.map(removeUnreferenced));
  if (results.some((result) => result.status === 'rejected'))
    console.error('Some unreferenced images could not be removed.');
}
