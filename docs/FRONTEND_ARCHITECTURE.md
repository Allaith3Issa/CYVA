# CYVA frontend architecture

This guide defines the owner-approved frontend structure. Use [DESIGN.md](DESIGN.md) for visual design, pages, and user flows, [REQUIREMENTS.md](REQUIREMENTS.md) for business rules, and [ROADMAP.md](ROADMAP.md#8-frontend-development-roadmap) for implementation order. The client uses the real Express API described in the [backend architecture guide](BACKEND_ARCHITECTURE.md).

## Approved directory tree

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

Extend the existing client package, including its package manifest, lockfile, HTML entry point, and Vite, TypeScript, and ESLint configuration. The tree shows the target application structure. Create files and directories when their roadmap tasks need them.

## Bootcamp reference

The pre-frontend audit inspected the [B4F React/Node Bootcamp client at commit `8cb77d9cc4dec702c93af7499e196c85a988ce0b`](https://github.com/b4f-cohort8-salamiyah/b4f-cohort8-salamiyah-react-node-bootcamp-2026/tree/8cb77d9cc4dec702c93af7499e196c85a988ce0b/client). CYVA follows its independent client and server packages, flat page and component directories, React Router, ordinary CSS, typed Fetch functions, and relative API requests through a Vite proxy.

CYVA adds separate storefront, authentication, and administrator layouts. It uses `AuthContext` and `CartContext` for business state, React Hot Toast for notifications, and centralized design tokens and local assets. The development proxy also forwards `/uploads`. CYVA defines its own typed API responses and error handling from the real backend. The reference's Redux store, notification context, toast queue, data, and dependency versions stay outside the implementation.

## Responsibilities and state ownership

| Location | Responsibility |
|---|---|
| `src/main.tsx` | Mount React, import global CSS, and compose the app-level router, providers, and notification host as needed. |
| `src/App.tsx` | Declare the route tree, nest routes under the approved layouts, and connect route guards and the not-found page. |
| `src/components/` | Provide reusable controls and UI sections. Receive data and callbacks through props. Keep presentation and interaction state local when it belongs to the component. |
| `src/pages/` | Compose route-specific screens, read route and search parameters, and coordinate page data and user actions through typed API functions or the approved contexts. |
| `src/layouts/` | Own shared navigation and route outlets. `StoreLayout` owns storefront chrome and the temporary assistant conversation. `AuthLayout` provides the authentication-page shell. `AdminLayout` provides the protected administrator shell and navigation. |
| `src/context/AuthContext.tsx` | Restore the session with `GET /api/auth/me`, expose the current user, role, and loading state, and coordinate registration, login, and logout through `api.ts`. |
| `src/context/CartContext.tsx` | Read and update the database-backed customer cart and share its current state across the cart drawer, cart page, and storefront controls. Clear the client view when the session ends or changes. |
| `src/api.ts`, `src/types.ts` | Centralize native Fetch calls and shared client request and response types. |
| `src/variables.css`, `src/index.css` | Define shared design tokens, then apply fonts, base styles, and global accessibility conventions. |

`AuthContext` and `CartContext` are the only application-wide business state contexts. The cart provider consumes the authenticated session, and customer cart requests wait for session bootstrap. The database remains authoritative for the cart, inventory, and prices. Keep search, filters, sorting, pagination, and admin tabs in URL search parameters. Keep forms, dialogs, drawers, galleries, page data, and assistant conversations local to the relevant page, component, or layout. `SessionProviders` composes the two context modules and resets account-specific UI when the authenticated identity changes. StoreLayout shares categories and actions with its routes and keeps the assistant mounted during checkout. The admin pages load on demand. Use React Hot Toast for notifications.

## File, import, and CSS conventions

Keep `components/` and `pages/` flat. Use PascalCase filenames for components, pages, and layouts, named function declarations for React components, and camelCase for functions, variables, and hooks. Prefer default exports for components and pages and named exports for API functions and reusable utilities. Use explicit props interfaces where useful. Import directly from the owning file with relative paths and use type-only imports for type-only dependencies. Keep shared components independent of page modules and avoid barrel files and import cycles.

Use plain CSS, shared CSS variables, and kebab-case class names. Put palette, spacing, and radius tokens in `variables.css` and global baselines in `index.css`. Keep feature styles close to the components that own them. Follow the design for responsive layouts, visible focus, semantic HTML, reduced motion, and consistent loading, empty, error, and success states.

## API, authorization, and development proxies

- Use relative `/api/...` URLs with typed async Fetch functions. Use backend Swagger/OpenAPI at `/api/docs/` and the implemented responses as the contract reference. Keep local development connected to the real backend. A separate mock API or fabricated contract stays outside scope.
- Check HTTP status explicitly. Handle successful empty responses such as HTTP 204 and distinguish network failures from API errors. Read the backend error envelope `{ error: { code, message, details? } }` and narrow `details` before using it. Validation details can be an array. Keep entity IDs numeric and preserve string values for SKUs, slugs, and idempotency keys.
- Use the backend's host-only `cyva_access_token` cookie on `/api`. It is HttpOnly, SameSite Strict, and Secure when HTTPS is used. Use same-origin browser requests. Keep JWTs out of client code, API payloads, and browser storage.
- Use separate customer and administrator login endpoints. Wait for session bootstrap before showing protected content. Use route guards and control visibility for the current role, with backend authorization remaining mandatory. Cart, customer orders, and the assistant are customer-only. Admin operations require the administrator role.
- Forward both `/api` and `/uploads` through the Vite development proxy to Express on port 3001, preserving their prefixes. Configure backend `APP_ORIGIN` to match the actual frontend browser origin. The backend checks Origin or Referer on state-changing requests. Keep the approved same-origin setup without CORS middleware.
- Preserve the [checkout recovery flow](ROADMAP.md#f10--checkout-and-order-confirmation). Session storage may hold the pending checkout key, reviewed payload, and associated customer ID. An uncertain outcome reuses the same request and key. A price conflict requires a new review, explicit confirmation, and a new key.

## Local assets and approved dependencies

Keep approved CYVA brand, editorial, and category images in `public/images/` and preserve the original logo. Individual product cards and order snapshots use image URLs returned by the backend, with a branded fallback when an image is unavailable. Runtime uploads belong to the backend. Keep [Noto Naskh Arabic](https://github.com/google/fonts/tree/main/ofl/notonaskharabic) and [IBM Plex Sans Arabic](https://github.com/google/fonts/tree/main/ofl/ibmplexsansarabic) as local WOFF2 files in `public/fonts/` with their SIL Open Font Licenses. The client uses Noto weights 400–700 and IBM Plex weights 400, 500, 600 and 700. Desktop authentication photography loads only from 768px upwards.

Set the document to `lang="ar"` and `dir="rtl"`. Use Arabic for all storefront and admin interface text, including known API errors. Display Western digits and Arabic-formatted new SYP values. Preserve backend enums, slugs, numeric IDs, and merchant-provided content. The four standard categories have Arabic display labels. Use CSS logical properties and isolate LTR identifiers. Preserve automatic direction in bilingual assistant messages.

The existing baseline uses React, React DOM, Vite, TypeScript, and ESLint. Use React Router for navigation, Motion (Framer Motion) for approved animations, Lucide React for icons, Recharts for administrative analytics, and React Hot Toast for notifications. Native Fetch, Context API, and standard CSS require no extra runtime packages. Use Prettier for formatting. Install approved dependencies at the milestone that needs them, after checking the manifest and lockfile. Redux, Zustand, Axios, Tailwind CSS, Bootstrap, and additional architectural layers remain outside scope.

## Implementation and verification requirements

The [frontend checkpoint](ROADMAP.md#14-implementation-progress-tracker) records implemented work, measured results, and remaining acceptance checks. Keep the following guarantees when extending the client.

- Set `strict: true` explicitly in both the application and tooling TypeScript configurations.
- Add frontend Prettier configuration and standalone verification commands for type checking, linting, formatting checks, and production builds. Keep each check independently runnable.
- Configure and verify both proxy paths with real health and image responses from the frontend origin.
- Remove the Vite starter counter, links, styles, and demo assets as the CYVA shell and design system replace them. Use a readable CYVA document title and the approved branding when supplied.
- Install approved frontend dependencies when their owning milestone requires them. Verify responsive behavior, keyboard focus, and the relevant API flows as each milestone lands.

All [17 mandatory architecture rules](../AGENTS.md#mandatory-architecture-and-structure-compliance) apply. Add a file inside an approved directory when the task needs it and its responsibilities fit that directory. Obtain explicit owner approval before introducing, removing, renaming, or reorganizing an architectural layer. Include a final architecture compliance review in every substantial implementation task.
