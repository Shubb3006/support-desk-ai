# 09: TypeScript (everything we used)

## The idea

**TypeScript = JavaScript + types.** You describe the shape of your data; the compiler (`tsc`) checks your code **before it runs** and catches mistakes like typos, missing fields and wrong arguments.

**Key fact:** types are **erased** at compile time. At runtime it's plain JavaScript. So:
- TypeScript protects you from **your own** mistakes.
- It can't protect you from **bad input** (HTTP bodies, API responses). That's why we also use **zod** on the server.

```
src/*.ts  ──tsc──▶  dist/*.js  ──node──▶  runs
                 (types checked, then removed)
```
On the client, Vite strips types very fast with esbuild, and `tsc -b` does the checking.

## 1. Basic types and annotations

```ts
const PORT: number = Number(process.env.PORT) || 5001;
let createdDocumentId: string | undefined;           // union: string OR undefined
const chunks: string[] = [];                         // array of strings
const embedding: number[] = [0.1, -0.2];
```
Usually you don't need annotations: TS **infers** them. `const chunkSize = 1000` is already a `number`.

## 2. Interfaces and type aliases: describing objects

```ts
// client/src/types.ts
export interface Widget {
    id: string;
    widgetId: string;
    name: string;
    isActive: boolean;
    welcomeMessage: string;
    primaryColor: string;
    createdAt: string;           // JSON has no Date type: dates arrive as strings
}

export interface TeamMember {
    id: string;
    name: string;
    email: string;
    role: User["role"];          // indexed access type: reuse the role type from User
    createdAt?: string;          // ? = optional
}
```
`interface` vs `type`: both describe objects. `interface` can be extended and merged; `type` can also describe unions and other shapes. Rule of thumb: `interface` for object shapes, `type` for unions.

## 3. Union and literal types

```ts
type Tab = "all" | "unanswered";                               // ConversationsPage
status: "idle" | "loading" | "authenticated" | "unauthenticated"; // authSlice
type CopyStatus = "idle" | "copied" | "failed";                // CopyButton
role: "admin" | "agent" | "super_admin";
```
A string variable could be **anything**; a literal union can only be one of these values. `setTab("unansered")` (a typo) is a **compile error**. This replaces many booleans (`isLoading`, `isError`, `isDone`) with one value that can't be in two states at once.

### Discriminated unions
```ts
// UserPage: which modal is open?
type ModalState =
    | { mode: "closed" }
    | { mode: "add" }
    | { mode: "edit"; member: TeamMember };
```
TypeScript knows `member` exists **only** when `mode === "edit"`:
```ts
if (modal.mode === "edit") {
    modal.member.name;       // ✅ allowed here
}
```
This is called **narrowing**: checking a field narrows the type.

## 4. Narrowing with `typeof`, `instanceof`, `in`

```ts
// auth.middleware.ts
if (typeof decoded === "string" || typeof decoded.userId !== "string") { … }

// server.ts error handler: err is `unknown`
if (err instanceof multer.MulterError) { err.code … }      // now TS knows it's a MulterError
if (err instanceof SyntaxError && "body" in err) { … }
```

## 5. `unknown` vs `any`

| `any` | `unknown` |
|---|---|
| turns type checking **off** | "could be anything, **prove** it before use" |
| `err.foo.bar` compiles, crashes at runtime | `err.message` is an error until you narrow |

```ts
export const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error)) {                 // type guard → now it's an AxiosError
        return error.response?.data?.message ?? "Something went wrong";
    }
    return "Something went wrong";
};
```
**Prefer `unknown`.** (Our code still has a few `any`s, for example `catch (error: any)` in the retry. Honest improvement: replace them.)

## 6. Optional chaining `?.` and nullish coalescing `??`

```ts
const embedding = response.embeddings?.[0]?.values;            // undefined instead of crashing
const previousQuestion = history[history.length - 1]?.question;
const chunkSize = options.chunkSize ?? 1000;                    // default only for null/undefined
return error.response?.data?.message ?? "Something went wrong";
```
`??` vs `||`: `0 || 1000` → 1000 (wrong if 0 was meant); `0 ?? 1000` → 0.

## 7. Non-null assertion `!`

```ts
const { tenantId, userId } = req.auth!;                        // "I promise it's set"
createRoot(document.getElementById('root')!)
```
It tells TS "this isn't null", **without checking**. Use it only when you're sure (here `authMiddleware` always runs first). If you're wrong, it crashes at runtime.

## 8. Functions: typed params, return types, defaults, generics

