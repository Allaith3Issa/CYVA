# CYVA
Luxury watches and accessories store with the CYVA Style Concierge.

See the [frontend architecture](docs/FRONTEND_ARCHITECTURE.md) and [backend architecture](docs/BACKEND_ARCHITECTURE.md) for the approved source trees, responsibilities, and coding conventions. The [roadmap](docs/ROADMAP.md#14-implementation-progress-tracker) records checkpoint verification and remaining work.

## Run the Gemini assistant locally

Use the existing migrated CYVA database and a customer account. For product scenarios, use a test catalog with active, in-stock watches and necklaces. From the repository root in Windows CMD, run:

```cmd
cd server
if not exist .env copy .env.example .env
notepad .env
```

Set `GEMINI_API_KEY` to your own Gemini API key in `server/.env`. Add `GEMINI_MODEL="gemini-3.1-flash-lite"` or omit it to use that default. Keep the existing `DATABASE_URL` and `JWT_SECRET`. For the Swagger steps below, use `PORT=3001` and `APP_ORIGIN="http://localhost:3001"`. Store the key only in the local backend environment and keep `.env` out of Git.

```cmd
npm ci
npm run prisma:generate
npm run build
npm start
```

Open [local Swagger UI](http://localhost:3001/api/docs/). In the same browser tab, execute `POST /api/auth/login` with your local customer's email and password. The browser stores the HttpOnly cookie. Then execute `POST /api/assistant/chat` with these request bodies in order:

```json
{"message":"مرحبا"}
```

Expect a short Arabic greeting with `mode: "none"` and an empty `products` array.

```json
{"message":"بدي ساعة وقلادة سوا بـ 500 ليرة"}
```

When matching stock exists, expect a combination with a current combined total no higher than 500 SYP. A catalog without a complete match should produce a clear explanation without a partial set.

```json
{"message":"Actually, increase my budget to 700 SYP.","history":[{"role":"user","content":"A watch and necklace together under 500 SYP."}]}
```

Expect the earlier product categories to carry forward with the new combined ceiling of 700 SYP.

```json
{"message":"بدي ساعة وقلادة، كل قطعة ما تتجاوز 300","budget":300,"budgetMode":"per-item"}
```

Expect every recommended item to cost at most 300 SYP. The combined total may exceed 300 SYP. Omit `budget` to infer it from recent conversation or send `"budget": null` to explicitly clear it. A combination returns `quantity` for each product and a backend-calculated `combinedTotal`.

## Limits and failure behavior

Each customer can send five requests per minute and have one operation in progress. The server allows 12 actual Gemini calls per rolling minute and 450 per Pacific calendar day, including one possible correction. Pacific midnight follows daylight saving changes. Counters are local to the server process, reset on restart, and exclude calls made outside CYVA. Constrained catalog and history keep prompts small. The entire operation has a 30-second deadline.

Missing configuration, timeouts, and provider failures affect only the assistant. The API returns HTTP 429 for rate limits or quota exhaustion and HTTP 503 when the service is unavailable. The backend checks current stock and prices. Its conservative checks may replace natural replies with a safe explanation without cards. Avoid sharing sensitive information in chat. The backend sends limited conversation and catalog context to Gemini and keeps no database transcript.
