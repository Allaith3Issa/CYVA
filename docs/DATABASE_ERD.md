# CYVA database design and ERD

## Table of contents

- [1. Objective and scope](#1-objective-and-scope)
- [2. Database Technology](#2-database-technology)
- [3. Database Conventions](#3-database-conventions)
- [4. Database Architecture](#4-database-architecture)
- [5. Enums](#5-enums)
- [6. Complete Entity Definitions](#6-complete-entity-definitions)
- [7. Relationships and ERD](#7-relationships-and-erd)
- [8. Unique Constraints](#8-unique-constraints)
- [9. Additional Indexes](#9-additional-indexes)
- [10. Database CHECK Constraints](#10-database-check-constraints)
- [11. Monetary Calculations](#11-monetary-calculations)
- [12. Query Strategy](#12-query-strategy)
- [13. Transactions and Concurrency](#13-transactions-and-concurrency)
- [14. Image Storage Architecture](#14-image-storage-architecture)
- [15. Image Lifecycle and Historical Protection](#15-image-lifecycle-and-historical-protection)
- [16. Seed Data Strategy](#16-seed-data-strategy)
- [17. Analytics and Derived Data](#17-analytics-and-derived-data)
- [18. Target Database-Related Directory Structure](#18-target-database-related-directory-structure)
- [19. Git and Backup Strategy](#19-git-and-backup-strategy)
- [20. Future Extensibility](#20-future-extensibility)
- [21. Database Testing Plan](#21-database-testing-plan)
- [22. Documentation alignment and deferred decisions](#22-documentation-alignment-and-deferred-decisions)

## 1. Objective and scope

CYVA is a local luxury watches and accessories storefront built as a functional university semester project. The database design supports future extension while keeping the MVP understandable to the student who will explain, maintain, and extend it. Keep responsibilities separate, avoid duplicated state, and add persistence only for current use cases.

This document describes the approved design. Database enforcement, application validation, and local file handling all have separate responsibilities. The implementation and local verification are pending.

The [project requirements](REQUIREMENTS.md) and [UI design](DESIGN.md) provide the user-facing context. This document defines the database models, constraints, and transaction rules. Section 22 records alignment and deferred implementation decisions.

## 2. Database Technology

| Technology | Responsibility |
|---|---|
| SQLite | Local relational storage. A single portable database fits the size and rollout of the semester project. |
| Prisma ORM | Typed data access and transactional writes from strict TypeScript. |
| Prisma Migrate | Versioned schema changes, including custom SQL for database constraints Prisma Schema cannot express directly. |
| Prisma Studio | Local database inspection. |
| Zod | Backend request validation and application-level limits. |
| Local filesystem | Optimized image binaries. SQLite stores only references and necessary metadata. |
| Multer | Receive and limit image uploads. |
| Sharp | Decode and validate actual images, correct orientation, resize, compress, and convert to WebP. |

The MVP uses SQLite without an external database service. PostgreSQL, MongoDB, and Redis are outside its scope. A future PostgreSQL migration must review existing data, migrations, constraints and collations, queries, and concurrency behavior. Select the exact Prisma version and SQLite adapter during implementation.

## 3. Database Conventions

| Concern | Convention |
|---|---|
| Models and tables | PascalCase, with matching names. |
| Fields and foreign keys | camelCase, with names such as `userId`, `categoryId`, and `productId`. |
| Enums | PascalCase enum names and UPPER_CASE values. |
| Booleans | Descriptive names such as `isActive` and `isFeatured`. |
| Prisma mappings | Use `@map` or `@@map` only when needed. |
| Primary keys | `Int @id @default(autoincrement())`. Application code never changes an assigned primary key. |
| Foreign keys | Required integer types. |
| TypeScript and JSON | Numeric entity IDs. UUIDs and CUIDs are excluded from primary and foreign keys. SKUs, storage keys, JWTs, slugs, checkout keys, and fingerprints may be strings. |
| Timestamps | Store in UTC and format in the frontend. Use `createdAt` with `now()` and `updatedAt` with Prisma `@updatedAt` where specified. |

## 4. Database Architecture

| Model | Responsibility | Scalar fields |
|---|---|---:|
| User | Customers and administrators | 7 |
| Category | Flat catalog groupings and optional image | 7 |
| Product | Catalog, pricing, availability, and inventory version | 19 |
| ProductImage | Ordered product image references and metadata | 9 |
| Cart | Optional persistent customer cart | 4 |
| CartItem | Current purchase intent and acknowledged price references | 8 |
| Order | Simulated purchase, lifecycle, totals, and idempotency | 12 |
| OrderItem | Immutable historical purchase lines | 9 |
| **Total** | **8 models** | **75** |

Prisma relation properties are outside the scalar count. Roles, permissions, sessions, payments, shipping, addresses, coupons, discounts, conversations, messages, analytics, stock movements, category images, product variants, and separate idempotency records have no tables in the MVP. Revisit those only when a future feature requires them.

## 5. Enums

| Enum | Allowed values | Default | Purpose and usage |
|---|---|---|---|
| `Role` | `CUSTOMER`, `ADMIN` | `CUSTOMER` on `User.role` | Public registration assigns CUSTOMER. Essential seed creates ADMIN accounts. Guest is an unauthenticated application state. |
| `Gender` | `MEN`, `WOMEN`, `UNISEX` | `UNISEX` on `Product.gender` | Required catalog classification used in filters and recommendations. |
| `OrderStatus` | `CONFIRMED`, `COMPLETED`, `CANCELLED` | `CONFIRMED` on `Order.status` | Created on successful checkout. Only administrators may move a confirmed order to either terminal status. |

## 6. Complete Entity Definitions

Types use Prisma names. **No** in the Nullable column denotes a required field. **None** means the design declares no default. A nullable field can be omitted where the operation allows it. Database constraints are detailed in sections 7–10. Authorization, normalization, other input constraints, and relationship rules that span multiple rows are enforced in backend logic.

### 6.1 User — 7 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable user identifier |
| `fullName` | `String` | No | None | At least two characters under public registration validation | Customer or administrator display name |
| `email` | `String` | No | None | Required, unique | Normalized sign-in address |
| `passwordHash` | `String` | No | None | Required | bcrypt password hash |
| `role` | `Role` | No | `CUSTOMER` | Allowed Role value | Authorization role |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | Account creation time |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last account row update |

**Business rules**

- Normalize email using trim and lowercase before storage.
- Use bcrypt with 10 salt rounds and enforce its 72-byte password input limit.
- Never store plaintext passwords or password confirmation.
- Never expose passwordHash through API responses.
- Public registration creates CUSTOMER accounts only.
- ADMIN accounts are created through essential seeding.
- Do not store JWT access tokens in the database.
- HS256 JWT access tokens expire after 24 hours. The application uses the approved [HttpOnly cookie settings](REQUIREMENTS.md#4-authentication).
- No refresh tokens or session table.
- No user deletion or account administration features in the current MVP.

### 6.2 Category — 7 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable category identifier |
| `name` | `String` | No | None | Trimmed, 2–60 characters, ASCII case-insensitive unique | Original display name with ASCII case-insensitive uniqueness |
| `slug` | `String` | No | None | Nonempty, unique, generated on create, stable after rename | Stable lowercase URL segment |
| `description` | `String` | Yes | None | Optional, maximum 500 characters | Optional category copy |
| `imageStorageKey` | `String` | Yes | None | Optional | Optional reference to the optimized category image |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | Category creation time |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last category row update |

**Business rules**

- Category names must be trimmed and unique regardless of ASCII letter case.
- Preserve the original display capitalization.
- Use SQLite NOCASE collation or an equivalent database-enforced approach.
- Document the ASCII limitation of SQLite NOCASE.
- Generate lowercase, URL-friendly slugs on the backend.
- Slugs remain stable when category names change.
- Category names are between 2 and 60 characters.
- Optional descriptions have a maximum of 500 characters.
- Category images are optional.
- Do not store product counts.
- Empty categories remain valid and visible.
- Categories cannot be deleted while referenced by any product, including inactive products.
- No category hierarchy or category-specific discount system.

### 6.3 Product — 19 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable product identifier |
| `categoryId` | `Int` | No | None | Required foreign key | Category that owns the product |
| `sku` | `String` | No | None | Unique, trimmed and uppercased, stable after creation | Stable, normalized stock-keeping code |
| `name` | `String` | No | None | 2–120 characters | Current product display name |
| `description` | `String` | No | None | 10–2000 characters | Current catalog description |
| `price` | `Int` | No | None | Integer from 1 to 10,000,000 | Original unit price in new SYP |
| `discountedPrice` | `Int` | Yes | None | Null or a positive integer below price | Optional reduced unit price in new SYP |
| `stock` | `Int` | No | `0` | Non-negative signed 32-bit integer | Currently available inventory |
| `gender` | `Gender` | No | `UNISEX` | Allowed Gender value | Required catalog gender classification |
| `brand` | `String` | Yes | None | Optional | Optional brand |
| `material` | `String` | Yes | None | Optional | Optional material |
| `color` | `String` | Yes | None | Optional | Optional color |
| `style` | `String` | Yes | None | Optional | Optional style |
| `careInstructions` | `String` | Yes | None | Optional | Optional care instructions |
| `isActive` | `Boolean` | No | `true` | Boolean | Public catalog eligibility |
| `isFeatured` | `Boolean` | No | `false` | Boolean | Featured placement eligibility |
| `version` | `Int` | No | `0` | Non-negative optimistic concurrency version | Optimistic concurrency token |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | Product creation time for new arrivals |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last product row update |

**Business rules**

- Product name length: 2–120 characters.
- Product description length: 10–2000 characters.
- All prices are positive integers in the new Syrian pound currency (SYP).
- The maximum original product price is 10,000,000 SYP.
- Discounted price must be positive and strictly lower than the original price.
- A null discountedPrice means no discount.
- Gender is required and defaults to UNISEX.
- Stock cannot be negative.
- Administrator-entered stock cannot exceed 100,000 units.
- The database stock limit is the maximum signed 32-bit integer, allowing cancellation-related stock restoration above the administrative input limit.
- Each product must have between one and five images.
- Active products with zero stock remain publicly visible but cannot be purchased.
- Inactive products are excluded from public catalog queries, public search, featured sections, and direct public access. They remain available to administrators.
- Inactive products are excluded from AI recommendations.
- Out-of-stock products are excluded from AI recommendations.
- Featured status is independent of availability.
- Product deletion is permitted only when no CartItem or OrderItem references exist.
- Otherwise, the administrator must deactivate the product instead.

Do not persist:

- effectivePrice
- discountPercentage
- isInStock
- isNewArrival
- mainImage

These values are derived from existing fields and relationships.

Effective price is:

`discountedPrice ?? price`

### SKU Strategy

- Accept an optional custom SKU at creation. Trim and uppercase it and reject the reserved `CYVA-PRD-` prefix after normalization.
- Generate automatic SKUs from the database-assigned numeric product ID. For example, ID 24 produces `CYVA-PRD-000024`.
- If a placeholder is necessary for the required SKU field, use a unique temporary value and replace it with the final ID-based SKU in the same creation transaction before commit.
- Enforce database uniqueness and keep the final SKU immutable and independent of category. Avoid intentionally reusing prior SKUs. Use the assigned ID without `MAX(id) + 1` or a separate sequence table.

### Product Version

Use `Product.version` for optimistic concurrency control. New products start at version 0.

Every successful mutation that leaves the product in place increments its version in the same transaction. This applies to the following operations.

- Stock updates.
- Checkout stock decrements.
- Cancellation stock restoration.
- Price changes.
- Discount changes.
- Product specification changes.
- Visibility changes.
- Featured status changes.
- Image additions, replacements, deletions, and reordering.

Every administrator mutation of an existing product must supply the expected version. Compare it against the current version as part of the write.

Return HTTP 409 Conflict for a stale version. For a legal permanent deletion, check the expected version before removing the row. The cart and order reference restrictions still apply.

### 6.4 ProductImage — 9 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable product image identifier |
| `productId` | `Int` | No | None | Required foreign key | Product that owns the image |
| `storageKey` | `String` | No | None | Nonempty and unique | Unique key for the optimized file |
| `sortOrder` | `Int` | No | None | Non-negative integer, unique within a product | Zero-based display position |
| `altText` | `String` | Yes | None | Optional | Optional accessible alternative text |
| `width` | `Int` | No | None | Positive | Optimized image width in pixels |
| `height` | `Int` | No | None | Positive | Optimized image height in pixels |
| `sizeBytes` | `Int` | No | None | Positive | Optimized file size in bytes |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | Image row creation time |

**Business rules**

- Store image references, never binary image data.
- Image dimensions and size are extracted after processing.
- Each product has one to five images.
- Image ordering starts at zero.
- The image with the lowest sortOrder is the main image.
- Do not store an isMain field.
- Enforce unique `(productId, sortOrder)`.
- Validate the final image count and ordering through backend logic.
- Reordering must avoid temporary violations of the unique constraint.
- Product image records are deleted through Cascade when a product is legally deleted.
- Physical image files require separate lifecycle management.

### 6.5 Cart — 4 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable cart identifier |
| `userId` | `Int` | No | None | Required foreign key, unique | Customer who owns the cart |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | First successful add time |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last change to the cart contents |

**Business rules**

- Use Lazy Creation.
- Registration and login do not create a cart.
- A customer may have zero or one cart.
- ADMIN accounts cannot use shopping carts.
- Create the cart only during the first successful Add to Cart operation.
- Cart creation and the first CartItem creation must be atomic.
- GET requests must never create a cart.
- If no cart exists, return an empty cart representation.
- Retain the Cart record after clearing items or successful checkout.
- Preserve cart contents across logout and login.
- Explicitly update Cart.updatedAt whenever its contents change.
- Do not persist cart totals.
- Do not reserve inventory when products are added to the cart.

### 6.6 CartItem — 8 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable cart item identifier |
| `cartId` | `Int` | No | None | Required foreign key | Cart containing the line |
| `productId` | `Int` | No | None | Required foreign key | Product in the line |
| `quantity` | `Int` | No | None | Integer from 1 to 100 | Requested quantity |
| `lastSeenPrice` | `Int` | No | None | Required, positive | Last acknowledged original unit price |
| `lastSeenDiscountedPrice` | `Int` | Yes | None | Null or a positive integer below lastSeenPrice | Last acknowledged optional discounted unit price |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | First addition time |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last change to this cart line |

**Business rules**

- Enforce unique `(cartId, productId)`.
- Quantity must be between 1 and 100.
- Adding an existing product increases its quantity rather than creating another row.
- Validate the resulting quantity against current available stock.
- Stock may decrease after an item is added.
- Do not automatically remove unavailable items.
- Do not silently reduce quantities.
- Inactive, out-of-stock, or insufficient-stock items must remain visible with appropriate warnings.
- Allow the customer to remove an invalid item or adjust its quantity when applicable. Block checkout until all cart issues are resolved.
- Cart totals are calculated from current product prices.

### Cart Price Tracking Lifecycle

Use the lastSeen fields to detect price changes. Current product prices determine what the customer pays.

Initialize them when a product is first added to the cart.

Do not update them merely because:

- The cart is fetched.
- The customer logs in.
- The quantity changes.
- The administrator changes a product price.

Update them when the customer explicitly acknowledges the new prices.

Price acknowledgement must verify that the acknowledged values still match the current product prices.

Define the exact acknowledgement route, payloads, and validation during backend implementation and document the implemented behavior in Swagger/OpenAPI. A rejected checkout does not update the tracked prices.

### 6.7 Order — 12 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable order identifier |
| `userId` | `Int` | No | None | Required foreign key | Customer who placed the order |
| `status` | `OrderStatus` | No | `CONFIRMED` | Allowed OrderStatus value | Current simulated order status |
| `subtotal` | `Int` | No | None | Positive signed 32-bit integer | Historical sum before discounts in new SYP |
| `discountTotal` | `Int` | No | None | Non-negative signed 32-bit integer below subtotal | Historical savings in new SYP |
| `total` | `Int` | No | None | Positive signed 32-bit integer equal to subtotal minus discountTotal | Historical final amount paid in new SYP |
| `checkoutKey` | `String` | No | None | Unique with userId | Client key for one logical checkout attempt scoped to the customer |
| `checkoutFingerprint` | `String` | No | None | Canonical reviewed checkout request fingerprint | Fingerprint of the canonical reviewed checkout request |
| `createdAt` | `DateTime` | No | `now()` | UTC creation timestamp | Successful order creation time |
| `updatedAt` | `DateTime` | No | `@updatedAt` maintained by Prisma | UTC update timestamp | Last order row update |
| `completedAt` | `DateTime` | Yes | None | UTC, set on completion only and cannot precede creation | Time of successful completion |
| `cancelledAt` | `DateTime` | Yes | None | UTC, set on cancellation only and cannot precede creation | Time of successful cancellation |

**Business rules**

- Orders are created only after successful simulated checkout.
- No real payment processing.
- Do not create a separate Payment model.
- Store historical order totals.
- The order subtotal represents the total before discounts.
- The order discountTotal represents total savings.
- The order total represents the final amount paid.
- Enforce unique `(userId, checkoutKey)`.
- The checkoutFingerprint identifies the canonical reviewed checkout request.
- Order numbers are derived from numeric IDs.

**Example**

`id = 24` → `CYVA-00024`

Do not persist the formatted order number separately.

**Allowed status transitions**

- CONFIRMED → COMPLETED
- CONFIRMED → CANCELLED

COMPLETED and CANCELLED are terminal states.

Orders cannot be deleted through the application.

Only administrators can change order status.

Customers can access their own orders only.

Cancellation restores purchased quantities exactly once.

Completed and confirmed orders are included in simulated revenue calculations.

Cancelled orders are excluded from revenue and customer spending calculations.

### 6.8 OrderItem — 9 fields

| Field | Type | Nullable | Default or generated value | Constraints | Purpose |
|---|---|---|---|---|---|
| `id` | `Int` | No | `autoincrement()` | Integer primary key | Stable order item identifier |
| `orderId` | `Int` | No | None | Required foreign key | Order containing the line |
| `productId` | `Int` | No | None | Required foreign key | Original product for stock restoration and reporting |
| `productName` | `String` | No | None | Required historical snapshot | Product name at checkout |
| `imageStorageKey` | `String` | No | None | Required historical snapshot | Main optimized image reference at checkout |
| `quantity` | `Int` | No | None | Integer from 1 to 100 | Purchased quantity |
| `originalUnitPrice` | `Int` | No | None | Positive signed 32-bit integer | Original unit price at checkout in new SYP |
| `finalUnitPrice` | `Int` | No | None | Positive integer at or below originalUnitPrice | Final unit price at checkout in new SYP |
| `lineTotal` | `Int` | No | None | Positive signed 32-bit integer equal to finalUnitPrice times quantity | Historical final line amount in new SYP |

**Business rules**

- Enforce unique `(orderId, productId)`.
- Store immutable historical product snapshots.
- Preserve the purchased product name, main image reference, original price, final price, and quantity.
- Product changes must not alter historical order data.
- Retain productId for stock restoration and future reporting.
- OrderItems cannot be modified or deleted through the application.
- No updatedAt field is required.
- Preserve physical image files referenced by historical OrderItems.

## 7. Relationships and ERD

The ERD shows all eight entities and their scalar fields. Product images and purchase lines are shown with their application-enforced minimum cardinalities.

```mermaid
erDiagram
    User ||..o| Cart : "owns"
    User ||..o{ Order : "places"
    Category ||..o{ Product : "contains"
    Product ||..|{ ProductImage : "has"
    Product ||..o{ CartItem : "appears in"
    Product ||..o{ OrderItem : "is recorded in"
    Cart ||..o{ CartItem : "contains"
    Order ||..|{ OrderItem : "contains"

    User {
        Int id PK
        String fullName
        String email
        String passwordHash
        Role role
        DateTime createdAt
        DateTime updatedAt
    }
    Category {
        Int id PK
        String name
        String slug
        String description "nullable"
        String imageStorageKey "nullable"
        DateTime createdAt
        DateTime updatedAt
    }
    Product {
        Int id PK
        Int categoryId FK
        String sku
        String name
        String description
        Int price
        Int discountedPrice "nullable"
        Int stock
        Gender gender
        String brand "nullable"
        String material "nullable"
        String color "nullable"
        String style "nullable"
        String careInstructions "nullable"
        Boolean isActive
        Boolean isFeatured
        Int version
        DateTime createdAt
        DateTime updatedAt
    }
    ProductImage {
        Int id PK
        Int productId FK
        String storageKey
        Int sortOrder
        String altText "nullable"
        Int width
        Int height
        Int sizeBytes
        DateTime createdAt
    }
    Cart {
        Int id PK
        Int userId FK, UK
        DateTime createdAt
        DateTime updatedAt
    }
    CartItem {
        Int id PK
        Int cartId FK
        Int productId FK
        Int quantity
        Int lastSeenPrice
        Int lastSeenDiscountedPrice "nullable"
        DateTime createdAt
        DateTime updatedAt
    }
    Order {
        Int id PK
        Int userId FK
        OrderStatus status
        Int subtotal
        Int discountTotal
        Int total
        String checkoutKey
        String checkoutFingerprint
        DateTime createdAt
        DateTime updatedAt
        DateTime completedAt "nullable"
        DateTime cancelledAt "nullable"
    }
    OrderItem {
        Int id PK
        Int orderId FK
        Int productId FK
        String productName
        String imageStorageKey
        Int quantity
        Int originalUnitPrice
        Int finalUnitPrice
        Int lineTotal
    }
```

| Parent | Child | Cardinality | onDelete | onUpdate |
|---|---|---|---|---|
| User | Cart | 1 to 0..1 | Cascade | Cascade |
| User | Order | 1 to 0..many | Restrict | Cascade |
| Category | Product | 1 to 0..many | Restrict | Cascade |
| Product | ProductImage | 1 to many | Cascade | Cascade |
| Product | CartItem | 1 to 0..many | Restrict | Cascade |
| Product | OrderItem | 1 to 0..many | Restrict | Cascade |
| Cart | CartItem | 1 to 0..many | Cascade | Cascade |
| Order | OrderItem | 1 to many | Restrict | Cascade |

All eight foreign keys are required integers. The database enforces the existence of each referenced parent. The unique constraint on `Cart.userId` enforces the maximum of one cart per user. Foreign keys alone allow a parent with zero children. Transactional application logic enforces one to five ProductImages per successfully created product and at least one OrderItem per successfully created order. Verify foreign key enforcement in the chosen SQLite integration. [SQLite foreign key enforcement](https://www.sqlite.org/foreignkeys.html).

`Restrict` on Order → OrderItem provides an extra barrier against accidentally deleting an order with purchase lines. It does not prevent direct changes or deletion of those lines. Application code treats OrderItems as immutable and exposes no order or OrderItem deletion. All relationships specify `onUpdate: Cascade` even though the application never changes assigned primary keys.

## 8. Unique Constraints

| # | Unique constraint | Integrity rule |
|---:|---|---|
| 1 | `User.email` | Store the trimmed, lowercased email before enforcing uniqueness. |
| 2 | `Category.name` | Trim the name, preserve its capitalization, and enforce ASCII case-insensitive uniqueness in SQLite. |
| 3 | `Category.slug` | Ensure a generated URL slug identifies one category. |
| 4 | `Product.sku` | Enforce unique trimmed, uppercased SKUs, including under concurrent creation. |
| 5 | `ProductImage.storageKey` | A product image key appears in at most one ProductImage record. |
| 6 | `ProductImage(productId, sortOrder)` | Prevent two image positions from colliding for the same product. |
| 7 | `Cart.userId` | Limit each customer to one cart, including during simultaneous first additions. |
| 8 | `CartItem(cartId, productId)` | Ensure each product has one quantity line per cart. |
| 9 | `Order(userId, checkoutKey)` | Limit a customer to one successful order per logical checkout key. |
| 10 | `OrderItem(orderId, productId)` | Ensure one historical purchase line per product and order. |

Application normalization happens before writes. The database unique constraints reject races that an application precheck alone cannot prevent. Use the existing unique indexes for applicable query prefixes and skip redundant copies. SQLite's built-in NOCASE compares ASCII letters case-insensitively. It does not provide general Unicode case folding. [SQLite collating sequences](https://www.sqlite.org/datatype3.html#collating_sequences).

## 9. Additional Indexes

| # | Model | Indexed fields | Query pattern |
|---:|---|---|---|
| 1 | User | `(role, createdAt)` | Customer-only directory, newest registrations, and customer population queries. |
| 2 | Product | `(categoryId, isActive, createdAt)` | Active products in a category and same-category related products. |
| 3 | Product | `(isActive, createdAt)` | Public catalog sorted by newest and new arrivals. |
| 4 | Product | `(isActive, isFeatured, createdAt)` | Active featured listings with stable recency ordering. |
| 5 | Product | `(isActive, stock)` | Store availability, inventory alerts, and in-stock catalog retrieval for AI. |
| 6 | CartItem | `(productId)` | Lookup of current cart references before product deletion. |
| 7 | Order | `(userId, createdAt)` | Customer histories and each customer's latest orders. |
| 8 | Order | `(status, createdAt)` | Status-filtered order management and status-scoped date queries. |
| 9 | Order | `(createdAt)` | Recent orders and date-range dashboard queries across customers. |
| 10 | OrderItem | `(productId)` | Product deletion checks and product-linked history or future reporting. |
| 11 | OrderItem | `(imageStorageKey)` | Check whether a historical snapshot still references a file. |

These are the eleven planned additional non-unique indexes. Query plans and performance have yet to be verified locally. Add indexes only when a real query need is demonstrated.

## 10. Database CHECK Constraints

SQLite uses dynamic typing. A range check alone may allow a noninteger storage class. Require integer storage for the approved integer constraints, for example with `typeof(value) = 'integer'` combined with the relevant bounds. Keep required columns non-null and handle null explicitly for optional fields. [SQLite datatypes](https://www.sqlite.org/datatype3.html).

| Model | Database CHECK rules |
|---|---|
| Product | `price` is an integer from 1 through 10,000,000. `discountedPrice` is null or an integer from 1 through `price - 1`. `stock` and `version` are integers from 0 through 2,147,483,647. `gender` is MEN, WOMEN, or UNISEX. `isActive` and `isFeatured` use valid boolean representations. |
| User | `role` is CUSTOMER or ADMIN. |
| ProductImage | `sortOrder` is a non-negative integer. `width`, `height`, and `sizeBytes` are positive integers. `storageKey` is nonempty. |
| CartItem | `quantity` is an integer from 1 through 100. `lastSeenPrice` is a positive integer. `lastSeenDiscountedPrice` is null or a positive integer below `lastSeenPrice`. |
| Order | `subtotal` and `total` are positive integers. `discountTotal` is a non-negative integer below `subtotal`. All three are within the supported signed 32-bit range. `total = subtotal - discountTotal`. Status and lifecycle timestamps conform to the matrix below. |
| OrderItem | `quantity` is an integer from 1 through 100. The original and final unit prices are positive integers. Final price cannot exceed original price, and `lineTotal = finalUnitPrice * quantity`. All monetary values are positive and within the supported signed 32-bit range. |

| `Order.status` | `completedAt` | `cancelledAt` |
|---|---|---|
| CONFIRMED | Null | Null |
| COMPLETED | Required, at or after `createdAt` | Null |
| CANCELLED | Null | Required, at or after `createdAt` |

Illustrative SQLite CHECK fragments.

```sql
CHECK (typeof(price) = 'integer' AND price BETWEEN 1 AND 10000000)
CHECK (
  discountedPrice IS NULL OR (
    typeof(discountedPrice) = 'integer'
    AND discountedPrice BETWEEN 1 AND price - 1
  )
)
CHECK (typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 100)
```

Use custom SQL in Prisma migrations for rules the schema cannot express. Review SQLite table rebuilds to preserve the CHECK constraints, collations, and referential rules. No database triggers are planned. The application enforces role permissions, normalization, transactional minimum child counts, allowed transitions, immutable history, and cross-row totals. [Prisma custom migrations](https://www.prisma.io/docs/orm/prisma-migrate/workflows/customizing-migrations).

## 11. Monetary Calculations

All persisted monetary values are integers in new Syrian pounds (SYP). Use backend-authoritative calculations throughout the cart and checkout.

| Derived value | Formula |
|---|---|
| Effective price | `discountedPrice ?? price` |
| Discount percentage when a discount exists | `((price - discountedPrice) / price) × 100` |
| Line total | `finalUnitPrice × quantity` |
| Line subtotal | `originalUnitPrice × quantity` |
| Line discount | `lineSubtotal - lineTotal` |
| Order subtotal | Sum of all line subtotals |
| Order discount total | Sum of all line discounts |
| Order total | Sum of all line totals, also equal to `orderSubtotal - orderDiscountTotal` |

The maximum signed 32-bit integer is 2,147,483,647. Check each amount and the aggregate for overflow before persisting. Valid unit prices can still produce an invalid order subtotal or total. Row-level CHECK constraints verify each row's arithmetic. Transactional application logic keeps order totals consistent with their items. Discount percentages are derived for display.

## 12. Query Strategy

| Query family | Selection and ordering |
|---|---|
| Public catalog | Active products. Support category, name/description/brand search, gender, effective-price range, and availability filters. Keep active sold-out items visible unless filtered out. |
| Home and related products | Featured products require active and featured status. New arrivals use creation time. Related products are active, within the same category, and exclude the current product. Prioritize available items and return up to four. |
| Customer orders | Scope by authenticated customer, apply optional status filters, and default to newest first. |
| Admin product management | Include active and inactive products. Support name, brand, and numeric ID lookup, plus category, visibility, stock, featured, and discount filters. |
| Admin orders and customers | Support order number or customer name search, status/date ordering, and customer scope. Search customers by name or email and calculate the documented spending and order counts. |
| Dashboard and alerts | Calculate order and customer aggregates and active-product stock thresholds on the backend. |
| AI catalog retrieval | Select relevant active products with positive stock. Recheck IDs, availability, effective prices, and budget constraints before returning recommendations. |

Use `COALESCE(discountedPrice, price)` for effective-price sorting and filtering. Use Prisma queries where suitable and parameterized SQL when computed-price operations require it. Keep sorting and pagination in database queries. Include a deterministic ID tie-breaker where appropriate. Store pages default to 12 products. Customer order pages and paginated administrator listings default to 10 records. The MVP uses ordinary queries without external search, full-text search, Redis caching, or an expression index.

## 13. Transactions and Concurrency

The backend authorizes operations by role and ownership. Checkout, cart writes, product edits, and order status changes use conditional writes and transactions where their effects span rows.

### 13.1 Checkout

The following steps run in one transaction. Scope the initial lookup to the authenticated customer.

1. Check for an existing order associated with the checkout key.
2. Load the customer's cart and current products.
3. Validate cart ownership and customer role.
4. Validate that the cart is not empty.
5. Compare the reviewed product IDs, quantities, original prices, and discounted prices with current database values.
6. Validate product availability and stock.
7. Calculate all monetary totals on the backend.
8. Decrement stock using atomic conditional updates.
9. Increment affected product versions.
10. Create the Order and immutable OrderItems.
11. Delete the purchased cart contents.
12. Update Cart.updatedAt.
13. Commit the transaction.

Any failure must roll back all database changes.

Use conditional stock updates that require sufficient stock and an active product.

Protect against concurrent price changes as well as stock changes by making the write conditional on the validated product state.

The reviewed product state must remain valid when the purchase is committed.

Do not use a read-then-unconditional-write approach.

### 13.2 Checkout Idempotency

Use Order.checkoutKey and Order.checkoutFingerprint.

The client generates a unique key for each logical checkout attempt.

Retries of the same logical attempt reuse the same key and reviewed request.

Compute a SHA-256 fingerprint of the canonical reviewed request, including product IDs, quantities, original prices, and optional discounted prices.

Identical requests with the same customer and key return the existing order.

A reused key with a different fingerprint returns a conflict.

Check existing successful orders before requiring a non-empty cart, because the original checkout may already have cleared it.

Handle concurrent requests using the unique database constraint and appropriate transaction conflict recovery.

Do not introduce an IdempotencyRecord table.

### 13.3 Price Change Protection

Compare the reviewed product IDs, quantities, original prices, and discounted prices against current authoritative values.

Reject checkout if any relevant cart content or price has changed.

Return the current cart, prices, and totals so the frontend can notify the customer and display the updated summary. Reject the attempt without database changes.

Do not automatically retry checkout after a business-level price conflict.

Require another explicit Pay Now click. Generate a new checkout key after the customer reviews and confirms the changed purchase.

### 13.4 Concurrent Cart Operations

**Use**

- Unique Cart.userId.
- Unique CartItem(cartId, productId).
- Transactional lazy cart creation.
- Upsert where appropriate.
- Atomic quantity increments.
- Validation of the resulting quantity.
- Explicit Cart.updatedAt updates.

Protect concurrent cart updates and checkout from lost changes.

No Cart.version field is required in the current SQLite design.

The transaction isolation and conflict recovery behavior must be verified during implementation.

Revisit cart concurrency protection if migrating to PostgreSQL.

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> CONFIRMED: Successful simulated checkout
    CONFIRMED --> COMPLETED: Admin completes
    CONFIRMED --> CANCELLED: Admin cancels and restores stock
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Completion and cancellation are terminal. An administrator may transition only a confirmed order, and neither transition deletes the order.

### 13.5 Order Cancellation

Apply the status transition and stock restoration in one transaction.

1. Conditionally update an order whose current status is CONFIRMED.
2. Set status to CANCELLED.
3. Set cancelledAt.
4. Restore stock using the immutable OrderItem quantities.
5. Increment affected product versions.
6. Commit.

If any step fails, roll back the entire operation.

Cancellation must not restore stock more than once.

Do not reactivate inactive products when restoring their stock.

Validate integer overflow during restoration.

### 13.6 Order Completion

Use an atomic conditional update requiring the current status to be CONFIRMED.

Set status to COMPLETED and completedAt.

Concurrent completion and cancellation attempts must not both succeed.

### 13.7 Administrator Product Updates

Use optimistic concurrency control with Product.version.

Require the expected version for all administrator mutations of existing products, including permanent deletion.

Apply conditional writes and increment the version for successful updates. Check the version on permanent deletion before removing the row.

Return HTTP 409 Conflict when the expected version is stale.

Protect all stock-editing paths, including the complete product edit form.

Image-related product mutations must also participate in version protection.

### 13.8 SQLite Concurrency

The following settings and limits are planned for local operation.

- SQLite supports one writer at a time.
- WAL mode is planned.
- Busy timeout is initially five seconds.
- Transient database conflicts may receive up to three total attempts with bounded exponential backoff.
- Retry only appropriate transient database conflicts.
- Do not retry business validation errors.
- Keep transactions short.
- Do not execute Gemini API requests inside database transactions.
- Do not process images inside database transactions.
- SQLite serializes writers, so the design uses conditional updates without relying on PostgreSQL-style row locks.

Verify the exact WAL, busy timeout, transaction isolation, and retry configuration against the selected Prisma version and SQLite driver during implementation.

[SQLite write-ahead logging](https://www.sqlite.org/wal.html).

## 14. Image Storage Architecture

Images are stored as optimized local files.

Only storage references and required metadata are persisted in SQLite.

Do not use BLOB columns.

**Use**

- Multer for upload handling.
- Sharp for actual image decoding, validation, resizing, orientation correction, and compression.
- A simple imageStorage.ts service.
- Express static file serving.

**Expected service responsibilities**

- saveImage()
- deleteImage()
- getImageUrl()

Avoid unnecessary storage-provider classes, interfaces, dependency injection systems, or abstractions.

### Image Processing Settings

| Property | Product Images | Category Images |
|---|---|---|
| Input | JPG, JPEG, PNG, WebP | JPG, JPEG, PNG, WebP |
| Output | WebP | WebP |
| Maximum upload | 5 MB per file | 5 MB per file |
| Maximum dimensions | 1600 × 1600 | 1920 × 1080 |
| WebP quality | 85 | 85 |
| Preserve aspect ratio | Yes | Yes |
| Enlarge small images | No | No |
| Remove metadata | Yes | Yes |
| Auto orientation | Yes | Yes |
| Maximum decoded pixels | 25 megapixels | 25 megapixels |

These settings are initial approved targets and must be tested during implementation.

Do not guarantee a fixed compression ratio.

### Image Security

- Only administrators may upload images.
- Validate file count and file size.
- Validate actual decoded content.
- Reject unsupported and animated images.
- Reject SVG uploads.
- Enforce decoded pixel limits.
- Generate unique filenames on the server.
- Prevent path traversal.
- Do not trust client filenames or MIME types alone.
- Serve only validated optimized files.

### Storage References

**Example storage key**

`products/watch-a82f.webp`

**Example public URL**

`/uploads/products/watch-a82f.webp`

Do not persist server hostnames or deployment domains.

Use storageKey for ProductImage.

Use imageStorageKey for Category and historical OrderItem references.

## 15. Image Lifecycle and Historical Protection

Database transactions cover database references only. The filesystem steps need explicit cleanup and recovery.

When replacing an image, process and write the new file before updating references.

1. Validate and process the new image outside the database transaction.
2. Save it under a new unique filename.
3. Begin the database transaction.
4. Validate the product version where applicable.
5. Update the database references.
6. Commit.
7. Check whether the previous file is still referenced.
8. Delete the previous file only if no references remain.

If the database operation fails, clean up newly created unreferenced files.

If deletion of an old file fails after commit, log the failure without pretending the committed database update was rolled back.

Never overwrite an existing image file in place.

Before deleting a physical image, verify all three reference locations.

- ProductImage.storageKey
- Category.imageStorageKey
- OrderItem.imageStorageKey

Preserve historical images referenced by OrderItems.

If a historical image file is unexpectedly unavailable, the frontend should display a suitable fallback without changing the historical snapshot.

### Orphan Cleanup

Plan a manual command:

`npm run images:cleanup`

**Requirements**

- Dry run by default.
- List unreferenced cleanup candidates.
- Require explicit confirmation for deletion.
- Run destructive cleanup only while upload and image mutation operations are stopped.
- Never delete referenced files.
- No background worker or scheduled cleanup job.

### Future ImageKit Migration

The imageStorage.ts service keeps file operations and URL generation in one place. A future ImageKit integration can change those operations without changing catalog and order logic.

**Future migration may require**

- Uploading existing files to ImageKit.
- Preserving or updating storage keys.
- Updating URL generation.
- Maintaining historical image references.
- Supporting provider-specific deletion identifiers if necessary.

Do not implement ImageKit integration now.

## 16. Seed Data Strategy

Separate essential data from demonstration data.

### Essential Seed

**Create**

- Administrator account.
- Watches category.
- Necklaces category.
- Belts category.
- Prayer Beads category.

**Administrator credentials are read from environment variables**

- ADMIN_FULL_NAME
- ADMIN_EMAIL
- ADMIN_PASSWORD

Hash passwords using bcrypt with 10 salt rounds and enforce the 72-byte input limit.

Do not hardcode real credentials.

Do not reset existing administrator passwords when rerunning seed.

If the administrator email belongs to a CUSTOMER account, reject the conflict rather than promoting the account automatically.

Create missing categories without overwriting existing category modifications.

### Demo Seed

**Target dataset**

- 24 products.
- 8 customer accounts.
- 30 orders.
- Order history distributed over the preceding 90 days.

**Product distribution**

- 8 Watches.
- 6 Necklaces.
- 5 Belts.
- 5 Prayer Beads.

**Product scenarios**

- 22 active products.
- 2 inactive products.
- 6 featured products.
- 8 discounted products.
- 3 active out-of-stock products.
- 4 active low-stock products.

These scenarios may overlap.

**Order distribution**

- 18 COMPLETED.
- 8 CONFIRMED.
- 4 CANCELLED.

Demo data must satisfy all database constraints, historical snapshot rules, stock rules, and order lifecycle rules.

Use appropriately licensed demonstration images.

### Idempotent Seeding

**Use stable natural identifiers such as**

- Email addresses.
- Category slugs.
- Product SKUs.
- Dedicated demo checkout keys.

Do not manually assign fixed numeric primary keys.

Rerunning seed must not duplicate records or overwrite existing administrator changes.

Do not repeatedly decrement stock when rerunning demo seed.

Do not reset existing product prices, stock, or order statuses.

Use the opt-in demo seed with a separate local development database and corresponding upload directory. Keep licensed demo fixtures separate from real store records and runtime uploads. The exact local configuration for that separation is deferred.

### Planned Commands

- npm run db:seed
- npm run db:seed:demo
- npm run db:reset
- npm run images:cleanup

Database reset is a local development operation and must require confirmation before destructive actions.

These commands are part of the planned local workflow.

## 17. Analytics and Derived Data

| Output | Derivation |
|---|---|
| Total customers | Count users with role CUSTOMER. |
| Total products | Count all products, including inactive products. |
| Active products | Count products with `isActive` set. |
| Total orders | Count orders across all statuses. |
| Simulated revenue | Sum `Order.total` for CONFIRMED and COMPLETED. |
| Customer spending | Apply the same status filter to a customer's orders. |
| Purchasing customers | Count distinct customers with at least one CONFIRMED or COMPLETED order. |
| Product counts by category | Count products grouped by category. Apply the relevant public or admin visibility scope. |
| Recent orders | Select the latest five orders by creation date with an ID tie-breaker. |
| Order status distribution | Count orders grouped by status. |
| Sales history | Sum CONFIRMED and COMPLETED order totals by creation date and requested period. Zero-fill empty periods. |

All inventory alerts are scoped to active products. Out of stock is 0, low stock is 1–5, and in stock is 6 or more. Sales charts use daily buckets for the last 7 and 30 days and weekly buckets for the last 90 days. No analytics tables, stored aggregates, or persisted calculated revenue are part of the design.

## 18. Target Database-Related Directory Structure

```text
server/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   └── 0001_init/
│   │       └── migration.sql
│   ├── seed.ts
│   ├── seed/
│   │   ├── essential.ts
│   │   ├── demo.ts
│   │   └── assets/
│   │       ├── products/
│   │       └── categories/
│   └── dev.db
├── src/
│   ├── controllers/
│   ├── routes/
│   ├── middleware/
│   │   └── upload.ts
│   ├── schemas/
│   ├── services/
│   │   ├── checkout.ts
│   │   ├── orders.ts
│   │   ├── assistant.ts
│   │   └── imageStorage.ts
│   ├── prisma.ts
│   ├── swagger.ts
│   ├── types.ts
│   ├── utils.ts
│   └── index.ts
├── scripts/
│   └── cleanupImages.ts
├── uploads/
│   ├── products/
│   └── categories/
├── .env
├── .env.example
├── package.json
└── tsconfig.json
```

This tree describes the database design’s target organization. See the [backend architecture](BACKEND_ARCHITECTURE.md) for the implemented source tree and layer responsibilities.

Exact database file location and Prisma configuration must be verified against the selected Prisma version during implementation.

## 19. Git and Backup Strategy

**Track**

- Prisma schema.
- Migration files.
- Seed scripts.
- Licensed seed assets.
- Environment example files.
- Source code.

**Ignore**

- Actual environment files.
- SQLite database files.
- SQLite WAL and SHM files.
- Runtime uploads.
- node_modules.

A complete store backup requires both the database and uploaded images.

Take a consistent backup after a clean server shutdown or use an appropriate SQLite backup procedure and coordinate the upload snapshot so it matches the database's file references.

Do not introduce automated backup infrastructure.

## 20. Future Extensibility

Potential later upgrades include PostgreSQL, ImageKit, real payments, guest carts, multiple carts, coupons, product variants, shipping and addresses, advanced roles and permissions, product reviews, persistent AI conversations, inventory movement history, and advanced search. The current schema includes only fields and models needed by the MVP. Add persistence when a future feature is approved.

## 21. Database Testing Plan

The owner will run these tests locally against disposable development data and image fixtures during implementation.

| Area | Planned checks and expected outcomes |
|---|---|
| Initial migration | Apply the initial migration to a fresh database. Inspect primary keys, enable and verify required foreign keys, exercise all ten unique constraints, and verify Category ASCII case-insensitive uniqueness. |
| SQLite constraints | Exercise every custom CHECK with invalid values, noninteger storage attempts, and overflow boundaries. Test Cascade and Restrict behavior and ensure a future table rebuild preserves custom CHECKs and collations. |
| Cart | Reading an absent cart returns an empty representation without creating a row. A failed first add creates neither cart nor item. Concurrent first additions create one cart. Concurrent quantity changes preserve valid changes and stock limits. Check cart mutation racing checkout. |
| Checkout | Verify atomic success and rollback after a later step fails. Compete for limited stock without overselling. Identical retries return the same order, including after a lost response. Same key with a different fingerprint conflicts. Repriced checkout returns current values without changes and requires explicit confirmation. |
| Inventory versioning | Exercise stale administrator edits and image changes. Verify stock, price, discount, visibility, featured, specification, and image mutations increment the version as designed. |
| Order lifecycle | Test successful cancellation, repeated cancellation, parallel completion and cancellation, and stock restoration beyond the administrator input cap but within the database cap. Check overflow rollback, unchanged inactive status, and historical snapshot preservation. |
| Image handling | Reorder without collisions and verify failed replacement cleanup. Confirm referenced historical files survive deletion attempts and unreferenced cleanup candidates require confirmation. |
| Seeds | Apply essential and demo seeds repeatedly. Check idempotency, customer email conflicts, stock accounting, and preservation of existing administrator changes. |
| SQLite contention | Verify WAL, busy timeout, isolation, and retry behavior with concurrent writers using the selected Prisma adapter. Test that transient failures retry within the bound and business conflicts do not retry. |

## 22. Documentation alignment and deferred decisions

| Area | Comparison with existing documentation |
|---|---|
| Inventory concurrency | Requirements and UI design use expected [Product.version](#product-version) for administrator mutations to existing products. Quick stock edits, full edits, image mutations, and deletion are covered. Stale versions return HTTP 409 Conflict. Checkout and cancellation increment affected versions. |
| Cart and checkout | All three documents use separate Cart and CartItem models, lazy cart creation, current backend totals, explicit price acknowledgement, and checkout idempotency. A price conflict leaves the database unchanged and requires a new Pay Now action after review. |
| Catalog and validation | Requirements and UI design reflect SKU generation, optional custom SKU on creation, uniqueness and stability, integer monetary values, and the approved price, stock, and quantity limits. |
| Image processing and history | All three documents use Multer, Sharp, WebP optimization, and local file storage. Product deletion respects cart and order references. Order snapshots and referenced image files are preserved. |
| Seed data | All three documents distinguish the essential administrator and category seed from opt-in demo data and fixtures. |
| MVP boundaries | The current design keeps simulated checkout, local operation, customer ownership, protected admin functions, and read-only AI product access. It preserves product and cart visibility, order cancellation, and revenue rules. No other direct conflicts were identified. |

### Backend-first development

The [development workflow](REQUIREMENTS.md#13-development-workflow) uses backend-first, code-first API development. The roadmap defines endpoint groups and implementation milestones. During backend implementation, define exact routes, request and response payloads, validation, authorization, and error responses. Document implemented endpoints in Swagger/OpenAPI and keep the documentation synchronized. Complete and verify the backend before building the frontend against it.

### Deferred implementation decisions

- Select the exact Prisma version and SQLite adapter. Verify enum mappings, database location, foreign key enforcement, migrations that preserve custom CHECKs and collations, and Prisma's transaction behavior with that combination.
- Verify WAL, the five-second busy timeout, transaction isolation, transient error classification, and bounded retry options against the chosen driver. PostgreSQL concurrency behavior would require separate review.
- Define the exact canonical representation for the approved SHA-256 checkout fingerprint.
- During backend implementation, define remaining API routes and payloads, including price acknowledgement, current totals on checkout conflict, and expected product versions and conflict responses. Administrator login uses `POST /api/auth/admin/login`.
- Validate the planned image processing targets, filesystem failure recovery, authorization checks, demo seed assets and isolation, and the local test plan during implementation. Gemini provider configuration remains outside this database design.
