import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import bcrypt from 'bcrypt';
import sharp from 'sharp';
import { z } from 'zod';
import { getDatabaseUrl } from '../src/config/env.js';
import { disconnectPrisma, getPrisma, withSqliteRetry } from '../src/prisma.js';
import { imageUrl, cleanImages, saveImage } from '../src/services/images.js';

const url = getDatabaseUrl();
if (
  basename(url.slice('file:'.length)) !== 'demo.db' ||
  !process.env.UPLOAD_DIR ||
  basename(process.env.UPLOAD_DIR) !== 'demo-uploads'
) {
  throw new Error(
    'Demo seeding requires a separate demo.db and UPLOAD_DIR ending in demo-uploads.',
  );
}
const secret = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72)
  .parse(process.env.DEMO_CUSTOMER_PASSWORD);
const email = (index: number) => 'demo.customer.' + index + '@example.invalid';
const db = getPrisma();
const variants = [
  {
    slug: 'watches',
    name: 'Watch',
    count: 8,
    art: '<path d="M75 5h50v190H75z" fill="#584936"/><circle cx="100" cy="100" r="44" fill="#121919"/><path d="M100 72v28l18 13" fill="none" stroke="#efcf83" stroke-width="4"/>',
  },
  {
    slug: 'necklaces',
    name: 'Necklace',
    count: 6,
    art: '<path d="M52 30c0 103 96 103 96 0" fill="none" stroke="#edc578" stroke-width="5"/><path d="m100 105 13 22-13 22-13-22z" fill="#edc578"/>',
  },
  {
    slug: 'belts',
    name: 'Belt',
    count: 5,
    art: '<rect x="15" y="77" width="170" height="46" rx="8" fill="#3c2920"/><rect x="72" y="68" width="56" height="64" rx="7" fill="none" stroke="#edc578" stroke-width="7"/>',
  },
  {
    slug: 'prayer-beads',
    name: 'Prayer Beads',
    count: 5,
    art: '<ellipse cx="100" cy="88" rx="55" ry="56" fill="none" stroke="#edc578" stroke-width="10" stroke-dasharray="1 13" stroke-linecap="round"/><path d="M100 143v33" stroke="#edc578" stroke-width="8"/>',
  },
] as const;
try {
  const phase = z.enum(['catalog', 'orders', 'all']).default('all').parse(process.argv[2]);
  if (phase !== 'orders') {
    const passwordHash = await bcrypt.hash(secret, 10);
    for (let i = 1; i <= 8; i++)
      await db.user.upsert({
        where: { email: email(i) },
        update: {},
        create: { fullName: 'Demo Customer ' + i, email: email(i), passwordHash },
      });
    let index = 0;
    for (const variant of variants) {
      const category = await db.category.findUnique({ where: { slug: variant.slug } });
      if (!category) throw new Error('Run the essential seed on demo.db first.');
      for (let item = 1; item <= variant.count; item++) {
        index++;
        const sku = 'DEMO-' + String(index).padStart(3, '0');
        if (await db.product.findUnique({ where: { sku } })) continue;
        // Original vector artwork for demonstration fixtures, rendered before normal image processing.
        const art =
          '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 200 200"><rect width="200" height="200" fill="' +
          ['#295752', '#613b48', '#3c475f', '#6c5536'][index % 4] +
          '"/>' +
          variant.art +
          '</svg>';
        const image = await saveImage(await sharp(Buffer.from(art)).png().toBuffer(), 'products');
        try {
          const price = 5000 + index * 1250;
          await db.product.create({
            data: {
              sku,
              categoryId: category.id,
              name: 'Demo ' + variant.name + ' ' + item,
              description: 'Illustrated demonstration product for the CYVA catalog.',
              price,
              discountedPrice: index <= 8 ? Math.floor(price * 0.85) : null,
              stock: index <= 3 ? 0 : index <= 7 ? index - 2 : 20,
              isActive: index <= 22,
              isFeatured: index <= 6,
              images: { create: { ...image, sortOrder: 0 } },
            },
          });
          console.log(sku, imageUrl(image.storageKey));
        } catch (error) {
          await cleanImages([image.storageKey]);
          throw error;
        }
      }
    }
  }
  if (phase !== 'catalog') {
    const anchor = Date.now();
    for (let i = 0; i < 30; i++) {
      const user = await db.user.findUniqueOrThrow({ where: { email: email((i % 8) + 1) } });
      const checkoutKey = 'demo-history-' + String(i + 1).padStart(2, '0');
      await withSqliteRetry(() =>
        db.$transaction(async (tx) => {
          if (
            await tx.order.findUnique({
              where: { userId_checkoutKey: { userId: user.id, checkoutKey } },
            })
          )
            return;
          const product = await tx.product.findUniqueOrThrow({
            where: { sku: 'DEMO-' + String(8 + (i % 14)).padStart(3, '0') },
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          });
          const image = product.images[0];
          if (!image) throw new Error('Seed product image is missing.');
          const status = i < 18 ? 'COMPLETED' : i < 26 ? 'CONFIRMED' : 'CANCELLED';
          const date = new Date(anchor - (i + 1) * 3 * 86400000);
          const terminal = new Date(date.getTime() + 3600000);
          const price = product.discountedPrice ?? product.price;
          if (status !== 'CANCELLED') {
            const changed = await tx.product.updateMany({
              where: { id: product.id, stock: { gt: 0 } },
              data: { stock: { decrement: 1 }, version: { increment: 1 } },
            });
            if (!changed.count)
              throw new Error('Demo inventory was changed and cannot support this fixture.');
          }
          await tx.order.create({
            data: {
              userId: user.id,
              status,
              checkoutKey,
              checkoutFingerprint: createHash('sha256').update(checkoutKey).digest('hex'),
              subtotal: product.price,
              discountTotal: product.price - price,
              total: price,
              createdAt: date,
              updatedAt: terminal,
              completedAt: status === 'COMPLETED' ? terminal : null,
              cancelledAt: status === 'CANCELLED' ? terminal : null,
              items: {
                create: {
                  productId: product.id,
                  productName: product.name,
                  imageStorageKey: image.storageKey,
                  quantity: 1,
                  originalUnitPrice: product.price,
                  finalUnitPrice: price,
                  lineTotal: price,
                },
              },
            },
          });
        }),
      );
    }
  }
  console.log('Demo seed complete.');
} finally {
  await disconnectPrisma();
}
