# 13: Deployment & real debugging stories

## Deployment architecture

| Part | Host | Built with | Runs |
|---|---|---|---|
| Dashboard | **Vercel** | `npm run build` → `vite build` → static files in `dist/` | served from a CDN |
| API + widget.js | **Render** (web service) | `npm install --include=dev && npm run build` (`tsc`) | `npm start` → `node dist/server.js` |
| Database + vectors | **MongoDB Atlas** | the vector index created in the Atlas UI | managed |
| AI | **Gemini API** | API key on Render only | managed |

Both Vercel and Render **deploy automatically on every `git push`** to `main` (continuous deployment).

## Environment variables per environment

| Variable | Local (`.env`) | Production | Where |
|---|---|---|---|
| `VITE_API_URL` | `http://localhost:5001/api/v1` | `https://support-desk-ai-1.onrender.com/api/v1` | client: `client/.env` / Vercel |
| `CLIENT_URL` | `http://localhost:5173` | `https://support-desk-ai-seven.vercel.app` | server: `server/.env` / Render |
| `MONGODB_URI`, `GEMINI_API_KEY`, `JWT_SECRET` | secret | secret | server only |
| `VECTOR_MIN_SCORE` | `0.78` | `0.78` | server |
| `PORT` | 5001 | set by Render | server |

**Principle (12-factor app):** the **same code** runs everywhere; only configuration changes, and it comes from the environment.

### Build-time vs runtime variables
- **Server (Node):** `process.env.X` is read **at runtime**. Change it on Render → restart → done.
- **Client (Vite):** `import.meta.env.VITE_X` is **replaced with the literal value at build time**. Change it on Vercel → you must **rebuild/redeploy**. And because it ends up in the JavaScript file, **anyone can read it**: only the `VITE_` prefix gets exposed, which is why Vercel warned about "public prefixes".

## Render free tier facts
- **Sleeps after 15 minutes** without traffic; the next request takes about 50 seconds to wake it. Warm it up before a demo.
- **Ephemeral disk:** files written to `uploads/` disappear on restart or redeploy. Our chunks and embeddings are safe in MongoDB, so the bot keeps working; only the original PDF file is lost. A real fix is S3/Cloudinary (chapter 15).

---

## Debugging stories (use these in interviews)

Interviewers love "tell me about a bug you fixed". Use the **STAR** format: **S**ituation, **T**ask, **A**ction, **R**esult.

### Story 1: The bot never answered (missing vector index)
- **Situation:** Uploads succeeded and chunks were in MongoDB, but every question returned "I don't have information".
- **Action:** I wrote `scripts/debug-search.ts` to call the search directly and print raw results. `$vectorSearch` returned **nothing at all**, not even low scores. That meant the search itself wasn't running against an index. In Atlas, the vector index didn't exist on that cluster's `documentchunks` collection, even though I remembered creating one (it was on a different cluster/collection, or had been removed). `$vectorSearch` on a missing index **returns empty instead of throwing an error**.
- **Result:** I recreated the index with 768 dimensions, cosine, and `tenantId` as a filter field. Answers came back.
- **Lesson:** silent failures need observability. I now log the scores of every search.

### Story 2: Choosing the similarity threshold with data
- **Situation:** With a guessed threshold of 0.80, some correct questions were refused.
- **Action:** Used the debug script on questions I knew were answerable and ones I knew weren't. Relevant: **0.79–0.86**; irrelevant: **0.74–0.76**.
- **Result:** Set `VECTOR_MIN_SCORE=0.78` (in the gap), as an env var for tuning without deploys.
- **Lesson:** thresholds depend on the model and data; measure, don't guess.

### Story 3: The answers sounded like a robot
- **Situation:** Answers began "Based on the provided context…".
- **Action:** Rewrote the prompt: company assistant persona, "never mention context/documents", an exact fallback sentence (also used to detect unanswered questions), `temperature 0.2`.
- **Result:** Natural answers; "I don't know" became detectable, which powers the Unanswered tab.

