# CYVA Development Roadmap

## 1. Project Overview

CYVA is a local-first luxury watches and accessories store for a real store owner and a university semester project. The MVP includes customer shopping and simulated checkout, administrator catalog and order management, and the CYVA Style Concierge. The planning baseline is the [requirements](REQUIREMENTS.md), [UI/UX design](DESIGN.md), and [database ERD](DATABASE_ERD.md).

## 2. Development Objectives

Deliver a complete, verifiable customer and administrator experience. Keep tasks small enough for local review, and keep the implementation readable enough for a student to explain and extend. Preserve the approved MVP, including backend authorization, real stock accounting, historical order integrity, and graceful degradation when Gemini is unavailable.

## 3. Development Methodology

1. **Complete Backend Implementation**. Follow the backend dependency order through B17 and run verification continuously.
2. **Complete Frontend Implementation**. Start after backend verification and use the real API throughout.
3. **Integration Testing and Bug Fixing**. Verify the complete system.
4. **Final Documentation and Delivery**. Finish the README and delivery work from the implemented project.

The approved phase continues across individual roadmap tasks. Automated results and owner confirmation are recorded separately. Destructive resets, deletion of existing data, major dependency upgrades, requirement or architecture changes, and Git mutations require owner approval.

Build the API code-first. Define exact routes, payloads, validation, authorization, and error responses alongside implementation, honoring routes already specified in this roadmap. Maintain Swagger/OpenAPI with each endpoint and verify it before the frontend starts. Use isolated test data and external-provider fixtures for automated tests. Frontend work uses the real API and seeded SQLite data. A separate API contract document, mock API phase, and parallel frontend/backend development are outside this workflow.

## 4. Approved Technology Stack

| Area | Approved tools |
|---|---|
| Backend | Node.js LTS, Express.js, strict TypeScript, SQLite, Prisma ORM, Prisma Migrate, Zod, JWT, bcrypt, HttpOnly cookie authentication, Helmet, Express Rate Limit, Multer, Sharp, Gemini API, Swagger/OpenAPI, Vitest, Supertest, ESLint, Prettier |
| Frontend | React, Vite, strict TypeScript, React Router, React Context API, Native Fetch API, CSS and CSS variables, Motion (Framer Motion), Lucide React, Recharts, React Hot Toast, ESLint, Prettier |

## 5. Architectural Principles

- Keep independent `client/` and `server/` packages in a simple monorepo. Run Express on port 3001 and proxy both `/api` and `/uploads` through Vite. Use the approved same-origin design without CORS middleware. Configure Helmet for Swagger and image serving.
- Use direct Prisma queries for simple CRUD and service modules for complex or reusable business logic. Use only AuthContext and CartContext as global React contexts.
- Use auto-incrementing integer primary keys and integer foreign keys that reference them. Represent entity IDs as numbers in TypeScript and API responses. Keep checkout UUIDs separate from entity IDs.
- Store monetary values as integer new SYP amounts and optimize uploaded image files locally. Persist relative storage keys and approved metadata in SQLite.
- Keep payments simulated and shipping outside the MVP. Exclude Redux, Zustand, Axios, Tailwind CSS, Bootstrap, Redis, Docker, microservices, repository layers, dependency injection frameworks, LangChain, RAG, and vector databases.
- Preserve the approved Soft Cinematic Luxury design, including the approved colors, typography, rounded corners, motion, accessibility, and responsive rules.

## 6. Planning and Documentation Status

| Planning item | Status |
|---|---|
| Requirements, UI/UX design, database ERD | Approved project baseline |
| Development roadmap | Ready for owner review |
| AGENTS.md | Present in the repository. |
| Task 06 — README.md | Deferred to D01. Prepare the final README from the completed implementation. |
| Backend and client | Backend checkpoint accepted for frontend work. Frontend implemented and checked locally. Owner review, I01 and D01 remain pending. |

**Planning readiness** B01 is owner-confirmed. The frontend phase extended the existing React package after B17. The final README remains part of D01.

## 7. Backend Development Roadmap

Every endpoint milestone includes working authorization, validation, error behavior, and synchronized OpenAPI coverage. Execute the tasks top to bottom, including B07 before B06 and the two demo seed stages in the phases shown.

### Backend phase 1 — Foundation

#### B01 — Backend Scaffold Setup

**Status** Verified — Owner Confirmed

**Objective** Start a strict, locally runnable backend with consistent errors.

**Dependencies** Planning readiness

**Scope and constraints**

- Extend the existing Express and strict TypeScript scaffold. Review dependencies, lockfile, scripts, and configuration before installing packages. Preserve backend TypeScript 5.9.3 for compatibility.
- Configure environment variables, Helmet, Zod, ESLint, and Prettier.
- Implement centralized error handling.
- Configure Swagger/OpenAPI.
- Implement `GET /api/health`.
- Configure development and production build scripts.
- Establish the approved directory structure.
- Do not create unnecessary placeholder modules.

**Deliverables** Express foundation, health endpoint, scripts, and Swagger setup.

**Acceptance criteria**

- [x] Health succeeds and the documentation loads. Invalid configuration and request errors are handled consistently.

**Local verification** Start the backend on port 3001. Call GET /api/health and inspect Swagger. Run the configured typecheck, lint, and build.

**Suggested commit** `chore(server): initialize Express backend`

#### B02 — Prisma Setup and Database Schema

**Status** Verified — Owner Confirmed

**Objective** Represent the approved database without changing its design.

**Dependencies** B01

**Scope and constraints**

- Configure Prisma with SQLite.
- Implement the eight approved database models, three enums, relations, unique constraints, and indexes.
- Preserve all approved database fields.
- Use integer auto-incrementing IDs.
- Generate and validate Prisma Client.
- Keep schema implementation separate from initial migration execution.

**Deliverables** Prisma schema and generated client.

**Acceptance criteria**

- [x] Database schema matches the approved ERD with 8 models, 75 persisted scalar fields, 3 enums, 8 foreign-key relations, 10 unique constraints, and 11 additional indexes.
- [x] Verified Prisma CLI, Prisma Client, and Prisma SQLite Adapter at 7.10.1, better-sqlite3 at 12.11.1, TypeScript at 5.9.3, Node.js at 26.5.0, and npm at 11.17.0.
- [x] Prisma schema validation and Prisma Client generation passed.
- [x] The native SQLite in-memory test returned `{ ok: 1 }`.
- [x] TypeScript typecheck, ESLint, Prettier format check, production build, and compiled server startup passed.
- [x] The health endpoint returned HTTP 200 and `{"status":"ok"}`. Swagger UI and endpoint execution passed.
- [x] Verification finished without creating a persistent SQLite database or executing migrations or seeds.

**Local verification** Validate the schema and generate the client with the selected Prisma CLI. Compare model, field, relation, and index counts to the ERD.

**Suggested commit** `feat(db): define Prisma schema`

#### B03 — Database Migration and Constraints

**Status** Implemented — backend phase accepted by owner

**Objective** Enforce data integrity in SQLite.

**Dependencies** B02

**Scope and constraints**

- Generate and review the initial migration.
- Implement approved database-level CHECK constraints.
- Implement case-insensitive category name uniqueness.
- Verify foreign keys, indexes, and referential actions.
- Configure and verify SQLite WAL and busy timeout behavior where supported by the selected Prisma adapter.
- Verify valid and invalid database operations.
- Document custom migration constraints and future migration considerations.

