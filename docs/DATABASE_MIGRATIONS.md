# CYVA SQLite migrations

The initial migration at `server/prisma/migrations/20261213163641_init/migration.sql` preserves the eight Prisma models, 75 scalar fields, eight foreign keys, ten unique constraints and eleven additional indexes. The three Prisma enums are stored as SQLite text and checked in SQL.

## Custom constraints

| Table | SQL enforcement |
|---|---|
| User | Role is CUSTOMER or ADMIN. |
| Category | The existing name uniqueness uses column-level `COLLATE NOCASE`. SQLite NOCASE folds ASCII letters only, so Watches and watches conflict while Élan and élan can coexist. Display capitalization and slug uniqueness are preserved. |
| Product | Original price is 1–10,000,000 SYP. An optional discount is positive and below original price. Stock and version are nonnegative signed 32-bit integers. Gender is MEN, WOMEN, or UNISEX. Both flags use integer 0 or 1. The database stock ceiling allows restoration above the administrator input limit. |
| ProductImage | The storage key is nonempty. Sort order is a nonnegative integer. Width, height, and size are positive integers. |
| CartItem | Quantity is 1–100. Last-seen price is a positive integer. An optional last-seen discount is positive and below that price. |
| Order | Status is CONFIRMED, COMPLETED, or CANCELLED. Subtotal and total are positive signed 32-bit integers. Discount total is nonnegative and below subtotal. Total equals subtotal minus discount. CONFIRMED has neither lifecycle timestamp. A terminal status has only its own timestamp, at or after creation. SQLite compares instants across Prisma ISO timestamp text and SQLite default timestamp text. |
| OrderItem | Quantity is 1–100. Monetary fields are positive signed 32-bit integers. Final unit price is at most the original. Line total equals final unit price times quantity. |

`typeof(...)` checks integer storage after SQLite applies column affinity. Text that SQLite losslessly converts to an integer is stored as an integer. Nullable values have explicit branches. Prisma Schema cannot express these CHECKs or the column collation. Cross-table totals, legal status transitions, and other transactional business rules stay with their application tasks. [ERD](DATABASE_ERD.md#10-database-check-constraints).

For later schema changes, generate a draft with `npm run db:migrate:create -- --name <name>`. Inspect every SQLite table rebuild and carry forward the custom CHECK clauses, `COLLATE NOCASE`, foreign-key actions, and indexes into the replacement tables and indexes. Review the draft and verify a fresh database before applying it. [Prisma custom migrations](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/customizing-migrations).

## Runtime settings

The installed adapter forwards its supported `timeout: 5000` to better-sqlite3. On connect, CYVA enables foreign keys and sets WAL on the actual Prisma connection. In-memory connections retain their journaling mode. The runtime still opens the connection lazily. `withSqliteRetry` takes a replay-safe database operation or a whole transaction and allows at most three attempts with 50 ms and 100 ms delays. It recognizes SQLite busy and Prisma write-conflict errors, including the SQLite busy error wrapped by Prisma raw SQL. Constraint and business errors propagate immediately. [SQLite PRAGMAs](https://www.sqlite.org/pragma.html).

## Owner verification in Windows CMD

Run from `server` in a new CMD window. The block creates a new path under TEMP. If directory creation fails, use a fresh CMD window to try again.

```cmd
for %I in ("%TEMP%") do set "CYVA_TEMP_SHORT=%~sI"
set "CYVA_B03_VERIFY_DIR=%CYVA_TEMP_SHORT%\CYVA-B03-verify-%RANDOM%-%RANDOM%"
set "DATABASE_URL=file:%CYVA_B03_VERIFY_DIR%\verify.db"
mkdir "%CYVA_B03_VERIFY_DIR%" && npm run prisma:validate && npm run prisma:generate && npm run db:migrate:deploy && npm run db:migrate:status && npm run db:verify
```

Expect schema validation and generation to succeed, Prisma to apply exactly `20261213163641_init`, and status to report that the database is up to date. The verifier rejects other paths and nonempty application tables. It checks table, column, foreign key and index inventories, exercises valid and rejected writes and cascade behavior, and rolls back its fixtures. Through Prisma it expects `foreign_keys=1`, `journal_mode=wal`, `busy_timeout=5000`, an empty `foreign_key_check` and `integrity_check=ok`. It holds a second connection's writer lock and checks recovery, the retry limit, and immediate failure for unrelated errors.

```cmd
npm run typecheck && npm run lint && npm run format:check && npm run build
npm start
```

Expect the four checks to exit successfully. In a second CMD window, run `curl.exe -i http://localhost:3001/api/health` and expect HTTP 200 with `{"status":"ok"}`. Open `http://localhost:3001/api/docs` and execute GET /health in Swagger. Stop the server before cleanup.

For a fresh replay, create another disposable directory using the same block. To clean up, use `echo "%CYVA_B03_VERIFY_DIR%"` and inspect the path before deleting that exact disposable folder in Explorer. Close the CMD window to discard its overrides. After isolated verification succeeds, open a fresh CMD in `server` and confirm your local `.env` selects the intended development database. From that window run `npm run db:migrate:deploy && npm run db:migrate:status`. Expect the reviewed migration to apply and status to report up to date.
