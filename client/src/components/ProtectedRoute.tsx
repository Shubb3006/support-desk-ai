import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "../store/hooks";

export default function ProtectedRoute() {
    const status = useAppSelector((state) => state.auth.status);

    if (status === "idle" || status === "loading") {
        return (
            <div> Loading....</div>
        )
    }

    if (status === "unauthenticated") {
        return (
            <Navigate to="/login" replace />
        )
    }

    return <Outlet />


    // TODO 1: if status is "idle" OR "loading" → return a centered "Loading…" text
    // TODO 2: if status is "unauthenticated" → return <Navigate ... /> to /login (with replace)
    // TODO 3: otherwise → return <Outlet />
}