**Deliverables** Reviewed initial migration and verified adapter configuration.

**Acceptance criteria**

- [ ] Valid writes succeed and invalid writes fail at the intended constraints. SQLite behavior and migration notes are recorded.

**Local verification** Apply the migration to a disposable database. Attempt valid and invalid inserts, duplicate category names with case changes, and prohibited deletes. Inspect foreign keys, indexes, WAL, and busy timeout.

**Suggested commit** `feat(db): add initial SQLite migration`

#### B04.1 — Essential Seed

**Status** Implemented — backend phase accepted by owner

**Objective** Make a blank local database usable.

**Dependencies** B03

**Scope and constraints**

- Create the initial administrator using environment variables.
- Hash passwords with bcrypt using 10 salt rounds.
- Seed Watches, Necklaces, Belts, and Prayer Beads.
- Make seeding idempotent.
- Never overwrite existing administrator changes or promote an existing customer account.
- Provide the approved essential seed command.

**Deliverables** Essential seed command and its configuration.

**Acceptance criteria**

- [ ] Reruns preserve records and edits. An existing customer is never promoted.

**Local verification** Run the seed twice. Verify the administrator hash and four categories. Exercise an existing customer email collision and rerun after an administrator edit.

**Suggested commit** `feat(db): seed administrator and essential categories`

### Backend phase 2 — Authentication and Authorization

#### B05 — Authentication and Authorization

**Status** Implemented — backend phase accepted by owner

**Objective** Authenticate customers and administrators with same-origin cookies.

**Dependencies** B01, B04.1

**Scope and constraints**

**Implement**

- Customer registration with automatic login.
- Customer login.
- Separate administrator login at `POST /api/auth/admin/login`.
- Current authenticated user endpoint.
- Logout.
- Authentication middleware.
- Role authorization middleware.

**Security requirements**

- JWT access tokens with a 24-hour lifetime.
- HS256 signing with a strong environment-provided secret.
- No refresh tokens or session database.
- HttpOnly cookie named `cyva_access_token`.
- SameSite Strict.
- Secure flag when HTTPS is used.
- Cookie path `/api`.
- Host-only cookie.
- Do not return JWTs to frontend JavaScript.
- Verify the user's current database role during authentication.
- Validate Origin or Referer for state-changing requests.
- Limit customer login to 10 failed attempts per 15 minutes, administrator login to 5 failed attempts per 15 minutes, and registration to 5 requests per hour.
- Normalize email addresses.
- Validate passwords, including bcrypt's 72-byte input limit.
- Public registration must always create CUSTOMER accounts.
- Use Swagger cookie authentication documentation.

**Deliverables** Authentication endpoints, middleware, cookie documentation, and integration cases.

**Acceptance criteria**

- [ ] Registration logs in a CUSTOMER, admin login enforces ADMIN, credentials never reach JavaScript, and unauthorized writes fail.

**Local verification** Register, log in as each role, retrieve current user, log out and test expiry. Exercise role changes, rate limits, bad origins, and multibyte passwords over 72 bytes.

**Suggested commit** `feat(auth): add cookie authentication and role checks`

### Backend phase 3 — Catalog and Inventory

#### B07 — Image Storage and Processing

**Status** Implemented — backend phase accepted by owner

**Objective** Prepare safe, reusable image processing for management routes.

**Dependencies** B01, B03, B05

**Scope and constraints**

Execute this task before category and product management.

- Implement local image storage using Multer and Sharp.
- Accept JPEG, PNG, and WebP.
- Validate actual image content.
- Reject corrupted, animated, unsupported, and excessively large images.
- Maximum input file size: 5 MB per image.
- Maximum decoded image size: 25 megapixels.
- Convert images to WebP at quality 85.
- Product images: maximum dimensions 1600 × 1600.
- Category images: maximum dimensions 1920 × 1080.
- Preserve aspect ratio without enlargement.
- Strip unnecessary metadata.
- Generate unique server-controlled filenames.
- Store relative storage keys only.
- Implement safe image replacement and cleanup.
- Preserve images referenced by historical orders.
- Provide a manual orphan-image cleanup command with dry-run behavior.
- Do not introduce a standalone public upload endpoint.

**Deliverables** Local image service and manual orphan cleanup procedure.

**Acceptance criteria**

- [ ] Accepted files meet output constraints. Rejected files and failed updates leave no untracked files after cleanup. Historical files remain available.

**Local verification** Upload valid and invalid fixture files through the owner flow or service tests. Verify WebP output, limits, replacement rollback, and dry-run exclusions for referenced images.

**Suggested commit** `feat(images): process uploads and protect referenced files`

#### B06 — Categories Management

**Status** Implemented — backend phase accepted by owner

**Objective** Manage the categories that drive navigation.

**Dependencies** B03, B05, B07

**Scope and constraints**

- Implement public category listing.
- Implement administrator category CRUD.
- Support optional category images.
- Generate unique, stable slugs.
- Preserve slugs when category names change.
- Enforce case-insensitive unique category names.
- Return derived product counts.
- Prevent category deletion when any product references it.
- Support dynamic categories throughout the storefront.

**Deliverables** Public and administrator category endpoints.

**Acceptance criteria**

- [ ] Duplicate names fail, counts are derived, and referenced categories cannot be deleted.

**Local verification** Create and rename a category, check the slug remains stable, compare derived counts, and attempt deletion with active and inactive product references.

**Suggested commit** `feat(catalog): add category management`

#### B08 — Products Management

**Status** Implemented — backend phase accepted by owner

**Objective** Manage products and protect inventory changes from stale writes.

**Dependencies** B05, B06, B07

**Scope and constraints**

- Implement administrator product CRUD.
- Support product specifications, pricing, discounts, inventory, visibility, featured status, and images.
- Support one to five product images.
- Implement immutable unique SKUs.
- Accept optional manual SKUs at creation, trim and uppercase them, and reject the reserved `CYVA-PRD-` prefix after normalization. Generate automatic SKUs from the database-assigned product ID, such as `CYVA-PRD-000024`. Use a unique temporary placeholder inside the creation transaction when necessary and persist the final SKU before commit. Use the assigned ID without `MAX(id) + 1` or a separate sequence table.
- Calculate effective prices and discount percentages.
- Validate integer monetary values and stock quantities.
- Implement absolute stock updates.
- Use Product.version for optimistic concurrency control.
- Require expectedVersion for mutations of existing products, including stock, full edits, images, and permitted deletion. New products start at version 0. A stale version returns HTTP 409 Conflict. Increment the version on each successful update.
- Support image ordering and safe image replacement.
- Prevent hard deletion when cart or order references exist.
- Support administrator search, filtering, sorting, and pagination.
- Preserve inactive products in existing carts and historical orders.

**Deliverables** Administrator product and image operations.

**Acceptance criteria**

- [ ] SKUs are unique and stable, version checks return HTTP 409 for stale writes, and reference restrictions preserve existing data.

**Local verification** Create products with and without custom SKUs. Try stale inventory, full edit, and image requests. Try deleting a product with a cart or order reference.

**Suggested commit** `feat(catalog): add versioned product management`

#### B04.2A — Demo Catalog and Customers Seed

