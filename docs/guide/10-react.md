# 10: React (the dashboard)

## The idea

React builds the UI from **components**: functions that take **props** and return **JSX** (HTML-like syntax).
When **state** changes, React calls the component again and updates only the parts of the page that changed.

```
UI = f(state)
```
You don't change the page yourself (`document.getElementById(...).innerText = …`). You change **state**, and React re-renders.

Our stack: **React 19 + Vite** (dev server and bundler) + **TypeScript** + **Tailwind CSS v4** + **react-router v7** + **axios** + **Redux Toolkit**.

## 1. Components and props

```tsx
function TabButton({ active, onClick, children }: TabButtonProps) {
    return (
        <button type="button" onClick={onClick}
                className={active ? "bg-white text-gray-900 shadow-sm …" : "text-gray-500 …"}>
            {children}
        </button>
    );
}

<TabButton active={tab === "all"} onClick={() => setTab("all")}>All conversations</TabButton>
```
- **Props** flow **down**, from parent to child. They're read-only.
- `children` = whatever is between the opening and closing tags.
- **Small components** (`TabButton`, `Switch`, `CopyButton`, `ChatPanel`) keep pages readable and reusable.

## 2. State: `useState`

```tsx
const [widgets, setWidgets] = useState<Widget[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);
```
- Calling `setWidgets(x)` schedules a **re-render** with the new value.
- State is **immutable**: never `widgets.push(w)`. Create a new array, so React sees a new reference:
```tsx
setWidgets((prev) => [w, ...prev]);                                         // add
setWidgets((prev) => prev.filter((x) => x.id !== id));                      // remove
setWidgets((prev) => prev.map((x) => x.id === id ? { ...x, isActive: next } : x));   // update one
```
- **Functional updates** `(prev) => …` always use the latest value, which is important when updates happen after an `await`.

### Each page's state disappears when you leave the page
State lives inside the component. Navigate away → the component **unmounts** → state is gone → coming back fetches again. (Caching with RTK Query is in chapter 15.)

## 3. Effects: `useEffect`, and the race-condition pattern

An **effect** synchronises the component with something **outside React**: the network, timers, `document` listeners.

```tsx
// ConversationsPage: load a page of conversations whenever `page` changes
useEffect(() => {
    let ignore = false;                                   // ①

    api.get<ConversationsResponse>(`/conversations?page=${page}&limit=${PAGE_SIZE}`)
        .then((res) => {
            if (ignore) return;                           // ②
            setConversations(res.data.data);
            setTotalPages(res.data.totalPages);
        })
        .catch((err) => { if (!ignore) setError(getErrorMessage(err)); })
        .finally(() => { if (!ignore) setLoading(false); });

    return () => { ignore = true; };                      // ③ cleanup
}, [page]);                                               // ④ dependency array
```
- ④ The effect re-runs whenever `page` changes. `[]` = run once after the first render.
- ③ **Cleanup** runs before the next run and on unmount.
- ① + ② **Why `ignore`?** The user clicks page 2, then quickly page 3. Two requests are in flight. If page 2's response arrives **last**, it would overwrite page 3's data → the screen shows the wrong page. This is a **race condition**. The cleanup flags the old request as stale, so its result is ignored.
- **Why `setLoading(true)` is in the click handler, not in the effect:** setting state synchronously inside an effect causes an extra render (ESLint rule `react-hooks/set-state-in-effect`). So `goToPage` does `setLoading(true); setPage(p)` together.

**StrictMode** (`main.tsx`) runs effects **twice** in development, on purpose, to expose missing cleanups. That's why you saw two requests in dev. Production runs them once.

### Effects with event listeners
```tsx
// Modal: close on Esc
useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);   // no leak, no duplicates
});
```

## 4. Refs: `useRef`

A ref holds a value that **survives re-renders** but **doesn't cause** a re-render when changed.
```tsx
// CopyButton: remember the timer so we can clear it
const timerRef = useRef<number | null>(null);
// …
if (timerRef.current) clearTimeout(timerRef.current);
timerRef.current = window.setTimeout(() => setStatus("idle"), 2000);
useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);   // clear on unmount

// ChatPanel: a DOM element, for auto-scroll to the newest message
const scrollRef = useRef<HTMLDivElement>(null);
useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [detail]);
```

## 5. Optimistic updates with rollback (WidgetsPage)

```tsx
const handleToggle = async (widget: Widget) => {
    const next = !widget.isActive;
    setWidgets((prev) => prev.map((w) => w.id === widget.id ? { ...w, isActive: next } : w));   // 1. update UI now
    try {
        await api.patch(`/widgets/${widget.id}`, { isActive: next });                              // 2. tell server
    } catch (err) {
        setWidgets((prev) => prev.map((w) => w.id === widget.id ? { ...w, isActive: widget.isActive } : w));  // 3. undo
        setActionError(getErrorMessage(err));
    }
};
```
| Pessimistic (wait, then update) | Optimistic (update, then confirm) |
|---|---|
| always correct, but feels slow | feels instant; needs rollback code |

Delete works the same way, remembering the **index** so the widget goes back to the **same position** on failure (`splice` on a copy).

## 6. Lists and `key`

