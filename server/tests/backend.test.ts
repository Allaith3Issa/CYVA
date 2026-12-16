import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import bcrypt from 'bcrypt';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { getDatabaseUrl } from '../src/config/env.js';

const root = process.env.CYVA_TEST_DIR;
if (!root || !basename(realpathSync(root)).startsWith('CYVA-B17-'))
  throw new Error('Set CYVA_TEST_DIR to a disposable B17 directory.');
const database = getDatabaseUrl().slice('file:'.length);
if (
  basename(database) !== 'verify.db' ||
  realpathSync(dirname(database)) !== realpathSync(root) ||
  realpathSync(database) !== join(realpathSync(root), 'verify.db')
)
  throw new Error('Tests require the disposable verify.db.');
process.env.JWT_SECRET = randomUUID() + randomUUID();
process.env.APP_ORIGIN = 'http://localhost:5173';
const { app } = await import('../src/app.js');
const { getPrisma, disconnectPrisma } = await import('../src/prisma.js');
const origin = process.env.APP_ORIGIN;
const administrator = 'integration-admin@example.invalid';
const email = 'integration-customer@example.invalid';
const password = 'Test-only password 2026';
let adminCookie: string;
let customerCookie: string;
let productId: number;
let categoryId: number;
let orderId: number;
function cookie(response: request.Response): string {
  const values = response.headers['set-cookie'];
  if (!Array.isArray(values) || !values[0]) throw new Error('Missing session cookie.');
  expect(values[0]).toContain('HttpOnly');
  expect(values[0]).toContain('SameSite=Strict');
  expect(values[0]).toContain('Path=/api');
  return values[0].split(';')[0]!;
}
beforeAll(async () => {
  const db = getPrisma();
  if ((await db.user.count()) || (await db.product.count()))
    throw new Error('Use a new unseeded disposable database.');
  await db.user.create({
    data: {
      email: administrator,
      fullName: 'Integration Administrator',
      passwordHash: await bcrypt.hash(password, 10),
      role: 'ADMIN',
    },
  });
});
afterAll(disconnectPrisma);

test('health and Swagger serve the real API', async () => {
  await request(app).get('/api/health').expect(200, { status: 'ok' });
  await request(app)
    .get('/api/docs/')
    .expect(200)
    .expect(/Swagger UI/);
  await request(app)
    .get('/api/docs/swagger-ui-init.js')
    .expect(200)
    .expect(/\/orders\/checkout/);
});

test('registration, origin validation, and role isolation', async () => {
  await request(app)
    .post('/api/auth/register')
    .send({ email, fullName: 'Test Customer', password })
    .expect(403);
  const registered = await request(app)
    .post('/api/auth/register')
    .set('Origin', origin)
    .send({ email, fullName: 'Test Customer', password })
    .expect(201);
  expect(registered.body.user.role).toBe('CUSTOMER');
  expect(registered.body).not.toHaveProperty('token');
  customerCookie = cookie(registered);
  const admin = await request(app)
    .post('/api/auth/admin/login')
    .set('Origin', origin)
    .send({ email: administrator, password })
    .expect(200);
  adminCookie = cookie(admin);
  await request(app).get('/api/admin/customers').set('Cookie', customerCookie).expect(403);
  await request(app).get('/api/cart').set('Cookie', adminCookie).expect(403);
  await request(app).get('/api/cart').expect(401);
});

test('category uniqueness, image processing, product versions, and catalog visibility', async () => {
  const category = await request(app)
    .post('/api/admin/categories')
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .send({ name: 'Watches' })
    .expect(201);
  categoryId = category.body.category.id;
  await request(app)
    .post('/api/admin/categories')
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .send({ name: 'watches' })
    .expect(409);
  const image = await sharp({ create: { width: 20, height: 20, channels: 3, background: 'black' } })
    .png()
    .toBuffer();
  const data = {
    categoryId,
    name: 'Integration Watch',
    description: 'Integration verification watch',
    price: 100,
    stock: 1,
    gender: 'UNISEX',
  };
  const created = await request(app)
    .post('/api/admin/products')
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .field('data', JSON.stringify(data))
    .attach('images', image, 'watch.png')
    .expect(201);
  productId = created.body.product.id;
  expect(created.body.product.sku).toBe('CYVA-PRD-' + String(productId).padStart(6, '0'));
  await request(app)
    .get(created.body.product.images[0].url)
    .expect(200)
    .expect('Content-Type', /webp/);
  await request(app)
    .patch('/api/admin/products/' + productId)
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .send({ expectedVersion: 0, price: 150, discountedPrice: 125 })
    .expect(200);
  await request(app)
    .patch('/api/admin/products/' + productId)
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .send({ expectedVersion: 0, stock: 3 })
    .expect(409);
  const catalog = await request(app)
    .get('/api/products?search=WATCH&minPrice=125&maxPrice=125&sort=price-asc')
    .expect(200);
  expect(catalog.body.products.map((item: { id: number }) => item.id)).toEqual([productId]);
  await request(app)
    .delete('/api/admin/categories/' + categoryId)
    .set('Origin', origin)
    .set('Cookie', adminCookie)
    .expect(409);
});

