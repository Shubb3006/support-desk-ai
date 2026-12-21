import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { api } from "../lib/api";
import type { Company, User } from "../types";

// ----- State -----
interface AuthState {
    user: User | null;
    company: Company | null;
    status: "idle" | "loading" | "authenticated" | "unauthenticated";
}

const initialState: AuthState = {
    user: null,
    company: null,
    status: "idle"
};

// ----- Thunk: GET /auth/me -----
// Remember: this endpoint returns { success, user, company } (NO "data" wrapper)
interface MeResponse {
    // TODO: describe the response using User and Company
    success: boolean,
    user: User
    company: Company

}

export const fetchMe = createAsyncThunk("auth/fetchMe", async () => {
    // TODO: call api.get<MeResponse>("/auth/me")
    // TODO: return an object with user and company
    const res = await api.get<MeResponse>("/auth/me");
    const user = res.data.user;
    const company = res.data.company
    return { user, company }
});

// ----- Slice -----
const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        setCredentials: (state, action: PayloadAction<{ user: User; company: Company }>) => {
            // TODO: set state.user, state.company and state.status = "authenticated"
            state.user = action.payload.user;
            state.company = action.payload.company;
            state.status = "authenticated";
        },
        logout: (state) => {
            // TODO: clear user and company, status = "unauthenticated"
            state.user = null;
            state.company = null;
            state.status = "unauthenticated";
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchMe.pending, (state) => {
                // TODO: status = "loading"
                state.status = "loading"
            })
            .addCase(fetchMe.fulfilled, (state, action) => {
                // TODO: set user and company from action.payload, status = "authenticated"
                state.user = action.payload.user
                state.company = action.payload.company;
                state.status = "authenticated"
            })
            .addCase(fetchMe.rejected, (state) => {
                // TODO: clear user and company, status = "unauthenticated"
                state.user = null;
                state.company = null;
                state.status = "unauthenticated"
            });
    },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;