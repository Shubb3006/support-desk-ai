import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "../store/hooks";
import type { User } from "../types";
import { homePathFor } from "../lib/roles";

type Role = User["role"];

/**
 * Lets the page through only for the given roles; otherwise sends the user
 * to their own home page. UX only: the SERVER still checks every request.
 */
export default function RoleRoute({ allow }: { allow: Role[] }) {
    const role = useAppSelector((state) => state.auth.user?.role);

    if (!role || !allow.includes(role)) {
        return <Navigate to={homePathFor(role)} replace />;
    }
    return <Outlet />;
}

/** For "/" and unknown URLs: go to the right home page for this role. */
export function HomeRedirect() {
    const role = useAppSelector((state) => state.auth.user?.role);
    return <Navigate to={homePathFor(role)} replace />;
}
