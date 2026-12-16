import { readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { disconnectPrisma, getPrisma } from '../src/prisma.js';
import { uploadRoot, validStorageKey } from '../src/services/images.js';

try {
  const db = getPrisma();
  const [images, categories, history] = await db.$transaction([
    db.productImage.findMany({ select: { storageKey: true } }),
    db.category.findMany({ select: { imageStorageKey: true } }),
    db.orderItem.findMany({ select: { imageStorageKey: true } }),
  ]);
  const keys = new Set([
    ...images.map((x) => x.storageKey),
    ...categories.map((x) => x.imageStorageKey),
    ...history.map((x) => x.imageStorageKey),
  ]);
  for (const folder of ['products', 'categories']) {
    const files = await readdir(join(uploadRoot, folder), { withFileTypes: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return [];
        throw error;
      },
    );
    for (const file of files) {
      const key = folder + '/' + file.name;
      if (!file.isFile() || !validStorageKey.test(key) || keys.has(key)) continue;
      if (process.argv.includes('--delete')) await unlink(join(uploadRoot, key));
      console.log((process.argv.includes('--delete') ? 'Removed ' : 'Orphan ') + key);
    }
  }
} finally {
  await disconnectPrisma();
}
