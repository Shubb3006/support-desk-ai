# 06: The Express backend

## The idea

**Express** is a small Node.js web framework. A request goes through a **chain of middleware functions**, in the order you registered them, until one sends a response.

```
request → helmet → static files → CORS → express.json → router → [auth → role → multer] → controller → response
                                                                                     ↘ error → error handler
```

A middleware has the shape `(req, res, next) => { … }`. It can:
- **end** the request: `res.status(401).json(...)`, without calling `next()`
- **pass it on**: `next()`
- **report an error**: `next(err)`, which jumps to the error handler

## `server.ts`, top to bottom

### 1. Load env first
```ts
import "dotenv/config";   // must be the FIRST import
```
Other modules (like `embedding.service.ts`) read `process.env.GEMINI_API_KEY` **when they're imported**. If dotenv loaded later, they'd see `undefined`. On Render there's no `.env` file; the variables are set by the platform, and dotenv simply finds nothing to add.

### 2. Trust the proxy
```ts
app.set("trust proxy", 1);
```
On Render, requests arrive through Render's proxy. Without this, `req.ip` is the **proxy's** IP for **every** visitor, so the rate limiter would treat the whole internet as one user, and block everyone after 20 messages. `1` = trust exactly one proxy hop and read the real client IP from `X-Forwarded-For`.

### 3. Helmet: security headers
```ts
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
```
Helmet sets about a dozen HTTP headers that tell browsers to be stricter:
| Header | Protects against |
|---|---|
| `Content-Security-Policy` | XSS: only scripts from allowed origins can run (this blocked `localhost` in `test.html`, chapter 13) |
| `X-Content-Type-Options: nosniff` | browser guessing a file's type and running it as a script |
| `Strict-Transport-Security` | downgrade to plain HTTP |
| `X-Frame-Options` / `frame-ancestors` | clickjacking (embedding our pages in an invisible iframe) |
| `Cross-Origin-Resource-Policy` | other sites loading our files; we set **`cross-origin`** so company websites **can** load `widget.js` |

### 4. Static files
```ts
app.use(express.static(path.join(__dirname, "..", "public")));
```
Serves `public/widget.js` at `/widget.js`. `__dirname` is the folder of the running file (`dist/` in production), so `..` + `public` works both in dev (`src/`) and prod (`dist/`).

### 5. Split CORS
```ts
const publicCors    = cors({ origin: "*", methods: ["GET", "POST"] });
const dashboardCors = cors({ origin: [CLIENT_URL, ...] });

app.use((req, res, next) => {
    if (isPublicRoute(req.path)) publicCors(req, res, next);
    else dashboardCors(req, res, next);
});
```
**What CORS is:** browsers block JavaScript on site A from reading responses from site B, unless B says it's allowed with `Access-Control-Allow-Origin`. For non-simple requests (JSON body, `Authorization` header), the browser first sends an **`OPTIONS` preflight** to ask.

| Routes | Who calls them | Policy |
|---|---|---|
| `/api/v1/chat`, `/api/v1/widgets/public/*` | any company's website, through the widget | `*` (anyone) |
| everything else | only our dashboard | only `CLIENT_URL` |

**Important:** CORS is **not** authentication. It only controls what *browsers* let pages read. `curl` and Postman ignore it. The real protection for private routes is the **JWT**. CORS on the dashboard routes is an extra layer that stops other websites using a logged-in user's browser against our API.

### 6. Body parsing with a limit
```ts
app.use(express.json({ limit: "100kb" }));
```
Parses JSON bodies into `req.body`. The limit stops someone sending a 500 MB JSON to exhaust memory.

### 7. Routes, mounted under a version prefix
```ts
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/chat", chatRoutes);
// …
```
**`/v1`** = API versioning. If we ever change response shapes, `/v2` can exist while old widgets keep using `/v1`. Embedded widgets on customer sites can't all be updated at once, so this matters for us.

### 8. 404 and the central error handler
```ts
app.use((_req, res) => res.status(404).json({ success: false, message: "Route not found" }));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {   // 4 params!
    if (err instanceof multer.MulterError) { … 400 … }
    if (err instanceof Error && err.message === "Only PDF files are allowed") { … 400 … }
    if (err instanceof SyntaxError && "body" in err) { … 400 "Invalid JSON" … }
    console.error("Unhandled error:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
});
```
- Express recognises an error handler by having **exactly 4 parameters**. That's why `_next` is there even though unused.
- `err: unknown` forces us to **check the type** (`instanceof`) before using it (chapter 09).
- **Never send internal error details to the client** (stack traces, DB messages): they help attackers. Log them on the server instead.

### 9. Start only after the DB connects
```ts
const startServer = async () => { await connectDB(); app.listen(PORT, …); };
```
Otherwise the first requests would fail with DB errors.

## Routes and middleware chains

