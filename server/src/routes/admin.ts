import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';
import { identifier, missing, pageQuery, pagination } from '../http.js';
import { getPrisma } from '../prisma.js';
import { orderView } from './orders.js';
import { publicUser } from './auth.js';

const spendingStatuses = ['CONFIRMED', 'COMPLETED'] as const;
export const adminReports = Router();
adminReports.get('/customers', async (request, response) => {
  const { page, limit, search, sort } = pageQuery()
    .extend({
      search: z.string().trim().max(120).optional(),
      sort: z.enum(['newest', 'name', 'oldest', 'spending', 'orders']).default('newest'),
    })
    .parse(request.query);
  const db = getPrisma();
  const ordering = {
    newest: Prisma.sql`u.createdAt DESC`,
    oldest: Prisma.sql`u.createdAt ASC`,
    name: Prisma.sql`u.fullName COLLATE NOCASE ASC`,
    spending: Prisma.sql`totalPurchases DESC`,
    orders: Prisma.sql`totalOrders DESC`,
  };
  const searchFilter = search
    ? Prisma.sql`AND (instr(lower(u.email), lower(${search})) > 0 OR instr(lower(u.fullName), lower(${search})) > 0)`
    : Prisma.empty;
  const [total, customers, purchasingCustomers] = await db.$transaction([
    db.$queryRaw<{ total: bigint }[]>(
      Prisma.sql`SELECT COUNT(*) AS total FROM User u WHERE u.role = 'CUSTOMER' ${searchFilter}`,
    ),
    db.$queryRaw<
      {
        id: number | bigint;
        fullName: string;
        email: string;
        role: string;
        createdAt: Date;
        totalOrders: bigint;
        totalPurchases: bigint;
      }[]
    >(Prisma.sql`
      SELECT u.id, u.fullName, u.email, u.role, u.createdAt, COUNT(o.id) AS totalOrders,
        COALESCE(SUM(CASE WHEN o.status IN ('CONFIRMED', 'COMPLETED') THEN o.total ELSE 0 END), 0) AS totalPurchases
      FROM User u LEFT JOIN "Order" o ON o.userId = u.id
      WHERE u.role = 'CUSTOMER' ${searchFilter}
      GROUP BY u.id ORDER BY ${ordering[sort]}, u.id DESC
      LIMIT ${limit} OFFSET ${(page - 1) * limit}
    `),
    db.user.count({
      where: { role: 'CUSTOMER', orders: { some: { status: { in: [...spendingStatuses] } } } },
    }),
  ]);
  response.json({
    customers: customers.map((user) => ({
      ...user,
      id: Number(user.id),
      totalOrders: Number(user.totalOrders),
      totalPurchases: Number(user.totalPurchases),
    })),
    purchasingCustomers,
    pagination: pagination(page, limit, Number(total[0]?.total ?? 0)),
  });
});
adminReports.get('/customers/:id', async (request, response) => {
  const id = identifier.parse(request.params.id);
  const db = getPrisma();
  const [customer, orders, total] = await db.$transaction([
    db.user.findFirst({
      where: { id, role: 'CUSTOMER' },
      select: { ...publicUser, _count: { select: { orders: true } } },
    }),
    db.order.findMany({
      where: { userId: id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
    }),
    db.order.aggregate({
      where: { userId: id, status: { in: [...spendingStatuses] } },
      _sum: { total: true },
    }),
  ]);
  if (!customer) missing();
  const { _count, ...user } = customer;
  response.json({
    customer: {
      ...user,
      totalOrders: _count.orders,
      totalPurchases: total._sum.total ?? 0,
      recentOrders: orders.map(orderView),
    },
  });
});
adminReports.get('/dashboard', async (request, response) => {
  const { days } = z
    .object({
      days: z.coerce
        .number()
        .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
        .default(7),
    })
    .parse(request.query);
  const day = 86400000;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - (days - 1) * day);
  const end = new Date(today.getTime() + day);
  const step = days === 90 ? 7 : 1;
  const buckets = Array.from({ length: Math.ceil(days / step) }, (_, i) => ({
    date: new Date(start.getTime() + i * step * day).toISOString().slice(0, 10),
    revenue: 0,
    orders: 0,
  }));
  const db = getPrisma();
  const [
    revenues,
    totalOrders,
    totalProducts,
    activeProducts,
    totalCustomers,
    orders,
    confirmed,
    completed,
    cancelled,
    stockAlerts,
    recentOrders,
  ] = await db.$transaction([
    db.order.aggregate({ where: { status: { in: [...spendingStatuses] } }, _sum: { total: true } }),
    db.order.count(),
    db.product.count(),
    db.product.count({ where: { isActive: true } }),
    db.user.count({ where: { role: 'CUSTOMER' } }),
    db.order.findMany({
      where: { status: { in: [...spendingStatuses] }, createdAt: { gte: start, lt: end } },
      select: { createdAt: true, total: true },
    }),
    db.order.count({ where: { status: 'CONFIRMED' } }),
    db.order.count({ where: { status: 'COMPLETED' } }),
    db.order.count({ where: { status: 'CANCELLED' } }),
    db.product.findMany({
      where: { isActive: true, stock: { lte: 5 } },
      select: { id: true, name: true, sku: true, stock: true, version: true },
      orderBy: [{ stock: 'asc' }, { id: 'asc' }],
    }),
    db.order.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      include: { user: { select: publicUser } },
    }),
  ]);
  for (const order of orders) {
    const bucket =
      buckets[Math.floor((order.createdAt.getTime() - start.getTime()) / (day * step))];
    if (bucket) {
      bucket.revenue += order.total;
      bucket.orders++;
    }
  }
  response.json({
    totalRevenue: revenues._sum.total ?? 0,
    totalOrders,
    totalProducts,
    activeProducts,
    totalCustomers,
    days,
    sales: buckets,
    orderStatuses: { CONFIRMED: confirmed, COMPLETED: completed, CANCELLED: cancelled },
    stockAlerts,
    recentOrders: recentOrders.map(orderView),
  });
});
