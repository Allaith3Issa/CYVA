import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDatabaseUrl } from '../src/config/env.js';
import { disconnectPrisma, getPrisma, withSqliteRetry } from '../src/prisma.js';

const directory = process.env.CYVA_B03_VERIFY_DIR;
assert(directory, 'Set CYVA_B03_VERIFY_DIR to a new B03 verification directory under TEMP.');
const verificationDir = realpathSync(directory);
assert.equal(dirname(verificationDir), realpathSync(tmpdir()));
assert.match(basename(verificationDir), /^CYVA-B03-verify-\d+-\d+$/);

const databasePath = getDatabaseUrl().slice('file:'.length);
const expectedPath = join(verificationDir, 'verify.db');
assert.equal(realpathSync(databasePath), expectedPath, 'Use the disposable verify.db.');
assert.equal(realpathSync(dirname(databasePath)), verificationDir);
assert.equal(basename(databasePath), 'verify.db');

const database = new DatabaseSync(databasePath, { enableForeignKeyConstraints: true });
const columns = {
  User: 7,
  Category: 7,
  Product: 19,
  ProductImage: 9,
  Cart: 4,
  CartItem: 8,
  Order: 12,
  OrderItem: 9,
};

function verifyStructure(): void {
  const tables = database
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations' ORDER BY name",
    )
    .all();
  assert.deepEqual(
    tables.map(({ name }) => name),
    Object.keys(columns).sort(),
  );

  for (const [table, count] of Object.entries(columns)) {
    assert.equal(database.prepare('SELECT * FROM pragma_table_info(?)').all(table).length, count);
    const id = database
      .prepare("SELECT type, pk FROM pragma_table_info(?) WHERE name = 'id'")
      .get(table);
    assert(id, `Missing primary key for ${table}.`);
    assert.equal(id.type, 'INTEGER');
    assert.equal(id.pk, 1);
    assert.equal(database.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get()?.count, 0);
  }

  const foreignKeys = [
    ['Product', 'categoryId', 'Category', 'RESTRICT'],
    ['ProductImage', 'productId', 'Product', 'CASCADE'],
    ['Cart', 'userId', 'User', 'CASCADE'],
    ['CartItem', 'productId', 'Product', 'RESTRICT'],
    ['CartItem', 'cartId', 'Cart', 'CASCADE'],
    ['Order', 'userId', 'User', 'RESTRICT'],
    ['OrderItem', 'productId', 'Product', 'RESTRICT'],
    ['OrderItem', 'orderId', 'Order', 'RESTRICT'],
  ];
  const actualKeys = Object.keys(columns).flatMap((table) =>
    database
      .prepare('SELECT "from", "table", "to", on_delete, on_update FROM pragma_foreign_key_list(?)')
      .all(table)
      .map((key) => [table, key.from, key.table, key.on_delete, key.to, key.on_update].join(':')),
  );
  assert.deepEqual(
    actualKeys.sort(),
    foreignKeys.map((key) => [...key, 'id', 'CASCADE'].join(':')).sort(),
  );

  const unique = [
    'User:email',
    'Category:name',
    'Category:slug',
    'Product:sku',
    'ProductImage:storageKey',
    'ProductImage:productId,sortOrder',
    'Cart:userId',
    'CartItem:cartId,productId',
    'Order:userId,checkoutKey',
    'OrderItem:orderId,productId',
  ];
  const indexed = [
    'User:role,createdAt',
    'Product:categoryId,isActive,createdAt',
    'Product:isActive,createdAt',
    'Product:isActive,isFeatured,createdAt',
    'Product:isActive,stock',
    'CartItem:productId',
    'Order:userId,createdAt',
    'Order:status,createdAt',
    'Order:createdAt',
    'OrderItem:productId',
    'OrderItem:imageStorageKey',
  ];
  const actualUnique: string[] = [];
  const actualIndexed: string[] = [];
  for (const table of Object.keys(columns)) {
    const indexes = database.prepare('SELECT name, "unique" FROM pragma_index_list(?)').all(table);
    for (const index of indexes) {
      assert(typeof index.name === 'string');
      const fields = database
        .prepare('SELECT name FROM pragma_index_info(?) ORDER BY seqno')
        .all(index.name)
        .map(({ name }) => name)
        .join(',');
      (index.unique === 1 ? actualUnique : actualIndexed).push(`${table}:${fields}`);
    }
  }
  assert.deepEqual(actualUnique.sort(), unique.sort());
  assert.deepEqual(actualIndexed.sort(), indexed.sort());
  const collation = database
    .prepare("SELECT coll FROM pragma_index_xinfo('Category_name_key') WHERE key = 1")
    .get();
  assert.equal(collation?.coll, 'NOCASE');
}

