# 15: What I'd improve (honest weaknesses)

Interviewers trust candidates who know the limits of their own work. Knowing **why** something is a weakness, and **how** you'd fix it, scores better than pretending it's perfect.

## Small bugs found while writing this guide (quick fixes, good practice)

| # | Where | Problem | Fix |
|---|---|---|---|
| 1 | `server/src/server.ts` → `dashboardCors` | `"https//localhost:5173"` is missing the `:`. It never matches anything (harmless, but dead). | remove it, or make `CLIENT_URL` a comma-separated list |
| 2 | `chat.controller.ts` | after `chatSchema.safeParse`, it reads `const { widgetId, question } = req.body`: the **untrimmed** values, not `validation.data`. The `if (!widgetId …)` check after it is redundant. | `const { widgetId, question, sessionId } = validation.data;` |
| 3 | `auth.controller.ts` login | unknown company returns **403**, unknown user **401**: different codes leak which one failed. Inactive company has a distinct message. | return 401 and the same message for all credential failures |
| 4 | `models/Users.ts`, `models/Tenants.ts` | interfaces use `String` (the wrapper object type) instead of `string`; the role is typed as `String` not the union | use `string` and `"admin" \| "agent" \| "super_admin"` |
| 5 | `document-processing.service.ts` | `catch (error: any)` | `catch (error: unknown)` + a type guard for `status` |
| 6 | conversations `$group` | groups by `$toLower` only; trailing spaces make separate groups | `{ $toLower: { $trim: { input: "$messages.question" } } }` |
| 7 | `server/src/test-*.ts` | old experiment scripts are compiled into `dist/` | delete them or move them to `scripts/` |
| 8 | response shapes | most endpoints return `{ data }`, but `/users` and `/auth/me` return `{ users }` / `{ user }` | standardise on `{ success, data }` |

Fixing 1–6 is a nice 30-minute exercise. Try them yourself, then run `npx tsc --noEmit` in `server/`.

## RAG quality

| Improvement | Why |
|---|---|
| **Evaluation set** (30–50 questions with expected chunks/answers) | measure before/after every change: chunk size, threshold, prompt, model |
| **Sentence/paragraph-aware chunking** | fixed 1000-char windows cut sentences; recursive splitting keeps meaning together |
| **Hybrid search** (Atlas Search BM25 + vector, merged with reciprocal rank fusion) | exact terms: order numbers, product codes, names |
| **Reranking** top 20 → best 5 with a cross-encoder | better ordering than raw cosine |
| **LLM query rewriting** for follow-ups | turns "what about sale items?" into a full standalone question |
| **Citations** shown in the widget | trust and verifiability; we already return `sources` |
| **Store the embedding model/version per chunk** | safe migration when changing models |
| **Streaming answers** (SSE) | the reply appears word by word instead of after 2–3 seconds |
| **Semantic cache** for repeated questions | lower cost and latency |
| **OCR for scanned PDFs** | today we reject them with 422 |

## Architecture & scale

| Improvement | Why |
|---|---|
| **Background jobs** for uploads (BullMQ + Redis, or a managed queue) | no request timeouts, survives restarts, retries, progress; the `status` field is already there |
| **S3 / Cloudinary** for PDFs | Render's disk is ephemeral; files vanish on redeploy |
| **Redis-backed rate limiting** | the in-memory counter resets on restart and isn't shared across instances |
| **MongoDB transactions** for register (tenant + user) and upload | replace manual compensating deletes |
| **Cursor pagination** | `skip` slows down on deep pages |
| **Paid always-on hosting** | no 50-second cold start |

## Security

| Improvement | Why |
|---|---|
| **httpOnly, Secure, SameSite cookies + refresh tokens** | XSS can't read the token; short-lived access tokens limit damage |
| **Allowed-domains list per widget** | stop other sites embedding a company's widget (check `Origin` against the list) |
| **Per-widget / per-tenant quotas** | cap Gemini cost per company, not just per IP |
| **File magic-byte check** (`%PDF`) | mimetype is client-supplied |
| **Audit log** | who deleted which document or user |
| **Email verification + password reset** | standard for real SaaS |
| **Tenant-isolation tests** | automated proof that user A can never read B's ids |

## Frontend

| Improvement | Why |
|---|---|
| **RTK Query** (you already have Redux Toolkit) | caching, dedup, background refetch, cache invalidation; replaces most `useEffect` fetching |
| **Error boundary** | one crashing component shouldn't blank the whole dashboard |
| **Route-level code splitting** (`React.lazy`) | smaller first load |
| **Tests** (Vitest + React Testing Library, Playwright for end-to-end) | confidence when changing things |
| **Real-time conversations** (websockets) | new chats appear without refreshing |
| **"New chat" button in the widget** | let a visitor start fresh (clear the stored session) |

## Product features

- Human handoff (agent replies inside the widget)
- Analytics: questions per day, answer rate, top topics
- Multiple file types: Word, web pages, a manual FAQ editor
- Multi-language answers
- Billing and plans per tenant

## How to talk about this in an interview

> "It's an MVP, so I made deliberate trade-offs: synchronous processing, localStorage tokens, and fixed-size chunking. Each one is isolated, so it's easy to upgrade: the document `status` field already supports a background queue, the axios interceptor is the single place to switch to cookies, and chunking is one pure function. If I continued, I'd first build an evaluation set, because without measurement I can't prove that hybrid search or reranking actually helps."
