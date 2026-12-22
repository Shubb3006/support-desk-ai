import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "../store/hooks";
import { AppSkeleton } from "./Skeletons";

export default function ProtectedRoute() {
    const status = useAppSelector((state) => state.auth.status);

    if (status === "idle" || status === "loading") {
        // checking the saved token: show the app's outline instead of a blank page
        return <AppSkeleton />;
    }

    if (status === "unauthenticated") {
        return (
            <Navigate to="/login" replace />
        )
    }

    return <Outlet />

}