const now = '2026-12-13 10:00:00';
const later = '2026-12-13T10:00:00.001+00:00';
const earlier = '2026-12-13T09:59:59.999+00:00';

function insertFixtures(): void {
  database.exec(`
    INSERT INTO "User" (id, fullName, email, passwordHash, updatedAt)
      VALUES (1, 'Fixture', 'fixture@example.invalid', 'fixture', '${now}');
    INSERT INTO "User" (id, fullName, email, passwordHash, role, updatedAt)
      VALUES (2, 'Fixture administrator', 'admin@example.invalid', 'fixture', 'ADMIN', '${now}');
    INSERT INTO "Category" (id, name, slug, updatedAt) VALUES (1, 'Watches', 'watches', '${now}');
    INSERT INTO "Category" (id, name, slug, updatedAt)
      VALUES (2, 'Élan', 'elan-accent-upper', '${now}'), (3, 'élan', 'elan-accent-lower', '${now}');
    INSERT INTO "Product" (id, categoryId, sku, name, description, price, updatedAt)
      VALUES (1, 1, 'FIXTURE-1', 'Fixture', 'Fixture product', 1, '${now}');
    INSERT INTO "Product" (id, categoryId, sku, name, description, price, discountedPrice, stock, gender, isActive, isFeatured, version, updatedAt)
      VALUES (2, 1, 'FIXTURE-2', 'Fixture', 'Fixture product', 10000000, 9999999, 2147483647, 'WOMEN', 0, 1, 2147483647, '${now}');
    INSERT INTO "Product" (id, categoryId, sku, name, description, price, gender, updatedAt)
      VALUES (3, 1, 'FIXTURE-3', 'Fixture', 'Fixture product', 1, 'MEN', '${now}');
    INSERT INTO "ProductImage" (id, productId, storageKey, sortOrder, width, height, sizeBytes)
      VALUES (1, 1, 'products/fixture.webp', 0, 1, 1, 1),
             (2, 2, 'products/cascade.webp', 0, 1, 1, 1);
    INSERT INTO "Cart" (id, userId, updatedAt) VALUES (1, 1, '${now}'), (2, 2, '${now}');
    INSERT INTO "CartItem" (id, cartId, productId, quantity, lastSeenPrice, updatedAt)
      VALUES (1, 1, 1, 1, 1, '${now}'), (3, 2, 1, 1, 1, '${now}');
    INSERT INTO "CartItem" (id, cartId, productId, quantity, lastSeenPrice, lastSeenDiscountedPrice, updatedAt)
      VALUES (2, 1, 2, 100, 2, 1, '${now}');
    INSERT INTO "Order" (id, userId, subtotal, discountTotal, total, checkoutKey, checkoutFingerprint, createdAt, updatedAt)
      VALUES (1, 1, 100, 10, 90, 'fixture-1', 'fixture', '${now}', '${now}');
    INSERT INTO "Order" (id, userId, status, subtotal, discountTotal, total, checkoutKey, checkoutFingerprint, createdAt, updatedAt, completedAt)
      VALUES (2, 1, 'COMPLETED', 2147483647, 0, 2147483647, 'fixture-2', 'fixture', '${now}', '${now}', '${later}');
    INSERT INTO "Order" (id, userId, status, subtotal, discountTotal, total, checkoutKey, checkoutFingerprint, createdAt, updatedAt, cancelledAt)
      VALUES (3, 1, 'CANCELLED', 1, 0, 1, 'fixture-3', 'fixture', '${now}', '${now}', '${now}');
    INSERT INTO "OrderItem" (id, orderId, productId, productName, imageStorageKey, quantity, originalUnitPrice, finalUnitPrice, lineTotal)
      VALUES (1, 1, 1, 'Fixture', 'products/fixture.webp', 1, 100, 90, 90),
             (2, 1, 3, 'Fixture', 'products/fixture.webp', 100, 2, 1, 100),
             (3, 2, 1, 'Fixture', 'products/fixture.webp', 1, 2147483647, 2147483647, 2147483647);
  `);
  assert.equal(database.prepare('SELECT name FROM "Category" WHERE id = 1').get()?.name, 'Watches');
}

type FixtureValue = string | number | null;

function rejectsWrite(sql: string, expected: string, values: FixtureValue[] = []): void {
  assert.throws(
    () => database.prepare(sql).run(...values),
    (error: unknown) => error instanceof Error && error.message === expected,
    `${sql} should fail with ${expected}`,
  );
}

