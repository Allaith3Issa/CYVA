# CYVA Requirements

## 1. Project Overview

- Project name: CYVA.
- Type: Full-stack luxury watches and accessories e-commerce store.
- Purpose: University semester project based on an existing physical store.
- Target audience: People interested in luxury watches and accessories.
- Development deadline: Maximum seven days, including testing and documentation.
- Prioritize simplicity, readability, maintainability, and ease of learning.
- The student must be able to understand, explain, and modify the project.
- Local development and execution only. No deployment.
- Website language: Arabic across the storefront, customer account, and admin panel.
- Layout direction: RTL with Western digits and Arabic formatting for new SYP. Preserve the CYVA brand and logo and keep identifiers, contracts, and merchant data unchanged. The assistant remains bilingual.
- Currency: New Syrian Pound (SYP).
- Currency denomination: 1,000 old SYP equals 10 new SYP.
- Store all prices directly in the new currency.
- Brand identity must be inspired by the original CYVA logo.

## 2. Technology Stack

### Frontend

- React.
- Vite.
- TypeScript with strict mode.
- Ordinary CSS with centralized tokens and local Noto Naskh Arabic and IBM Plex Sans Arabic WOFF2 fonts.
- React Router.
- Native Fetch with same-origin cookies and Vite proxies for `/api` and `/uploads`.
- React Context API.
- React Hooks.
- react-hot-toast.
- Motion (Framer Motion) for animations.
- Lucide React for icons.
- Recharts for administrative analytics.

### Backend

- Node.js.
- Express.
- TypeScript with strict mode.
- REST API.
- Prisma ORM.
- SQLite.
- JWT.
- bcrypt.
- Zod.
- Multer for local image uploads.
- Sharp for image validation, resizing, compression, and WebP optimization.
- Swagger/OpenAPI for API documentation.

### AI

- Gemini API.

### Development tools

- Git and GitHub.
- ESLint.
- Prettier.
- Environment variables.

Do not introduce Redux, Zustand, or unnecessary architectural complexity.

Use numeric integer entity identifiers. The [database design](DATABASE_ERD.md) is the authoritative reference for model definitions, constraints, and transaction rules.

## 3. User Roles

### Guest
- Browse products and categories.
- Search, filter, and sort products.
- View product details.
- Cannot add products to the cart.
- Cannot use the AI assistant.
- Cannot place orders.
- Redirect to login when attempting a protected customer action.
- Return to the previous page after successful customer login.

### Customer
- All public browsing functionality.
- Manage shopping cart.
- Complete simulated payments.
- View personal orders.
- Use the AI shopping assistant.

### Admin
- Access the protected admin panel.
- Browse public product pages.
- Enforce customer-only access on the backend. ADMIN accounts cannot use customer-only functionality, including managing shopping carts, placing customer orders, and using the AI shopping assistant.
- Manage products, categories, inventory, discounts, and images.
- View and manage orders.
- View customer information.
- View store statistics.

Only CUSTOMER and ADMIN are persisted roles. Guest represents an unauthenticated visitor.

## 4. Authentication

### Registration fields

- Full name.
- Email.
- Password.
- Confirm password.

### Login fields

- Email.
- Password.

**Requirements**

- Hash passwords with bcrypt using 10 salt rounds. Enforce bcrypt's 72-byte password input limit.
- Sign JWT access tokens with HS256 and a strong environment-provided secret. Tokens expire after 24 hours.
- Set `cyva_access_token` as a host-only HttpOnly cookie with path `/api` and SameSite Strict. Set Secure when HTTPS is enabled. Keep JWTs out of response bodies, localStorage, and sessionStorage.
- Use access tokens without refresh tokens or a session database.
- Public registration creates CUSTOMER accounts only and authenticates them automatically on success.
- Create the admin account through the essential Prisma seed.
- Use separate customer and administrator login interfaces and endpoints. Administrator login uses `POST /api/auth/admin/login`.
- Reuse the same underlying authentication system.
- Implement logout.
- Enforce authentication, current database roles, and authorization on the backend. Validate Origin or Referer on state-changing requests.
- Limit customer login to 10 failed attempts per 15 minutes, administrator login to 5 failed attempts per 15 minutes, and registration to 5 requests per hour.
- Never expose password hashes.

## 5. Product Catalog

### Initial categories

