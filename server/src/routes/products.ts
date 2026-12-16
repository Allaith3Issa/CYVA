import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';
import {
  body,
  conflict,
  effectivePrice,
  HttpError,
  identifier,
  missing,
  money,
  pagination,
  pageQuery,
} from '../http.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import { cleanImages, imageUrl, saveImage, upload } from '../services/images.js';

const gender = z.enum(['MEN', 'WOMEN', 'UNISEX']);
const optionalText = z.string().trim().max(100).nullable().optional();
const productInput = z.object({
  categoryId: identifier,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  price: money,
  discountedPrice: money.nullable().optional(),
  stock: z.number().int().min(0).max(100000),
  gender,
  brand: optionalText,
  material: optionalText,
  color: optionalText,
  style: optionalText,
  careInstructions: z.string().trim().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});
const sku = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(64)
  .regex(/^[A-Z0-9][A-Z0-9_-]*$/)
  .refine((value) => !value.startsWith('CYVA-PRD-'));
const version = z.number().int().min(0).max(2147483647);
const include = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: 'asc' as const } },
};
type CatalogProduct = Prisma.ProductGetPayload<{ include: typeof include }>;
export function productView(product: CatalogProduct, admin = false, details = true) {
  const { sku, version, isActive, description, careInstructions, images, ...summary } = product;
  return {
    ...summary,
    ...(details ? { description, careInstructions } : {}),
    ...(admin ? { sku, version, isActive } : {}),
    effectivePrice: effectivePrice(product),
    discountPercentage:
      product.discountedPrice === null
        ? 0
        : Math.round(((product.price - product.discountedPrice) * 100) / product.price),
    images: (details ? images : images.slice(0, 2)).map((image) => ({
      id: image.id,
      url: imageUrl(image.storageKey),
      altText: image.altText,
      width: image.width,
      height: image.height,
      sortOrder: image.sortOrder,
    })),
  };
}