```ts
export const splitIntoChunks = (text: string, options: ChunkOptions = {}): string[] => { … };

export const generateAnswer = async ({ question, context, history = [], companyName }: GenerateAnswerInput): Promise<string> => { … };
```
- `async` functions always return a `Promise<T>`.
- Destructuring the parameter with a default (`history = []`).

### Generics: types as parameters
```ts
const [widgets, setWidgets] = useState<Widget[]>([]);
const [error, setError] = useState<string | null>(null);      // without <…> TS infers `null` forever
const res = await api.get<WidgetsResponse>("/widgets");        // res.data is typed
new Schema<IWidget>({ … });
```
A **generic** is a function or type that works with many types, and you tell it which one. `useState<T>`, `Promise<T>`, `Array<T>` are generics.

## 9. Utility types and type operators

```ts
// store.ts: compute types FROM values, so they're never out of date
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

role: User["role"];                                           // indexed access
const fileFilter: multer.Options["fileFilter"] = …            // borrow a library's type
```
| Tool | Means |
|---|---|
| `typeof x` (in a type) | the type of the value `x` |
| `ReturnType<F>` | what function `F` returns |
| `T["key"]` | the type of one property |
| `Partial<T>` | all fields optional (useful for "update" bodies) |
| `Pick<T, "a" \| "b">`, `Omit<T, "password">` | choose / remove fields |
| `Record<string, number>` | an object map |

## 10. Declaration merging: adding `req.auth`

```ts
// auth.middleware.ts
declare global {
    namespace Express {
        interface Request {
            auth?: AuthenticatedUser;
        }
    }
}
```
Express's `Request` type doesn't have `auth`. Interfaces with the same name **merge**, so this adds our field to Express's type everywhere. Now `req.auth.tenantId` is typed in every controller.

## 11. `import type` and `verbatimModuleSyntax`

```ts
import type { Widget } from "../types";
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
```
The client's `tsconfig` has `verbatimModuleSyntax: true`: imports are kept **exactly** as written in the output. A type doesn't exist at runtime, so importing it as a value would break. `import type` says "erase this import". That's the TS1484 error you hit.

## 12. Typing React

```tsx
interface TabButtonProps {
    active: boolean;
    onClick: () => void;                    // a function with no args, returning nothing
    children: React.ReactNode;              // anything React can render
}

function TabButton({ active, onClick, children }: TabButtonProps) { … }

const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => { … };
const scrollRef = useRef<HTMLDivElement>(null);
interface Props { onCreated: (widget: Widget) => void; }      // callback prop
```

## 13. tsconfig settings that matter

| Setting | Effect |
|---|---|
| `strict: true` | all strict checks on: `null` must be handled, no implicit `any` |
| `target: ES2022` | modern JS output |
| `module: NodeNext` (server) | Node's module rules |
| `rootDir: src`, `outDir: dist` | compile `src/*.ts` → `dist/*.js` |
| `esModuleInterop` | `import express from "express"` works with CommonJS packages |
| `skipLibCheck` | don't type-check `node_modules` `.d.ts` files (faster) |
| `forceConsistentCasingInFileNames` | `unansweredQuestions` vs `UnansweredQuestions` is an **error** (the TS1261 you hit), because Linux servers are case-sensitive even if your Mac isn't |
| `verbatimModuleSyntax` (client) | requires `import type` |

## 14. `@types/*` packages
Libraries written in JS have no types. `@types/express`, `@types/node`, `@types/multer` provide **type declaration** files (`.d.ts`). They're `devDependencies` because they're only needed to **compile**, which is why Render needed `npm install --include=dev` (chapter 13).

## 15. Why TypeScript was worth it here (examples from our project)

- Changing `ConversationDetail` caught every place that used `res.data` wrongly.
- `"idle" | "loading" | …` made `ProtectedRoute` handle every auth state.
- `forceConsistentCasingInFileNames` caught a file-name casing bug that would have **broken the Linux build** on Render.
- Typos in field names (`widget.isActve`) are compile errors, not silent `undefined`.

## Check yourself
1. Do TypeScript types exist at runtime? What does that mean for validating `req.body`?
2. `unknown` vs `any`: which one, and why?
3. What's a discriminated union? Show `ModalState` and how narrowing works.
4. `??` vs `||`, with an example where they differ.
5. What does `!` do, and what's the risk?
6. Why `useState<string | null>(null)` and not `useState(null)`?
7. How does `req.auth` become a known property?
8. Why `import type`?
9. Why is `RootState = ReturnType<typeof store.getState>` better than writing the type by hand?
