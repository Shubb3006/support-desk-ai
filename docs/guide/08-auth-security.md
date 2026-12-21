# 08: Auth, roles & security

## Authentication vs authorization

| | Question | Our tool |
|---|---|---|
| **Authentication** | *Who are you?* | password (bcrypt) → **JWT** → `authMiddleware` |
| **Authorization** | *What may you do?* | `role` → `authorizeRoles` + `tenantId` filter on every query |

## 1. Passwords: bcrypt

```ts
const passwordHash = await bcrypt.hash(password, 12);          // register
const ok = await bcrypt.compare(password, user.password);      // login
```
- **Hashing** is one-way: you can't get the password back from the hash. We store only the hash.
- **Why not SHA-256?** It's designed to be **fast**: an attacker with a leaked database can try billions of guesses per second. **bcrypt is deliberately slow** and tunable.
- **12 = the cost factor:** 2¹² rounds. Each +1 doubles the time. About 250 ms per hash: fine for one login, terrible for an attacker guessing millions.
- **Salt:** bcrypt adds a random salt per password, stored inside the hash string. Two users with the password `hello123` get **different** hashes, so precomputed "rainbow tables" don't work.
- `password: z.string().min(8).max(72)`: **bcrypt only uses the first 72 bytes**, so longer passwords give a false sense of security. We reject them clearly.

## 2. JWT (JSON Web Token)

```ts
const token = jwt.sign(
    { userId: user._id.toString(), tenantId: tenant._id.toString(), role: user.role },   // payload
    jwtSecret,                                                                            // secret
    { expiresIn: "1d" }
);
```
A JWT has 3 parts: `header.payload.signature`, each Base64URL-encoded.
```
eyJhbGciOiJIUzI1NiJ9 . eyJ1c2VySWQiOiI2N…  . 3q2-7Zx…
     header                payload              signature = HMAC-SHA256(header.payload, JWT_SECRET)
```
- **The payload is NOT encrypted.** Anyone can decode it (try jwt.io). Never put secrets or passwords in it.
- **The signature** proves the server created it and nobody changed it. If someone edits `role: "agent"` → `"admin"`, the signature no longer matches and `jwt.verify` throws.
- Only someone with `JWT_SECRET` can create valid tokens. That's why it's a secret on Render and **never** in git.
- **Stateless:** the server doesn't store sessions; the token carries the identity. Easy to scale to many servers.
- **`expiresIn: "1d"`:** a stolen token stops working after a day.

## 3. `authMiddleware`: verifying every request

```ts
const authHeader = req.headers.authorization;
if (!authHeader || !authHeader.startsWith("Bearer ")) → 401

const token = authHeader.split(" ")[1];
decoded = jwt.verify(token, jwtSecret);                 // throws if forged or expired → 401

if (typeof decoded === "string" || typeof decoded.userId !== "string" || …) → 401   // shape check

const user = await User.findOne({ _id: payload.userId, tenantId: payload.tenantId });   // ①
if (!user) → 401

const tenant = await Tenant.findById(user.tenantId);
if (!tenant || tenant.status !== "active") → 403                                         // ②

req.auth = { userId: user._id.toString(), tenantId: user.tenantId.toString(), role: user.role };   // ③
next();
```
- ① **We re-check the database**, not just the token. If an admin **deletes** an agent or **changes their role**, the old token stops working **on the next request**, instead of after 1 day. Cost: one extra DB read per request. Pure stateless JWT skips this and can't revoke tokens.
- ② A suspended company is locked out immediately.
- ③ The role comes from the **database**, not the token, so a role change applies at once.
- `req.auth` is added via **declaration merging** (chapter 09) so TypeScript knows about it.

## 4. Roles

| Role | Can |
|---|---|
| **admin** | everything: documents, widgets, team, conversations |
| **agent** | conversations only |
| super_admin | reserved for a future platform owner |

**Server (the real security):**
```ts
router.post("/upload", authMiddleware, authorizeRoles("admin"), upload.single("file"), uploadDocument);
```
**Client (just UX):**
```tsx
<Route element={<RoleRoute allow={["admin"]} />}>
    <Route path="/documents" element={<DocumentsPage />} />
</Route>
```
`RoleRoute` hides pages an agent can't use, and the sidebar filters links by role. **But an attacker can change anything in their browser.** If the server didn't check, an agent could call `POST /documents/upload` with Postman. **Rule: the client decides what to show; the server decides what's allowed.**

### Team rules (`user.controller.ts`)
- An admin can't **delete themselves** (the company would lose its only admin).
- Every user lookup includes `tenantId`: an admin of company A can't edit users of company B even if they guess an id.
- On update, the client sends only changed fields; zod allows only known fields (no `tenantId` change).

