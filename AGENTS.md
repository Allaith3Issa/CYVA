# CYVA agent instructions

## Project and sources

CYVA is a real luxury watches and accessories store and a university semester project. Keep the implementation simple, readable, maintainable, and understandable to a student who will explain and modify it.

Before editing, inspect the repository and read the documents relevant to the task. Use [requirements](docs/REQUIREMENTS.md) for functionality and scope, [design](docs/DESIGN.md) for UI and user flows, the [database ERD](docs/DATABASE_ERD.md) for persistence and integrity rules, and the [roadmap](docs/ROADMAP.md) for sequencing, task dependencies, acceptance criteria, and the latest approved technical decisions. Read the [README](README.md) and relevant package and repository configuration before changing how the packages run.

Follow the roadmap with the owner-approved scaffold state and authentication limits below. Report conflicting requirements to the owner before proceeding with the affected implementation. Preserve approved functionality and architecture. Obtain owner approval before adding any dependency, feature, architectural pattern, or database change outside the approved scope.

## Current scaffold and task status

Both independent npm packages were scaffolded by the owner and are present in Git. **B01 and B02 are owner-confirmed.** Package manifests, lockfiles, and local package metadata establish the current dependency baseline.

| Package | Observed baseline | Pending work |
|---|---|---|
| Server | Express 5.3.0, TypeScript 5.9.3, tsx 4.23.15, ESLint 10.17.0, typescript-eslint 8.75.0, Prettier 3.10.2, and eslint-config-prettier 10.2.0. Strict TypeScript is enabled. | The backend checkpoint is complete. Final acceptance follows integrated frontend and end-to-end testing. |
| Client | React and React DOM 19.3.1, Vite 8.4.2, TypeScript 6.0.3, ESLint 10.17.0, and typescript-eslint 8.75.0. Vite and ESLint configs and development, build, lint, and preview scripts already exist. | F01 extends the scaffold after B17. Review strict TypeScript for the app and tooling, lint and build configuration, and the missing Vite proxies. |

Extend the existing client package when F01 starts after backend verification. Task 06 README work is deferred to D01. At D01, document the completed implementation.

## Workflow for each task

Use Backend-First, Code-First API development. Implement and verify the backend before frontend feature work. Define exact API routes, payloads, validation, authorization, and error responses during backend implementation and keep Swagger/OpenAPI synchronized. Use the real backend for frontend development. Keep separate API contract documents and mock API development phases outside this workflow. Isolated test fixtures and mocked external-provider responses are allowed in automated tests.

1. Inspect the repository state and preserve existing owner changes.
2. Read the approved documentation and the requested task.
3. Verify task dependencies and acceptance criteria.
4. Identify the files that need changes.
5. Implement only the requested task. Keep necessary edits to prior work minimal and explain why they are needed.
6. Review the resulting code and diff.
7. Provide exact local verification commands, expected results, and manual procedures as applicable.
8. Report changes, verification status, limitations, and unresolved issues.
9. Continue through the authorized phase in dependency order. Use roadmap tasks as implementation checklists and report at the end of the phase.

Report blockers without bypassing requirements. Keep unrelated refactoring, future milestones, and new pages, services, tables, or layers outside the current task.

## Structure and coding style

Keep independent `client/package.json` and `server/package.json` files. Follow the approved structure and create files as their tasks need them. Keep frontend components and pages reasonably flat and avoid unnecessary barrel exports.

```text
CYVA/
├── client/
├── server/
├── docs/
├── AGENTS.md
├── README.md
└── .gitignore
```

```text
client/
├── public/
└── src/
    ├── components/
    ├── context/
    ├── layouts/
    ├── pages/
    ├── api.ts
    ├── types.ts
    ├── variables.css
    ├── index.css
    ├── App.tsx
    └── main.tsx
```

See the [backend architecture](docs/BACKEND_ARCHITECTURE.md) for the source tree, layer responsibilities, and import conventions.

### Mandatory Architecture and Structure Compliance

1. Follow the approved architecture and directory structure as mandatory project requirements.
2. Read the relevant documentation and inspect the existing structure before implementation.
3. Follow documented naming, file responsibilities, and separation of concerns.
4. Obtain explicit owner approval before introducing, removing, renaming, or reorganizing an architectural layer.
5. Add files within approved directories when the task requires them and the files follow the layer’s responsibilities.
6. Preserve approved patterns, frameworks, state management, and dependencies. Surface conflicting proposals for owner review.
7. Keep architecture documentation faithful to owner-approved decisions. Correct unauthorized deviations in the implementation.
8. Prioritize architectural consistency, readability, maintainability, and correctness when choosing an implementation.
9. Keep the code understandable to a university student and use straightforward implementations.
10. Require architecture compliance in addition to passing builds, lint checks, and automated tests.
11. Perform and report a final architecture compliance review for every substantial implementation task.
12. Correct unauthorized structural deviations before reporting task completion.
13. When an architectural change is necessary, describe the reason, alternatives, affected files, and consequences, and obtain owner approval before implementing it.
14. Apply these rules equally to frontend and backend development.
15. During autonomous phase work, stay within the approved architecture.
16. Continue authorized implementation and non-destructive verification without unnecessary intermediate approvals.
17. Leave commits, pushes, deployments, destructive database operations, and unapproved architecture changes under owner control.

