# CYVA UI/UX Design

## Table of contents

- [1. Objective and constraints](#1-objective-and-constraints)
- [2. Brand Identity and Design System](#2-brand-identity-and-design-system)
- [3. Frontend Technology Stack](#3-frontend-technology-stack)
- [4. Pages and Routing](#4-pages-and-routing)
- [5. Global Navigation and Layout](#5-global-navigation-and-layout)
- [6. Storefront Pages](#6-storefront-pages)
- [7. Administration Panel](#7-administration-panel)
- [8. AI Chat Widget — CYVA Style Concierge](#8-ai-chat-widget--cyva-style-concierge)
- [9. Shared Components](#9-shared-components)
- [10. Responsive Design](#10-responsive-design)
- [11. Animation Guidelines](#11-animation-guidelines)
- [12. Accessibility and Performance](#12-accessibility-and-performance)
- [13. State Management](#13-state-management)
- [14. Project Structure and Coding Conventions](#14-project-structure-and-coding-conventions)
- [15. Scope Boundaries](#15-scope-boundaries)
- [16. User interaction flows](#16-user-interaction-flows)
- [17. Requirements alignment and pending decisions](#17-requirements-alignment-and-pending-decisions)

## 1. Objective and constraints

CYVA is a luxury watches and accessories storefront based on a real store and built as a university semester project. Keep the implementation simple, readable, maintainable, and easy for the student to explain. The development window is at most seven days, including testing and documentation.

Run the storefront and admin panel locally. The store works offline apart from the Gemini-powered assistant. Display and store prices in new Syrian pounds (SYP) using integer amounts. The project denomination equates 1,000 old SYP to 10 new SYP. Use an English, left-to-right interface with automatic direction for Arabic and English chat messages.

The role, pricing, visibility, checkout, and order rules in [CYVA Requirements](REQUIREMENTS.md) apply throughout this design. Public browsing is available to guests, customers, and administrators. Restrict cart, checkout, personal orders, and the assistant to authenticated customers on the backend. Apply order ownership checks to order details and confirmation. Restrict the administrative area to administrators and allow only ADMIN accounts to authenticate through the admin login.

The [database design](DATABASE_ERD.md) defines persistence, validation limits, and transaction rules. Begin frontend implementation after the backend is complete and verified. Build against the real backend and its synchronized Swagger/OpenAPI documentation.

## 2. Brand Identity and Design System

### Design Direction

Use **Soft Cinematic Luxury** as the primary design direction.

Use cinematic photography, oversized typography, and generous spacing to give the storefront a premium, expressive character.

**Design characteristics**

- Cinematic product photography.
- Editorial and asymmetric layouts.
- Oversized elegant typography.
- Alternating dark and light sections.
- Soft rounded corners throughout the interface.
- Subtle glassmorphism.
- Refined gradients and soft shadows.
- Champagne gold accents.
- Smooth, purposeful animations.
- Generous whitespace.
- Original CYVA logo and brand identity.

Avoid sharp corners, excessive visual effects, generic dashboard templates, and unnecessary decorative elements.

### Color Palette

| Token | Value |
|---|---|
| Midnight Emerald | #081E17 |
| Royal Forest | #153B2D |
| Champagne Gold | #C5A572 |
| Soft Champagne | #E8D8B8 |
| Warm Ivory | #F7F4ED |
| Obsidian | #101512 |
| Success | #2E7D52 |
| Warning | #B7791F |
| Error | #A14343 |
| Muted | #77776F |

Use darker gold variants where necessary to maintain readable contrast on light backgrounds.

### Typography

- Playfair Display for editorial headings, hero titles, section titles, and product names.
- Inter for body text, buttons, inputs, prices, statistics, and administrative interfaces.
- Store fonts locally using WOFF2 files.
- Do not depend on external font services at runtime.
- The storefront interface is English and LTR.
- AI conversation messages support Arabic and English with automatic text direction.

### Design Tokens

Define shared design tokens in `client/src/variables.css`.

| Token | Value |
|---|---|
| Small radius | 8px |
| Medium radius | 12px |
| Product card radius | 20px |
| Category card and modal radius | 24px |
| Hero and large section radius | 32px |
| Pill and floating button radius | Fully rounded |
| Spacing scale | 4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px, 96px |
| Storefront content maximum width | 1440px |

Cinematic sections may extend beyond the main content container.

## 3. Frontend Technology Stack

**Use**

- React.
- TypeScript with strict mode.
- Vite.
- React Router.
- Plain CSS and CSS variables.
- Motion (Framer Motion).
- Lucide React.
- React Hot Toast.
- Recharts.
- React Context API.
- Native Fetch API.

**Do not use**

- Tailwind CSS.
- Bootstrap.
- Material UI.
- Redux.
- Zustand.
- Axios.
- React Hook Form.
- Formik.
- GSAP.
- Three.js.

Use local component state unless shared state is genuinely required.

## 4. Pages and Routing

### Storefront Routes

| Route | Access |
|---|---|
| `/` | Public |
| `/shop` | Public |
| `/products/:id` | Public |
| `/login` | Guest |
| `/register` | Guest |
| `/cart` | Customer |
| `/checkout` | Customer |
| `/orders` | Customer |
| `/orders/:id` | Order owner |
| `/orders/:id/confirmation` | Order owner |
| `*` | Not Found |

### Administration Routes

| Route | Access | Purpose |
|---|---|---|
| `/admin/login` | Only ADMIN credentials can authenticate | Administrator login |
| `/admin/dashboard` | Authenticated ADMIN | Dashboard, orders, and customers |
| `/admin/inventory` | Authenticated ADMIN | Products and categories |

**Dashboard tabs**

- `?tab=overview`
- `?tab=orders`
- `?tab=customers`

**Inventory tabs**

- `?tab=products`
- `?tab=categories`

Use URL search parameters for filters, search, sorting, pagination, and administrative tabs.

Category navigation must use URLs such as `/shop?category=watches` instead of separate category pages.

All database identifiers and API entity identifiers must be numeric integers.

Category slugs are URL-friendly strings, not primary identifiers.

### Layouts

The application uses three main layouts.

1. StoreLayout.
2. AuthLayout.
3. AdminLayout.

**StoreLayout contains**

- Navbar.
- Page content.
- Footer.
- Cart Drawer.
- AI Chat Widget.

AuthLayout is shared by customer login, registration, and administrator login.

**AdminLayout contains**

- Admin Sidebar.
- Admin Header.
- Administrative page content.

Do not create separate About or Contact pages. Include store information and contact details in the footer.

## 5. Global Navigation and Layout

### Navbar

- Floating, rounded, sticky navigation.
- Glassmorphism appearance over the hero.
- Transition to a dark emerald background when scrolling.
- Original CYVA logo.
- Home, Shop, and Collections navigation.
- Search and account controls.
- Shopping bag control hidden for authenticated administrators.
- Shopping bag item count for authenticated customers.
- Dynamic visual category mega menu.
- Mobile navigation drawer.

### Search Overlay

- Blurred backdrop.
- Search input.
- Category shortcuts.
- Live product results.
- 400ms search debounce.
- Reuse the shop product search API.
- View All Results navigates to the shop with the current search query.

### Account Menu

**Guest**

- Sign In.
- Create Account.

**Customer**

- Customer name.
- My Orders.
- Sign Out.

**Administrator**

- Administrator name.
- Admin Dashboard.
- Sign Out.

Administrators may browse the public storefront. Hide the shopping bag control and all purchasing actions for authenticated administrators throughout the storefront. Enforce customer-only access to the cart, checkout, customer orders, and AI assistant on the backend regardless of which controls are visible.

Guests attempting protected actions must be redirected to login and returned to the appropriate internal page after authentication.

### Footer

**Include**

- CYVA logo and brand statement.
- Dynamic collection links.
- Quick navigation links.
- Store contact information.
- Social media links when actual details are available.

Do not invent real contact information or social media accounts.

## 6. Storefront Pages

### 6.1 Home Page

The home page uses this section order.

1. Cinematic hero.
2. Shop by Collection.
3. Featured Products.
4. Brand Statement.
5. New Arrivals.
6. AI Style Concierge promotion.
7. Footer.

**Hero**

- Near full-viewport cinematic still image.
- No background video.
- Main headline: “Beyond Time. Beyond Ordinary.”
- Explore Collection button navigates to `/shop`.
- Discover More scrolls to the collections section.

**Collections**

- Asymmetric editorial bento layout.
- Watches as the dominant visual category.
- Necklaces and Belts as smaller cards.
- Prayer Beads as a wide card.
- Additional categories appear in matching cards below the original layout.
- Category data must come from the backend.
- Use an elegant emerald and gold fallback when a category has no image.

**Featured Products**

- Horizontal product carousel.
- Include active products marked as featured.
- Reuse ProductCard.
- Support second-image hover when available.

**New Arrivals**

- Active products ordered by creation date, newest first.
- Do not add a separate new-arrival database flag.

**AI promotion**

- Authenticated customers can open the assistant.
- Guests are redirected to login and can open the assistant after successful authentication.
- Administrators do not receive the assistant action.

### 6.2 Shop Page

**Include**

- Cinematic collection header.
- Dynamic category navigation pills.
- Product filters.
- Sorting controls.
- Product grid.
- Pagination.
- Loading, empty, and error states.

**Filters**

- Category.
- Minimum and maximum effective price.
- Gender.
- Availability.

**Sorting**

- Newest.
- Price ascending.
- Price descending.

Use 12 products per page.

Use URL search parameters for all search, filter, sorting, and pagination state.

Desktop filters appear in a sidebar. Tablet and mobile filters appear in a drawer.

**Product cards contain**

- Product image with a 3:4 aspect ratio.
- Category.
- Product name.
- Effective price.
- Original price when discounted.
- Discount percentage when applicable.
- Sold Out indicator.
- Add to Cart action for eligible customers.

Clicking the product image or name opens its details page.

Inactive products must not appear in public catalog results.

Active products with zero stock remain visible but cannot be purchased.

### 6.3 Product Details Page

**Desktop layout**

- Approximately 55% product gallery.
- Approximately 45% product information.

**Include**

- Breadcrumbs.
- Main image.
- Image thumbnails.
- Image zoom and lightbox.
- Mobile swipe support.
- Product name and description.
- Original and effective prices.
- Discount percentage.
- Stock availability.
- Quantity selector.
- Add to Cart.
- Buy Now.
- Product specifications, including the required gender value.
- Optional care instructions.
- Related products.

The quantity selector limits additions to available stock and a resulting maximum of 100 units on the cart line. Account for the quantity already in the customer's cart.

Hide the quantity selector, Add to Cart, and Buy Now for authenticated administrators.

Buy Now adds the selected quantity to the cart and navigates to checkout for the entire cart, including existing items.

Do not automatically execute purchase actions after login.

**Display optional specifications only when available**

- Brand.
- Material.
- Color.
- Style.
- Care instructions.

Display up to four active related products from the same category, excluding the current product. Prioritize available products.

On mobile, use a stacked layout and a sticky purchase action area without overlapping the AI launcher.

### 6.4 Authentication Pages

**Customer login**

- Email.
- Password.
- Password visibility toggle.

**Registration**

- Full name.
- Email.
- Password.
- Confirm password.

**Validation**

- Full name: minimum two characters.
- Valid email address.
- Unique registration email.
- Password: minimum eight characters.
- Password confirmation must match.

**Desktop**

- Split-screen cinematic image and Warm Ivory form.

**Mobile**

- Logo and form only.
- No image or decorative banner above the form.
- Do not load the desktop authentication image unnecessarily on mobile.

Include inline errors, loading states, links between login and registration, and a return-to-store action.

Use safe internal return paths after authentication.

Do not include social login, password recovery, remember-me controls, email verification, or two-factor authentication.

### 6.5 Cart Drawer and Cart Page

Use both a Cart Drawer and a dedicated `/cart` page.

**Cart Drawer**

- Opens from the right.
- Blurred backdrop.
- Product image, name, effective price, and quantity.
- Quantity controls.
- Remove action.
- Scrollable item list.
- Sticky totals and checkout action.
- Close button, Escape support, and backdrop dismissal.

Adding a product displays a toast but does not automatically open the drawer.

**Cart Page**

- Approximately 65% cart items and 35% order summary on desktop.
- Single-column mobile layout.
- Continue Shopping action.
- Clear Cart action with confirmation.
- Original subtotal, savings, and final total.

Both interfaces use the same CartContext and backend cart.

**Cart rules**

- Cart persists in the database across logout and login.
- The backend uses separate Cart and CartItem models and creates the cart together with its first line on the first successful Add to Cart operation. An absent cart displays as empty without creating a record. Clearing the items or completing checkout retains the cart record.
- Cart does not reserve stock.
- Accept 1–100 units per item, up to available stock.
- Keep existing items visible with a clear explanation when a product becomes inactive or unavailable or the cart quantity exceeds stock. Customers can remove affected items or adjust quantities when applicable.
- Never silently remove items or change quantities.
- Customers must resolve all cart issues before checkout.
- Display current prices and appropriate price-change notices.
- Use the backend's last acknowledged original and discounted prices to identify changes. Only explicit customer acknowledgement updates the tracked prices, after the backend verifies them against current product prices.
- Disable checkout for empty or invalid carts.
- Backend totals are authoritative.

### 6.6 Checkout Page

**Include**

- Shopping Bag → Checkout → Confirmation progress indicator.
- Read-only customer name and email.
- Product and quantity review.
- Edit Bag action.
- Simulated payment information.
- Order summary.
- Pay Now button.

Do not include shipping addresses, phone numbers, card fields, or real payment processing.

**Checkout behavior**

- Disable repeated submissions while processing.
- Validate stock and current prices on the backend.
- Create the order and its order items, decrement stock, increment affected product versions, and clear the cart in one database transaction. A failure leaves orders, inventory, and cart unchanged.
- If prices change after review, reject checkout without database changes and return the updated prices and totals. Notify the customer, update the summary, and require another explicit Pay Now action.
- A price conflict requires explicit review and a new checkout key. If the response is uncertain, recover the original attempt with the same client-generated key and reviewed request. The server verifies its canonical SHA-256 fingerprint.
- If stock becomes invalid, direct the customer back to the cart.
- Use a checkout key per logical attempt. An identical request using the same key returns the existing order if it succeeded. Reusing the key with a different reviewed request returns a conflict. An explicitly confirmed changed purchase uses a new key.
- Hide the AI widget temporarily without losing its conversation state.

**Order confirmation**

- Dedicated `/orders/:id/confirmation` route.
- Dark cinematic success design.
- Animated gold success indicator.
- Order number, item count, total, and status.
- View My Order and Continue Shopping actions.
- Retrieve the order from the backend on refresh.
- Enforce order ownership.

Format order numbers consistently across order views. For example, numeric order ID 24 displays as `CYVA-00024`.

### 6.7 Customer Orders

**Orders page**

- Order cards instead of tables.
- Newest first.
- Status filtering.
- 10 orders per page.
- Order number, date, item count, total, and status.
- View Details action.

**Order details**

- Status panel.
- Purchased product images and names.
- Quantities.
- Original and final unit prices.
- Line totals.
- Original subtotal, discount, and final total.
- Simulated payment information.

Render names, quantities, original and final prices, and main image references from immutable order item snapshots. Keep the referenced files. If a historical image is unexpectedly unavailable, show an appropriate fallback without changing the snapshot.

**Order statuses**

- CONFIRMED.
- COMPLETED.
- CANCELLED.

Customers cannot change order statuses.

### 6.8 Not Found Page

- Dark emerald cinematic background.
- Large gold 404 typography.
- Subtle watch-inspired SVG decoration.
- Return Home and Explore Collections actions.

Use this page for unknown routes and unavailable or unauthorized public resources where appropriate.

## 7. Administration Panel

### 7.1 Admin Layout

**Use a Luxury Business Dashboard design**

- Warm Ivory content background.
- Dark emerald floating sidebar.
- Champagne gold accents.
- Rounded cards and controls.
- Clear, practical data presentation.

**Sidebar**

- Dashboard.
- Inventory.
- View Store.
- Sign Out.

Expanded width: 240px.

Collapsed width: 76px.

**Responsive behavior**

- At least 1200px: expanded by default, collapsible.
- 768–1199px: collapsed by default, expandable.
- Below 768px: mobile drawer.

**Header**

- Sidebar toggle.
- Page title or breadcrumbs.
- Administrator avatar using initials.
- Account menu.

Do not include fake notifications, settings, reports, or unused navigation items.

Enforce administrator authorization in both frontend route guards and backend middleware.

### 7.2 Admin Login

Reuse AuthLayout with an administrator variant.

**Desktop**

- Dark emerald decorative panel.
- Gold geometric shield illustration.
- Warm Ivory login form.

**Mobile**

- Logo and form only.
- No decorative panel or image.

Include email, password, password visibility toggle, loading state, inline errors, and Back to Store.

Use the same AuthContext as customer authentication.

Administrator accounts are seeded and cannot be registered publicly.

Use JWT authentication with a 24-hour access token and bcrypt password hashing. Public registration creates CUSTOMER accounts only. Seed ADMIN accounts using Prisma Seed. The shared authentication system has no refresh tokens.

Use `POST /api/auth/admin/login` for the administrator form. The customer form uses the separate customer login endpoint. The browser manages the HttpOnly cookie. Follow the [authentication requirements](REQUIREMENTS.md#4-authentication).

### 7.3 Dashboard and Analytics

**KPI cards**

- Total simulated revenue from CONFIRMED and COMPLETED orders. Exclude CANCELLED orders.
- Total orders across all statuses.
- Total products across active and inactive products.
- Total registered customers, excluding administrators.

**Sales Overview**

- Recharts area chart.
- 7-day daily view.
- 30-day daily view.
- 90-day weekly view.
- Zero-fill periods without sales.
- Calculate sales from non-cancelled order totals and order creation dates.
- Period selection affects only the sales chart.

**Order Status Distribution**

- Recharts donut chart.
- Confirmed, Completed, and Cancelled.

**Inventory Alerts**

- Active products only.
- Out of Stock: stock equals zero.
- Low Stock: stock between one and five.
- In Stock: stock of six or more.
- Link to the corresponding inventory filters.

**Recent Orders**

- Latest five orders.
- Order number, customer, date, total, and status.
- Open the shared order details modal.
- View All Orders action.

Use backend-calculated statistics.

Do not introduce analytics tables, background jobs, WebSockets, or polling.

### 7.4 Orders Management

**Include**

- Status summary cards.
- Search by order number or customer name.
- Status filtering.
- Newest and oldest sorting.
- 10 orders per page.
- Manual refresh.
- Desktop table and mobile cards.

**Order details modal**

- Customer information.
- Historical order items.
- Payment summary.
- Current status.
- Allowed status actions.

**Allowed transitions**

- CONFIRMED → COMPLETED.
- CONFIRMED → CANCELLED.

COMPLETED and CANCELLED are terminal states.

Use separate Complete Order and Cancel Order actions with confirmation dialogs.

**Cancellation must**

- Restore purchased quantities exactly once.
- Increment affected product versions during stock restoration.
- Use an atomic database transaction.
- Prevent concurrent conflicting status changes.
- Restore stock even when a product is inactive.
- Never reactivate an inactive product automatically.
- Exclude the cancelled order from revenue.
- Preserve the order record.

No order deletion, manual order creation, price editing, quantity editing, or real refunds.

### 7.5 Customers Management

Read-only customer directory.

**Summary cards**

- Total Customers.
- Purchasing Customers with at least one non-cancelled order.

**Customer fields**

- Numeric ID.
- Full name.
- Email.
- Registration date.
- Total order count.
- Total spent from CONFIRMED and COMPLETED orders. Exclude CANCELLED orders, using the same calculation rules as dashboard revenue.

Search by name or email.

**Sorting**

- Newest customers.
- Name.
- Highest total spent.
- Most orders.

Use 10 customers per page.

**Customer details modal**

- Customer information.
- Total orders.
- Total spent.
- Latest five orders.
- View All Orders action using the customer ID filter.

Reuse the administrative order details modal.

Do not allow account editing, deletion, suspension, role changes, password resets, or manual account creation.

Never expose password hashes or authentication secrets.

### 7.6 Inventory and Products Management

**Inventory summary**

- Total Products.
- Active Products.
- Low Stock.
- Out of Stock.

**Product listing**

- Desktop table.
- Mobile cards.
- 10 products per page.

**Search**

- Product name.
- Brand.
- Numeric product ID.

**Filters**

- Category.
- Active or inactive.
- Stock status.
- Featured status.
- Discount status.

**Sorting**

- Newest.
- Oldest.
- Price.
- Stock.
- Name.

**Product actions**

- View Product.
- Edit Product.
- Update Stock.
- Manage Discount.
- Toggle Featured.
- Activate or Deactivate.
- Delete Product.

Use one shared product form modal for creation and editing.

**Product fields**

- Name.
- Stable, unique SKU. Allow an optional custom SKU on creation and reserve `CYVA-PRD-` for SKUs generated from the database-assigned product ID. Show the assigned SKU as read-only after creation. See the [ERD SKU strategy](DATABASE_ERD.md#sku-strategy).
- Description.
- Numeric category ID.
- Original price.
- Optional discounted price.
- Stock quantity.
- Gender.
- Optional brand, material, color, style, and care instructions.
- Product images.
- Active status.
- Featured status.

**Validation**

- Name: 2–120 characters.
- Description: 10–2000 characters.
- Original price: integer from 1 to 10,000,000 SYP.
- Discounted price: positive integer lower than original price.
- Administrator-entered stock: integer from 0 to 100,000. Cancellation can restore stock above that input limit, up to the database's signed 32-bit maximum.
- Category must exist.
- Gender is required. Accept Men, Women, or Unisex and default to Unisex when creating a product.
- Minimum one image.
- Maximum five images.

**Default values**

- Active: true.
- Featured: false.
- Gender: Unisex.

Store all monetary values as integer amounts in new Syrian pounds. The backend checks that calculated line and order totals fit the signed 32-bit range.

**Image management**

- Multer receives uploads. Sharp validates the decoded image and optimizes it as WebP for local file storage.
- Directory: `server/uploads/products/`.
- JPG, JPEG, PNG, and WebP.
- Maximum 5 MB per image.
- Validate file content, type, and size.
- Generate unique server-side filenames.
- Preview images before saving.
- Reorder images using simple controls.
- First image is the main image.
- Preserve images referenced by historical order snapshots.

**Stock management**

- Dedicated quick stock update modal.
- Accept the intended new stock quantity.
- Submit the expected `Product.version` for the quick stock form, full product editor, and all other mutations of existing products, including image changes and permanent deletion.
- The backend uses a conditional write against the expected version and returns HTTP 409 Conflict when stale. Show the conflict and let the administrator review the current product before submitting again.
- New products start at version 0. Successful updates increment the version, including checkout decrements, cancellation restorations, and image additions, replacements, deletions, or reordering. Permanent product deletion checks the version before removing the row.
- Do not introduce a stock movement table.

**Discount management**

- Dedicated quick discount modal.
- Store original and optional discounted prices.
- Calculate discount percentage dynamically.
- Remove discounts by setting discountedPrice to null.
- No coupons or scheduled discounts.

**Visibility**

- Inactive products are excluded from public listings, direct public access, and AI recommendations.
- Active out-of-stock products remain visible as Sold Out.
- Active featured products may appear in featured sections even when sold out.

**Deletion**

- Permanent deletion is allowed only when the product has no associated order items and no current cart references.
- Otherwise, reject deletion and offer deactivation.
- Never silently remove products from customer carts.
- Require confirmation before permanent deletion.
- Delete only image files that are no longer referenced.

### 7.7 Categories Management

Use visual category cards instead of tables.

The essential seed creates the initial categories and administrator. The opt-in demo seed uses separate development data and image fixtures.

**Seed categories**

- Watches.
- Necklaces.
- Belts.
- Prayer Beads.

**Category fields**

- Numeric ID.
- Unique name.
- Unique slug.
- Optional description.
- Optional image.
- Created and updated timestamps.

**Validation**

- Name: 2–60 characters.
- Case-insensitive name uniqueness.
- Unique, non-empty slug.
- Description: maximum 500 characters.
- One optional image.
- Maximum image size: 5 MB.
- JPG, JPEG, PNG, and WebP.

Generate the slug on the backend during category creation.

Keep the slug stable when the category name changes.

**Use category data dynamically in**

- Home collections.
- Mega menu.
- Shop filters and headers.
- Administrative product forms.

**Category images**

- Local storage in `server/uploads/categories/`.
- Sharp validates category images and optimizes them to WebP before storage.
- Recommended 16:9 aspect ratio.
- Allow replacement and removal.
- Use a designed fallback when no image exists.
- Do not create a separate CategoryImage table.

**Category actions**

- Create.
- Edit.
- View associated products.
- Delete empty categories.

Prevent deletion when any active or inactive product references the category.

Enforce deletion restrictions in the backend and database relationships.

Do not include nested categories, subcategories, category discounts, or independent category activation states.

Empty categories may remain visible in the storefront.

**Responsive layout**

- Desktop: three cards per row.
- Tablet: two cards per row.
- Mobile: one card per row.

No category pagination for the current project scope.

## 8. AI Chat Widget — CYVA Style Concierge

### Identity and Interface

Name: CYVA Style Concierge.

**Desktop**

- Bottom-right floating launcher.
- Rounded chat window.
- Approximately 400px width.
- Maximum height approximately 620px, depending on available viewport space.
- Dark emerald header.
- Warm Ivory conversation area.
- Gold accents.
- Lucide Sparkles icon.
- Smooth Motion transitions.

**Mobile**

- Circular floating launcher.
- Full-screen chat interface.
- Keep the message input accessible when the keyboard opens.
- Avoid overlapping sticky purchase actions.

**Include**

- Welcome message.
- Suggested prompts.
- Conversation messages.
- Product recommendation cards.
- Typing indicator.
- Message input.
- Send action.
- Close or minimize action.
- New Conversation action with confirmation.
- Retry action for failed requests.

### Capabilities

- Product discovery.
- Budget-based recommendations.
- Gift recommendations.
- Accessory coordination.
- Product comparisons.
- Product specification questions.

The assistant must remain focused on CYVA products and relevant shopping assistance.

Support Arabic and English conversations based on the user's language.

Use automatic text direction for conversation messages.

### Access

- Authenticated customers only.
- Hidden from guests and administrators.
- Hidden on authentication pages.
- Temporarily hidden during checkout.

### Conversation State

- Use local React state inside the persistent StoreLayout.
- Preserve conversation during storefront navigation.
- Preserve conversation when closing or minimizing the widget.
- Preserve conversation during checkout.
- Clear conversation on refresh, logout, or confirmed New Conversation action.
- Do not persist conversations in the database or browser storage.
- Send only the latest 12 history messages as conversation context.

### Backend Integration

Use Gemini through the backend only.

The Gemini API key must never be exposed to the frontend.

**Use environment variables**

- GEMINI_API_KEY.
- GEMINI_MODEL.

Use the official Google Gen AI SDK. The default model is `gemini-3.1-flash-lite`.

Use the following backend sequence.

1. Authenticate the customer.
2. Validate message and history.
3. Apply rate limits.
4. Retrieve relevant active and available catalog products.
5. Send the necessary catalog data and conversation context to Gemini.
6. Validate structured JSON output with Zod.
7. Validate recommended numeric product IDs.
8. Retrieve current product information from the database.
9. Validate availability, quantities, categories, prices, and budgets. Allow one corrective request within the deadline and provider limits.
10. Return the message and verified product cards.

The model must not have direct database access or mutation capabilities.

### Recommendation Integrity

- Recommend only real, active, in-stock products.
- Use effective prices after discounts.
- Validate every recommended product ID.
- Do not invent specifications.
- Do not trust model-generated prices.
- Calculate combined totals on the backend.
- Do not display unsupported factual claims or conflicting prices.
- Use safe, data-derived fallback messages when validation fails.
- If no matching products exist, explain that clearly.
- Do not silently exceed the customer's budget.

**Distinguish between**

- ALTERNATIVES: each product must individually satisfy the budget.
- COMBINATION: the combined total must satisfy the budget unless the customer explicitly specifies a per-item budget.

Interpret the latest budget from the conversation, including changes or removal. Explicit structured fields take precedence. Clarify ambiguous amounts or currencies. Use verified product fields and a safe fallback when conversational claims cannot be grounded.

Recommendation cards contain real product images, names, prices, categories, and links.

The assistant cannot add products to the cart or perform checkout.

### Usage Limits

- Maximum message length: 1000 characters.
- Maximum context: latest 12 messages.
- Rate limit of five requests per minute per customer. Global limits of 12 provider calls per rolling minute and 450 per Pacific calendar day, including corrective attempts.
- Maximum one concurrent request per customer.
- Request timeout: 30 seconds.
- Maximum four recommended products per response.

Use in-memory limits for a single server process. Restarting resets counters. The application cannot count external API usage. Daily provider limits reset at midnight Pacific Time, including daylight saving.

Do not intentionally send account names, email addresses, password hashes, JWTs, or other authentication data to Gemini.

Clearly inform users that the assistant uses an external AI service and that they should not share sensitive information in messages.

### Failure Handling

**Handle**

- Provider unavailability.
- Request timeout.
- Rate limits.
- Invalid structured output.
- Missing or unavailable products.
- No matching recommendations.

The rest of the store must remain functional when the AI service is unavailable.

Do not use RAG, LangChain, embeddings, vector databases, AI agents, streaming responses, or persistent conversation storage.

## 9. Shared Components

| Components | Responsibilities |
|---|---|
| `Button` | Apply action variants, accessible labels for icon buttons, and loading or disabled states. |
| `Input`, `PasswordInput`, `Select`, `Textarea`, `Checkbox`, `ToggleSwitch`, `FormError` | Provide labeled form controls, password visibility, and inline validation feedback. |
| `Modal`, `Drawer`, `ConfirmDialog` | Present forms, panels, and confirmations with shared keyboard and focus behavior. |
| `StatusBadge` | Show a readable status label alongside color. |
| `Spinner`, `Skeleton`, `EmptyState`, `ErrorState` | Show action progress, loading placeholders, empty results, and errors with retry where appropriate. |
| `Pagination`, `Breadcrumbs` | Navigate result pages and help users return to parent views. |
| `QuantitySelector` | Let customers change quantities within the applicable stock limit. |
| `ProductCard` | Present shared catalog imagery, pricing, availability, and eligible shopping actions. |
| `OrderItem`, `OrderSummary` | Render item quantities, prices, and totals from the backend. Use historical values for orders. |

**Button variants**

- Primary.
- Luxury.
- Outline.
- Ghost.
- Danger.

Support loading, disabled, and icon states.

Do not create unnecessary abstractions or components before they are needed.

### Modal and Drawer Behavior

- Escape support.
- Accessible focus management.
- Focus restoration.
- Background scroll locking.
- Appropriate backdrop dismissal.
- Confirmation before discarding unsaved changes.
- Confirmation for destructive actions.

### Notifications

Use React Hot Toast with CYVA styling.

Support success, error, warning, and information notifications.

Default duration: approximately four seconds.

Persistent errors that require user action must also appear inline.

### UI States

**Every data-driven page must provide**

- Loading state.
- Empty state.
- Error state.
- Retry action when appropriate.

Use skeletons for data loading and spinners for actions in progress.

## 10. Responsive Design

Use mobile-first CSS.

Breakpoints:

| Device | Width |
|---|---|
| Small Mobile | Below 480px |
| Mobile | 480–767px |
| Tablet | 768–1023px |
| Laptop | 1024–1279px |
| Desktop | 1280–1535px |
| Large Desktop | 1536px and above |

Keep the administrator sidebar's separate 1200px breakpoint.

**Responsive behavior**

- Store navigation becomes a mobile drawer.
- Shop grid uses three to four columns on desktop, two on tablet and mobile, and one on very narrow screens.
- Product details, cart, and checkout become single-column layouts on mobile.
- Authentication pages display only the logo and form on mobile.
- Administrative tables become cards on mobile where specified.
- Administrative category cards use three, two, or one column.
- AI chat becomes full-screen on mobile.
- Footer uses four columns on desktop, two on tablet, and stacked sections on mobile.

Prevent unintended horizontal overflow.

Ensure floating controls and sticky action bars do not overlap.

## 11. Animation Guidelines

Use Motion and CSS transitions.

| Animation | Duration |
|---|---|
| Button and card hover | 200ms |
| Dropdown and mega menu | 250ms |
| Modal | 300ms |
| Drawer and mobile menu | 350ms |
| Scroll reveal | 600ms |
| Hero entrance | 800ms |

**Use**

- Fade.
- Slide.
- Scale.
- Image zoom.
- Staggered entrance.
- Light parallax.
- Subtle gold glow.

Respect `prefers-reduced-motion`.

Avoid unnecessary continuous animations and expensive effects.

## 12. Accessibility and Performance

**Accessibility**

- Semantic HTML.
- Keyboard navigation.
- Visible focus indicators.
- Associated form labels.
- Accessible icon button names.
- Meaningful image alt text.
- Modal focus management.
- Readable color contrast.
- Status text in addition to status colors.
- Touch targets of approximately 44×44px where practical.
- Reduced-motion support.

**Performance**

- Lazy-load non-critical product images.
- Eager-load the primary hero image.
- Reserve image dimensions to reduce layout shifts.
- Use local WOFF2 fonts.
- Debounce searches by 400ms.
- Paginate large data collections.
- Fetch data only when required.
- Use React.lazy for appropriate page-level splitting.
- Prefer transform and opacity animations.
- Do not load unnecessary desktop authentication images on mobile.

Do not introduce PWA functionality, service workers, or complex caching systems.

## 13. State Management

**Use exactly two application-level React contexts**

- AuthContext.
- CartContext.

**Use URL search parameters for**

- Search queries.
- Filters.
- Sorting.
- Pagination.
- Admin tabs.

**Use local state for**

- Forms.
- Modals.
- Drawers.
- Product galleries.
- Admin data.
- Dashboard period selection.
- AI conversations.
- Temporary UI state.

Do not introduce additional global contexts without a demonstrated requirement and explicit approval.

## 14. Project Structure and Coding Conventions

Follow the approved structure inspired by the bootcamp repository.

[B4F React/Node Bootcamp reference](https://github.com/b4f-cohort8-salamiyah/b4f-cohort8-salamiyah-react-node-bootcamp-2026)

Use separate `client/` and `server/` applications.

### Intended frontend structure

```text
client/
├── public/
│   ├── images/
│   └── fonts/
└── src/
    ├── components/
    ├── context/
    │   ├── AuthContext.tsx
    │   └── CartContext.tsx
    ├── layouts/
    │   ├── StoreLayout.tsx
    │   ├── AuthLayout.tsx
    │   └── AdminLayout.tsx
    ├── pages/
    ├── api.ts
    ├── types.ts
    ├── variables.css
    ├── index.css
    ├── App.tsx
    └── main.tsx
```

**Coding conventions**

- Flat components and pages directories.
- PascalCase React component filenames.
- Function declarations for React components.
- Default exports for components and pages.
- Named exports for API functions.
- TypeScript interfaces for component props.
- Kebab-case CSS class names.
- Native Fetch with async/await.
- Vite development proxies for `/api` and `/uploads` on the same origin. Use relative API and image URLs. Express runs on port 3001 with Helmet. CORS middleware is outside this architecture.
- Simple, readable code.
- No unnecessary classes, dependency injection, repository patterns, or excessive abstraction.

The tree describes the intended application structure.

## 15. Scope Boundaries

Keep the design aligned with the approved MVP.

**Do not introduce**

- Real payments.
- Shipping.
- Multiple vendors.
- Reviews.
- Wishlists.
- Coupons.
- Customer account administration.
- Multiple currencies.
- Multilingual storefront interfaces.
- Persistent AI conversations.
- Advanced inventory accounting.
- Production deployment.
- Microservices.
- Docker.
- Redis.

## 16. User interaction flows

### Protected storefront actions

1. A guest attempts a customer-only action. Send the guest to customer login with a safe internal return path to the previous page.
2. After successful customer login, return to that page. Purchases require a fresh customer action. For the home concierge promotion, make the assistant available to open after sign-in.
3. Customers can review the database-backed cart in either the drawer or the cart page. Adding an existing product increases its quantity within the available stock.
4. If an existing item becomes inactive or unavailable, or its quantity exceeds stock, keep it visible with an inline explanation. Allow removal or an applicable quantity adjustment. Block checkout until the cart is valid.

### Checkout review and confirmation

The diagram shows the customer-facing flow. The backend decides the outcome and prevents duplicate orders. A failed checkout leaves orders, inventory, and cart unchanged.

```mermaid
flowchart TD
    A["Review current backend prices and totals"] --> B["Click Pay Now"]
    B --> C{"Backend validates cart, prices, and stock"}
    C -->|"Prices changed"| D["Reject without database changes, show updated prices and totals, and notify customer"]
    D --> A
    C -->|"Cart or stock invalid"| E["Return to cart to resolve issues"]
    E --> A
    C -->|"Valid"| F["Create order and items, deduct stock, and clear cart in one transaction"]
    F --> G["Show order-owner confirmation"]
```

A price change requires another explicit Pay Now click. The customer may leave and return to the cart before confirming. The AI widget stays hidden during checkout and retains its conversation as long as StoreLayout remains mounted.

### Administrative order actions

Open order details from the dashboard or customer directory. For a confirmed order, select Complete Order or Cancel Order and confirm the action. The backend checks the current status before applying the transition. A successful cancellation restores stock exactly once and refreshes the displayed status and revenue. Customer spent totals and dashboard revenue include CONFIRMED and COMPLETED orders and exclude CANCELLED orders.

## 17. Requirements alignment and pending decisions

| Item | Design and requirements comparison |
|---|---|
| Frontend stack | Reconciled. Requirements and design both include Motion (Framer Motion) for animations, Lucide React for icons, and Recharts for administrative analytics. |
| Catalog and order data | The database design defines the SKU, numeric limits, category metadata, optional product care instructions, immutable order snapshots, and historical image retention. |
| Product deletion and edits | Both documents require version checks for administrator mutations and restrict deletion when carts or order items reference the product. |
| Development workflow | The roadmap defines endpoint groups and milestones. Implement, document, and verify the backend first. Define API routes, payloads, validation, authorization, and error responses during backend implementation. The frontend consumes the real backend with Swagger/OpenAPI as the synchronized reference. |
| Reference repository | The bootcamp reference supplies the client/server layout and development proxy pattern. CYVA uses its own approved stack and applies its Redux exclusion. |

### Decisions deferred to subsequent tasks

- Finalize Prisma and SQLite configuration and the exact canonical serialization used for the approved SHA-256 fingerprint.
- During backend implementation, define the remaining response shapes for checkout price acknowledgement, updated totals, and product version conflicts.
- Verify a live Gemini request through the backend before starting frontend implementation.
- Use the actual CYVA logo, photography, contact details, and social links when supplied.
