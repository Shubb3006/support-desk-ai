import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logout } from "../store/authSlice";
import type { User } from "../types";

// `roles` = who may see the link. Must match the server's authorizeRoles(...)
const links: { to: string; label: string; roles: User["role"][] }[] = [
    { to: "/documents", label: "Documents", roles: ["admin"] },
    { to: "/widgets", label: "Widgets", roles: ["admin"] },
    { to: "/conversations", label: "Conversations", roles: ["admin", "agent"] },
    { to: "/users", label: "Team", roles: ["admin"] },
];

export default function DashboardLayout() {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const location = useLocation();

    const user = useAppSelector((state) => state.auth.user);
    const company = useAppSelector((state) => state.auth.company);

    // mobile only: is the slide-out menu open?
    const [menuOpen, setMenuOpen] = useState(false);

    // Only show pages this role can use (the backend blocks the rest anyway)
    const visibleLinks = links.filter((link) => !!user && link.roles.includes(user.role));
    const currentLabel = links.find((l) => location.pathname.startsWith(l.to))?.label ?? "";

    // Esc closes the mobile menu
    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [menuOpen]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        dispatch(logout());
        navigate("/login", { replace: true }); // replace: Back won't reopen the dashboard
    };

    // The sidebar content, used twice: fixed on desktop, in a drawer on mobile
    const sidebar = (
        <div className="flex h-full flex-col p-4">
            <div className="mb-6 flex items-center justify-between">
                <h1 className="text-lg font-bold text-gray-900">Support Bot</h1>
                {/* close button: only inside the mobile drawer */}
                <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 md:hidden"
                >
                    ✕
                </button>
            </div>

            <nav className="flex flex-col gap-1">
                {visibleLinks.map((link) => (
                    <NavLink
                        key={link.to}
                        to={link.to}
                        onClick={() => setMenuOpen(false)} // picking a page closes the mobile menu
                        className={({ isActive }) =>
                            `rounded-md px-3 py-2 text-sm font-medium ${isActive
                                ? "bg-blue-50 text-blue-700"
                                : "text-gray-600 hover:bg-gray-100"
                            }`
                        }
                    >
                        {link.label}
                    </NavLink>
                ))}
            </nav>

            {/* mt-auto: take all free space above → sticks to the bottom */}
            <div className="mt-auto border-t border-gray-200 pt-4">
                <p className="truncate text-sm font-semibold text-gray-900" title={company?.name}>
                    {company?.name}
                </p>
                <p className="truncate text-xs text-gray-500">
                    {user?.name} · <span className="capitalize">{user?.role}</span>
                </p>

                <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-3 w-full rounded-md border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                    Log out
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 md:flex">
            {/* ───── Desktop (md = 768px and wider): fixed sidebar ───── */}
            <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-gray-200 bg-white md:block">
                {sidebar}
            </aside>

            {/* ───── Mobile: top bar with a menu button ───── */}
            <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 md:hidden">
                <button
                    type="button"
                    onClick={() => setMenuOpen(true)}
                    aria-label="Open menu"
                    aria-expanded={menuOpen}
                    className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100"
                >
                    {/* hamburger icon */}
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                        <path d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </button>
                <span className="font-semibold text-gray-900">{currentLabel || "Support Bot"}</span>
                <span className="ml-auto truncate text-xs text-gray-500">{company?.name}</span>
            </header>

            {/* ───── Mobile: slide-out drawer + dark backdrop ───── */}
            <div
                className={`fixed inset-0 z-40 md:hidden ${menuOpen ? "" : "pointer-events-none"}`}
                aria-hidden={!menuOpen}
            >
                <div
                    onClick={() => setMenuOpen(false)}
                    className={`absolute inset-0 bg-black/40 transition-opacity ${menuOpen ? "opacity-100" : "opacity-0"}`}
                />
                <aside
                    className={`absolute inset-y-0 left-0 w-64 max-w-[80%] bg-white shadow-xl transition-transform duration-200 ${menuOpen ? "translate-x-0" : "-translate-x-full"
                        }`}
                >
                    {sidebar}
                </aside>
            </div>

            {/* The current page shows here */}
            <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
                <Outlet />
            </main>
        </div>
    );
}
