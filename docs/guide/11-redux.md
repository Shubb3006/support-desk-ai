# 11: Redux Toolkit (global auth state)

## The idea

Some data is needed **everywhere**: who's logged in, their role, their company name.
Passing it down through props to every component (**prop drilling**) gets messy.

**Redux** keeps that data in **one global store**, outside components. Any component can **read** it with a selector, and **change** it only by **dispatching actions**.

```
component ──dispatch(action)──▶ reducer(state, action) ──▶ new state ──▶ components re-render
                                       ▲
                    thunk (async: API call) dispatches pending / fulfilled / rejected
```

**Redux Toolkit (RTK)** is the official, modern way to write Redux, with far less boilerplate.

### Why Redux and not Context?
Both can share auth state. You chose Redux to learn it, and it adds:
- **DevTools:** see every action and the state before/after (time-travel debugging)
- **Thunks** for async logic with standard pending/fulfilled/rejected states
- **Selective re-renders:** a component re-renders only if the **selected** value changed; with Context, every consumer re-renders when the value changes
- It scales to more slices (and to RTK Query for caching)

**Honest interview answer:** *"For only auth state, Context would be enough. I used Redux Toolkit to learn the pattern and because it gives me DevTools, thunks and a path to RTK Query."*

## The pieces in our project

```
store/
  store.ts      configureStore → the store + RootState and AppDispatch types
  authSlice.ts  state + reducers + the fetchMe thunk
  hooks.ts      typed useAppDispatch / useAppSelector
main.tsx        <Provider store={store}> wraps the app
```

### 1. The slice (`authSlice.ts`)

```ts
interface AuthState {
    user: User | null;
    company: Company | null;
    status: "idle" | "loading" | "authenticated" | "unauthenticated";
}
const initialState: AuthState = { user: null, company: null, status: "idle" };

const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        setCredentials: (state, action: PayloadAction<{ user: User; company: Company }>) => {
            state.user = action.payload.user;          // looks like mutation…
            state.company = action.payload.company;
            state.status = "authenticated";
        },
        logout: (state) => {
            state.user = null;
            state.company = null;
            state.status = "unauthenticated";
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchMe.pending,   (state) => { state.status = "loading"; })
            .addCase(fetchMe.fulfilled, (state, action) => { state.user = action.payload.user; state.company = action.payload.company; state.status = "authenticated"; })
            .addCase(fetchMe.rejected,  (state) => { state.user = null; state.company = null; state.status = "unauthenticated"; });
    },
});

export const { setCredentials, logout } = authSlice.actions;    // action creators, generated
export default authSlice.reducer;
```
- A **slice** = one feature's state + the reducers that change it.
- A **reducer** is a function `(state, action) => newState`. It must be **pure**: no API calls, no randomness.
- **"Mutating" code is safe here:** RTK uses **Immer**, which records your changes on a draft and produces a **new immutable** state. In plain Redux you'd write `return { ...state, user: … }`.
- `createSlice` **generates** action creators: `setCredentials(payload)` returns `{ type: "auth/setCredentials", payload }`.
- `reducers` handle this slice's own actions; `extraReducers` handle actions defined elsewhere (the thunk's).

### The `status` field: why 4 values?
| status | Meaning | `ProtectedRoute` shows |
|---|---|---|
| `idle` | app just started, haven't checked yet | Loading… |
| `loading` | `/auth/me` in flight | Loading… |
| `authenticated` | token valid | the page |
| `unauthenticated` | no or bad token | redirect to /login |

Without `idle`/`loading`, a refresh would **flash** the login page for a moment before `/auth/me` returns, and bounce logged-in users out.

### 2. The thunk: async logic
```ts
export const fetchMe = createAsyncThunk("auth/fetchMe", async () => {
    const res = await api.get<MeResponse>("/auth/me");
    return { user: res.data.user, company: res.data.company };    // becomes action.payload of fulfilled
});
```
`createAsyncThunk` dispatches **`auth/fetchMe/pending`** before, then **`fulfilled`** (with the return value) or **`rejected`** (if it throws). We react to those three in `extraReducers`.

### 3. The store and types (`store.ts`)
```ts
export const store = configureStore({ reducer: { auth: authReducer } });
export type RootState = ReturnType<typeof store.getState>;      // { auth: AuthState }
export type AppDispatch = typeof store.dispatch;                 // knows about thunks
```
`configureStore` also adds the thunk middleware and DevTools automatically.

### 4. Typed hooks (`hooks.ts`)
```ts
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```
Now `useAppSelector((s) => s.auth.user?.role)` is fully typed, and `dispatch(fetchMe())` is allowed.

### 5. Provider (`main.tsx`)
```tsx
<Provider store={store}><App /></Provider>
```
Makes the store available to every component through React context (Redux uses Context **internally** to pass the store, not the state).

## The full auth flow, end to end

### A. Logging in
```
LoginPage submit
  → api.post("/auth/login")
  → localStorage.setItem("token", token)                    // survive refresh
  → dispatch(setCredentials({ user, company }))             // status = authenticated
  → navigate to the role's home page
```

### B. Refreshing the page (or opening the app later)
```tsx
// App.tsx
useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { dispatch(logout()); return; }               // status = unauthenticated
    dispatch(fetchMe()).unwrap().catch(() => localStorage.removeItem("token"));
}, [dispatch]);
```
1. Redux state is **in memory**, so a refresh **empties** it (status `idle`).
2. The token is still in localStorage → `fetchMe` → `GET /auth/me` → the server verifies it.
3. Valid → `fulfilled` → authenticated. Expired → `rejected` → unauthenticated, token deleted.
4. `.unwrap()` turns the thunk's result into a normal promise that throws on rejection, so we can `.catch` it.

**Key point:** the client **never trusts the token by itself**. It just holds it. Every API call is verified by the server.

### C. Reading auth anywhere
```tsx
const user = useAppSelector((s) => s.auth.user);
const company = useAppSelector((s) => s.auth.company);
// DashboardLayout: filter sidebar links by user.role; show company.name
```

### D. Logging out
```tsx
localStorage.removeItem("token");
dispatch(logout());
navigate("/login", { replace: true });
```
(JWTs can't be "deleted" on the server; the token simply isn't sent any more and expires within a day.)

## What's NOT in Redux, and why
Widgets, documents and conversations live in **page state** (`useState`), because only one page uses each. Global state should be for data that's truly shared. Putting server data in Redux by hand means writing cache, staleness and invalidation logic yourself. **RTK Query** does that for you (chapter 15).

## Check yourself
1. What problem does a global store solve?
2. What's a reducer? Why must it be pure?
3. How can `state.user = …` be "immutable"? (Immer.)
4. `reducers` vs `extraReducers`.
5. Which 3 actions does `createAsyncThunk` dispatch?
6. Why does `status` have 4 values? What bug does `idle` prevent?
7. Walk through what happens on a page refresh, step by step.
8. Why not put widgets in Redux?
9. Redux vs Context: one honest sentence.
