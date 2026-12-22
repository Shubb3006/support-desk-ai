# SupportDesk AI

**A multi-tenant AI customer-support chatbot that answers only from a company's own documents.**

A company signs up, uploads its FAQs and policies as PDFs, creates a chat widget and pastes one `<script>` tag on its website. Customers get instant answers built with **RAG (Retrieval-Augmented Generation)**. When the documents don't cover a question, the bot says so instead of guessing, and the question shows up in the dashboard so the team can fill the gap.

**Live app:** [support-desk-ai-seven.vercel.app](https://support-desk-ai-seven.vercel.app) · **API:** [support-desk-ai-1.onrender.com](https://support-desk-ai-1.onrender.com/api)

> The API runs on Render's free plan, so the first request after a quiet period can take up to a minute while the server wakes up.

![Landing page](docs/screenshots/landing.png)

| Log in | Sign up |
|---|---|
| ![Login page](docs/screenshots/login.png) | ![Register page](docs/screenshots/register.png) |

---

## Features

**For companies (dashboard)**
- **Multi-tenant:** every company's documents, widgets, chats and users are fully separated by `tenantId`.
- **Document upload:** PDFs are parsed, chunked, embedded and stored for vector search automatically.
- **Embeddable widgets:** each widget has its own name, colour and welcome message, and can be paused or deleted.
- **Conversations:** read every customer chat in full.
- **Unanswered questions:** the questions the bot couldn't answer, grouped and ranked by how often they're asked.
- **Overview analytics:** totals, answer rate, a 14-day message chart and the top unanswered questions, built with MongoDB aggregation pipelines.
- **Team and roles:** admins manage everything; agents can only read conversations.

**For customers (widget)**
- One-line install: `<script src=".../widget.js" data-widget-id="wdg_…" async></script>`
- Plain JavaScript with no dependencies, rendered inside a **Shadow DOM** so the host site's CSS can't break it (and it can't break theirs).
- Remembers the conversation across page loads, and goes full-screen on phones.

**UI**
- Animated landing page with a **live demo** that loads the real widget
- Split-screen auth pages, skeleton loaders, a responsive dashboard with a mobile drawer, and `prefers-reduced-motion` support

---

## How the RAG pipeline works

```mermaid
flowchart LR
    subgraph Ingestion["1. Upload (once per PDF)"]
        A[PDF] --> B[Extract text<br/>pdf-parse]
        B --> C[Split into chunks<br/>1000 chars, 200 overlap]
        C --> D[Embed each chunk<br/>gemini-embedding-001, 768 dims]
        D --> E[(MongoDB Atlas<br/>chunks + vectors)]
    end

    subgraph Answering["2. Every customer question"]
        Q[Question] --> QE[Embed the question]
        QE --> VS[$vectorSearch<br/>filtered by tenantId<br/>top 5, cosine]
        E -.-> VS
        VS --> F{Any chunk with<br/>score ≥ 0.80?}
        F -- no --> N["I don't know" answer<br/>saved as unanswered]
        F -- yes --> G[Gemini 2.5 Flash<br/>answers ONLY from the chunks]
        G --> R[Answer to the widget]
    end
```

**Why these choices**
- **Chunk overlap** keeps a sentence that falls on a chunk boundary present in both neighbouring chunks.
- **The `tenantId` filter inside `$vectorSearch`** means a company can never retrieve another company's text, even by accident.
- **The similarity threshold** (`VECTOR_MIN_SCORE`, default 0.80) stops weak matches from reaching the model, which is the main defence against made-up answers.
- **Low temperature (0.2)** and a strict prompt keep answers close to the source text.

---

## Architecture

```mermaid
flowchart TB
    subgraph Customer site
        W[widget.js<br/>Shadow DOM]
    end
    subgraph Vercel
        D[React dashboard<br/>Vite + Redux Toolkit]
    end
    subgraph Render
        API[Express 5 API<br/>TypeScript]
    end
    DB[(MongoDB Atlas<br/>+ Vector Search)]
    G[Google Gemini<br/>embeddings + LLM]

    W -- "public routes: CORS *" --> API
    D -- "JWT, CORS: dashboard only" --> API
    API --> DB
    API --> G
```

---

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Redux Toolkit, React Router v7, Axios |
| Backend | Node.js, Express 5, TypeScript, Mongoose, Zod, Multer, pdf-parse |
| AI | Google Gemini: `gemini-embedding-001` (embeddings), `gemini-2.5-flash` (answers) |
| Database | MongoDB Atlas with Atlas Vector Search |
| Security | JWT, bcrypt, Helmet (CSP), split CORS policies, express-rate-limit, role-based access |
| Hosting | Vercel (frontend), Render (API) |

## Security

- Passwords hashed with **bcrypt**; stateless **JWT** auth.
- **Role-based access** (`admin`, `agent`) enforced on the server, not just hidden in the UI.
- **Every query is scoped by `tenantId`** taken from the verified token, never from the request body.
- **Two CORS policies:** the widget's public routes accept any origin; the dashboard API accepts only the dashboard's own URL.
- **Rate limits:** 10 auth attempts per 15 minutes and 20 chat messages per minute per IP.
- **Uploads:** PDF only, 5 MB max; request bodies validated with **Zod**.

---

## API

| Method | Route | Access |
|---|---|---|
| POST | `/api/v1/auth/register` · `/auth/login` | public |
| GET | `/api/v1/auth/me` | logged in |
| GET · POST · DELETE | `/api/v1/documents` (`/upload`, `/:documentId`) | admin |
| GET · POST · PATCH · DELETE | `/api/v1/widgets` (`/:id`) | admin |
| GET | `/api/v1/widgets/public/:widgetId` | public (widget) |
| POST | `/api/v1/chat` | public (widget) |
| GET | `/api/v1/conversations` · `/unanswered` · `/:id` | admin, agent |
| GET · POST · PUT · DELETE | `/api/v1/users` (`/:userId`) | admin |
| GET | `/api/v1/stats` | admin |

---

## Run it locally

**You need:** Node.js 20+, a MongoDB Atlas cluster, and a Google Gemini API key.

### 1. Server
```bash
cd server
npm install
```
Create `server/.env`:
```env
PORT=5001
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/...
JWT_SECRET=<a long random string>
GEMINI_API_KEY=<your Gemini key>
CLIENT_URL=http://localhost:5173
# optional, default 0.80
VECTOR_MIN_SCORE=0.80
```
Then:
```bash
npm run dev
```

### 2. Atlas Vector Search index
In Atlas, create a **Vector Search** index named `document_chunks_vector_index` on the `documentchunks` collection:
```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "tenantId" }
  ]
}
```

### 3. Client
```bash
cd client
npm install
```
Create `client/.env`:
```env
VITE_API_URL=http://localhost:5001/api/v1
# optional: shows "Try the live demo" on the landing page
VITE_DEMO_WIDGET_ID=wdg_...
```
Then:
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173), create a company, upload a PDF (try [`docs/demo/Stride-Demo-Store-FAQ.pdf`](docs/demo/Stride-Demo-Store-FAQ.pdf)), create a widget and open `http://localhost:5001/test.html` to chat with it.

### 4. Turn on the live demo (optional)
The landing page's **"Try the live demo"** button loads the real widget for a demo store. It only appears when `VITE_DEMO_WIDGET_ID` is set.
1. Register a demo company (for example "Stride Demo Store").
2. Upload [`docs/demo/Stride-Demo-Store-FAQ.pdf`](docs/demo/Stride-Demo-Store-FAQ.pdf). It's a fictional shoe store with shipping, returns, sizes and payment answers.
3. Create a widget and copy its ID (`wdg_…`).
4. Set `VITE_DEMO_WIDGET_ID=wdg_…` in `client/.env` (restart Vite) and in Vercel → Project → Settings → Environment Variables (then redeploy).

Good questions to try: *"Do you ship to Canada?"*, *"What's your return policy?"*, *"Can I pay with UPI?"*. *"Do you sell gift cards?"* isn't covered, so it shows the "I don't know" path and appears under Unanswered questions.

---

## Project structure

```
client/                 React dashboard + landing page
  src/pages/            Landing, Login, Register, Overview, Documents, Widgets, Conversations, Team
  src/components/       AuthLayout, InputFields, Skeletons, modals …
  src/layout/           Dashboard sidebar + mobile drawer
  src/store/            Redux Toolkit auth slice
  src/lib/              Axios instance, roles, demo widget loader
server/
  src/routes/           Express routers
  src/controllers/      Request handlers
  src/services/         pdf → chunk → embedding → vector search → answer (the RAG pipeline)
  src/models/           Mongoose models (Tenant, User, Document, DocumentChunk, Widget, Conversation)
  src/middlewares/      JWT auth + role checks
  public/widget.js      The embeddable chat widget
docs/
  guide/                Step-by-step learning guide for the whole project
  demo/                 Sample FAQ PDF for the demo store
```

## Possible next steps

- Stream answers word by word (Server-Sent Events)
- Restrict each widget to a list of allowed domains
- A settings page (company name, password change)