**Status** Implemented — backend phase accepted by owner

**Objective** Prepare optional local catalog and customer fixtures.

**Dependencies** B04.1, B07, B08

**Scope and constraints**

Execute after B08.

**Create**

- 24 demo products.
- 8 fictional customer accounts.

**Product distribution**

- 8 watches.
- 6 necklaces.
- 5 belts.
- 5 prayer beads.

**Include**

- 22 active products.
- 2 inactive products.
- 6 featured products.
- 8 discounted products.
- 3 active out-of-stock products.
- 4 active low-stock products.

These states may overlap.

Use local image assets with appropriate usage rights and the shared image processing service.

Use an environment variable for demo customer passwords.

Make the seed optional and idempotent without overwriting existing records.

**Deliverables** First part of the demo seed with licensed assets.

**Acceptance criteria**

- [ ] The 24 products and eight fictional customers match the approved distribution. Reruns preserve existing records.

**Local verification** Run the catalog/customer seed twice against an isolated database. Inspect category counts, stock scenarios, images, and existing admin edits.

**Suggested commit** `feat(db): seed demo catalog and customers`

#### B09 — Public Catalog

**Status** Implemented — backend phase accepted by owner

**Objective** Serve the public storefront catalog.

**Dependencies** B06, B08, B04.2A

**Scope and constraints**

**Implement**

- `GET /api/products`
- `GET /api/products/:id`
- `GET /api/products/:id/related`

**Support**

- Public access without authentication.
- Active products only.
- Partial case-insensitive search by name, description, and brand.
- Category, gender, effective price, availability, and featured filters.
- Newest, ascending price, and descending price sorting.
- Stable secondary ordering.
- Server-side pagination with default 12 and maximum 24 products.
- Separate product summary and detail response shapes.
- First two images in product listings.
- All images in product details.
- Up to four related products from the same category, prioritizing available stock.

Use parameterized SQL where necessary for effective price filtering and sorting.

Reuse the listing endpoint for featured products, new arrivals, and live search.

**Deliverables** Public list, detail, and related product API operations.

**Acceptance criteria**

- [ ] Results are active-only, stable across pages, and correctly filtered and sorted by effective price.

**Local verification** Use the demo catalog to exercise each filter, both price sorts, paging ties and caps, inactive products, and response image counts.

**Suggested commit** `feat(catalog): add public product queries`

### Backend phase 4 — Shopping and Orders

#### B10 — Shopping Cart

**Status** Implemented — backend phase accepted by owner

**Objective** Persist customer purchase intent and reviewed prices.

**Dependencies** B05, B08, B09

**Scope and constraints**

Implement persistent customer-only cart management.

- Lazy cart creation.
- Add products and increment existing quantities.
- Update absolute quantities.
- Remove individual items.
- Clear the cart.
- Maximum quantity of 100 per product, subject to stock availability.
- Do not reserve or decrement stock when adding items.
- Calculate totals using current database prices.
- Detect price and discount changes using last-seen prices.
- Implement `POST /api/cart/acknowledge-prices`.
- Verify acknowledged prices against current database prices.
- Preserve unavailable cart items.
- Return explicit item availability states.
- Block checkout for invalid or empty carts.
- Return the complete updated cart after mutations.
- Use transactions and atomic operations.
- Do not introduce Cart.version.
- Enforce ownership, CUSTOMER role, and CSRF protection.

**Deliverables** Cart operations and explicit price acknowledgement.

**Acceptance criteria**

- [ ] Reads create no cart, writes return the updated cart, totals use current prices, and invalid items stay visible.

**Local verification** Read a fresh cart, add twice, update, remove, clear, and race first-add requests. Change a product price and acknowledge current versus stale values.

**Suggested commit** `feat(cart): add persistent cart and price acknowledgement`

#### B11 — Checkout and Idempotency

**Status** Implemented — backend phase accepted by owner

**Objective** Place a simulated order exactly once and protect inventory.

**Dependencies** B05, B08, B10

**Scope and constraints**

Implement `POST /api/orders/checkout`.

**Requirements**

- Simulated payment only.
- Require an Idempotency-Key header.
- Use a client-generated UUID as the checkout key. The UUID is a request identifier. Entity IDs remain integers.
- Validate the complete reviewed cart payload.
- Generate a SHA-256 fingerprint from canonicalized product IDs, quantities, and reviewed prices.
- Reject duplicate product IDs in the request.
- Look up an existing Order by customer and checkout key before checking whether the cart is empty. Use Order.checkoutKey and Order.checkoutFingerprint for idempotency.
- Return the existing order for an identical repeated request.
- Reject the same key with a different fingerprint.
- Validate current cart contents, prices, product visibility, and stock.
- Reject price changes without database writes. Return current prices and totals for explicit review and a fresh Pay Now action with a new key.
- Calculate authoritative order totals.
- Validate integer limits before persistence.
- Atomically decrement stock and increment Product.version.
- Create the order and immutable order item snapshots.
- Clear cart items, retain the Cart row, and update its timestamp.
- Execute all sensitive database changes within one transaction.
- Roll back all changes on failure.
- Prevent overselling and duplicate orders.
- Retry only recognized transient database contention with bounded backoff and up to three total attempts. Business conflicts require customer action.
- Support safe same-key recovery after an uncertain network response.

Use a dedicated checkout service.

Document frontend recovery requirements using sessionStorage for the pending checkout key, reviewed payload, and associated customer ID.

Never store authentication tokens in sessionStorage.

**Deliverables** Transactional checkout service and client recovery notes.

**Acceptance criteria**

- [ ] Valid checkout commits once. Rejected checkout leaves the database unchanged. Identical retries recover the original order.

**Local verification** Run successful, repriced, duplicate-ID, mismatched-key, lost-response, and competing-stock scenarios. Inspect orders, snapshots, versions, stock, and cart after each.

**Suggested commit** `feat(checkout): add transactional idempotent checkout`

#### B12 — Customer Orders

**Status** Implemented — backend phase accepted by owner

**Objective** Expose a customer’s historical order information.

**Dependencies** B05, B11

**Scope and constraints**

**Implement**

- `GET /api/orders`
- `GET /api/orders/:id`

**Requirements**

- CUSTOMER-only read access.
- Enforce order ownership.
- Return 404 for missing or unowned orders.
- Filter by order status.
- Sort newest first with stable secondary ordering.
- Default pagination of 10, maximum 20.
- Separate order summary and detail responses.
- Generate display order numbers such as `CYVA-00024` from integer IDs.
- Read historical product data from OrderItem snapshots.
- Reuse order details for the confirmation page.
- Exclude internal checkout keys and fingerprints.
- Do not allow customers to modify order status.

**Deliverables** Owner-scoped order list and detail endpoints.

**Acceptance criteria**

- [ ] Foreign and missing orders return 404. Dates, amounts, display numbers, and snapshots remain correct without internal checkout fields.

**Local verification** Request two customers’ orders, including a missing or foreign order, then change a product and compare the historical response.

**Suggested commit** `feat(orders): expose customer order history`

#### B13 — Admin Orders Management

**Status** Implemented — backend phase accepted by owner

**Objective** Let administrators safely complete or cancel orders.

**Dependencies** B05, B11, B12

**Scope and constraints**

**Implement**

