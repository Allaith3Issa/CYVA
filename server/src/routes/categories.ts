import { Router } from 'express';
import { z } from 'zod';
import { body, identifier, missing, conflict } from '../http.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import { cleanImages, imageUrl, saveImage, upload } from '../services/images.js';

const input = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).nullable().optional(),
  removeImage: z.boolean().optional(),
});
export const publicCategories = Router();
publicCategories.get('/', async (_request, response) => {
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
});

export const adminCategories = Router();
adminCategories.get('/', async (_request, response) => {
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
});
adminCategories.get('/:id', async (request, response) => {
  const category = await getPrisma().category.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include: { _count: { select: { products: true } } },
  });
  if (!category) missing();
  response.json({ category });
});
adminCategories.post('/', upload.single('image'), async (request, response) => {
  const { name, description } = input.parse(body(request));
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
});
adminCategories.patch('/:id', upload.single('image'), async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { name, description, removeImage } = input.partial().parse(body(request));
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
});
adminCategories.delete('/:id', async (request, response) => {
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
});
