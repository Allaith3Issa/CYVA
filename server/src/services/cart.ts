import { conflict, missing } from '../http.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import type { AddItemInput, UpdateItemInput, ReviewedItems } from '../schemas/cart.js';
import type { Prisma } from '../generated/prisma/client.js';
import { effectivePrice } from '../utils.js';

export const cartInclude = {
  items: {
    orderBy: { id: 'asc' as const },
    include: {
      product: { include: { images: { orderBy: { sortOrder: 'asc' as const }, take: 1 } } },
    },
  },
};
export type FullCart = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
export function cartView(cart: FullCart | null) {
  const items = (cart?.items ?? []).map(({ product, ...item }) => ({
    ...item,
    name: product.name,
    stock: product.stock,
    price: product.price,
    discountedPrice: product.discountedPrice,
    effectivePrice: effectivePrice(product),
    imageUrl: product.images[0] ? '/uploads/' + product.images[0].storageKey : null,
    availability: !product.isActive
      ? 'INACTIVE'
      : !product.stock
        ? 'OUT_OF_STOCK'
        : item.quantity > product.stock
          ? 'INSUFFICIENT_STOCK'
          : 'AVAILABLE',
    priceChanged:
      item.lastSeenPrice !== product.price ||
      item.lastSeenDiscountedPrice !== product.discountedPrice,
  }));
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.effectivePrice * item.quantity, 0);
  return {
    id: cart?.id ?? null,
    items,
    subtotal,
    discountTotal: subtotal - total,
    total,
    canCheckout: items.length > 0 && items.every((item) => item.availability === 'AVAILABLE'),
  };
}

function write(userId: number, mutate: (tx: Prisma.TransactionClient) => Promise<void>) {
  return withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      await mutate(tx);
      await tx.cart.updateMany({ where: { userId }, data: { updatedAt: new Date() } });
      return cartView(await tx.cart.findUnique({ where: { userId }, include: cartInclude }));
    }),
  );
}

export function addItem(userId: number, input: AddItemInput) {
  return write(userId, async (tx) => {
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
}

export function changeItemQuantity(userId: number, productId: number, input: UpdateItemInput) {
  return write(userId, async (tx) => {
    const item = await tx.cartItem.findFirst({
      where: { productId, cart: { userId } },
      include: { product: true },
    });
    if (!item) missing();
    if (!item.product.isActive || item.product.stock < input.quantity)
      conflict('Requested quantity is unavailable.');
    await tx.cartItem.update({ where: { id: item.id }, data: input });
  });
}

export function removeItem(userId: number, productId: number | undefined) {
  return write(userId, async (tx) => {
    await tx.cartItem.deleteMany({
      where: { cart: { userId }, ...(productId !== undefined && { productId }) },
    });
  });
}

export function acknowledgePrices(userId: number, items: ReviewedItems) {
  return write(userId, async (tx) => {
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
}