```tsx
{widgets.map((w) => <WidgetCard key={w.id} widget={w} … />)}
```
`key` tells React which item is which between renders. Use a **stable id**, not the array index, when items can be added, removed or reordered. Otherwise React may reuse the wrong component and its state. (Chat messages use `key={i}` because they're never reordered or deleted.)

## 7. Controlled forms

```tsx
const [form, setForm] = useState<WidgetForm>(INITIAL_FORM);
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));      // computed property name: one handler for all inputs
    setError(null);
};
<input name="name" value={form.name} onChange={handleChange} />
```
**Controlled** = React state is the single source of truth for the input's value. Easy to validate, reset (`setForm(INITIAL_FORM)`) and preview live (the widget colour preview in `CreateWidgetModal`).

## 8. Lifting state up and callback props

```tsx
<CreateWidgetModal open={showModal} onClose={() => setShowModal(false)}
                   onCreated={(w) => setWidgets((prev) => [w, ...prev])} />
```
The modal creates the widget on the server, then **calls the parent** with the result. The parent owns the list. Data down, events up.

## 9. Modals done right
- Overlay `onClick={handleClose}`, box `onClick={(e) => e.stopPropagation()}`. Without `stopPropagation`, clicking **inside** the box would bubble up to the overlay and close it.
- Esc to close; reset the form on close; `role="dialog"` + `aria-modal` for screen readers.
- `max-h-[90vh] overflow-y-auto` so it scrolls on short phone screens.
- `key` on `MemberModal` (UserPage) **resets** its internal state when switching between "add" and "edit": a new key = a brand new component.

## 10. Conditional rendering and UI states

Every data screen handles **4 states**: loading, error, empty, data.
```tsx
if (loading) return <p>Loading…</p>;
if (error) return <ErrorBox … />;
if (widgets.length === 0) return <EmptyState cta="Create your first widget" />;
return <Grid … />;
```
`ChatPanel` has 4 too: nothing selected / loading / error / the chat. A good empty state with a call to action is part of good UX.

## 11. List / detail ("load on demand")

The conversations list loads only the **last message** of each conversation (light). Clicking one loads the full chat (`GET /conversations/:id`) in a second effect that depends on `[selectedId]`. Fast list, full detail only when needed.
On phones the list and the chat are shown **one at a time**, with a "← All conversations" button.

## 12. Routing (react-router v7)

```tsx
<BrowserRouter>
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />

    <Route element={<ProtectedRoute />}>               {/* must be logged in */}
      <Route element={<DashboardLayout />}>            {/* sidebar + <Outlet /> */}
        <Route element={<RoleRoute allow={["admin"]} />}>
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/widgets" element={<WidgetsPage />} />
          <Route path="/users" element={<UsersPage />} />
        </Route>
        <Route path="/conversations" element={<ConversationsPage />} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Route>
  </Routes>
</BrowserRouter>
```
- **Nested routes + `<Outlet />`**: a parent route renders its child **where `<Outlet />` is**. That's how one `DashboardLayout` wraps every page without repeating the sidebar.
- **Layout routes** without a `path` (`ProtectedRoute`, `RoleRoute`) act as **guards**: they render `<Outlet />` or `<Navigate to="/login" replace />`.
- `replace` replaces the history entry, so Back doesn't return to a page you were redirected away from.
- `NavLink` knows if it's active, for sidebar highlighting.
- **SPA = single-page application:** there's one HTML file; the router swaps components. That's why Vercel needed a rewrite to `index.html` (chapter 13).

## 13. Talking to the API: one axios instance

```ts
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

api.interceptors.request.use((config) => {             // add the token to EVERY request
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use((r) => r, (error) => {   // global 401 handling
    const isLoginRequest = error.config?.url?.includes("/auth/login");
    if (error.response?.status === 401 && !isLoginRequest) {
        localStorage.removeItem("token");
        window.location.href = "/login";
    }
    return Promise.reject(error);
});
```
**Interceptors** = middleware for HTTP calls on the client. No page has to remember the token or handle expiry. The login request is excluded, because a 401 there just means "wrong password", shown on the form.

`import.meta.env.VITE_API_URL` is **replaced at build time** by Vite with the literal string. That's why changing it on Vercel needs a **redeploy** (chapter 13).

## 14. Tailwind CSS and responsive design

Utility classes directly in JSX: `rounded-xl border border-gray-200 bg-white p-4`.
**Mobile-first breakpoints:** an unprefixed class applies everywhere; `sm:` / `md:` / `lg:` apply **from that width up**.
```tsx
<aside className="hidden md:block">          {/* sidebar only on ≥768px */}
<header className="md:hidden">               {/* hamburger bar only on phones */}
<th className="hidden sm:table-cell">Size</th>
<main className="p-4 sm:p-6 md:p-8">
```

## 15. Accessibility touches we used
- `role="switch"` + `aria-checked` on the toggle; `role="dialog"` + `aria-modal` on modals
- real `<button>` elements for clickable rows (keyboard focus and Enter work)
- `aria-label` on icon-only buttons (hamburger, delete)

## Check yourself
1. What causes a re-render? Why must state be updated immutably?
2. Explain the `ignore` flag. Describe the race it prevents.
3. What does the cleanup function do? When does it run?
4. Why does StrictMode run effects twice in development?
5. `useRef` vs `useState`: when do you use each?
6. Optimistic update: the 3 steps. Why remember the index on delete?
7. Why `stopPropagation` on the modal box?
8. How does `<Outlet />` work with nested routes?
9. Why is `RoleRoute` not security?
10. What do the axios interceptors do, and why exclude the login request?
11. Why does a Vite env var change need a rebuild?
