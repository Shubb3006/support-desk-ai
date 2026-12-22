import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logout } from "../store/authSlice";
import type { User } from "../types";

// `roles` = who may see the link. Must match the server's authorizeRoles(...)
// `icon` = the SVG path drawn next to the label
const links: { to: string; label: string; icon: string; roles: User["role"][] }[] = [
    { to: "/overview", label: "Overview", icon: "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z", roles: ["admin"] },
    { to: "/documents", label: "Documents", icon: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4", roles: ["admin"] },
    { to: "/widgets", label: "Widgets", icon: "M8 10h8M8 14h5m-8 6 2.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2", roles: ["admin"] },
    { to: "/conversations", label: "Conversations", icon: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z", roles: ["admin", "agent"] },
    { to: "/users", label: "Team", icon: "M17 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm11 9v-1a4 4 0 0 0-3-3.9M15 3.1a4 4 0 0 1 0 7.8", roles: ["admin"] },
];

const LOGO_ICON = "M8 10h8M8 14h5m-8 6 2.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2";

// "Shubham Bansal" → "SB"
function initials(name = "") {
    return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
}

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={d} />
        </svg>
    );
}

export default function DashboardLayout() {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const location = useLocation();

    const user = useAppSelector((state) => state.auth.user);
    const company = useAppSelector((state) => state.auth.company);

    // mobile only: is the slide-out menu open?
    const [menuOpen, setMenuOpen] = useState(false);
    // the small menu that opens from the user card at the bottom
    const [userMenuOpen, setUserMenuOpen] = useState(false);

    // Only show pages this role can use (the backend blocks the rest anyway)
    const visibleLinks = links.filter((link) => !!user && link.roles.includes(user.role));
    const current = links.find((l) => location.pathname.startsWith(l.to));

    // Esc closes both menus
    useEffect(() => {
        if (!menuOpen && !userMenuOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setMenuOpen(false);
                setUserMenuOpen(false);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [menuOpen, userMenuOpen]);

    // Clicking anywhere outside the user menu closes it.
    // NOTE: the sidebar is rendered TWICE (desktop + mobile drawer), so a single useRef
    // would only point at one copy. We check for the data attribute instead, which
    // matches whichever copy was clicked.
    useEffect(() => {
        if (!userMenuOpen) return;
        const onClick = (e: MouseEvent) => {
            if (!(e.target as Element).closest("[data-user-menu]")) setUserMenuOpen(false);
        };
        document.addEventListener("mousedown", onClick);
        return () => document.removeEventListener("mousedown", onClick);
    }, [userMenuOpen]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        dispatch(logout());
        navigate("/login", { replace: true }); // replace: Back won't reopen the dashboard
    };

    // The sidebar content, used twice: fixed on desktop, in a drawer on mobile
    const sidebar = (
        <div className="flex h-full flex-col">
            {/* ───── Logo ───── */}
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
                <Link to="/" className="group flex items-center gap-2.5 font-bold text-gray-900">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                        <Icon d={LOGO_ICON} className="h-4 w-4" />
                    </span>
                    SupportDesk AI
                </Link>
                {/* close button: only inside the mobile drawer */}
                <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 md:hidden"
                >
                    <Icon d="M6 6l12 12M18 6 6 18" />
                </button>
            </div>

            {/* ───── Workspace (company) ───── */}
            <div className="mx-3 mt-4 flex items-center gap-3 rounded-xl border border-gray-200 bg-gradient-to-br from-gray-50 to-white px-3 py-2.5">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-xs font-bold text-white">
                    {initials(company?.name)}
                </span>
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900" title={company?.name}>
                        {company?.name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-gray-500" title="Your company ID (used to log in)">
                        {company?.slug}
                    </p>
                </div>
            </div>

            {/* ───── Navigation ───── */}
            <p className="px-6 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Menu</p>
            <nav className="flex flex-col gap-1 px-3">
                {visibleLinks.map((link, i) => (
                    <NavLink
                        key={link.to}
                        to={link.to}
                        onClick={() => setMenuOpen(false)} // picking a page closes the mobile menu
                        style={{ animationDelay: `${i * 50}ms` }}
                        className={({ isActive }) =>
                            `group relative flex animate-pop-in items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${isActive
                                ? "bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700"
                                : "text-gray-600 hover:translate-x-0.5 hover:bg-gray-100 hover:text-gray-900"
                            }`
                        }
                    >
                        {/* NavLink also accepts a function as children, so we know isActive here too */}
                        {({ isActive }) => (
                            <>
                                {/* the coloured bar on the left of the active page */}
                                <span
                                    className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-600 to-indigo-600 transition-all duration-300 ${isActive ? "opacity-100" : "scale-y-0 opacity-0"
                                        }`}
                                />
                                <span className={isActive ? "text-blue-600" : "text-gray-400 transition-colors group-hover:text-gray-600"}>
                                    <Icon d={link.icon} />
                                </span>
                                {link.label}
                            </>
                        )}
                    </NavLink>
                ))}
            </nav>

            {/* ───── User card + menu (mt-auto pushes it to the bottom) ───── */}
            <div data-user-menu className="relative mt-auto border-t border-gray-100 p-3">
                {userMenuOpen && (
                    <div
                        role="menu"
                        className="absolute inset-x-3 bottom-full mb-2 animate-pop-in overflow-hidden rounded-xl border border-gray-200 bg-white p-1 shadow-xl shadow-gray-900/10"
                    >
                        <div className="border-b border-gray-100 px-3 py-2">
                            <p className="text-xs text-gray-500">Signed in as</p>
                            <p className="truncate text-sm font-medium text-gray-900">{user?.email}</p>
                        </div>
                        <Link
                            to="/"
                            role="menuitem"
                            className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                            <Icon d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" className="h-4 w-4" />
                            Home page
                        </Link>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                            <Icon d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" className="h-4 w-4" />
                            Log out
                        </button>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setUserMenuOpen((o) => !o)}
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${userMenuOpen ? "bg-gray-100" : "hover:bg-gray-50"}`}
                >
                    <span className="relative flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">
                        {initials(user?.name)}
                        {/* "online" dot */}
                        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900">{user?.name}</span>
                        <span className="block text-xs capitalize text-gray-500">{user?.role?.replace("_", " ")}</span>
                    </span>
                    <Icon
                        d="m7 15 5 5 5-5M7 9l5-5 5 5"
                        className={`h-4 w-4 text-gray-400 transition-transform ${userMenuOpen ? "rotate-180" : ""}`}
                    />
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 md:flex">
            {/* ───── Desktop (md = 768px and wider): fixed sidebar ───── */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-gray-200 bg-white md:block">
                {sidebar}
            </aside>

            {/* ───── Mobile: frosted top bar with a menu button ───── */}
            <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200/80 bg-white/80 px-4 py-3 backdrop-blur-md md:hidden">
                <button
                    type="button"
                    onClick={() => setMenuOpen(true)}
                    aria-label="Open menu"
                    aria-expanded={menuOpen}
                    className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100"
                >
                    <Icon d="M4 6h16M4 12h16M4 18h16" className="h-6 w-6" />
                </button>
                {current && (
                    <span className="flex items-center gap-2 font-semibold text-gray-900">
                        <span className="text-blue-600"><Icon d={current.icon} /></span>
                        {current.label}
                    </span>
                )}
                <span className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-[11px] font-bold text-white">
                    {initials(user?.name)}
                </span>
            </header>

            {/* ───── Mobile: slide-out drawer + blurred backdrop ───── */}
            <div
                className={`fixed inset-0 z-40 md:hidden ${menuOpen ? "" : "pointer-events-none"}`}
                aria-hidden={!menuOpen}
            >
                <div
                    onClick={() => setMenuOpen(false)}
                    className={`absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity duration-300 ${menuOpen ? "opacity-100" : "opacity-0"}`}
                />
                <aside
                    className={`absolute inset-y-0 left-0 w-72 max-w-[85%] bg-white shadow-2xl transition-transform duration-300 ease-out ${menuOpen ? "translate-x-0" : "-translate-x-full"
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
