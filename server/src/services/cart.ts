import type { Prisma } from '../generated/prisma/client.js';
import { effectivePrice } from '../http.js';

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