- `GET /api/admin/orders`
- `GET /api/admin/orders/:id`
- `PATCH /api/admin/orders/:id/status`

**Requirements**

- Administrator-only access.
- Search by order number or customer name.
- Filter by status and customer ID.
- Support sorting and pagination.
- Allow CONFIRMED to transition to COMPLETED or CANCELLED only.
- Treat COMPLETED and CANCELLED as terminal states.
- Restore stock exactly once when cancelling an order.
- Increment Product.version when restoring stock.
- Restore stock even for inactive products without reactivating them.
- Use atomic conditional status updates and transactions.
- Prevent competing completion and cancellation operations from both succeeding.
- Do not delete or edit historical orders.
- Do not implement real refunds.

Use a dedicated orders service for status transition business logic.

**Deliverables** Administrator order endpoints and order transition service.

**Acceptance criteria**

- [ ] Exactly one transition wins, stock and version update once for cancellation, and inactive products stay inactive.

**Local verification** Try simultaneous completion and cancellation, repeat a cancellation, and cancel an order referencing an inactive product.

**Suggested commit** `feat(orders): add administrator order transitions`

#### B04.2B — Demo Orders Seed

**Status** Implemented — backend phase accepted by owner

**Objective** Finish the repeatable demo dataset with historical orders.

**Dependencies** B04.2A, B11, B13

**Scope and constraints**

Execute after B13.

Create 30 historical demo orders:

- 18 COMPLETED.
- 8 CONFIRMED.
- 4 CANCELLED.

Distribute orders across the previous 90 days.

**Ensure**

- Valid historical timestamps.
- Correct order item snapshots.
- Correct integer totals.
- Consistent final inventory.
- Stable demo checkout keys.
- Idempotent execution.
- Existing orders and administrator changes are preserved.

Distinguish historical seed fixtures from real checkout integration tests.

The final `npm run db:seed:demo` command must support the complete demo dataset.

**Deliverables** Complete opt-in demo seed command.

**Acceptance criteria**

- [ ] The 30 orders match the planned distribution and repeated execution leaves existing records and stock intact.

**Local verification** Run the full demo command twice and inspect counts by status, timestamps, snapshots, totals, inventory, and preserved records.

**Suggested commit** `feat(db): seed historical demo orders`

### Backend phase 5 — Administration and AI

#### B14 — Admin Customers Management

**Status** Implemented — backend phase accepted by owner

**Objective** Give administrators a read-only customer directory.

**Dependencies** B05, B13, B04.2B

**Scope and constraints**

**Implement**

- `GET /api/admin/customers`
- `GET /api/admin/customers/:id`

**Support**

- Read-only customer listing and details.
- Search by name and email.
- Sorting and pagination.
- Total order count.
- Total purchases excluding cancelled orders.
- Purchasing customer statistics.
- Latest five orders per customer.

Do not implement account editing, deletion, suspension, role changes, or password resets.

**Deliverables** Administrator customer list and detail endpoints.

**Acceptance criteria**

- [ ] Spending excludes cancelled orders and the directory supports read access only.

**Local verification** Compare customer results with seeded orders. Verify sorting, search, totals, and five recent orders.

**Suggested commit** `feat(admin): add customer directory and statistics`

#### B15 — Dashboard and Analytics

**Status** Implemented — backend phase accepted by owner

**Objective** Expose operational statistics for the admin dashboard.

**Dependencies** B08, B13, B14

**Scope and constraints**

Implement `GET /api/admin/dashboard`.

**Return**

- Total simulated revenue excluding cancelled orders.
- Total orders.
- Total products and active product count.
- Total customers.
- Sales overview for 7, 30, and 90 days.
- Order status distribution.
- Active low-stock and out-of-stock product alerts.
- Latest five orders.

Use daily chart buckets for 7 and 30 days and weekly buckets for 90 days.

Include empty time buckets with zero values.

Calculate analytics directly from database records.

Do not introduce analytics tables, application caches, scheduled jobs, or background workers.

**Deliverables** Dashboard endpoint and date-bucket calculations.

**Acceptance criteria**

- [ ] Totals agree with records, empty buckets are zero-filled, and stock alerts only include active products.

**Local verification** Compare all date ranges against the seeded data and include a range with no activity.

**Suggested commit** `feat(admin): add dashboard analytics`

#### B16 — AI Assistant

**Status** Implemented — automated and live provider checks passed

**Objective** Recommend real products while keeping the store usable during provider failures.

**Dependencies** B05, B09

**Scope and constraints**

Implement CYVA Style Concierge through `POST /api/assistant/chat`.

**Requirements**

- Official Google Gen AI SDK integration with `gemini-3.1-flash-lite` as the default.
- Environment-provided API key and model configuration.
- CUSTOMER-only access.
- Arabic and English responses.
- Maximum message length of 1000 characters.
- Maximum conversation context of 12 recent messages.
- Five incoming requests per minute per customer. Globally, allow 12 actual Gemini calls per rolling minute and 450 per Pacific calendar day, including one possible correction.
- Maximum one concurrent request per user.
- Overall timeout of 30 seconds.
- Maximum four recommended products.
- Validate Gemini structured JSON with Zod. Support conversations without recommendations and interpret budget changes across turns. Let explicit structured inputs take precedence and clarify ambiguous budgets.
- Recommend real, active, in-stock products only.
- Recheck product IDs, stock, and current effective prices after model output. Validate the entire combination against requested categories and quantities and calculate totals on the backend.
- Distinguish alternative recommendations from combined-product recommendations.
- Enforce combined budgets unless the customer explicitly specifies a per-item budget.
- Do not allow the AI to modify the database, cart, or orders.
- Do not send authentication tokens, passwords, or account information to the AI provider.
- Do not persist conversations.
- Handle provider failures gracefully.
- Keep the store operational when the AI provider is unavailable.

Use a dedicated assistant service without RAG or additional AI frameworks.

**Deliverables** Gemini assistant service, validation, and provider test fixtures.

**Acceptance criteria**

- [x] Only validated available products appear. Private account data is excluded and provider failure leaves shopping functional.
- [x] Live Gemini requests through CYVA passed with disposable catalog data, including Arabic budget follow-ups and occasion-based recommendations.

**Local verification** Exercise Arabic and English, budget modes, out-of-stock recommendations, limits, timeouts, and provider failure.

**Suggested commit** `feat(assistant): add validated style concierge`

### Backend phase 6 — Backend Verification

#### B17 — Backend Verification

**Status** Completed for the backend checkpoint — final project acceptance pending I01

**Objective** Verify the backend before F01 starts.

**Dependencies** B01–B16, including B04.1, B04.2A and B04.2B

**Scope and constraints**

Use Vitest and Supertest with an isolated SQLite test database.

**Verify**

- Authentication and authorization.
- CSRF protection.
- Database constraints.
- Category and product CRUD.
- Image processing and cleanup.
- Public catalog search and filtering.
- Cart persistence and concurrent mutations.
- Checkout transaction integrity.
- Idempotency and lost-response recovery.
- Concurrent checkout and overselling prevention.
- Order ownership.
- Cancellation and exactly-once stock restoration.
- Customer statistics.
- Dashboard calculations.
- AI recommendation validation.
- AI provider failure handling.
- Swagger documentation completeness.
- TypeScript strict-mode compliance.
- ESLint and production build.

