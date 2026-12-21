import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice"

export const store = configureStore({
    reducer: {
        auth: authReducer
    }
})

// TypeScript magic: work out the types FROM the store, so we never write them by hand
export type RootState = ReturnType<typeof store.getState>; // = { auth: AuthState }
export type AppDispatch = typeof store.dispatch;            // dispatch that understands thunks