test('price acknowledgement, atomic checkout, duplicate requests and order ownership', async () => {
  const path = '/api/cart/items';
  await request(app).get('/api/cart').set('Cookie', customerCookie).expect(200);
  expect(await getPrisma().cart.count()).toBe(0);
  await request(app)
    .post(path)
    .set('Origin', origin)
    .set('Cookie', customerCookie)
    .send({ productId, quantity: 1 })
    .expect(200);
  const key = randomUUID();
  const stale = [{ productId, quantity: 1, price: 100, discountedPrice: null }];
  await request(app)
    .post('/api/orders/checkout')
    .set('Origin', origin)
    .set('Cookie', customerCookie)
    .set('Idempotency-Key', key)
    .send({ items: stale })
    .expect(409);
  const items = [{ productId, quantity: 1, price: 150, discountedPrice: 125 }];
  await request(app)
    .post('/api/cart/acknowledge-prices')
    .set('Origin', origin)
    .set('Cookie', customerCookie)
    .send({ items })
    .expect(200);
  const fresh = randomUUID();
  const checkout = () =>
    request(app)
      .post('/api/orders/checkout')
      .set('Origin', origin)
      .set('Cookie', customerCookie)
      .set('Idempotency-Key', fresh)
      .send({ items });
  const attempts = await Promise.all([checkout(), checkout()]);
  expect(attempts.map((result) => result.status).sort()).toEqual([200, 201]);
  orderId = attempts[0]!.body.order.id;
  expect(attempts[1]!.body.order.id).toBe(orderId);
  expect(await getPrisma().order.count()).toBe(1);
  expect((await getPrisma().product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(0);
  await request(app)
    .get('/api/orders/' + orderId)
    .set('Cookie', customerCookie)
    .expect(200);
  const another = await request(app)
    .post('/api/auth/register')
    .set('Origin', origin)
    .send({ email: 'other@example.invalid', fullName: 'Other Customer', password })
    .expect(201);
  await request(app)
    .get('/api/orders/' + orderId)
    .set('Cookie', cookie(another))
    .expect(404);
});

test('cancellation restores stock once and excludes revenue from reports', async () => {
  const path = '/api/admin/orders/' + orderId + '/status';
  const cancel = () =>
    request(app)
      .patch(path)
      .set('Origin', origin)
      .set('Cookie', adminCookie)
      .send({ status: 'CANCELLED' });
  const results = await Promise.all([cancel(), cancel()]);
  expect(results.map((x) => x.status).sort()).toEqual([200, 409]);
  expect((await getPrisma().product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(1);
  const dashboard = await request(app)
    .get('/api/admin/dashboard?days=30')
    .set('Cookie', adminCookie)
    .expect(200);
  expect(dashboard.body.totalRevenue).toBe(0);
  expect(dashboard.body.sales).toHaveLength(30);
  expect(dashboard.body.orderStatuses.CANCELLED).toBe(1);
  const customers = await request(app)
    .get('/api/admin/customers?search=integration-customer')
    .set('Cookie', adminCookie)
    .expect(200);
  expect(customers.body.customers[0].totalPurchases).toBe(0);
});

test('assistant uses catalog data and handles provider failures', async () => {
  process.env.GROQ_API_KEY = 'fixture-placeholder';
  process.env.GROQ_MODEL = 'fixture-model';
  const provider = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({ mode: 'combination', productIds: [productId, 999999] }),
              },
            },
          ],
        }),
      ),
    )
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', provider);
  try {
    const chat = () =>
      request(app)
        .post('/api/assistant/chat')
        .set('Origin', origin)
        .set('Cookie', customerCookie)
        .send({ message: 'Recommendations under 150 SYP' });
    const recommended = await chat().expect(200);
    expect(recommended.body.products).toMatchObject([{ id: productId, price: 125 }]);
    expect(recommended.body.combinedTotal).toBe(125);
    await chat().expect(503);
    await request(app).get('/api/health').expect(200);
  } finally {
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
  }
});

test('competing carts and checkouts cannot oversell the last unit', async () => {
  const second = await request(app)
    .post('/api/auth/login')
    .set('Origin', origin)
    .send({ email: 'other@example.invalid', password })
    .expect(200);
  const otherCookie = cookie(second);
  const add = (session: string) =>
    request(app)
      .post('/api/cart/items')
      .set('Origin', origin)
      .set('Cookie', session)
      .send({ productId, quantity: 1 });
  const competingAdds = await Promise.all([add(customerCookie), add(customerCookie)]);
  expect(competingAdds.map((result) => result.status).sort()).toEqual([200, 409]);
  await add(otherCookie).expect(200);
  const checkout = (session: string) =>
    request(app)
      .post('/api/orders/checkout')
      .set('Origin', origin)
      .set('Cookie', session)
      .set('Idempotency-Key', randomUUID())
      .send({ items: [{ productId, quantity: 1, price: 150, discountedPrice: 125 }] });
  const orders = await Promise.all([checkout(customerCookie), checkout(otherCookie)]);
  expect(orders.map((result) => result.status).sort()).toEqual([201, 409]);
  expect(await getPrisma().order.count()).toBe(2);
  expect((await getPrisma().product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(0);
});