Use isolated provider fixtures for automated AI tests. The backend checkpoint passed automated checks, live Gemini smoke tests, and an [architecture compliance review](BACKEND_ARCHITECTURE.md). The owner approved proceeding to F01 without another manual Swagger round. Final backend acceptance follows integrated frontend and end-to-end testing.

Run verification continuously throughout the authorized backend phase. Track executed results and owner confirmation separately.

Do not begin frontend implementation until backend verification has passed.

**Deliverables** Owner-reviewed verification results and synchronized Swagger/OpenAPI.

**Acceptance criteria**

- [x] The required backend checkpoint checks passed, and the owner authorized proceeding to F01.

**Local verification** Run the configured Vitest/Supertest suite against isolated SQLite, strict typecheck, lint, and build. Reconcile Swagger with implemented behavior.

**Suggested commit** `test(server): verify backend release gate`

## 8. Frontend Development Roadmap

F01 followed the accepted B17 checkpoint. Use Arabic and RTL throughout the client, Western digits, and Arabic formatting for new SYP. Keep the original CYVA branding and use licensed, local Noto Naskh Arabic and IBM Plex Sans Arabic fonts. Every route consumes the actual backend through native Fetch and the Vite proxy. Use loading, empty, error, and success states and apply keyboard, focus, labeling, reduced-motion, and responsive rules. F05 and F08 establish their UI in sequence. F09 and F10 complete the cart-dependent connections.

### Frontend phase 1 — Frontend foundation

#### F01 — React, Vite, and TypeScript Scaffold Setup

**Status** Implemented — awaiting owner verification

**Objective** Start the storefront development package.

**Dependencies** Completed B17 backend checkpoint.

**Scope and constraints**

Extend the existing client scaffold using the [approved frontend architecture](FRONTEND_ARCHITECTURE.md). Review its dependencies, lockfile, scripts and configuration before installing packages. Explicitly enable strict TypeScript for the app and tooling, configure Prettier and standalone verification scripts, and proxy `/api` and `/uploads` through Vite. Replace the Vite starter shell and boilerplate with the CYVA shell. Use relative API and image URLs and check real health and image responses over the frontend origin. Install approved dependencies when their roadmap tasks require them.