### Story 4: Render build failed with 100 TypeScript errors
- **Situation:** `Cannot find module 'express'`, `Cannot find name 'process'` for every file.
- **Action:** The log showed the build command was just `tsc`: **`npm install` never ran**, so there was no `node_modules`. Also, TypeScript and `@types/*` are **devDependencies**, which a production install can skip.
- **Result:** Build command `npm install --include=dev && npm run build`, root directory `server`, start `npm start`.
- **Lesson:** read the **first** error, not the 100th; mass errors usually have one root cause.

### Story 5: Login failed only in production: a CORS trailing slash
- **Situation:** Local login worked; on Vercel, "Something went wrong".
- **Action:** First, the Network tab showed requests going to `localhost:5001`: `VITE_API_URL` wasn't set at build time. Fixed and redeployed. Still failing. I sent a preflight request with `curl` and read the response header:
  `access-control-allow-origin: https://support-desk-ai-seven.vercel.app/`, with a **trailing slash**. Browsers send `Origin` **without** one, and CORS compares origins **exactly**, so the browser blocked the response.
- **Result:** Removed the slash in `CLIENT_URL` on Render. Login worked.
- **Lesson:** an origin is `scheme://host:port`, no path, no slash. "Something went wrong" with no response usually means CORS or network, not the server logic.

### Story 6: Refreshing any page gave a 404 on Vercel
- **Situation:** Navigating inside the app worked; refreshing `/documents` showed Vercel's 404.
- **Cause:** In an SPA, `/documents` exists only in **React Router**, in the browser. On refresh, the browser asks Vercel for a file at `/documents`, and there isn't one.
- **Fix:** `client/vercel.json`:
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```
  Every path returns `index.html`; React Router then shows the right page.

### Story 7: The widget was blocked by our own security policy
- **Situation:** Opening `https://…onrender.com/test.html` showed no bubble; the console said: loading `http://localhost:5001/widget.js` *violates the following Content Security Policy directive: "script-src 'self'"*.
- **Cause:** The deployed `test.html` was an old version pointing to localhost, and **helmet** adds a CSP to every page our server sends, allowing only same-origin scripts.
- **Fix:** Use a relative URL `src="/widget.js"`. Real company sites aren't affected, because their server sets their own CSP.
- **Lesson:** CSP is working as designed; understand which server's headers apply to which page.

### Story 8: A file-name casing bug (that would break Linux)
- **Situation:** `TS1261: … differs from file name … only in casing` (`unansweredQuestions.tsx` vs `UnansweredQuestions.tsx`).
- **Why it matters:** macOS file systems are case-**insensitive** by default; Linux (Render, Vercel build machines) is case-**sensitive**. The import would work on my Mac and **fail in production**.
- **Fix:** Renamed the file properly (via a temporary name, so git notices the case change) and fixed the import. `forceConsistentCasingInFileNames` catches it at compile time.

## A debugging checklist that worked every time
1. **Reproduce** and read the **exact** error message (console, network tab, server log).
2. **Find which side** fails: browser (CORS, CSP), network (URL, DNS), server (status code, log), database, external API.
3. **Look at the raw request/response** (DevTools Network, `curl -i`) instead of guessing.
4. **Isolate** with a small script (`debug-search.ts`) that skips the UI.
5. Fix the **root cause**, then make it **observable** next time (logs, clearer errors).

## Check yourself
1. Why must Vercel redeploy after changing `VITE_API_URL`, but Render just restarts?
2. What happens to uploaded PDFs on Render's free plan? Is the bot affected?
3. Tell story 5 in under 60 seconds.
4. Why did refresh 404 on Vercel but not in `npm run dev`? (Vite's dev server already falls back to `index.html`.)
5. Why can a case-only file name difference work on a Mac but fail on Render?