function verifyChecks(): void {
  const checks: [string, string, FixtureValue[]][] = [
    ['User', 'role', ['GUEST']],
    ['Product', 'price', [0, 10000001, 1.5]],
    ['Product', 'discountedPrice', [0, 1, 0.5]],
    ['Product', 'stock', [-1, 2147483648, 1.5]],
    ['Product', 'gender', ['OTHER']],
    ['Product', 'isActive', [2, 0.5]],
    ['Product', 'isFeatured', [2, 0.5]],
    ['Product', 'version', [-1, 2147483648, 1.5]],
    ['ProductImage', 'storageKey', ['']],
    ['ProductImage', 'sortOrder', [-1, 0.5]],
    ['ProductImage', 'width', [0, 1.5]],
    ['ProductImage', 'height', [0, 1.5]],
    ['ProductImage', 'sizeBytes', [0, 1.5]],
    ['CartItem', 'quantity', [0, 101, 1.5]],
    ['CartItem', 'lastSeenPrice', [0, 1.5]],
    ['CartItem', 'lastSeenDiscountedPrice', [0, 1, 0.5]],
    ['Order', 'status', ['PENDING']],
    ['Order', 'subtotal', [0, 2147483648, 100.5]],
    ['Order', 'discountTotal', [-1, 100, 101, 2147483648, 10.5]],
    ['Order', 'total', [0, 2147483648, 90.5]],
    ['OrderItem', 'quantity', [0, 101, 1.5]],
    ['OrderItem', 'originalUnitPrice', [0, 2147483648, 100.5]],
    ['OrderItem', 'finalUnitPrice', [0, 101, 2147483648, 90.5]],
    ['OrderItem', 'lineTotal', [0, 2147483648, 90.5]],
  ];

  for (const [table, field, values] of checks) {
    for (const value of values) {
      rejectsWrite(
        `UPDATE "${table}" SET "${field}" = ? WHERE id = 1`,
        `CHECK constraint failed: ${table}_${field}_check`,
        [value],
      );
    }
  }
  rejectsWrite(
    'UPDATE "Order" SET total = 91 WHERE id = 1',
    'CHECK constraint failed: Order_totalArithmetic_check',
  );
  rejectsWrite(
    'UPDATE "OrderItem" SET lineTotal = 91 WHERE id = 1',
    'CHECK constraint failed: OrderItem_lineArithmetic_check',
  );
  for (const [assignment, id, values] of [
    ['completedAt = ?', 1, [now]],
    ['cancelledAt = ?', 1, [now]],
    ['completedAt = NULL', 2, []],
    ['cancelledAt = ?', 2, [now]],
    ['cancelledAt = NULL', 3, []],
    ['completedAt = ?', 3, [now]],
  ] as const) {
    rejectsWrite(
      `UPDATE "Order" SET ${assignment} WHERE id = ${id}`,
      'CHECK constraint failed: Order_statusTimestamps_check',
      [...values],
    );
  }
  for (const [column, id] of [
    ['completedAt', 2],
    ['cancelledAt', 3],
  ] as const) {
    for (const value of [earlier, 'invalid timestamp']) {
      rejectsWrite(
        `UPDATE "Order" SET "${column}" = ? WHERE id = ${id}`,
        `CHECK constraint failed: Order_${column}_check`,
        [value],
      );
    }
  }
}