const productFilters = {
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  categoryId: identifier.optional(),
  gender: gender.optional(),
  minPrice: z.coerce.number().int().min(0).max(10000000).optional(),
  maxPrice: z.coerce.number().int().min(0).max(10000000).optional(),
  availability: z.enum(['in-stock', 'out-of-stock', 'low-stock']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  active: z.enum(['true', 'false']).optional(),
  discounted: z.enum(['true', 'false']).optional(),
  sort: z
    .enum(['newest', 'price-asc', 'price-desc', 'oldest', 'stock-asc', 'stock-desc', 'name'])
    .default('newest'),
};
async function listing(query: unknown, admin: boolean) {
  const f = pageQuery(admin ? 10 : 12, 24)
    .extend(productFilters)
    .parse(query);
  if (f.minPrice !== undefined && f.maxPrice !== undefined && f.minPrice > f.maxPrice)
    throw new HttpError(400, 'INVALID_PRICE_RANGE', 'Minimum price exceeds maximum price.');
  const price = Prisma.sql`COALESCE(p.discountedPrice, p.price)`;
  const filters: Prisma.Sql[] = [];
  if (!admin || f.active !== undefined)
    filters.push(Prisma.sql`p.isActive = ${!admin || f.active === 'true'}`);
  if (f.search) {
    const term = f.search;
    filters.push(
      Prisma.sql`(instr(lower(p.name), lower(${term})) > 0 OR instr(lower(p.description), lower(${term})) > 0 OR instr(lower(p.brand), lower(${term})) > 0 OR (${admin} AND (instr(lower(p.sku), lower(${term})) > 0 OR CAST(p.id AS TEXT) = ${term})))`,
    );
  }
  if (f.category) filters.push(Prisma.sql`c.slug = ${f.category}`);
  if (f.categoryId) filters.push(Prisma.sql`p.categoryId = ${f.categoryId}`);
  if (f.gender) filters.push(Prisma.sql`p.gender = ${f.gender}`);
  if (f.featured !== undefined) filters.push(Prisma.sql`p.isFeatured = ${f.featured === 'true'}`);
  if (f.discounted !== undefined) {
    filters.push(
      f.discounted === 'true'
        ? Prisma.sql`p.discountedPrice IS NOT NULL`
        : Prisma.sql`p.discountedPrice IS NULL`,
    );
  }
  if (f.minPrice !== undefined) filters.push(Prisma.sql`${price} >= ${f.minPrice}`);
  if (f.maxPrice !== undefined) filters.push(Prisma.sql`${price} <= ${f.maxPrice}`);
  if (f.availability === 'in-stock') filters.push(Prisma.sql`p.stock > 0`);
  if (f.availability === 'out-of-stock') filters.push(Prisma.sql`p.stock = 0`);
  if (f.availability === 'low-stock') filters.push(Prisma.sql`p.stock BETWEEN 1 AND 5`);
  const family = Prisma.sql`FROM Product p JOIN Category c ON c.id = p.categoryId ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty}`;
  const ordering = {
    newest: Prisma.sql`p.createdAt DESC`,
    oldest: Prisma.sql`p.createdAt ASC`,
    'price-asc': Prisma.sql`${price} ASC`,
    'price-desc': Prisma.sql`${price} DESC`,
    'stock-asc': Prisma.sql`p.stock ASC`,
    'stock-desc': Prisma.sql`p.stock DESC`,
    name: Prisma.sql`p.name COLLATE NOCASE ASC`,
  };
  const db = getPrisma();
  return db.$transaction(async (tx) => {
    const [count] = await tx.$queryRaw<{ count: bigint }[]>(
      Prisma.sql`SELECT COUNT(*) AS count ${family}`,
    );
    const rows = await tx.$queryRaw<{ id: number | bigint }[]>(
      Prisma.sql`SELECT p.id ${family} ORDER BY ${ordering[f.sort]}, p.id DESC LIMIT ${f.limit} OFFSET ${(f.page - 1) * f.limit}`,
    );
    const products = await tx.product.findMany({
      where: { id: { in: rows.map((row) => Number(row.id)) } },
      include,
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    const inventory = admin
      ? {
          totalProducts: await tx.product.count(),
          activeProducts: await tx.product.count({ where: { isActive: true } }),
          lowStock: await tx.product.count({
            where: { isActive: true, stock: { gte: 1, lte: 5 } },
          }),
          outOfStock: await tx.product.count({ where: { isActive: true, stock: 0 } }),
        }
      : undefined;
    return {
      products: rows.flatMap((row) => {
        const product = byId.get(Number(row.id));
        return product ? [productView(product, admin, false)] : [];
      }),
      pagination: pagination(f.page, f.limit, Number(count?.count ?? 0)),
      ...(inventory && { inventory }),
    };
  });
}
function validateDiscount(price: number, discount: number | null) {
  if (discount !== null && discount >= price)
    throw new HttpError(400, 'INVALID_DISCOUNT', 'Discounted price must be below original price.');
}
async function saveUploads(files: Express.Multer.File[]) {
  const saved: Awaited<ReturnType<typeof saveImage>>[] = [];
  try {
    for (const file of files) saved.push(await saveImage(file.buffer, 'products'));
  } catch (error) {
    await cleanImages(saved.map((image) => image.storageKey));
    throw error;
  }
  return saved;
}
export const publicProducts = Router();
publicProducts.get('/', async (request, response) => {
  response.json(await listing(request.query, false));
});
publicProducts.get('/:id', async (request, response) => {
  const product = await getPrisma().product.findFirst({
    where: { id: identifier.parse(request.params.id), isActive: true },
    include,
  });
  if (!product) missing();
  response.json({ product: productView(product) });
});
publicProducts.get('/:id/related', async (request, response) => {
  const db = getPrisma();
  const id = identifier.parse(request.params.id);
  const product = await db.product.findFirst({ where: { id, isActive: true } });
  if (!product) missing();
  const where = { id: { not: id }, isActive: true, categoryId: product.categoryId };
  const orderBy = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
  const available = await db.product.findMany({
    where: { ...where, stock: { gt: 0 } },
    include,
    orderBy,
    take: 4,
  });
  const unavailable =
    available.length < 4
      ? await db.product.findMany({
          where: { ...where, stock: 0 },
          include,
          orderBy,
          take: 4 - available.length,
        })
      : [];
  response.json({
    products: [...available, ...unavailable].map((item) => productView(item, false, false)),
  });
});

export const adminProducts = Router();
adminProducts.get('/', async (request, response) => {
  response.json(await listing(request.query, true));
});
adminProducts.get('/:id', async (request, response) => {
  const product = await getPrisma().product.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include,
  });
  if (!product) missing();
  response.json({ product: productView(product, true) });
});
adminProducts.post('/', upload.array('images', 5), async (request, response) => {
  const { sku: manual, ...input } = productInput
    .extend({ sku: sku.optional(), gender: gender.default('UNISEX') })
    .parse(body(request));
  validateDiscount(input.price, input.discountedPrice ?? null);
  const files = Array.isArray(request.files) ? request.files : [];
  if (!files.length) throw new HttpError(400, 'IMAGES_REQUIRED', 'Provide one to five images.');
  const images = await saveUploads(files);
  try {
    const product = await withSqliteRetry(() =>
      getPrisma().$transaction(async (tx) => {
        // The temporary key is visible only inside the creation transaction.
        const created = await tx.product.create({
          data: {
            ...input,
            sku: manual ?? 'CYVA-PRD-TEMP-' + randomUUID(),
            images: { create: images.map((image, sortOrder) => ({ ...image, sortOrder })) },
          } as Prisma.ProductUncheckedCreateInput,
          include,
        });
        if (manual) return created;
        return tx.product.update({
          where: { id: created.id },
          data: { sku: 'CYVA-PRD-' + String(created.id).padStart(6, '0') },
          include,
        });
      }),
    );
    response.status(201).json({ product: productView(product, true) });
  } catch (error) {
    await cleanImages(images.map((x) => x.storageKey));
    throw error;
  }
});
adminProducts.patch('/:id', upload.array('images', 5), async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { expectedVersion, keepImageIds, ...input } = productInput
    .partial()
    .extend({ expectedVersion: version, keepImageIds: z.array(identifier).max(5).optional() })
    .strict()
    .parse(body(request));
  const added = await saveUploads(Array.isArray(request.files) ? request.files : []);
  try {
    const result = await withSqliteRetry(() =>
      getPrisma().$transaction(async (tx) => {
        const old = await tx.product.findUnique({ where: { id }, include });
        if (!old) missing();
        if (old.version !== expectedVersion) conflict('Product changed. Refresh and retry.');
        validateDiscount(
          input.price ?? old.price,
          input.discountedPrice === undefined ? old.discountedPrice : input.discountedPrice,
        );
        const kept = keepImageIds ?? old.images.map((image) => image.id);
        if (
          new Set(kept).size !== kept.length ||
          kept.some((imageId) => !old.images.some((image) => image.id === imageId)) ||
          kept.length + added.length < 1 ||
          kept.length + added.length > 5
        )
          throw new HttpError(
            400,
            'INVALID_IMAGES',
            'Provide one to five valid, unique product images.',
          );
        const changed = await tx.product.updateMany({
          where: { id, version: expectedVersion },
          data: { ...input, version: { increment: 1 } } as Prisma.ProductUncheckedUpdateManyInput,
        });
        if (!changed.count) conflict('Product changed. Refresh and retry.');
        const removed = old.images.filter((image) => !kept.includes(image.id));
        if (keepImageIds !== undefined || added.length) {
          await tx.productImage.deleteMany({ where: { productId: id, id: { notIn: kept } } });
          await tx.productImage.updateMany({
            where: { productId: id },
            data: { sortOrder: { increment: 10 } },
          });
          for (const [sortOrder, imageId] of kept.entries())
            await tx.productImage.update({ where: { id: imageId }, data: { sortOrder } });
          if (added.length)
            await tx.productImage.createMany({
              data: added.map((image, index) => ({
                ...image,
                productId: id,
                sortOrder: kept.length + index,
              })),
            });
        }
        return { product: await tx.product.findUniqueOrThrow({ where: { id }, include }), removed };
      }),
    );
    await cleanImages(result.removed.map((image) => image.storageKey));
    response.json({ product: productView(result.product, true) });
  } catch (error) {
    await cleanImages(added.map((image) => image.storageKey));
    throw error;
  }
});
adminProducts.delete('/:id', async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { expectedVersion } = z.object({ expectedVersion: version }).parse(request.body);
  const images = await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        include: { images: true, _count: { select: { cartItems: true, orderItems: true } } },
      });
      if (!product) missing();
      if (product.version !== expectedVersion) conflict('Product changed. Refresh and retry.');
      if (product._count.cartItems || product._count.orderItems)
        conflict('Product is referenced by carts or orders. Deactivate it instead.');
      const deleted = await tx.product.deleteMany({ where: { id, version: expectedVersion } });
      if (!deleted.count) conflict('Product changed. Refresh and retry.');
      return product.images;
    }),
  );
  await cleanImages(images.map((image) => image.storageKey));
  response.status(204).end();
});
