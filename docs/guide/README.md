# SupportDesk AI: the complete learning guide

This guide explains **everything** in this project, module by module, using the real code.
It is written for someone who built the project step by step but wants to **truly understand it**
and **defend it in interviews**.

> Live: https://support-desk-ai-seven.vercel.app · API: https://support-desk-ai-1.onrender.com
> Code: https://github.com/Shubb3006/support-desk-ai

---

## How to use this guide

Read the chapters **in order**. Each chapter has:

1. **The idea**: the concept in plain words, with no code yet
2. **In our project**: the real code, with line-by-line notes
3. **Why we did it this way**: the decisions and their alternatives
4. **Check yourself**: questions to answer out loud *without looking*

The last two chapters are the **interview question bank** and **what I'd improve**.

---

## Chapters

| # | Chapter | What you learn |
|---|---|---|
| 01 | [Architecture](01-architecture.md) | the big picture: every part, and how a request flows |
| 02 | [RAG fundamentals](02-rag-fundamentals.md) | LLMs, embeddings, vectors, similarity, chunking: the theory |
| 03 | [Ingestion pipeline](03-ingestion-pipeline.md) | PDF → text → chunks → embeddings → MongoDB |
| 04 | [Vector search](04-vector-search.md) | `$vectorSearch`, ANN, the score cutoff, tenant filter |
| 05 | [Answer generation](05-answer-generation.md) | the prompt, hallucination, temperature, follow-up questions |
| 06 | [Express backend](06-backend-express.md) | middleware, routing, validation with zod, CORS, helmet, rate limiting |
| 07 | [MongoDB & Mongoose](07-database-mongodb.md) | schemas, indexes, upserts, `$push`/`$slice`, aggregation |
| 08 | [Auth, roles & security](08-auth-security.md) | bcrypt, JWT, roles, multi-tenancy, XSS, secrets |
| 09 | [TypeScript](09-typescript.md) | every TS feature used, with our code |
| 10 | [React](10-react.md) | components, state, effects, race conditions, optimistic updates, routing |
| 11 | [Redux Toolkit](11-redux.md) | store, slice, thunk, typed hooks, the auth flow |
| 12 | [The embeddable widget](12-widget.md) | `widget.js`: IIFE, Shadow DOM, `currentScript`, localStorage |
| 13 | [Deployment & debugging stories](13-deployment-debugging.md) | Render, Vercel, env vars, and 6 real bugs we fixed |
| 14 | [Interview question bank](14-interview-qa.md) | 100+ questions with answers |
| 15 | [What I'd improve](15-improvements.md) | honest weaknesses and the next steps |

---

## A 7-day study plan

| Day | Read | Then do this |
|---|---|---|
| 1 | 01, 02 | Draw the architecture diagram from memory on paper. Explain RAG to a friend in 2 minutes. |
| 2 | 03, 04 | Run `npx tsx scripts/debug-search.ts "your question"` in `server/` and look at the real scores. |
| 3 | 05 | Change `temperature` to 1.0 locally, ask the same question 3 times, compare. Change it back. |
| 4 | 06, 07, 08 | Trace a login request through the code: route → controller → zod → bcrypt → jwt. |
| 5 | 09, 10, 11 | Trace what happens when you refresh the dashboard: `main.tsx` → `fetchMe` → `ProtectedRoute`. |
| 6 | 12, 13 | Open DevTools on a page with the widget. Find the shadow root and the localStorage keys. |
| 7 | 14, 15 | Answer every question in 14 **out loud**. Record yourself. Fix weak answers. |

---

## The 30-second pitch (memorise this)

> "I built a multi-tenant SaaS support chatbot. A company signs up, uploads its PDFs, and gets a
> one-line script to embed a chat widget on its website. When a customer asks a question, the
> server turns it into an embedding, runs a vector search in MongoDB Atlas, **filtered to that
> company's documents only**, and sends the best matching chunks to Gemini with a strict prompt,
> so the answer comes only from the company's own content. If nothing relevant is found, the bot
> says so instead of guessing, and the question shows up in an 'Unanswered' dashboard so the
> company knows which documents are missing. It's TypeScript end to end: Express and Mongoose on
> the back, React, Redux Toolkit and Tailwind on the front, deployed on Render and Vercel."

## The 2-minute version adds

- **Why RAG, not fine-tuning:** documents change daily, each company needs its own knowledge, and you need to stop the model inventing things.
- **Tenant isolation:** every query carries `tenantId` *from the server* (from the JWT or the widget's record), never from the client.
- **The score threshold:** I measured real scores (relevant 0.79–0.86, irrelevant 0.74–0.76) and picked 0.78.
- **The widget:** plain JavaScript inside Shadow DOM, so it can't break, or be broken by, the host website's CSS; `textContent` only, so no XSS.
- **One real bug story:** for example, the CORS trailing slash (chapter 13).
