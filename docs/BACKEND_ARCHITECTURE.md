# CYVA backend architecture

The backend uses the approved Express, TypeScript, Prisma, and SQLite structure. The frontend keeps the existing React, Vite, Context API, component, page, layout, and CSS conventions in [DESIGN.md](DESIGN.md#14-project-structure-and-coding-conventions).

```text
server/
├── .env.example
├── .prettierrc
├── eslint.config.js
├── package.json
├── package-lock.json
├── prisma.config.ts
├── tsconfig.json
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│       ├── 20261213163641_init/migration.sql
│       └── migration_lock.toml
├── scripts/
│   ├── cleanupImages.ts
│   ├── seedDemo.ts
│   ├── seedEssential.ts
│   └── verifyDatabase.ts
├── src/
│   ├── app.ts
│   ├── http.ts
│   ├── index.ts
│   ├── prisma.ts
│   ├── swagger.ts
│   ├── utils.ts
│   ├── config/
│   │   ├── env.ts
│   │   └── openApi.ts
│   ├── controllers/
│   │   ├── admin.ts, assistant.ts, auth.ts, cart.ts
│   │   └── categories.ts, health.ts, orders.ts, products.ts
│   ├── middleware/
│   │   ├── auth.ts, errorHandler.ts, origin.ts
│   │   └── rateLimits.ts, uploads.ts
│   ├── routes/
│   │   ├── admin.ts, assistant.ts, auth.ts, cart.ts
│   │   └── categories.ts, health.ts, orders.ts, products.ts
│   ├── schemas/
│   │   ├── admin.ts, assistant.ts, auth.ts, cart.ts
│   │   └── categories.ts, common.ts, orders.ts, products.ts
│   └── services/
│       ├── assistant.ts, assistantBudget.ts, assistantCatalog.ts
│       └── cart.ts, gemini.ts, images.ts, orders.ts, products.ts
└── tests/
    ├── assistantBudget.test.ts
    ├── backend.test.ts
    └── geminiQuota.test.ts
```

Generated Prisma files, dependencies, build output, databases, and runtime uploads are omitted. Normal uploads go to `server/uploads` by default. Demo uploads use their separately configured runtime directory.

## Responsibilities and request flow

| Location | Responsibility |
|---|---|
| `src/index.ts`, `src/app.ts` | Read startup configuration, start the listener, compose the Express app, and preserve middleware and router order. |
| `src/routes` | Bind methods and paths to middleware and named controller handlers. |
| `src/controllers` | Read the request, parse inputs using schemas, coordinate operations, and return the HTTP response. Use Prisma directly for straightforward reads and CRUD. |
| `src/middleware` | Enforce current user and role, request origin, rate limits, multipart limits, and error responses. |
| `src/schemas` | Define reusable Zod request schemas. Infer types from schemas when service boundaries require them. |
| `src/services` | Implement transactional or reusable behavior such as cart mutations, checkout and cancellation, product queries and mutations, image processing, and the assistant. |
| `src/config`, `src/swagger.ts` | Load environment settings and assemble the OpenAPI definition served at `/api/docs/`. Keep its routes, schemas, and examples synchronized with the implementation. |
| `src/prisma.ts`, `src/http.ts`, `src/utils.ts` | Manage SQLite and Prisma, share HTTP utilities and errors, and share small non-HTTP helpers such as effective-price calculation. |

For API requests, the app applies security headers and JSON parsing, then origin checks where applicable. Protected routes verify the current user and role before route-specific middleware. The controller validates inputs, calls Prisma or a service, and writes the response. The final middleware handles unknown routes and errors. The health endpoint and upload serving retain their earlier placement.

Controllers own response shapes and status codes. Extract work into a service when it involves a transaction, multiple related persistence operations, an external provider, image processing, or reusable business rules. Keep simple queries with their controller. Services accept typed values and stay independent of Express request and response objects.

## File and import conventions

Use lowercase or camelCase backend filenames, camelCase functions and variables, PascalCase types, and named exports. Keep feature names consistent across directories. Use explicit relative imports with the `.js` extension for NodeNext modules. Keep imports pointed toward the layer that owns the responsibility and avoid barrel files and cycles.

Add a file inside an approved directory only when the task needs it. Follow the [mandatory architecture rules](../AGENTS.md#mandatory-architecture-and-structure-compliance) before reorganizing a layer. Generate Prisma Client using `npm run prisma:generate`. Keep `src/generated/prisma` outside Git and leave generated files to the generator. See the [ERD](DATABASE_ERD.md) and [migration guide](DATABASE_MIGRATIONS.md) for database changes and verification.