Prefer clear names, explicit behavior, focused modules, simple functions, async/await, predictable errors, and practical security. Avoid premature optimization, speculative abstractions, excessive configuration, repository layers, dependency injection frameworks, and generic base controllers or services. Comment important business rules, security decisions, and non-obvious choices. Use English for identifiers, comments, technical documentation, and interface text, with the approved bilingual assistant responses as the exception.

Use the reference repository for structure, organization, simplicity, and naming. Follow CYVA’s approved TypeScript, Prisma, persistence, authentication, and security decisions. Keep the reference’s business logic, dependencies, in-memory persistence, and JavaScript-specific implementation outside CYVA. If the reference is unavailable, use this file and the approved CYVA docs. [B4F React/Node Bootcamp reference](https://github.com/b4f-cohort8-salamiyah/b4f-cohort8-salamiyah-react-node-bootcamp-2026).

### TypeScript and naming

- Enable strict TypeScript in both packages. Use meaningful types and interfaces. Avoid explicit `any`, unsafe assertions, unnecessary generics, and compiler or lint suppressions. Treat untrusted values as `unknown`, narrow safely, and validate external input at runtime. Use Zod for backend requests.
- Use numeric entity IDs in TypeScript and API responses. Database primary keys auto-increment and foreign keys are integer references. JWTs, checkout keys, fingerprints, SKUs, slugs, and storage keys use strings as specified.
- Frontend components and page filenames use PascalCase. Use named function declarations for components, camelCase for functions, variables and hooks, kebab-case for CSS classes, and explicit props interfaces where useful. Prefer default exports for components and pages and named exports for API functions and reusable utilities.
- Backend filenames use lowercase or camelCase. Functions and variables use camelCase, and types and interfaces use PascalCase. Use named exports for controllers, middleware, services and utilities. Keep REST endpoint names consistent.
- Prisma models use PascalCase, fields use camelCase, and enum values use uppercase. Follow the ERD's approved names and mappings.

## Backend, data, and business integrity

- Use Express, strict TypeScript, SQLite, Prisma and Zod. Routes bind endpoints and middleware. Schemas validate inputs. Controllers handle HTTP requests and responses. Middleware handles authentication, authorization, uploads, rate limits and errors. Prisma handles persistence.
- Use direct Prisma queries in controllers for simple CRUD. Use dedicated services for complex or reusable logic such as image processing, transactional checkout, order transitions, and the assistant. Centralize error handling, keep responses consistent, and parameterize any raw SQL. Never concatenate untrusted input into SQL.
- Keep Swagger/OpenAPI current for every implemented endpoint. Run the server on port 3001 in the approved same-origin development architecture.
- Preserve the eight ERD models, approved fields and constraints, and foreign keys. Store money as integers in new SYP. Validate quantity, prices, discounts, and integer limits. Preserve immutable historical snapshots and referenced images.
- Follow the [ERD SKU strategy](docs/DATABASE_ERD.md#sku-strategy). Reserve `CYVA-PRD-` for immutable automatic SKUs derived from the database-assigned ID. Normalize optional custom SKUs and finalize any unique temporary placeholder inside the creation transaction.
- Use transactions for sensitive multi-step writes and conditional updates for inventory. Apply the approved SQLite contention strategy. SQLite serializes writers, so design around conditional writes and approved retries without relying on PostgreSQL-style row locks.
- Require the expected `Product.version` for administrator mutations of existing products, including full edit, quick stock, image changes, and permitted deletion. Return HTTP 409 for stale versions. Increment versions on successful updates, checkout stock decrements, and cancellation stock restorations. Keep the approved cart and order reference restrictions on deletion.
- Adding to the cart leaves inventory unreserved. Keep unavailable cart items visible until the customer explicitly resolves them. Use a client-generated checkout key and a SHA-256 fingerprint of the canonical reviewed request. Require explicit reconfirmation and a new key after a price conflict. Prevent overselling, preserve order history and cart references, and restore stock exactly once on cancellation. Keep database constraints intact.

## Authentication and security

- Use HS256 JWT access tokens with a strong environment-provided secret and a 24-hour lifetime. Hash passwords with bcrypt at 10 salt rounds and validate bcrypt’s 72-byte input limit. Keep refresh tokens and a session database outside scope.
- Set `cyva_access_token` as a host-only HttpOnly cookie on `/api` with SameSite Strict and Secure when HTTPS is used. Keep JWTs out of frontend JavaScript, API response bodies, localStorage, and sessionStorage.
- Enforce backend authentication, current database roles, resource ownership, permissions, and authoritative prices. Validate Origin or Referer on state-changing requests. Use separate customer and administrator login endpoints. Administrator login uses `POST /api/auth/admin/login`. Public registration creates CUSTOMER accounts only and authenticates them automatically.
- Apply these owner-approved limits. Customer login allows 10 failed attempts per 15 minutes. Administrator login allows 5 failed attempts per 15 minutes. Registration allows 5 requests per hour.
- Use Helmet with the approved same-origin setup and suitable Swagger and image-serving configuration. Keep CORS middleware outside the approved architecture. Keep passwords, hashes, tokens, and secrets out of responses and logs.

## Frontend and UI

- Use React, Vite, strict TypeScript, React Router, ordinary CSS and CSS variables. Use AuthContext and CartContext as the only global contexts unless the owner approves a change. Use component state for forms, dialogs, and page data and URL search parameters for approved filters, sorting, pagination, and admin tabs.
- Centralize native Fetch calls in `api.ts` with simple typed functions. Proxy `/api` and `/uploads` through Vite. Use relative URLs and real backend responses. Handle loading, empty, error, and success states consistently. Follow the approved checkout recovery flow and keep authentication tokens out of client storage.
- Follow the approved Soft Cinematic Luxury design, including the CSS palette, Playfair Display and Inter, spacing and radius tokens, rounded components, cinematic product imagery, responsive layouts, and subtle animation. Use Motion for animation, Lucide React for icons, Recharts for dashboards, and React Hot Toast for notifications.
- Apply semantic HTML, keyboard access, visible focus, and reduced-motion behavior. Preserve the approved design across breakpoints. Keep Redux, Zustand, Axios, Tailwind CSS, Bootstrap, additional UI frameworks, and new design systems outside scope.

## Images and AI

- Use Multer and Sharp according to the roadmap limits. Validate decoded content, optimize files to WebP, generate server-controlled names, prevent path traversal and unauthorized uploads, and store files locally. Store relative keys and approved metadata in SQLite. Keep binaries outside the database.
- Clean up new files when their database operation fails. Remove replaced files only after successful database changes and checks for remaining references. Preserve files referenced by historical orders. Keep external storage and storage abstraction frameworks outside scope.
- Run the CYVA Style Concierge through Gemini on the backend using the official Google Gen AI SDK, with credentials in environment variables. Recommend only verified active, in-stock products. Validate IDs, current prices, and budgets. Keep recommendations read-only, conversations transient, and private account information and credentials out of provider requests. Handle provider failures without interrupting shopping. Enforce the assistant limits in the roadmap and keep integrated live verification separate from controlled provider tests.
- Keep LangChain, RAG, vector databases, custom model training, and autonomous agents outside the app.

## Dependencies, environment, and secrets

- Inspect the package manifests, lockfiles, and installed versions before adding anything. Use only approved dependencies required by the current task and prefer stable, mutually compatible versions. Preserve lockfiles and avoid unrelated upgrades.
- Preserve backend TypeScript 5.9.3 unless the owner approves a compatible change. The project previously encountered a TypeScript 7.0.2 conflict with typescript-eslint 8.75.0. Resolve peer dependency problems directly and avoid `--force` and `--legacy-peer-deps`. Report compatibility issues that require a different decision.
- Use environment variables for secrets and environment-specific settings. Maintain `.env.example` with documented placeholders. Keep real environment files, API keys, JWT secrets, passwords, runtime uploads, local SQLite and related files, node_modules, and build output out of Git. Keep credentials out of source, reports, and terminal examples.

## Testing, verification, and Git

- Use Vitest and Supertest for backend tests. Use isolated SQLite databases and upload directories. Add relevant automated coverage alongside sensitive features. Keep destructive tests away from the development database.
- Within the authorized phase, agents may install approved dependencies, generate Prisma Client, apply non-destructive migrations, seed approved data, run servers and verification, and fix failures. Verify the resolved database path and migration state before migrating or seeding the normal development database. Use disposable databases for destructive tests.
- Distinguish code review from executed checks. Report a pass only when an actual result is available. Mark a roadmap task verified only after the owner confirms successful local verification.
- The owner controls Git. Agents may inspect Git read-only. Leave commits, pushes, merges, resets, discarding changes, and history rewrites to the owner. Obtain permission before creating or switching branches. Preserve existing user changes.
- Report changed files, executed checks and their results, remaining verification, and a suggested Conventional Commit message when the authorized phase is complete.

## Mandatory task completion report

Use the applicable verification state. **Pending**, **Implemented — awaiting owner verification**, **Verified — owner confirmed**, or **Blocked**.

1. Task ID and title.
2. Implementation summary.
3. Created files.
4. Modified files.
5. Technical decisions made.
6. Database changes, if applicable.
7. API changes, if applicable.
8. Dependencies added, if applicable.
9. Acceptance criteria status and whether verification ran.
10. Local verification commands.
11. Expected verification results.
12. Known limitations or blockers.
13. Suggested Conventional Commit message.
14. Confirmation that no unrelated task was implemented.

The four phases are Complete Backend Implementation, Complete Frontend Implementation, Integration Testing and Bug Fixing, and Final Documentation and Delivery. Preserve roadmap dependencies. Destructive resets, deletion of existing databases or user data, major dependency upgrades, changes to approved architecture or requirements, and Git commits, pushes, or branch changes require explicit owner approval.