function verifyRelationsAndUniqueness(): void {
  const duplicates = [
    ['UPDATE "User" SET email = ? WHERE id = 2', 'User.email', ['fixture@example.invalid']],
    ['UPDATE "Category" SET name = ? WHERE id = 2', 'Category.name', ['watches']],
    ['UPDATE "Category" SET slug = ? WHERE id = 2', 'Category.slug', ['watches']],
    ['UPDATE "Product" SET sku = ? WHERE id = 2', 'Product.sku', ['FIXTURE-1']],
    [
      'UPDATE "ProductImage" SET storageKey = ? WHERE id = 2',
      'ProductImage.storageKey',
      ['products/fixture.webp'],
    ],
    [
      'UPDATE "ProductImage" SET productId = 1 WHERE id = 2',
      'ProductImage.productId, ProductImage.sortOrder',
      [],
    ],
    ['UPDATE "Cart" SET userId = 1 WHERE id = 2', 'Cart.userId', []],
    ['UPDATE "CartItem" SET productId = 1 WHERE id = 2', 'CartItem.cartId, CartItem.productId', []],
    [
      'UPDATE "Order" SET checkoutKey = ? WHERE id = 2',
      'Order.userId, Order.checkoutKey',
      ['fixture-1'],
    ],
    [
      'UPDATE "OrderItem" SET productId = 1 WHERE id = 2',
      'OrderItem.orderId, OrderItem.productId',
      [],
    ],
  ] as const;
  for (const [sql, columns, values] of duplicates) {
    rejectsWrite(sql, `UNIQUE constraint failed: ${columns}`, [...values]);
  }

  for (const [table, field] of [
    ['Product', 'categoryId'],
    ['ProductImage', 'productId'],
    ['Cart', 'userId'],
    ['CartItem', 'cartId'],
    ['CartItem', 'productId'],
    ['Order', 'userId'],
    ['OrderItem', 'orderId'],
    ['OrderItem', 'productId'],
  ]) {
    rejectsWrite(
      `UPDATE "${table}" SET "${field}" = 9999 WHERE id = 1`,
      'FOREIGN KEY constraint failed',
    );
  }

  for (const table of ['User', 'Category', 'Product', 'Order']) {
    rejectsWrite(`DELETE FROM "${table}" WHERE id = 1`, 'FOREIGN KEY constraint failed');
  }
  // Product 2 has a cart reference only. Product 3 has an order reference only.
  rejectsWrite('DELETE FROM "Product" WHERE id = 2', 'FOREIGN KEY constraint failed');
  rejectsWrite('DELETE FROM "Product" WHERE id = 3', 'FOREIGN KEY constraint failed');

  database.exec('DELETE FROM "User" WHERE id = 2');
  assert.equal(database.prepare('SELECT id FROM "Cart" WHERE id = 2').get(), undefined);
  assert.equal(database.prepare('SELECT id FROM "CartItem" WHERE id = 3').get(), undefined);
  database.exec('DELETE FROM "Cart" WHERE id = 1');
  assert.equal(
    database.prepare('SELECT id FROM "CartItem" WHERE id = 1 OR id = 2').get(),
    undefined,
  );
  database.exec('DELETE FROM "Product" WHERE id = 2');
  assert.equal(database.prepare('SELECT id FROM "ProductImage" WHERE id = 2').get(), undefined);
}

async function verifyRuntime(): Promise<void> {
  const prisma = getPrisma();
  const [foreignKeys] = await prisma.$queryRaw<
    { foreign_keys: bigint | number }[]
  >`PRAGMA foreign_keys`;
  const [journal] = await prisma.$queryRaw<{ journal_mode: string }[]>`PRAGMA journal_mode`;
  const [busy] = await prisma.$queryRaw<{ timeout: bigint | number }[]>`PRAGMA busy_timeout`;
  assert.equal(Number(foreignKeys?.foreign_keys), 1);
  assert.equal(journal?.journal_mode, 'wal');
  assert.equal(Number(busy?.timeout), 5000);
  assert.deepEqual(await prisma.$queryRaw`PRAGMA foreign_key_check`, []);
  const [integrity] = await prisma.$queryRaw<{ integrity_check: string }[]>`PRAGMA integrity_check`;
  assert.equal(integrity?.integrity_check, 'ok');

  let attempts = 0;
  database.exec('BEGIN IMMEDIATE');
  try {
    await withSqliteRetry(async () => {
      attempts++;
      try {
        return await prisma.$executeRaw`UPDATE "Category" SET name = name WHERE id = 0`;
      } catch (error) {
        if (database.isTransaction) database.exec('ROLLBACK');
        throw error;
      }
    });
    assert.equal(attempts, 2, 'The actual write should hit contention once, then succeed.');
  } finally {
    if (database.isTransaction) database.exec('ROLLBACK');
  }

  const conflict = Object.assign(new Error('Write conflict fixture'), { code: 'P2034' });
  const constraint = Object.assign(new Error('Constraint fixture'), { code: 'P2002' });
  const business = new Error('Business error fixture');
  for (const [error, expectedAttempts] of [
    [conflict, 3],
    [constraint, 1],
    [business, 1],
  ] as const) {
    attempts = 0;
    await assert.rejects(
      withSqliteRetry(async () => {
        attempts++;
        throw error;
      }),
      (caught: unknown) => caught === error,
    );
    assert.equal(attempts, expectedAttempts);
  }
}

try {
  verifyStructure();
  database.exec('BEGIN');
  try {
    insertFixtures();
    verifyChecks();
    verifyRelationsAndUniqueness();
  } finally {
    database.exec('ROLLBACK');
  }
  await verifyRuntime();
  console.log('B03 database structure, constraints, runtime settings, and retry checks passed.');
} finally {
  database.close();
  await disconnectPrisma();
}
