import { reviewedCartInput } from '../schemas/cart.js';
import { checkoutKeyInput, orderQuery, updateOrderStatusInput } from '../schemas/orders.js';
import {
  changeOrderStatus,
  checkoutOrder,
  orderDetail,
  orderInclude,
  orderView,
} from '../services/orders.js';
import type { RequestHandler } from 'express';
import { actor, missing, pagination } from '../http.js';
import { identifier } from '../schemas/common.js';
import type { Prisma } from '../generated/prisma/client.js';
import { getPrisma } from '../prisma.js';
import { publicUser } from '../middleware/auth.js';

const maxInt = 2147483647;

export const checkoutCart: RequestHandler = async (request, response) => {
  const userId = actor(response);
  const key = checkoutKeyInput.parse(request.get('Idempotency-Key')).toLowerCase();
  const { items } = reviewedCartInput.parse(request.body);
  const result = await checkoutOrder(userId, key, items);
  response
    .status(result.replayed ? 200 : 201)
    .json({ order: orderDetail(result.order), replayed: result.replayed });
};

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

export const listCustomerOrders: RequestHandler = async (request, response) => {
  response.json(await orderList(request.query, actor(response)));
};

export const getCustomerOrder: RequestHandler = async (request, response) => {
  const order = await getPrisma().order.findFirst({
    where: { id: identifier.parse(request.params.id), userId: actor(response) },
    include: orderInclude,
  });
  if (!order) missing();
  response.json({ order: orderDetail(order) });
};

export const listAdminOrders: RequestHandler = async (request, response) => {
  response.json(await orderList(request.query));
};

export const getAdminOrder: RequestHandler = async (request, response) => {
  const order = await getPrisma().order.findUnique({
    where: { id: identifier.parse(request.params.id) },
    include: { ...orderInclude, user: { select: publicUser } },
  });
  if (!order) missing();
  response.json({ order: orderDetail(order) });
};

export const updateOrderStatus: RequestHandler = async (request, response) => {
  const id = identifier.parse(request.params.id);
  const { status } = updateOrderStatusInput.parse(request.body);
  const order = await changeOrderStatus(id, status);
  response.json({ order: orderDetail(order) });
};
