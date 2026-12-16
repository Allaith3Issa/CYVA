import { createProductInput, deleteProductInput, updateProductInput } from '../schemas/products.js';
import {
  createProductRecord,
  deleteProductRecord,
  listing,
  productInclude,
  productView,
  saveUploads,
  updateProductRecord,
  validateDiscount,
} from '../services/products.js';
import type { RequestHandler } from 'express';
import { body, HttpError, missing } from '../http.js';
import { identifier } from '../schemas/common.js';
import { getPrisma } from '../prisma.js';
import { cleanImages } from '../services/images.js';

export const listPublicProducts: RequestHandler = async (request, response) => {
  response.json(await listing(request.query, false));
};

export const getPublicProduct: RequestHandler = async (request, response) => {
  const product = await getPrisma().product.findFirst({
    where: { id: identifier.parse(request.params.id), isActive: true },
    include: productInclude,
  });
  if (!product) missing();
  response.json({ product: productView(product) });
};

export const listRelatedProducts: RequestHandler = async (request, response) => {
  const db = getPrisma();
  const id = identifier.parse(request.params.id);
  const product = await db.product.findFirst({ where: { id, isActive: true } });
  if (!product) missing();
  const where = { id: { not: id }, isActive: true, categoryId: product.categoryId };
  const orderBy = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
  const available = await db.product.findMany({
    where: { ...where, stock: { gt: 0 } },
    include: productInclude,
    orderBy,
    take: 4,
  });
  const unavailable =
    available.length < 4
      ? await db.product.findMany({
          where: { ...where, stock: 0 },
          include: productInclude,
          orderBy,
          take: 4 - available.length,
        })
      : [];
  response.json({
    products: [...available, ...unavailable].map((item) => productView(item, false, false)),
  });
};

export const listAdminProducts: RequestHandler = async (request, response) => {
  response.json(await listing(request.query, true));
};

export const getAdminProduct: RequestHandler = async (request, response) => {
  const product = await getPrisma().product.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include: productInclude,
  });
  if (!product) missing();
  response.json({ product: productView(product, true) });
};

export const createProduct: RequestHandler = async (request, response) => {
  const { sku: manual, ...input } = createProductInput.parse(body(request));
  validateDiscount(input.price, input.discountedPrice ?? null);
  const files = Array.isArray(request.files) ? request.files : [];
  if (!files.length) throw new HttpError(400, 'IMAGES_REQUIRED', 'Provide one to five images.');
  const images = await saveUploads(files);
  try {
    const product = await createProductRecord(manual, input, images);
    response.status(201).json({ product: productView(product, true) });
  } catch (error) {
    await cleanImages(images.map((x) => x.storageKey));
    throw error;
  }
};

export const updateProduct: RequestHandler = async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { expectedVersion, keepImageIds, ...input } = updateProductInput.parse(body(request));
  const added = await saveUploads(Array.isArray(request.files) ? request.files : []);
  try {
    const result = await updateProductRecord(id, expectedVersion, keepImageIds, input, added);
    await cleanImages(result.removed.map((image) => image.storageKey));
    response.json({ product: productView(result.product, true) });
  } catch (error) {
    await cleanImages(added.map((image) => image.storageKey));
    throw error;
  }
};

export const deleteProduct: RequestHandler = async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { expectedVersion } = deleteProductInput.parse(request.body);
  const images = await deleteProductRecord(id, expectedVersion);
  await cleanImages(images.map((image) => image.storageKey));
  response.status(204).end();
};