Design references. [§3 Frontend Technology Stack](DESIGN.md#3-frontend-technology-stack) · [§14 Project Structure and Coding Conventions](DESIGN.md#14-project-structure-and-coding-conventions).

**Deliverables** Verified client setup and both proxy paths.

**Acceptance criteria**

- [x] On a narrow and wide viewport, verify the shell renders without overflow, has a readable document title and keyboard focus, and both proxy paths reach the backend. Run type checking, lint, the formatting check, and the production build.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `chore(client): initialize React frontend`

#### F02 — Design System and Shared Components

**Status** Implemented — awaiting owner verification

**Objective** Share the approved visual language and predictable UI states.

**Dependencies** F01 for sequence. Backend: B17.

**Scope and constraints**

Build CSS tokens, local typography, buttons, cards, forms, overlays, feedback, and status primitives. Use Motion, Lucide, and toast conventions from the design.

Design references. [§2 Brand Identity and Design System](DESIGN.md#2-brand-identity-and-design-system) · [§9 Shared Components](DESIGN.md#9-shared-components) · [§10 Responsive Design](DESIGN.md#10-responsive-design) · [§11 Animation Guidelines](DESIGN.md#11-animation-guidelines) · [§12 Accessibility and Performance](DESIGN.md#12-accessibility-and-performance).

**Deliverables** Reusable tokens and components with loading, empty, error, and success treatments.

**Acceptance criteria**

- [x] Check approved colors, radius and typography at mobile and desktop widths, visible focus, keyboard dismissal, contrast, and reduced motion.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(ui): add CYVA design system`

#### F03 — Routing and Layouts

**Status** Implemented — awaiting owner verification

**Objective** Organize navigation through the approved layouts.

**Dependencies** F02 for sequence. Backend: B05, B17.

**Scope and constraints**

Wire storefront, auth, and admin shells and approved routes, including the fallback screen. Integrate route guards with F04 and preserve safe return destinations.

Design references. [§4 Pages and Routing](DESIGN.md#4-pages-and-routing) · [§5 Global Navigation and Layout](DESIGN.md#5-global-navigation-and-layout) · [§6.8 Not Found Page](DESIGN.md#68-not-found-page).

**Deliverables** React Router route tree, layout components, and not-found page.

**Acceptance criteria**

- [x] Direct navigation and refresh preserve valid routes. Verify keyboard navigation, focus after route changes, narrow-screen layout, and no protected-content flash once F04 is connected.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(client): add route layouts and navigation`

### Frontend phase 2 — Authentication and global layout

#### F04 — Authentication and AuthContext

**Status** Implemented — awaiting owner verification

**Objective** Connect customer identity and safe redirects to cookie authentication.

**Dependencies** F03 for sequence. Backend: B05.

**Scope and constraints**

Wire /login and /register, current-user bootstrap, and logout. Use the real auth API and return errors inline. Keep auth tokens out of JavaScript storage.

Design references. [§4 Pages and Routing](DESIGN.md#4-pages-and-routing) · [§6.4 Authentication Pages](DESIGN.md#64-authentication-pages) · [§13 State Management](DESIGN.md#13-state-management).

**Deliverables** AuthContext, registration and login forms, and access guard integration.

**Acceptance criteria**

- [x] Register, reload while signed in, log out, and exercise invalid inputs, expiry, and safe return destinations. Verify form labels, error announcements, focus, mobile stacking, and pending buttons.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(auth): connect storefront authentication`

#### F05 — Navbar, Footer, and Search

**Status** Implemented — awaiting owner verification

**Objective** Provide role-aware navigation and live catalog discovery.

**Dependencies** F04 for sequence. Backend: B05, B06, B09.

**Scope and constraints**

Connect dynamic category links, account menu, and debounced search to the public backend. Show cart badge through CartContext once F09 lands. Hide buying controls for administrators.

Design references. [§5 Global Navigation and Layout](DESIGN.md#5-global-navigation-and-layout).

**Deliverables** Navbar, footer, menus, and search overlay with spinner, no-results, failure, and results states.

**Acceptance criteria**

- [x] Keyboard users can open, dismiss, and navigate search. Verify mobile menu, real search results, role-specific links, and later badge integration.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(storefront): add navigation and live search`

### Frontend phase 3 — Storefront

#### F06 — Home Page

**Status** Implemented — awaiting owner verification

**Objective** Present the approved CYVA storefront landing page.

**Dependencies** F05 for sequence. Backend: B06, B09.

**Scope and constraints**

Build / with hero, collection navigation, featured items, new arrivals, and the approved concierge promotion. Fetch real categories and products.

Design references. [§6.1 Home Page](DESIGN.md#61-home-page).

**Deliverables** Responsive home route and loading, empty, failure, and populated sections.

**Acceptance criteria**

- [x] Verify the home content matches seeded catalog state. Check narrow and wide layout, image text alternatives, keyboard links, and reduced motion.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(storefront): build home page`

#### F07 — Shop Page

**Status** Implemented — awaiting owner verification

**Objective** Help customers browse and refine real catalog results.

**Dependencies** F06 for sequence. Backend: B06, B09.

**Scope and constraints**

Build /shop with search, filters, sorting, pagination, product cards, and URL state. Use the backend’s effective prices and availability.

Design references. [§6.2 Shop Page](DESIGN.md#62-shop-page).

**Deliverables** Shop route, responsive filter controls, and catalog feedback states.

**Acceptance criteria**

- [x] Change and reload filters, verify back navigation and seeded result counts, and exercise keyboard controls, mobile filters, empty and error states.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(storefront): add shop browsing`

#### F08 — Product Details

**Status** Implemented — awaiting owner verification

**Objective** Show real specifications, images, related items, and eligible purchasing controls.

**Dependencies** F07 for sequence. Backend: B09, B10.

**Scope and constraints**

Build /products/:id, image gallery and zoom, product information, and related products. Connect purchasing controls with F09 and routing to checkout with F10. Hide purchase actions for administrators.

Design references. [§6.3 Product Details Page](DESIGN.md#63-product-details-page).

**Deliverables** Product details with unavailable, loading, error, and populated states.

**Acceptance criteria**

- [x] Verify details and related products from the backend, keyboard gallery operation, mobile layout, inactive-product fallback, and cart actions after F09/F10.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(storefront): add product details`

### Frontend phase 4 — Shopping experience

#### F09 — Shopping Cart and CartContext

**Status** Implemented — awaiting owner verification

**Objective** Provide consistent customer cart state across the drawer and page.

**Dependencies** F08 for sequence. Backend: B05, B10.

**Scope and constraints**

Wire /cart and CartContext to the real cart API. Show invalid items and price notices, allow appropriate edits, and acknowledge changed prices explicitly. Connect existing badge and detail actions.

Design references. [§6.5 Cart Drawer and Cart Page](DESIGN.md#65-cart-drawer-and-cart-page) · [§13 State Management](DESIGN.md#13-state-management).

**Deliverables** CartContext, cart drawer, cart page, and operation feedback.

**Acceptance criteria**

- [x] Add, update, clear, and reload with a test customer. Verify stock issues remain visible, totals agree with the server, updates are keyboard-accessible, and layout fits small screens.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(cart): connect persistent cart`

#### F10 — Checkout and Order Confirmation

**Status** Implemented — awaiting owner verification

**Objective** Place a reviewed simulated order and support safe recovery.

**Dependencies** F09 for sequence. Backend: B10, B11, B12.

**Scope and constraints**

Wire /checkout and /orders/:id/confirmation to checkout and owner details. Persist pending key, reviewed payload, and customer ID in sessionStorage. Recover uncertainty with the same request and key. Require fresh review and a new key after price conflict.

Design references. [§6.6 Checkout Page](DESIGN.md#66-checkout-page) · [§16 User interaction flows](DESIGN.md#16-user-interaction-flows).

**Deliverables** Checkout and confirmation views with empty, processing, conflict, failure, recovery, and success states.

**Acceptance criteria**

- [x] Verify normal and uncertain checkout, exact-once stock changes, no token storage, user isolation, keyboard review and submission, and mobile layout. Another Pay Now action follows repricing.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(checkout): connect order placement and recovery`

#### F11 — Customer Orders

**Status** Implemented — awaiting owner verification

**Objective** Show an owner’s order history and snapshots.

**Dependencies** F10 for sequence. Backend: B12.

**Scope and constraints**

Wire /orders and /orders/:id to list and detail operations with status filters, paging, and empty/error handling.

Design references. [§6.7 Customer Orders](DESIGN.md#67-customer-orders).

**Deliverables** Responsive list and detail components using immutable snapshot data.

**Acceptance criteria**

- [x] Verify seeded history, private and missing orders, keyboard filters, responsive amounts and statuses, and historical image fallback.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(orders): build customer order views`

### Frontend phase 5 — Administration

#### F12 — Admin Layout and Login

**Status** Implemented — awaiting owner verification

**Objective** Provide the dedicated administrator entry and shell.

**Dependencies** F11 for sequence. Backend: B05.

**Scope and constraints**

Wire `/admin/login` to `POST /api/auth/admin/login`. Protect the dashboard and inventory shells using AuthContext, responsive sidebar, and logout.

Design references. [§7.1 Admin Layout](DESIGN.md#71-admin-layout) · [§7.2 Admin Login](DESIGN.md#72-admin-login).

**Deliverables** Admin login, guard, and admin layout with inline auth feedback.

**Acceptance criteria**

- [x] A customer cannot enter admin pages. An administrator can log in and log out with correct focus, labels, error announcements, and mobile navigation.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): connect administrator layout and login`

#### F13 — Admin Dashboard

**Status** Implemented — awaiting owner verification

**Objective** Show real store performance in the overview tab.

**Dependencies** F12 for sequence. Backend: B15.

**Scope and constraints**

Wire /admin/dashboard?tab=overview to dashboard totals, Recharts, stock alerts, and recent orders. Support all approved periods and feedback states.

Design references. [§7.3 Dashboard and Analytics](DESIGN.md#73-dashboard-and-analytics).

**Deliverables** Dashboard overview with responsive charts and accessible data descriptions.

**Acceptance criteria**

- [x] Compare displayed totals and zero buckets to API values. Verify keyboard period changes, text equivalents, and chart sizing on small screens.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): build dashboard overview`

#### F14 — Admin Orders

**Status** Implemented — awaiting owner verification

**Objective** Let administrators inspect orders and apply valid transitions.

**Dependencies** F13 for sequence. Backend: B13.

**Scope and constraints**

Wire /admin/dashboard?tab=orders to search, filters, pagination, details and status confirmation. Show pending, terminal, conflict, and success states.

Design references. [§7.4 Orders Management](DESIGN.md#74-orders-management).

**Deliverables** Order tab, detail view, and confirmed status actions.

**Acceptance criteria**

- [x] Complete and cancel separate orders using keyboard and touch. Confirm stale transitions show feedback, totals refresh, and table/card layouts remain readable.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): build order management tab`

#### F15 — Admin Customers

**Status** Implemented — awaiting owner verification

**Objective** Present customer information with read-only access.

**Dependencies** F14 for sequence. Backend: B14.

**Scope and constraints**

Wire /admin/dashboard?tab=customers to search, sorting, paging, details, and the approved order-history link.

Design references. [§7.5 Customers Management](DESIGN.md#75-customers-management).

**Deliverables** Customers tab with responsive list, details, and feedback states.

**Acceptance criteria**

- [x] Compare figures and recent orders with API responses. Verify empty search, keyboard navigation, mobile cards, and navigation to scoped orders.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): build customer directory`

#### F16 — Admin Products

**Status** Implemented — awaiting owner verification

**Objective** Connect inventory management and version conflicts to the backend.

**Dependencies** F15 for sequence. Backend: B06, B07, B08.

**Scope and constraints**

Wire /admin/inventory?tab=products to real editing, stock, price, visibility, images and deletion. Send expectedVersion on existing-product writes. Surface validation and stale conflicts.

Design references. [§7.6 Inventory and Products Management](DESIGN.md#76-inventory-and-products-management).

**Deliverables** Products tab with paginated results, forms, uploads, previews and operation feedback.

**Acceptance criteria**

- [x] Exercise SKU creation, processing, stale writes, and protected deletion. Verify keyboard forms and image reordering, focus restoration, and mobile layouts.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): build versioned inventory management`

#### F17 — Admin Categories

**Status** Implemented — awaiting owner verification

**Objective** Connect category editing and optional imagery.

**Dependencies** F16 for sequence. Backend: B06, B07.

**Scope and constraints**

Wire /admin/inventory?tab=categories to category CRUD, image selection, derived counts and deletion confirmation.

Design references. [§7.7 Categories Management](DESIGN.md#77-categories-management).

**Deliverables** Category tab with accessible forms and responsive cards.

**Acceptance criteria**

- [x] Verify slug stability, duplicate-name feedback, referenced deletion rejection, and allowed deletion. Check keyboard modal handling and mobile cards.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(admin): build category management`

### Frontend phase 6 — AI and verification

#### F18 — AI Assistant Widget

**Status** Implemented — awaiting owner verification

**Objective** Provide the authenticated CYVA Style Concierge.

**Dependencies** F17 for sequence. Backend: B16.

**Scope and constraints**

Mount the widget in the approved layout and call the real assistant API. Keep history local, render verified links, support automatic text direction, and show request progress and failure states.

Design references. [§8 AI Chat Widget — CYVA Style Concierge](DESIGN.md#8-ai-chat-widget--cyva-style-concierge).

**Deliverables** Accessible responsive chat widget and recommendation cards.

**Acceptance criteria**

- [x] Verify customer visibility, guest/admin exclusion, checkout behavior, bilingual responses, keyboard and mobile focus, and provider failure recovery.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `feat(assistant): connect style concierge widget`

#### F19 — Frontend Verification

**Status** Implemented — awaiting owner verification

**Objective** Confirm the complete client is ready for full-stack verification.

**Dependencies** F18 for sequence. Backend: B17.

**Scope and constraints**

Review all routes, state transitions, breakpoints, keyboard interactions, reduced motion, actual backend calls and no mock data.

Design references. [§4 Pages and Routing](DESIGN.md#4-pages-and-routing) · [§9 Shared Components](DESIGN.md#9-shared-components) · [§10 Responsive Design](DESIGN.md#10-responsive-design) · [§11 Animation Guidelines](DESIGN.md#11-animation-guidelines) · [§12 Accessibility and Performance](DESIGN.md#12-accessibility-and-performance).

**Deliverables** Recorded frontend verification and corrected regressions.

**Acceptance criteria**

- [x] Run configured typecheck, lint, and production build. Walk the real app on narrow and wide layouts and record passing route and state checks.

**Local verification** Start the verified server and Vite client, then exercise the acceptance checks in the browser with seeded local data and inspect real proxy requests. Record the result.

**Suggested commit** `test(client): verify frontend release gate`

## 9. Integration and Testing Plan

#### I01 — Full-stack verification

**Status** Pending

**Objective** Verify that the real client, API, database, and local image storage work together.

**Dependencies** B17 and F19.

**Scope and constraints** The owner uses a clean local environment, an isolated database, essential seed data, and the opt-in demo dataset as appropriate. Comprehensive end-to-end testing and final backend acceptance remain pending in this phase. B16 and B17 recorded successful live Gemini checks on disposable fixtures. Run configured production builds and record reproducible manual checks. Include the assistant in end-to-end scenarios and use controlled provider failures to verify recovery.

**Deliverables** A verification record with expected and observed outcomes, fix references, and sign-off.

**Local verification**

| Local procedure | Expected result |
|---|---|
| Use the verified milestone commands to set up a clean checkout. Configure environment values, apply migrations, run the essential seed and optional demo seed, and build each package. | Both packages build. The server starts on port 3001, the client reaches it through the proxy, and a repeat seed preserves existing data. |
| Register, log in and out, refresh a valid session, exercise expiry, and try wrong-role and wrong-origin requests. | Authentication and role controls behave correctly, expired sessions require login, and unauthorized reads and writes fail. |
| Manage categories and products, attempt stale edits and referenced deletions, and replace images used by historical orders. | Validation and HTTP 409 protections work. Optimized WebP assets load, protected files survive, and historical snapshots stay unchanged. |
| Browse the storefront, search, filter, sort, page and revisit the same URL. | Results and prices match the backend, controls retain state, and inactive products remain hidden from public browsing. |
| Add or update cart items, sign out and back in, then change product price, visibility or stock through admin. | The cart persists, notices explain invalid items or price changes, and the backend blocks invalid checkout while preserving cart data. |
| Pay once, resend the same key, simulate a lost response, and try a different payload with that key. Reprice a reviewed cart and verify the next submission. | An identical request returns the original order, mismatched reuse fails, and stock is deducted once. Repriced checkout requires explicit review and a fresh checkout key. |
| Open customer order history and confirmation. Cancel an order and repeat or race the status change. Compare dashboard and spending figures. | Ownership holds, snapshots display, stock is restored once, and cancelled orders are excluded from revenue and spending. |
| Use the assistant in Arabic and English and trigger timeout or provider failure. | Recommendations match active inventory and budgets. Clear failure feedback appears and the rest of the store remains usable. |
| Walk customer and administrator routes on mobile, tablet, and desktop using keyboard and pointer. Exercise loading, empty, error, and success paths. | Focus and labels work, layouts fit, and feedback states remain readable and actionable. |

**Acceptance criteria**

- [ ] Every required scenario passes or is resolved and rechecked. The owner records the implementation and clean-build results.

**Suggested commit** `test(app): verify integrated CYVA workflows`

## 10. Final Documentation and Delivery

#### D01 — Delivery documentation and university preparation

**Status** Pending

**Objective** Hand over a runnable project and a clear guide for explaining it.

**Dependencies** I01.

**Scope and constraints** Complete deferred Task 06 here. Prepare the final README from the verified implementation, covering prerequisites, environment variable descriptions, installation, migrations, essential and demo seeding, demo accounts, development and build commands, and Swagger access. Explain the client/server architecture, database relationships, cookie authentication and role checks, checkout transaction and idempotency, and Gemini integration. Document known limitations and approved future improvements. Prepare a student-friendly study and presentation guide covering setup, key tradeoffs, and a customer/admin demonstration.

**Deliverables** Final README, current Swagger/OpenAPI, and study and presentation material.

**Acceptance criteria**

- [ ] The owner can follow the documented commands from a clean checkout, open Swagger, demonstrate the approved flows, and explain the architecture and key data rules.

**Local verification** Rehearse setup and the demonstration with the delivery documentation. Compare environment variable names and command examples with the implemented configuration and package scripts.

**Suggested commit** `docs: finalize setup and university presentation guide`

## 11. Seven-Day Schedule

| Day | Focus |
|---|---|
| Day 1 | Planning, documentation, and preparation |
| Days 2–3 | Backend development and verification |
| Days 4–5 | Frontend development and verification |
| Day 6 | Full-stack integration and testing |
| Day 7 | Final documentation and delivery |

This is an ambitious estimate. Preserve the verification gate and prioritize correctness and essential MVP work if the schedule slips. Any removal of approved functionality requires project-owner approval.

## 12. Git Workflow and Checkpoints

The project owner handles Git. Its checkpoints are available to the owner after review. Record implementation and automated verification as they occur, and reserve owner-confirmed status for explicit confirmation. Keep environment secrets, runtime uploads, and local SQLite artifacts out of version control.

## 13. Definition of Done

- [ ] The task’s deliverables and acceptance criteria are satisfied with recorded local results.
- [ ] Code follows strict TypeScript, documented ownership and role rules, and the approved architecture.
- [ ] Applicable errors and user-facing states are covered. Backend endpoint changes agree with Swagger/OpenAPI.
- [ ] Relevant type checks, lint, builds, and tests pass for the milestone.
- [ ] The owner reviews the diff and records the Git checkpoint. B17 and I01 also require owner sign-off.

## 14. Implementation Progress Tracker

B01 and B02 retain their owner-confirmed statuses. The backend implementation and structural refactor are complete for the frontend handoff. The owner authorized proceeding to F01 without another manual Swagger round.

- **Implementation completed** Gemini migration, optional and structured budgets, conversational budget updates, and occasion-based ranking with strict catalog validation.
- **Earlier owner verification** Local database migration, essential seeding, customer registration, customer and administrator login, and Swagger functionality.
- **Automated checkpoint verification** All 43 backend tests passed on disposable SQLite. Schema validation, disposable migration and constraint checks, TypeScript, ESLint, formatting, production build, compiled startup, health, Swagger, and Git diff checks passed.
- **Live provider verification** Three earlier English and Arabic occasion cases passed through CYVA. Two post-refactor cases passed through the compiled app using the configured Gemini provider and disposable catalog data. They covered a formal recommendation and an Arabic written budget update.
- **Final architecture review for the checkpoint** Confirmed route and controller separation, middleware and schema organization, no static import cycles in source modules, unchanged route registrations, and an identical serialized OpenAPI definition. [Backend architecture](BACKEND_ARCHITECTURE.md)
### Frontend checkpoint — 17 December 2026

**Implemented — awaiting owner verification.** F01–F18 cover the Arabic RTL client. F19 records local verification. Checked frontend criteria describe observed checks on the sampled configurations. They do not signify owner sign-off or completion of I01.

| Scope | Observed result |
|---|---|
| F01–F03 | Extended the client with strict app and tooling TypeScript, Prettier, both Vite proxies, three layouts, role guards and lazy admin pages. Edge loaded the Arabic title, local fonts, supplied branding and RTL layout. Checked keyboard focus, Escape, reduced motion and responsive controls. |
| F04–F06 | Exercised registration, invalid input, customer and administrator login, reload, logout, expiry, safe return without auto-purchasing, menu and live search. The demo home showed four categories and six featured products. The desktop auth image was absent from mobile requests. |
| F07–F09 | The disposable catalog had 22 public products, including eight watches. Checked filter URLs, pagination and Back, empty/error states, gallery, sold-out and inactive products, quantity changes, drawer, reload, emptying the cart and stock warnings. |
| F10 | A price change caused HTTP 409 without a new order. The updated summary required acknowledgement and a new payment action. Dropped a successful response after the server committed, reloaded and retried the same request. HTTP 200 returned the existing order with exactly one order and one unit deducted. Switching accounts before submission prevented the purchase. Stock conflicts preserved the cart. |
| F11–F12 | Checked confirmation, history, status filter, private and missing orders, snapshot image fallback, customer/admin separation, mobile admin navigation, and admin sign-out. |
| F13–F15 | Compared dashboard totals and revenue buckets against the API, changed chart periods, completed and cancelled separate orders, and checked a competing status change. Verified stale feedback, customer totals, recent orders, empty search and scoped order navigation. |
| F16–F17 | Exercised product creation with generated SKU, image previews, reordering and uploads, full edit, quick stock and discount, stale version rejection, protected and allowed deletion. A direct multipart proxy request accepted five images. Checked category creation, rename with stable slug, duplicate rejection, deletion guards, empty-category deletion and dialog focus. |
| F18 | Limited live Gemini requests through the widget produced an Arabic two-product combination with a total and an English text response without cards. Checked a product link, reset, minimization, checkout hiding, conversation retention, and the Arabic retry state with the provider deliberately unavailable. Shopping continued after that HTTP 503. With the provider restored, retrying a separate English watch-and-necklace request returned two cards totaling 24,750 SYP under the 50,000 SYP cap. The widget retained one copy of the user turn and cleared the chat on reload. |
| F19 | Client dependency listing, strict typecheck, ESLint, Prettier check, production build and Git whitespace checks passed. All 43 backend tests passed with isolated SQLite and uploads. Review of 49 TypeScript modules found no unreachable, unresolved or cyclic imports. Fetch is confined to `api.ts` and only AuthContext and CartContext own shared business state. |

**Browser coverage.** Headless Microsoft Edge used the real Express app on port 3001, disposable SQLite demo seeds, isolated uploads and the Vite development server. Port 5173 was occupied, so the test server and backend `APP_ORIGIN` used `http://localhost:5187`. The repository default remains 5173. Health and WebP requests returned HTTP 200 through their respective proxies. Sampled widths were 360, 390, 820, 1024, 1152, 1280, 1440 and 1536 CSS pixels. No unintended horizontal overflow or broken images were observed on the sampled screens. Corrected the textarea validation error and reran the affected editor. Expected guest and negative-case HTTP responses were distinct from application failures.

**Remaining verification.** I01 retains the clean-checkout run, comprehensive end-to-end coverage, further provider scenarios, remaining fixes and owner acceptance. Edge emulation does not cover physical devices, other browser engines, or a full assistive technology audit. The initial English follow-up was text-only. Check wider conversational intent changes in I01. The local browser exercises used temporary tooling and added no browser testing dependency.

### Remaining work

| Stage | Pending tasks |
|---|---|
| Backend | Checkpoint complete. Final acceptance follows I01. |
| Frontend | F01–F19 implemented and checked locally. Owner verification pending. |
| Integration | I01 |
| Delivery | D01 |

Next phase is I01. The project remains open for final acceptance and delivery.

## 15. Risks and Implementation Considerations

| Area | Decision or verification needed |
|---|---|
| API decisions | Keep the typed client synchronized with the implemented Express routes and OpenAPI. Preserve the existing checkout fingerprint and cookie-based authentication. |
| Database wording | The brief groups primary and foreign keys under auto-incrementing IDs. The ERD assigns auto-increment to primary keys and uses integer references for foreign keys. The roadmap follows the ERD without altering its fields. |
| Prisma and SQLite | Select a compatible Prisma version and SQLite adapter at B02. Verify foreign keys, custom constraints, WAL, busy timeout and supported contention handling in B03 and B17. |
| Canonicalization | B11 defines deterministic serialization for the approved SHA-256 fingerprint, including product order and representation of optional discounted prices. |
| Checkout recovery | Preserve reviewed request and customer identity with the pending key. Reuse it only for the same logical attempt after an uncertain response. Clear or replace pending state as appropriate after a definitive outcome or customer change. Business conflicts require explicit review. |
| Cookie and proxy behavior | Verify local same-origin cookie delivery, state-changing origin checks, docs and upload access under Helmet, and the HTTPS Secure flag when applicable. Verify the approved thresholds in B05. |
| Images and seeding | Verify licensed fixtures, cleanup behavior across file and database operations, and isolation of optional demo data. Historical references limit file deletion. |
| AI and schedule | Default to `gemini-3.1-flash-lite` and configure overrides through the backend environment. Preserve a working store when the service fails. The owner reviews schedule changes before reducing any approved scope. |
