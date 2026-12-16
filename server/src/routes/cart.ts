import { Router } from 'express';
import { z } from 'zod';
import { actor, conflict, identifier, missing, money, quantity } from '../http.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import { cartInclude, cartView } from '../services/cart.js';
import type { Prisma } from '../generated/prisma/client.js';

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
export const cartRouter = Router();
cartRouter.get('/', async (_request, response) => {
  response.json({
    cart: cartView(
      await getPrisma().cart.findUnique({
        where: { userId: actor(response) },
        include: cartInclude,
      }),
    ),
  });
});
function write(userId: number, mutate: (tx: Prisma.TransactionClient) => Promise<void>) {
  return withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      await mutate(tx);
      await tx.cart.updateMany({ where: { userId }, data: { updatedAt: new Date() } });
      return cartView(await tx.cart.findUnique({ where: { userId }, include: cartInclude }));
    }),
  );
}
cartRouter.post('/items', async (request, response) => {
  const userId = actor(response);
  const input = z.object({ productId: identifier, quantity }).parse(request.body);
  const cart = await write(userId, async (tx) => {
    const product = await tx.product.findUnique({ where: { id: input.productId } });
    if (!product || !product.isActive || product.stock < input.quantity)
      conflict('Product is unavailable.');
    const currentCart = await tx.cart.upsert({ where: { userId }, create: { userId }, update: {} });
    const key = { cartId: currentCart.id, productId: product.id };
    const item = await tx.cartItem.findUnique({ where: { cartId_productId: key } });
    if ((item?.quantity ?? 0) + input.quantity > Math.min(100, product.stock))
      conflict('Requested quantity is unavailable.');
    await tx.cartItem.upsert({
      where: { cartId_productId: key },
      update: { quantity: { increment: input.quantity } },
      create: {
        ...key,
        quantity: input.quantity,
        lastSeenPrice: product.price,
        lastSeenDiscountedPrice: product.discountedPrice,
      },
    });
  });
  response.json({ cart });
});
cartRouter.patch('/items/:productId', async (request, response) => {
  const userId = actor(response);
  const productId = identifier.parse(request.params.productId);
  const input = z.object({ quantity }).parse(request.body);
  const cart = await write(userId, async (tx) => {
    const item = await tx.cartItem.findFirst({
      where: { productId, cart: { userId } },
      include: { product: true },
    });
    if (!item) missing();
    if (!item.product.isActive || item.product.stock < input.quantity)
      conflict('Requested quantity is unavailable.');
    await tx.cartItem.update({ where: { id: item.id }, data: input });
  });
  response.json({ cart });
});
cartRouter.delete(['/items/:productId', '/items', '/'], async (request, response) => {
  const userId = actor(response);
  const productId =
    request.params.productId === undefined ? undefined : identifier.parse(request.params.productId);
  const cart = await write(userId, async (tx) => {
    await tx.cartItem.deleteMany({
      where: { cart: { userId }, ...(productId !== undefined && { productId }) },
    });
  });
  response.json({ cart });
});
cartRouter.post('/acknowledge-prices', async (request, response) => {
  const userId = actor(response);
  const { items } = z.object({ items: reviewedItems }).parse(request.body);
  const cart = await write(userId, async (tx) => {
    const existing = await tx.cart.findUnique({ where: { userId }, include: cartInclude });
    const current = cartView(existing);
    if (!existing || items.length !== existing.items.length)
      conflict('The cart changed.', { cart: current });
    for (const reviewed of items) {
      const item = existing.items.find((item) => item.productId === reviewed.productId);
      if (
        !item ||
        item.quantity !== reviewed.quantity ||
        item.product.price !== reviewed.price ||
        item.product.discountedPrice !== reviewed.discountedPrice
      )
        conflict('The cart changed.', { cart: current });
      await tx.cartItem.update({
        where: { id: item.id },
        data: { lastSeenPrice: reviewed.price, lastSeenDiscountedPrice: reviewed.discountedPrice },
      });
    }
  });
  response.json({ cart });
});
