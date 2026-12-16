import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  actor,
  conflict,
  effectivePrice,
  HttpError,
  identifier,
  missing,
  pageQuery,
  pagination,
} from '../http.js';
import { Prisma, type Order } from '../generated/prisma/client.js';
import { getPrisma, withSqliteRetry } from '../prisma.js';
import { reviewedItems } from './cart.js';
import { cartInclude, cartView } from '../services/cart.js';
import { publicUser } from './auth.js';

const maxInt = 2147483647;
const statuses = z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED']);
const orderInclude = { items: { orderBy: { id: 'asc' as const } } };
export function orderView(order: Order) {
  const { checkoutKey, checkoutFingerprint, ...publicOrder } = order;
  void checkoutKey;
  void checkoutFingerprint;
  return { ...publicOrder, orderNumber: 'CYVA-' + String(order.id).padStart(5, '0') };
}
function orderDetail(order: Prisma.OrderGetPayload<{ include: typeof orderInclude }>) {
  return {
    ...orderView(order),
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    items: order.items.map((item) => ({ ...item, imageUrl: '/uploads/' + item.imageStorageKey })),
  };
}
export const ordersRouter = Router();
ordersRouter.post('/checkout', async (request, response) => {
  const userId = actor(response);
  const key = z.uuid().parse(request.get('Idempotency-Key')).toLowerCase();
  const { items } = z.object({ items: reviewedItems }).parse(request.body);
  const canonical = [...items]
    .sort((a, b) => a.productId - b.productId)
    .map((item) => [item.productId, item.quantity, item.price, item.discountedPrice]);
  const fingerprint = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  const db = getPrisma();
  const where = { userId_checkoutKey: { userId, checkoutKey: key } };
  async function checkout() {
    return withSqliteRetry(() =>
      db.$transaction(async (tx) => {
        const previous = await tx.order.findUnique({ where, include: orderInclude });
        if (previous) {
          if (previous.checkoutFingerprint !== fingerprint)
            conflict('The key was already used with a different request.');
          return { order: previous, replayed: true };
        }
        const cart = await tx.cart.findUnique({ where: { userId }, include: cartInclude });
        const current = cartView(cart);
        if (
          !cart ||
          !cart.items.length ||
          !current.canCheckout ||
          cart.items.length !== items.length
        )
          conflict('The cart cannot be checked out.', { cart: current });
        for (const item of cart.items) {
          const reviewed = items.find((row) => row.productId === item.productId);
          if (
            !reviewed ||
            reviewed.quantity !== item.quantity ||
            reviewed.price !== item.product.price ||
            reviewed.discountedPrice !== item.product.discountedPrice
          )
            conflict('Cart items or prices changed. Review before paying.', { cart: current });
        }
        if (
          !Number.isSafeInteger(current.subtotal) ||
          current.subtotal > maxInt ||
          current.total <= 0
        )
          throw new HttpError(400, 'INVALID_TOTAL', 'The order total exceeds the allowed range.');
        const snapshots: Prisma.OrderItemUncheckedCreateWithoutOrderInput[] = [];
        for (const item of cart.items) {
          const p = item.product;
          const image = p.images[0];
          if (!image) conflict('A product image is unavailable.', { cart: current });
          const finalUnitPrice = effectivePrice(p);
          const changed = await tx.product.updateMany({
            where: {
              id: p.id,
              version: p.version,
              isActive: true,
              stock: { gte: item.quantity },
              price: p.price,
              discountedPrice: p.discountedPrice,
            },
            data: { stock: { decrement: item.quantity }, version: { increment: 1 } },
          });
          if (!changed.count) conflict('Inventory or pricing changed. Review the cart again.');
          snapshots.push({
            productId: p.id,
            productName: p.name,
            imageStorageKey: image.storageKey,
            quantity: item.quantity,
            originalUnitPrice: p.price,
            finalUnitPrice,
            lineTotal: finalUnitPrice * item.quantity,
          });
        }
        const order = await tx.order.create({
          data: {
            userId,
            checkoutKey: key,
            checkoutFingerprint: fingerprint,
            subtotal: current.subtotal,
            discountTotal: current.discountTotal,
            total: current.total,
            items: { create: snapshots },
          },
          include: orderInclude,
        });
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
        return { order, replayed: false };
      }),
    );
  }
  let result;
  try {
    result = await checkout();
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002')
      throw error;
    const existing = await db.order.findUnique({ where, include: orderInclude });
    if (!existing) throw error;
    if (existing.checkoutFingerprint !== fingerprint)
      conflict('The key was already used with a different request.');
    result = { order: existing, replayed: true };
  }
  response
    .status(result.replayed ? 200 : 201)
    .json({ order: orderDetail(result.order), replayed: result.replayed });
});

