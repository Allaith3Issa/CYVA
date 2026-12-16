import { z } from 'zod';
import { identifier, money, quantity } from './common.js';

export const reviewedItem = z.object({
  productId: identifier,
  quantity,
  price: money,
  discountedPrice: money.nullable(),
});

export const reviewedItems = z
  .array(reviewedItem)
  .min(1)
  .max(500)
  .refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    'Duplicate product IDs.',
  );

export const addItemInput = z.object({ productId: identifier, quantity });
export const updateItemInput = z.object({ quantity });
export const reviewedCartInput = z.object({ items: reviewedItems });
export type ReviewedItems = z.infer<typeof reviewedItems>;
export type AddItemInput = z.infer<typeof addItemInput>;
export type UpdateItemInput = z.infer<typeof updateItemInput>;