- Watches.
- Necklaces.
- Belts.
- Prayer Beads.

### Product information

- ID.
- Stable, unique SKU.
- Name.
- Description.
- Original price.
- Optional discounted price.
- Stock quantity.
- Category.
- Multiple images.
- Optional brand.
- Optional material.
- Optional color.
- Optional style.
- Gender: MEN, WOMEN, or UNISEX.
- Featured flag.
- Active flag.
- Creation and update timestamps.

**Requirements**

- Accept an optional custom SKU on creation. Trim and uppercase it, enforce uniqueness, and reserve the `CYVA-PRD-` prefix for automatic SKUs. Generate automatic SKUs from the database-assigned product ID, such as `CYVA-PRD-000024`. All final SKUs are immutable. See the [ERD SKU strategy](DATABASE_ERD.md#sku-strategy).
- Store monetary amounts as integers in new Syrian pounds. Accept original prices from 1 to 10,000,000 SYP and validate line and order totals against the signed 32-bit integer maximum of 2,147,483,647 before persistence.
- Discounted prices must be positive and lower than the original price.
- Accept administrator-entered stock from 0 to 100,000 units. The database stock limit is 2,147,483,647 units to allow cancellation to restore quantities above the administrative input limit.
- Calculate discount percentages automatically.
- Use the discounted price when available.
- Upload multiple images using Multer.
- Validate and optimize images with Sharp, convert them to WebP, and store files on the local filesystem. Store image references and necessary metadata in the database.
- Treat the first ordered image as the primary image.
- Validate uploaded file types and sizes.
- Support category management.
- Support featured products.
- Support product activation and deactivation.
- Display active, in-stock products publicly and allow authenticated customers to purchase them.
- Keep active, out-of-stock products visible publicly and prevent customers from purchasing them.
- Exclude inactive products from the public catalog, search results, featured products, and public product detail pages. Keep inactive products accessible through the admin panel.
- Prevent permanent deletion of products referenced by a current cart item or historical order item. Allow deactivation instead and preserve affected cart items.
- Prevent deletion of categories associated with products.

### Product concurrency

Use optimistic concurrency with `Product.version`. New products start at version 0. Administrator mutations to existing products must supply the expected version, including quick stock updates, full edits, discounts, visibility, featured status, image changes, and deletion. The backend checks the version as part of the write and returns HTTP 409 Conflict for stale updates.

Every successful mutation that leaves the product in place increments its version. Checkout and cancellation increment all affected product versions in the same transaction as the stock changes. Permanent deletion checks the expected version before removing the row and remains subject to cart and order reference restrictions.

### Search

- Product name.
- Description.
- Brand.

### Filters

- Category.
- Minimum and maximum price.
- Gender.
- Availability.

### Sorting

- Price ascending.
- Price descending.
- Newest arrivals.

Use effective prices for price filtering and sorting.

## 6. Shopping Cart

- Available to authenticated customers only.
- Persist each customer's cart and its items in separate `Cart` and `CartItem` models. Create a customer's cart and first line atomically on the first successful Add to Cart operation. Reads, registration, and login leave an absent cart uncreated.
- Add products.
- Update quantities.
- Remove individual items.
- Clear the entire cart.
- Display total item quantity in the cart counter.
- Display original subtotal, discount savings, and final total.
- Adding the same product increases its existing quantity.
- Prevent adding inactive or unavailable products.
- Limit each cart line to 1–100 units and prevent quantities exceeding available stock.
- Cart items do not reserve inventory.
- Preserve the cart after logout.
- Calculate authoritative prices and totals on the backend.
- Use current product prices and notify the customer of price changes before checkout.
- Track the original and optional discounted price last acknowledged for each cart item. Initialize both values when an item is first added and update them only after explicit customer acknowledgement verified against current prices. Current backend prices determine totals.
- Retain the cart record after clearing its items or completing checkout.

### Existing cart items

The cart must flag items that become inactive or unavailable or whose quantity exceeds available stock.

- Keep the affected item visible in the cart and explain the issue clearly.
- Allow the customer to remove the item or adjust its quantity when applicable.
- Prevent checkout until all cart issues are resolved.
- Do not silently remove items or change quantities.

## 7. Checkout and Payment

Implement a simple simulated payment process.

- Display an order summary with current, authoritative prices and totals from the backend before checkout.
- Display a single Pay Now button.
- Do not provide manual success or failure simulation options.
- Do not collect banking or card information.
- Do not integrate real payment providers.
- The backend determines whether checkout succeeds.
- Validate the cart, current prices, product availability, and stock.
- If prices change after the customer reviews the order summary, reject checkout without modifying the database and return the updated prices and totals to the frontend.
- Notify the customer of the price change and display the updated order summary. Require the customer to click Pay Now again to explicitly accept the updated total.
- A price conflict requires explicit review and a new checkout key. For an uncertain response, recover only the same logical attempt with the original key and reviewed request.
- Prevent checkout with an empty cart.
- Make checkout idempotent per customer by recording a client-generated checkout key and a SHA-256 fingerprint of the canonical reviewed request on the order. The same key and request return the existing order. The same key with a different request returns a conflict. An explicitly confirmed changed purchase uses a new key.

Successful checkout must perform all four steps atomically.

1. Create the order.
2. Create order items.
3. Deduct purchased quantities from inventory and increment affected product versions.
4. Clear the customer's cart.

Use a database transaction.

If checkout fails, do not persist partial changes to orders, inventory, or the cart.

### Order statuses

- CONFIRMED.
- COMPLETED.
- CANCELLED.

### Allowed transitions

- CONFIRMED to COMPLETED.
- CONFIRMED to CANCELLED.

COMPLETED and CANCELLED are terminal statuses.

Cancelling an order restores its stock exactly once and increments the affected product versions in the same transaction.

Preserve immutable order item snapshots of product names, main image references, original and final unit prices, and quantities, along with historical order totals. Derive line discounts from the snapshot prices and quantities. Retain image files still referenced by order items. If an image file is unexpectedly unavailable, show a fallback and preserve the snapshot.

Customers can view their own orders only.

No shipping, delivery, real payments, or real refunds.

## 8. Admin Panel

Use exactly three primary admin pages:

### /admin/login

- Dedicated admin login interface.
- Only ADMIN accounts may authenticate through this interface.

### /admin/dashboard

- Total simulated revenue from CONFIRMED and COMPLETED orders. Exclude CANCELLED orders and apply the same calculation rules to customer purchase totals.
- Total orders.
- Total products.
- Total customers.
- Sales chart.
- Recent orders.
- Order management.
- Customer management.

**Order management**

- List orders.
- Search by order number or customer name.
- Filter by status.
- View order details.
- Complete or cancel confirmed orders.

**Customer management**

- Read-only customer list.
- Name.
- Email.
- Registration date.
- Order count.
- Total purchases from the customer's CONFIRMED and COMPLETED orders. Exclude CANCELLED orders.
- No customer editing or deletion.

### /admin/inventory

- Product management.
- Category management.
- Inventory management.
- Discount management.
- Product image management.

Use tabs to organize related functionality and modals for create and edit forms.

Do not create unnecessary standalone admin pages.

## 9. AI Shopping Assistant

- Use Gemini API.
- Floating chat widget within the customer-facing store layout.
- Available only to authenticated customers.
- Support English and Arabic, including Syrian colloquial Arabic. Handle greetings, follow-ups, comparisons, explanations, clarifications, and polite redirection without requiring recommendations in every reply.
- Keep conversation state during client-side navigation.
- Clear conversations on page refresh or logout.
- Do not persist chat history in the database.

**Capabilities**

- Recommend products based on budget.
- Recommend products based on gender, color, and style.
- Suggest gifts for occasions.
- Suggest coordinated combinations of products.
- Answer questions about CYVA products.

**Requirements**

- Retrieve actual product information from the database.
- Recommend active, in-stock products only.
- Use current effective prices, including discounts, when calculating recommendations.
- Validate recommended product IDs against the database.
- For a coordinated product combination, treat the specified budget as the maximum combined price of all recommended products. Apply a per-item budget only when the customer explicitly requests one.
- Interpret natural-language budgets across turns, including changes and removal. Explicit structured inputs take precedence. Clarify ambiguous amounts or currencies. Validate prices, stock, categories, quantities, and budgets on the backend before returning recommendations.
- Display recommended product cards with links to product details.
- Never invent products or prices.
- Restrict conversations to shopping and CYVA-related topics.
- The assistant must not execute purchases or modify database records.
- Store the Gemini API key exclusively in backend environment variables.
- Allow five requests per minute and one concurrent operation per customer. Cap provider calls, including corrections, at 12 per minute and 450 per Pacific calendar day. Apply a 30-second overall timeout.
- Handle provider failures and free-tier limits gracefully.
- AI unavailability must not prevent normal store functionality.

## 10. Frontend State Management

Use React Context API and React Hooks.

- AuthContext: Authentication state and user information.
- CartContext: Shared cart state synchronized with the backend.
- AI chat: Local component state inside the persistent store layout.
- Product data: Local component state.
- Search and filters: URL search parameters.
- Forms and modals: Local component state.
- Toast notifications: react-hot-toast.

The backend database remains the source of truth for cart contents, inventory, prices, and orders.

Do not use Redux or Zustand.

## 11. Non-functional Requirements

### Security

- Backend authentication and role-based authorization.
- Zod input validation.
- Secure password hashing.
- Protect environment secrets.
- Validate uploaded files.
- AI rate limiting.

### Performance

- Pagination for products, orders, and customers.
- Lazy loading for product images.
- Appropriate database indexes.
- Avoid unnecessary requests and queries.
- Send only necessary product information to Gemini.

### User experience

- Responsive desktop, tablet, and mobile layouts.
- Arabic interface text, validation, feedback, and notifications. Use Arabic display labels for the four standard categories without modifying stored names or slugs.
- Consistent CYVA visual identity.
- Loading states.
- Empty states.
- Error states.
- Toast notifications.
- Confirmation dialogs for destructive actions.

### Maintainability

- Simple layered backend architecture.
- Clear separation of responsibilities.
- TypeScript strict mode.
- English naming conventions.
- Comments for important logic.
- Centralized error handling.
- Swagger/OpenAPI documentation synchronized with the implemented endpoints.
- ESLint and Prettier.
- Prisma migrations and seed data.

### Portability

- Local execution without a separate database server.
- Provide `.env.example`.
- Separate essential seed data, which creates the administrator and initial categories, from opt-in demo data for local development. Keep demonstration records and image fixtures separate from real store data.
- Document installation and startup commands.
- Store functionality must work offline except for the AI assistant.

### Testing priorities

- Authentication and authorization.
- Product CRUD.
- Cart operations.
- Checkout transactions.
- Inventory consistency.
- Order cancellation.
- AI recommendations.
- Responsive UI.

## 12. Out of Scope

- Real payment processing.
- Shipping and delivery.
- Deployment and hosting.
- Multiple vendors.
- Product reviews and ratings.
- Wishlist.
- Coupon codes.
- Email notifications.
- Email verification.
- Password recovery.
- Social login.
- Two-factor authentication.
- Refresh tokens.
- Multiple interface languages.
- Multiple currencies.
- Persistent AI conversation history.
- Custom AI model training.
- Microservices.
- Docker.
- Redis.
- Redux.
- Zustand.

## 13. Development workflow

Use backend-first, code-first API development in this order.

1. Requirements.
2. UI/UX design.
3. Database design.
4. Project roadmap.
5. `AGENTS.md`.
6. Backend implementation and owner verification through B17.
7. Frontend implementation using the real backend, starting with F01 after B17 is verified.
8. Integration and system testing.
9. D01 delivery, including the deferred Task 06 README and university discussion preparation.

The [roadmap](ROADMAP.md) defines endpoint groups and implementation milestones. During backend implementation, define exact routes, request and response payloads, validation rules, authorization rules, and error responses. Document implemented endpoints in Swagger/OpenAPI and keep the documentation synchronized as code changes.

B01 extended the existing Express scaffold and is owner-confirmed. F01 extended the existing React scaffold under the [approved frontend architecture](FRONTEND_ARCHITECTURE.md). Review existing dependencies and configuration before installing packages and preserve backend TypeScript 5.9.3.

Use the same-origin development architecture with Express on port 3001, Helmet, and Vite proxies for `/api` and `/uploads`. Use relative API and image URLs. CORS middleware is outside the approved architecture.

Use code-first Swagger/OpenAPI and the real backend. A standalone API contract, a mock API development phase, and parallel implementation are outside scope. Isolated automated test fixtures and mocked external-provider responses are permitted. Prepare the final README at D01 from the completed implementation. Task 06 does not block B01.
