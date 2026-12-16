-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CUSTOMER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_role_check" CHECK ("role" IN ('CUSTOMER', 'ADMIN'))
);

-- CreateTable
CREATE TABLE "Category" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL COLLATE NOCASE,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "imageStorageKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Product" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "categoryId" INTEGER NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "discountedPrice" INTEGER,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "gender" TEXT NOT NULL DEFAULT 'UNISEX',
    "brand" TEXT,
    "material" TEXT,
    "color" TEXT,
    "style" TEXT,
    "careInstructions" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Product_price_check" CHECK (typeof("price") = 'integer' AND "price" BETWEEN 1 AND 10000000),
    CONSTRAINT "Product_discountedPrice_check" CHECK (
        "discountedPrice" IS NULL OR (typeof("discountedPrice") = 'integer' AND "discountedPrice" BETWEEN 1 AND "price" - 1)
    ),
    CONSTRAINT "Product_stock_check" CHECK (typeof("stock") = 'integer' AND "stock" BETWEEN 0 AND 2147483647),
    CONSTRAINT "Product_gender_check" CHECK ("gender" IN ('MEN', 'WOMEN', 'UNISEX')),
    CONSTRAINT "Product_isActive_check" CHECK (typeof("isActive") = 'integer' AND "isActive" IN (0, 1)),
    CONSTRAINT "Product_isFeatured_check" CHECK (typeof("isFeatured") = 'integer' AND "isFeatured" IN (0, 1)),
    CONSTRAINT "Product_version_check" CHECK (typeof("version") = 'integer' AND "version" BETWEEN 0 AND 2147483647)
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "productId" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "altText" TEXT,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductImage_storageKey_check" CHECK (length("storageKey") > 0),
    CONSTRAINT "ProductImage_sortOrder_check" CHECK (typeof("sortOrder") = 'integer' AND "sortOrder" >= 0),
    CONSTRAINT "ProductImage_width_check" CHECK (typeof("width") = 'integer' AND "width" > 0),
    CONSTRAINT "ProductImage_height_check" CHECK (typeof("height") = 'integer' AND "height" > 0),
    CONSTRAINT "ProductImage_sizeBytes_check" CHECK (typeof("sizeBytes") = 'integer' AND "sizeBytes" > 0)
);

-- CreateTable
CREATE TABLE "Cart" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Cart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CartItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cartId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lastSeenPrice" INTEGER NOT NULL,
    "lastSeenDiscountedPrice" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CartItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CartItem_quantity_check" CHECK (typeof("quantity") = 'integer' AND "quantity" BETWEEN 1 AND 100),
    CONSTRAINT "CartItem_lastSeenPrice_check" CHECK (typeof("lastSeenPrice") = 'integer' AND "lastSeenPrice" > 0),
    CONSTRAINT "CartItem_lastSeenDiscountedPrice_check" CHECK (
        "lastSeenDiscountedPrice" IS NULL OR (
            typeof("lastSeenDiscountedPrice") = 'integer' AND "lastSeenDiscountedPrice" BETWEEN 1 AND "lastSeenPrice" - 1
        )
    )
);

-- CreateTable
CREATE TABLE "Order" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "subtotal" INTEGER NOT NULL,
    "discountTotal" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "checkoutKey" TEXT NOT NULL,
    "checkoutFingerprint" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "cancelledAt" DATETIME,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_status_check" CHECK ("status" IN ('CONFIRMED', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT "Order_subtotal_check" CHECK (typeof("subtotal") = 'integer' AND "subtotal" BETWEEN 1 AND 2147483647),
    CONSTRAINT "Order_discountTotal_check" CHECK (
        typeof("discountTotal") = 'integer' AND "discountTotal" BETWEEN 0 AND 2147483647 AND "discountTotal" < "subtotal"
    ),
    CONSTRAINT "Order_total_check" CHECK (typeof("total") = 'integer' AND "total" BETWEEN 1 AND 2147483647),
    CONSTRAINT "Order_totalArithmetic_check" CHECK ("total" = "subtotal" - "discountTotal"),
    CONSTRAINT "Order_statusTimestamps_check" CHECK (
        ("status" = 'CONFIRMED' AND "completedAt" IS NULL AND "cancelledAt" IS NULL)
        OR ("status" = 'COMPLETED' AND "completedAt" IS NOT NULL AND "cancelledAt" IS NULL)
        OR ("status" = 'CANCELLED' AND "completedAt" IS NULL AND "cancelledAt" IS NOT NULL)
    ),
    -- Compare instants across Prisma ISO text and SQLite CURRENT_TIMESTAMP text.
    CONSTRAINT "Order_completedAt_check" CHECK (
        "completedAt" IS NULL OR (unixepoch("completedAt", 'subsec') >= unixepoch("createdAt", 'subsec')) IS TRUE
    ),
    CONSTRAINT "Order_cancelledAt_check" CHECK (
        "cancelledAt" IS NULL OR (unixepoch("cancelledAt", 'subsec') >= unixepoch("createdAt", 'subsec')) IS TRUE
    )
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "orderId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "imageStorageKey" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "originalUnitPrice" INTEGER NOT NULL,
    "finalUnitPrice" INTEGER NOT NULL,
    "lineTotal" INTEGER NOT NULL,
    CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_quantity_check" CHECK (typeof("quantity") = 'integer' AND "quantity" BETWEEN 1 AND 100),
    CONSTRAINT "OrderItem_originalUnitPrice_check" CHECK (
        typeof("originalUnitPrice") = 'integer' AND "originalUnitPrice" BETWEEN 1 AND 2147483647
    ),
    CONSTRAINT "OrderItem_finalUnitPrice_check" CHECK (
        typeof("finalUnitPrice") = 'integer' AND "finalUnitPrice" BETWEEN 1 AND 2147483647 AND "finalUnitPrice" <= "originalUnitPrice"
    ),
    CONSTRAINT "OrderItem_lineTotal_check" CHECK (typeof("lineTotal") = 'integer' AND "lineTotal" BETWEEN 1 AND 2147483647),
    CONSTRAINT "OrderItem_lineArithmetic_check" CHECK ("lineTotal" = "finalUnitPrice" * "quantity")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_createdAt_idx" ON "User"("role", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_categoryId_isActive_createdAt_idx" ON "Product"("categoryId", "isActive", "createdAt");

-- CreateIndex
CREATE INDEX "Product_isActive_createdAt_idx" ON "Product"("isActive", "createdAt");

-- CreateIndex
CREATE INDEX "Product_isActive_isFeatured_createdAt_idx" ON "Product"("isActive", "isFeatured", "createdAt");

-- CreateIndex
CREATE INDEX "Product_isActive_stock_idx" ON "Product"("isActive", "stock");

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_storageKey_key" ON "ProductImage"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_productId_sortOrder_key" ON "ProductImage"("productId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Cart_userId_key" ON "Cart"("userId");

-- CreateIndex
CREATE INDEX "CartItem_productId_idx" ON "CartItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_cartId_productId_key" ON "CartItem"("cartId", "productId");

-- CreateIndex
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_userId_checkoutKey_key" ON "Order"("userId", "checkoutKey");

-- CreateIndex
CREATE INDEX "OrderItem_productId_idx" ON "OrderItem"("productId");

-- CreateIndex
CREATE INDEX "OrderItem_imageStorageKey_idx" ON "OrderItem"("imageStorageKey");

-- CreateIndex
CREATE UNIQUE INDEX "OrderItem_orderId_productId_key" ON "OrderItem"("orderId", "productId");
