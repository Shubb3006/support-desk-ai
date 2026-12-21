# 01: Architecture (the big picture)

## The idea

SupportDesk AI has **three users** and **three pieces of software**.

**Users**
- **Company admin**: signs up, uploads PDFs, creates widgets, manages the team
- **Agent**: a company employee who reads conversations
- **Customer (visitor)**: someone on the company's website who chats with the bot. They never log in.

**Software**
1. **Dashboard** (`client/`): React app for admins and agents. Hosted on **Vercel**.
2. **API server** (`server/`): Express + TypeScript. Hosted on **Render**. It also serves `widget.js`.
3. **Widget** (`server/public/widget.js`): plain JavaScript that runs **on the company's website**.

**External services**
- **MongoDB Atlas**: stores tenants, users, documents, chunks (with vectors), widgets and conversations. Also does the **vector search**.
- **Google Gemini**: two models. `gemini-embedding-001` turns text into vectors; `gemini-2.5-flash` writes answers.

```
                 ┌───────────────────────────── Vercel ─────┐
 Admin / Agent ─▶│  React dashboard (client/)                │
                 └───────────────┬──────────────────────────┘
                                 │ HTTPS + JWT (Authorization: Bearer …)
                                 ▼
 Customer on    ┌──────────────── Render ────────────────────┐        ┌──────────────┐
 acme.com  ────▶│ Express API  (server/)                      │──────▶ │ Gemini        │
 (widget.js)    │  /auth /users /documents /widgets           │        │ embeddings +  │
  no login      │  /conversations  (private, JWT)             │◀────── │ answers       │
                │  /chat  /widgets/public  (public)           │        └──────────────┘
                │  /widget.js  (static file)                   │
                └───────────────┬─────────────────────────────┘
                                │ Mongoose
                                ▼
                ┌──────────── MongoDB Atlas ──────────────────┐
                │ tenants users documents documentchunks       │
                │ widgets conversations  + vector search index │
                └─────────────────────────────────────────────┘
```

## Multi-tenant SaaS: the key words

- **SaaS**: software as a service. Many companies use **one** deployed app.
- **Tenant**: one customer company. In our code it's the `Tenant` model.
- **Multi-tenant**: all companies share the same server and database, but **each company only ever sees its own data**.
  We do that by putting a `tenantId` on **every** record and filtering on it in **every** query.

This is called the **shared database, shared schema** model (pool model). The alternatives are a separate database per company (silo model). We chose shared because it's cheap and simple; the cost is that one missing `tenantId` filter is a data leak, so we must be disciplined (chapter 08).

## The data model

```
Tenant (company)  ── slug "acme-shoes", status active/inactive
  ├── User          name, email, password hash, role admin|agent
  ├── Document      PDF metadata: originalName, size, status processing|processed|failed
  │     └── DocumentChunk   text (≈1000 chars) + embedding [768 numbers]
  ├── Widget        widgetId "wdg_…", name, isActive, welcomeMessage, primaryColor
  └── Conversation  sessionId, widgetId, messages[{question, answer, answered, createdAt}]
```

Every collection below `Tenant` has a `tenantId` field.

## The four main flows

### Flow 1: sign up and log in
```
RegisterPage → POST /auth/register → zod validate → create Tenant + admin User
             → bcrypt hash password → sign JWT {userId, tenantId, role} → return token
Client stores token in localStorage, puts user + company in Redux.
```

### Flow 2: upload a PDF (ingestion)
```
DocumentsPage → POST /documents/upload (multipart) → auth → role admin → multer saves file
 → Document {status: processing} → pdf-parse extracts text → split into chunks
 → Gemini embeds each chunk → insertMany DocumentChunk → Document {status: processed}
```

### Flow 3: a customer asks a question (RAG)
```
widget.js → POST /chat {widgetId, question, sessionId}
 → rate limit → zod → find Widget → active? → find Tenant → active?
 → load last 4 messages of this session (for follow-ups)
 → embed question → $vectorSearch filtered by tenantId → keep score ≥ 0.78
 → none? reply "Sorry, I don't have information…" (answered: false)
 → else Gemini answers from those chunks
 → save message in Conversation (upsert) → return {answer, sessionId}
```

### Flow 4: an admin reads conversations
```
ConversationsPage → GET /conversations?page=1  (list, last message only)
                  → GET /conversations/:id       (one full chat)
                  → GET /conversations/unanswered (grouped questions the bot couldn't answer)
```

## Folder map

```
server/
  src/
    server.ts              app setup: helmet, static, CORS, json, routes, errors
    config/  db.ts multer.ts
    models/  Tenants Users Document DocumentChunk Widget Conversation
    middlewares/ auth.middleware.ts  role.middleware.ts
    routes/  one file per resource
    controllers/ request → validation → DB/services → response
    services/  pdf, chunk, embedding, document-processing, chunk-storage,
               vector-search, answer-generation, rag
  public/  widget.js  test.html
  scripts/ debug-search.ts

client/src/
  main.tsx       mounts React + Redux Provider
  App.tsx        all routes
  store/         Redux: store, authSlice, typed hooks
  lib/           api (axios), roles, time helpers
  layout/        DashboardLayout (sidebar + Outlet)
  components/    ProtectedRoute, RoleRoute, modals, CopyButton…
  pages/         Login Register Documents Widgets Conversations User(Team)
```

## Layered backend: routes → controllers → services

| Layer | Job | Example |
|---|---|---|
| **Route** | URL + method + which middlewares run | `router.post("/upload", authMiddleware, authorizeRoles("admin"), upload.single("file"), uploadDocument)` |
| **Middleware** | cross-cutting checks | `authMiddleware` sets `req.auth`; `authorizeRoles` checks the role |
| **Controller** | HTTP: read the request, validate, call services, send the response | `uploadDocument` |
| **Service** | business logic, no `req`/`res` | `processPdf`, `askQuestion` |
| **Model** | data shape + DB access | `DocumentChunk` |

**Why:** services can be tested and reused without HTTP. Our `scripts/debug-search.ts` calls the services directly, with no server running.

## Check yourself
1. Name the three pieces of software and where each is hosted.
2. Why can't the customer's `tenantId` come from the widget's request body?
3. What is a tenant? What does "multi-tenant" mean in one sentence?
4. Trace flow 3 out loud, step by step.
5. Why are services separate from controllers?