## 5. Multi-tenancy: tenant isolation (the #1 security property)

**Rule:** `tenantId` comes **only** from a trusted server-side source, and **every** query includes it.

| Entry point | Where `tenantId` comes from |
|---|---|
| dashboard requests | `req.auth.tenantId` ← verified JWT ← DB user |
| public chat | `widget.tenantId` ← DB lookup of the `widgetId` |

Examples in our code:
```ts
DocumentModel.find({ tenantId })                                  // list
DocumentModel.findOne({ _id: documentId, tenantId })              // single item: id AND tenant
Conversation.findOne({ _id: id, tenantId })
DocumentChunk.aggregate([{ $vectorSearch: { filter: { tenantId: { $eq: … } } } }])
```
The pattern `findOne({ _id, tenantId })` prevents **IDOR** (Insecure Direct Object Reference): changing an id in the URL to see someone else's data. If the id belongs to another company, the query finds nothing → 404.

**The widget can't be used to read another company's data:** the visitor only sends `widgetId` and a question. The server looks up the widget and uses **its** tenant. The `widgetId` is public anyway (it's in the website's HTML); it identifies, it doesn't authorize anything private.
`widgetId` = `wdg_` + 16 random bytes (`randomBytes(16)`) → unguessable, unlike sequential ids.

## 6. Where the token lives on the client

```ts
localStorage.setItem("token", token);
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});
```
| localStorage + `Authorization` header (ours) | httpOnly cookie |
|---|---|
| simple, works across domains (Vercel ↔ Render) | JavaScript **can't read it**, so XSS can't steal it |
| **XSS can read it** | needs CSRF protection (`SameSite`, CSRF token); cross-domain cookie setup is harder |
| no CSRF risk (the browser doesn't attach it automatically) | |

**Interview line:** *"I used localStorage for simplicity across two domains, and reduced XSS risk by never using innerHTML and relying on React's escaping. For production I'd move to httpOnly, Secure, SameSite cookies with short-lived access tokens and refresh tokens."*

## 7. XSS (Cross-Site Scripting)

**XSS** = getting the victim's browser to run the attacker's JavaScript (steal tokens, act as the user).
Where could it come from here? **The bot's answers** (from PDFs and the model) and **customers' questions** (shown in the dashboard).
- **Dashboard:** React escapes text in `{…}` by default. We never use `dangerouslySetInnerHTML`.
- **Widget:** `textContent` and `createTextNode` only; the `**bold**` formatter builds `<strong>` elements in code, never parses HTML.
- **Helmet's CSP** on our own pages limits which scripts can run.

## 8. Secrets and configuration

- Secrets (`MONGODB_URI`, `GEMINI_API_KEY`, `JWT_SECRET`) live in `server/.env` locally and in Render's environment in production. `.env` is in `.gitignore`.
- **Anything in the React bundle is public.** `VITE_API_URL` is fine there; an API key would not be. That's why all Gemini calls happen on the server.
- The server **fails fast** if a secret is missing (`throw new Error("JWT_SECRET is not configured")`) instead of running insecurely.

## 9. Error messages that don't leak

Login returns the **same** message for "no such company", "no such user" and "wrong password": `"Invalid company, email or password"`. Different messages would let an attacker discover which emails exist (**user enumeration**).
*(Honest note: one branch returns 403 instead of 401, and inactive tenants get a distinct message; a full cleanup would make the status codes identical too.)*

## Security checklist (what we did)

- [x] bcrypt cost 12, 72-byte limit
- [x] JWT with expiry, verified on every request, user re-checked in DB
- [x] role checks on the server; UI role checks only for UX
- [x] `tenantId` from trusted sources only, on every query, including vector search
- [x] zod validation on every input; unknown fields dropped
- [x] rate limits on login/register and chat
- [x] helmet headers; split CORS
- [x] file upload: type, size, random names, auth first
- [x] no `innerHTML`; React escaping; Shadow DOM widget
- [x] secrets only on the server; `.env` not in git
- [x] generic error messages; no stack traces to clients

## Check yourself
1. Authentication vs authorization, with one example each.
2. Why bcrypt and not SHA-256? What's the salt? What's the cost factor?
3. Can anyone read a JWT payload? Can anyone change it? Why?
4. Why does `authMiddleware` hit the database if the JWT is already verified?
5. Why isn't `RoleRoute` enough?
6. What's IDOR? Show the line of code that prevents it.
7. Where does `tenantId` come from in `/chat`? Why not from the request?
8. localStorage vs httpOnly cookies: one advantage and one risk each.
9. Why does login give the same error for a wrong email and a wrong password?
