import { categoryInput } from '../schemas/categories.js';
import type { RequestHandler } from 'express';
import { body, missing, conflict } from '../http.js';
import { identifier } from '../schemas/common.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import { cleanImages, imageUrl, saveImage } from '../services/images.js';

export const listPublicCategories: RequestHandler = async (_request, response) => {
  const categories = await getPrisma().category.findMany({
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  response.json({
    categories: categories.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
      imageUrl: category.imageStorageKey ? imageUrl(category.imageStorageKey) : null,
    })),
  });
};

export const listAdminCategories: RequestHandler = async (_request, response) => {
  const categories = await getPrisma().category.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  });
  response.json({
    categories: categories.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
      imageUrl: category.imageStorageKey ? imageUrl(category.imageStorageKey) : null,
    })),
  });
};

export const getAdminCategory: RequestHandler = async (request, response) => {
  const category = await getPrisma().category.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include: { _count: { select: { products: true } } },
  });
  if (!category) missing();
  response.json({ category });
};

export const createCategory: RequestHandler = async (request, response) => {
  const { name, description } = categoryInput.parse(body(request));
  const image = request.file ? await saveImage(request.file.buffer, 'categories') : undefined;
  try {
    const category = await withSqliteRetry(() =>
      getPrisma().$transaction(async (tx) => {
        const base =
          name
            .normalize('NFKD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, '-')
            .replace(/^-|-$/g, '') || 'category';
        let slug = base;
        for (let suffix = 2; await tx.category.findUnique({ where: { slug } }); suffix++)
          slug = base + '-' + suffix;
        return tx.category.create({
          data: {
            name,
            description: description ?? null,
            slug,
            imageStorageKey: image?.storageKey ?? null,
          },
        });
      }),
    );
    response.status(201).json({ category });
  } catch (error) {
    await cleanImages([image?.storageKey ?? null]);
    throw error;
  }
};

export const updateCategory: RequestHandler = async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { name, description, removeImage } = categoryInput.partial().parse(body(request));
  const image = request.file ? await saveImage(request.file.buffer, 'categories') : undefined;
  try {
    const { category, oldKey } = await withSqliteRetry(() =>
      getPrisma().$transaction(async (tx) => {
        const old = await tx.category.findUnique({ where: { id } });
        if (!old) missing();
        const category = await tx.category.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(image || removeImage ? { imageStorageKey: image?.storageKey ?? null } : {}),
          },
        });
        return { category, oldKey: old.imageStorageKey };
      }),
    );
    if (category.imageStorageKey !== oldKey) await cleanImages([oldKey]);
    response.json({ category });
  } catch (error) {
    await cleanImages([image?.storageKey ?? null]);
    throw error;
  }
};

export const deleteCategory: RequestHandler = async (request, response) => {
  const id = identifier.parse(request.params.id);
  const key = await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      const category = await tx.category.findUnique({ where: { id } });
      if (!category) missing();
      if (await tx.product.count({ where: { categoryId: id } }))
        conflict('This category contains products.');
      await tx.category.delete({ where: { id } });
      return category.imageStorageKey;
    }),
  );
  await cleanImages([key]);
  response.status(204).end();
};
