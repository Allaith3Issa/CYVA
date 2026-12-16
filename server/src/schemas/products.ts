import { z } from 'zod';
import { identifier, money, pageQuery } from './common.js';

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

export const productQuery = (admin: boolean) =>
  pageQuery(admin ? 10 : 12, 24).extend(productFilters);
export const createProductInput = productInput.extend({
  sku: sku.optional(),
  gender: gender.default('UNISEX'),
});
export const updateProductInput = productInput
  .partial()
  .extend({ expectedVersion: version, keepImageIds: z.array(identifier).max(5).optional() })
  .strict();
export const deleteProductInput = z.object({ expectedVersion: version });
export type CreateProductInput = z.infer<typeof createProductInput>;
export type UpdateProductInput = z.infer<typeof updateProductInput>;
