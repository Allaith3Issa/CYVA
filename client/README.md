# CYVA client

The Arabic RTL client uses React, Vite and strict TypeScript. Run the existing Express API on port 3001 with `APP_ORIGIN=http://localhost:5173`. Start the client from this directory with `npm run dev` and open [the storefront](http://localhost:5173/). Vite preserves the `/api` and `/uploads` prefixes. No Gemini key or authentication token belongs in the client.

Use `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` for local checks. The build outputs static files to `dist/`. Use the Vite development server for local API integration.

See the [root setup instructions](../README.md), [frontend architecture](../docs/FRONTEND_ARCHITECTURE.md) and [verification record](../docs/ROADMAP.md#14-implementation-progress-tracker).
