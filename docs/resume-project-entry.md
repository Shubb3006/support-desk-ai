# SupportDesk AI: project entry for Shubham's résumé

Add this to the project pool (`resume-projects.md`) used by the company-tailored résumé workflow.
Every fact below is taken from this repository and its live deployment. **No user counts, traffic or business-impact numbers exist for this project, so none are claimed.**

---

## Entry (same format as the other projects)

**SupportDesk AI: Multi-Tenant AI Support Chatbot (SaaS)** Dec 2026
Tech: React, TypeScript, Redux Toolkit, Tailwind CSS, Node.js, Express, MongoDB Atlas Vector Search, Google Gemini, JWT
Live: support-desk-ai-seven.vercel.app | Code: github.com/Shubb3006/support-desk-ai

- Built a multi-tenant SaaS where companies upload PDFs and embed a one-line chat widget that answers customers from their own documents using RAG (retrieval-augmented generation)
- Built the RAG pipeline: PDF text extraction, 1,000-character chunks with overlap, 768-dimension Gemini embeddings, and MongoDB Atlas vector search filtered by company so tenants never see each other's data
- Measured similarity scores for answerable and unanswerable questions and set a 0.78 cutoff so the bot declines instead of guessing; questions the bot can't answer are logged to an "Unanswered" dashboard for the company
- Built an embeddable chat widget in plain JavaScript with Shadow DOM, XSS-safe rendering and session memory, plus a React/Redux admin dashboard with role-based access (admin/agent), team management and conversation history

---

## Bullet pool (pick 2–4 by job focus)

**AI / LLM / RAG roles**
- Built a RAG pipeline with Google Gemini embeddings (768 dimensions) and MongoDB Atlas `$vectorSearch`, pre-filtered by tenant ID
- Tuned retrieval with a similarity threshold chosen from measured score distributions (relevant 0.79–0.86, irrelevant 0.74–0.76)
- Wrote a grounded prompt with a fixed fallback reply, low temperature and prompt-injection rules, and passed recent conversation history so follow-up questions work
- Embedded document chunks in batches of 5 with retry and exponential backoff on API rate limits (HTTP 429)

**Backend / Node.js roles**
- Designed a multi-tenant data model in MongoDB with a tenant ID on every record and compound indexes for tenant-scoped queries
- Secured the API with JWT authentication, bcrypt password hashing, role-based middleware, zod input validation, helmet headers, split CORS policies and rate limiting
- Stored chat history with a single atomic upsert (`$push` with `$slice`, `$inc`) and built a MongoDB aggregation that groups unanswered questions by frequency
- Handled PDF uploads with multer (type and size limits, random file names) and cleaned up partial data when processing failed

**Frontend / React roles**
- Built a responsive React + TypeScript dashboard with Redux Toolkit auth state, protected and role-based routes, and optimistic updates with rollback
- Built paginated conversation views with a list/detail layout and race-condition-safe data fetching
- Built a framework-free embeddable widget using Shadow DOM for style isolation and DOM-only rendering to prevent XSS on customer websites

**Full stack / DevOps**
- Deployed the React client on Vercel and the TypeScript API on Render with MongoDB Atlas, using per-environment configuration
- Debugged production issues including a CORS origin mismatch, SPA route 404s and a Content Security Policy block

---

## Skills this project newly proves (add only if the job asks)
- **AI / LLM:** RAG, embeddings, vector search (MongoDB Atlas Vector Search), Google Gemini API, prompt engineering
- **State management:** Redux Toolkit
- **Back end:** zod validation, multer file uploads, rate limiting, helmet, multi-tenant architecture
- **Databases:** MongoDB aggregation pipelines, indexing (MongoDB is already listed; this gives it real depth)

## Suggested summary line (when the job involves AI)
> Full stack developer with 2+ years of experience in Node.js, React.js and TypeScript, who recently built and deployed a multi-tenant AI support chatbot using RAG, Google Gemini and MongoDB Atlas vector search.

## Ranking note for tailoring
- **AI/LLM, SaaS, customer-support or chatbot companies:** put this project **first**. It's the strongest one in the pool.
- **General full-stack / MERN roles:** keep it in the top 2.
- On a one-page résumé, the Expense Manager or E-commerce Platform is the first one to shorten to make room.
