import { randomUUID } from 'node:crypto';
import { Prisma } from '../generated/prisma/client.js';
import { conflict, HttpError, missing, pagination } from '../http.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import {
  productQuery,
  type CreateProductInput,
  type UpdateProductInput,
} from '../schemas/products.js';
import { effectivePrice } from '../utils.js';
import { cleanImages, imageUrl, saveImage } from './images.js';

export const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: 'asc' as const } },
};

type CatalogProduct = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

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

export async function listing(query: unknown, admin: boolean) {
  const f = productQuery(admin).parse(query);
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
      include: productInclude,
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

export function validateDiscount(price: number, discount: number | null) {
  if (discount !== null && discount >= price)
    throw new HttpError(400, 'INVALID_DISCOUNT', 'Discounted price must be below original price.');
}

export async function saveUploads(files: Express.Multer.File[]) {
  const saved: Awaited<ReturnType<typeof saveImage>>[] = [];
  try {
    for (const file of files) saved.push(await saveImage(file.buffer, 'products'));
  } catch (error) {
    await cleanImages(saved.map((image) => image.storageKey));
    throw error;
  }
  return saved;
}

type SavedImage = Awaited<ReturnType<typeof saveImage>>;

export async function createProductRecord(
  manual: string | undefined,
  input: Omit<CreateProductInput, 'sku'>,
  images: SavedImage[],
) {
  const product = await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      // The temporary key is visible only inside the creation transaction.
      const created = await tx.product.create({
        data: {
          ...input,
          sku: manual ?? 'CYVA-PRD-TEMP-' + randomUUID(),
          images: { create: images.map((image, sortOrder) => ({ ...image, sortOrder })) },
        } as Prisma.ProductUncheckedCreateInput,
        include: productInclude,
      });
      if (manual) return created;
      return tx.product.update({
        where: { id: created.id },
        data: { sku: 'CYVA-PRD-' + String(created.id).padStart(6, '0') },
        include: productInclude,
      });
    }),
  );
  return product;
}

export async function updateProductRecord(
  id: number,
  expectedVersion: number,
  keepImageIds: number[] | undefined,
  input: Omit<UpdateProductInput, 'expectedVersion' | 'keepImageIds'>,
  added: SavedImage[],
) {
  const result = await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      const old = await tx.product.findUnique({ where: { id }, include: productInclude });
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
      return {
        product: await tx.product.findUniqueOrThrow({ where: { id }, include: productInclude }),
        removed,
      };
    }),
  );
  return result;
}

export async function deleteProductRecord(id: number, expectedVersion: number) {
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
  return images;
}