```ts
// document.route.ts
router.get("/",            authMiddleware, authorizeRoles("admin"), getAllDocuments);
router.post("/upload",     authMiddleware, authorizeRoles("admin"), upload.single("file"), uploadDocument);
router.delete("/:documentId", authMiddleware, authorizeRoles("admin"), deleteDocument);
```
Reading a route tells you its whole security story. `:documentId` is a **route parameter** → `req.params.documentId`.

`authorizeRoles` is a **middleware factory**: a function that **returns** a middleware, so you can configure it:
```ts
const authorizeRoles = (...allowedRoles: userRole[]) =>
    (req: Request, res: Response, next: NextFunction): void => {
        if (!req.auth) { res.status(401)…; return; }
        if (!allowedRoles.includes(req.auth.role)) { res.status(403)…; return; }
        next();
    };
```
`...allowedRoles` is a **rest parameter**: `authorizeRoles("admin", "agent")` → `["admin", "agent"]`.

## Validation with zod

```ts
const chatSchema = z.object({
    widgetId: z.string().trim().min(1).max(100),
    question: z.string().trim().min(1, "Question is required").max(500, "Question is too long (max 500 characters)"),
    sessionId: z.string().uuid().optional(),
});

const validation = chatSchema.safeParse(req.body);
if (!validation.success) {
    res.status(400).json({ success: false, message: "Invalid chat request",
                           errors: validation.error.flatten().fieldErrors });
    return;
}
const { sessionId } = validation.data;     // typed and cleaned
```
- **Why validate:** `req.body` is whatever the client sent. TypeScript types **disappear at runtime**, so they can't protect you from bad input. zod checks it **at runtime**.
- `safeParse` returns `{ success, data | error }` instead of throwing.
- `.trim()`, `.toLowerCase()` **transform** the data: emails are normalised before lookup.
- `.max(500)` on the question limits cost (tokens) and abuse.
- `.uuid()` on `sessionId` stops random strings being used as conversation keys.
- `flatten().fieldErrors` → `{ email: ["Invalid email"] }`, easy for the form to show under each field.
- zod schemas also **produce TS types**: `z.infer<typeof chatSchema>`.

**Mass assignment protection:** in `user.controller.ts` the update schema only allows `name`, `email`, `role`, `password`. A user can't send `{ "tenantId": "someone-else" }` and move themselves into another company, because unknown keys are dropped.

## Rate limiting

```ts
// chat.route.ts: 20 messages per minute per IP
const chatLimiter = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
                                message: { success: false, message: "Too many messages. Please wait a minute and try again." } });
router.post("/", chatLimiter, chatWithBot);

// auth.route.ts: 10 attempts per 15 minutes per IP
router.post("/login", authLimiter, login);
```
| Route | Protects against |
|---|---|
| `/chat` | someone spamming the public endpoint and running up the **Gemini bill** (each message = paid API calls) |
| `/auth/login`, `/register` | **brute-force** password guessing; mass fake signups |

`standardHeaders` sends `RateLimit-*` headers so clients know when to retry. The widget shows a friendly message on 429.
**Limitation:** the counter is in **memory**: it resets on restart and isn't shared across multiple servers. At scale, use a **Redis** store.

## HTTP status codes we use (know these)

| Code | Meaning | Our example |
|---|---|---|
| 200 | OK | login, chat answer |
| 201 | Created | register, upload, create widget |
| 204 | No Content | CORS preflight |
| 400 | Bad Request | zod validation failed, invalid id, bad JSON |
| 401 | Unauthenticated (who are you?) | missing/expired token, wrong password |
| 403 | Forbidden (I know you, but no) | agent calling an admin route, inactive widget/company |
| 404 | Not Found | widget id doesn't exist, or belongs to another tenant |
| 409 | Conflict | email or company already registered |
| 422 | Unprocessable | PDF has no readable text |
| 429 | Too Many Requests | rate limit |
| 500 | Server error | unexpected failure |

**Returning 404 for another tenant's resource** (instead of 403) is deliberate: it doesn't even reveal that the id exists.

## Consistent response shape

Every response has `success: boolean` and `message` (and `data`/`errors`). The client's `getErrorMessage` relies on `error.response.data.message`. Consistency makes the frontend simpler.
*(Honest note: a few endpoints return `{ user }` or `{ users }` instead of `{ data }`. A full cleanup would standardise them.)*

## Check yourself
1. What 3 things can a middleware do?
2. Why must `dotenv/config` be the first import?
3. What does `trust proxy` fix, and what breaks without it on Render?
4. Is CORS a security feature for your API? What *does* protect private routes?
5. Why are `/chat` and `/widgets/public` CORS `*`?
6. Why validate with zod when you already have TypeScript?
7. How does Express know a function is an error handler?
8. 401 vs 403: give an example of each from this project.
9. Why is the rate-limit store in memory a problem with 3 servers?