const orderQuery = pageQuery().extend({
  status: statuses.optional(),
  customerId: identifier.optional(),
  search: z.string().trim().max(120).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
});
async function orderList(query: unknown, userId?: number) {
  const { page, limit, status, customerId, search, sort } = orderQuery.parse(query);
  const number = search?.match(/^CYVA-(\d+)$/i)?.[1];
  const where: Prisma.OrderWhereInput = {
    ...(status !== undefined && { status }),
    ...(userId !== undefined ? { userId } : customerId !== undefined ? { userId: customerId } : {}),
    ...(search && userId === undefined
      ? {
          OR: [
            { user: { fullName: { contains: search } } },
            ...(number && Number(number) <= maxInt ? [{ id: Number(number) }] : []),
          ],
        }
      : {}),
  };
  const db = getPrisma();
  const [total, orders] = await db.$transaction([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: [
        { createdAt: sort === 'newest' ? 'desc' : 'asc' },
        { id: sort === 'newest' ? 'desc' : 'asc' },
      ],
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: publicUser }, items: { select: { quantity: true } } },
    }),
  ]);
  return {
    orders: orders.map(({ user, items, ...order }) => ({
      ...orderView(order),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      ...(userId === undefined && { user }),
    })),
    pagination: pagination(page, limit, total),
  };
}
ordersRouter.get('/', async (request, response) => {
  response.json(await orderList(request.query, actor(response)));
});
ordersRouter.get('/:id', async (request, response) => {
  const order = await getPrisma().order.findFirst({
    where: { id: identifier.parse(request.params.id), userId: actor(response) },
    include: orderInclude,
  });
  if (!order) missing();
  response.json({ order: orderDetail(order) });
});
export const adminOrders = Router();
adminOrders.get('/', async (request, response) => {
  response.json(await orderList(request.query));
});
adminOrders.get('/:id', async (request, response) => {
  const order = await getPrisma().order.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include: { ...orderInclude, user: { select: publicUser } },
  });
  if (!order) missing();
  response.json({ order: orderDetail(order) });
});
adminOrders.patch('/:id/status', async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { status } = z.object({ status: z.enum(['COMPLETED', 'CANCELLED']) }).parse(request.body);
  const order = await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      const previous = await tx.order.findUnique({ where: { id }, include: orderInclude });
      if (!previous) missing();
      const date = new Date();
      const update = await tx.order.updateMany({
        where: { id, status: 'CONFIRMED' },
        data:
          status === 'COMPLETED' ? { status, completedAt: date } : { status, cancelledAt: date },
      });
      if (!update.count) conflict('Only confirmed orders may change status.');
      if (status === 'CANCELLED')
        for (const item of previous.items) {
          const restored = await tx.product.updateMany({
            where: {
              id: item.productId,
              stock: { lte: maxInt - item.quantity },
              version: { lt: maxInt },
            },
            data: { stock: { increment: item.quantity }, version: { increment: 1 } },
          });
          if (!restored.count) conflict('Stock cannot be restored within database limits.');
        }
      return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
    }),
  );
  response.json({ order: orderDetail(order) });
});
