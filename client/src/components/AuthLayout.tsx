import { Link } from "react-router-dom";

interface AuthLayoutProps {
    title: string;
    subtitle: string;
    children: React.ReactNode;
    /** which marketing panel to show on the right (large screens only) */
    side: "login" | "register";
}

/**
 * Split-screen layout shared by the login and register pages:
 * the form on the left, a branded panel on the right (≥1024px).
 * On phones only the form is shown.
 */
export default function AuthLayout({ title, subtitle, children, side }: AuthLayoutProps) {
    return (
        <div className="flex min-h-screen bg-white">
            {/* ───────── Left: the form ───────── */}
            <div className="flex w-full flex-col px-6 py-6 sm:px-10 lg:w-1/2 xl:px-20">
                <AuthLogo />

                <div className="flex flex-1 items-center justify-center py-10">
                    <div className="w-full max-w-sm animate-fade-up">
                        <h1 className="text-3xl font-bold tracking-tight text-gray-900">{title}</h1>
                        <p className="mt-2 text-sm text-gray-500">{subtitle}</p>
                        <div className="mt-8">{children}</div>
                    </div>
                </div>

                <p className="text-center text-xs text-gray-400 lg:text-left">
                    © {new Date().getFullYear()} SupportDesk AI
                </p>
            </div>

            {/* ───────── Right: branded panel ───────── */}
            <div className="relative hidden overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 lg:flex lg:w-1/2">
                <div aria-hidden="true" className="absolute -left-20 -top-20 h-96 w-96 animate-blob rounded-full bg-white/10 blur-3xl" />
                <div aria-hidden="true" className="absolute -bottom-24 -right-16 h-96 w-96 animate-blob rounded-full bg-sky-300/20 blur-3xl [animation-delay:-7s]" />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.15)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]"
                />

                <div className="relative m-auto w-full max-w-md px-10 text-white">
                    {side === "login" ? <LoginPanel /> : <RegisterPanel />}
                </div>
            </div>
        </div>
    );
}

function AuthLogo() {
    return (
        <Link to="/" className="group flex w-fit items-center gap-2 font-bold text-gray-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30 transition-transform group-hover:rotate-6 group-hover:scale-110">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 10h8M8 14h5m-8 6 2.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2" />
                </svg>
            </span>
            SupportDesk AI
        </Link>
    );
}

/* Returning users: show what's waiting for them in the dashboard */
function LoginPanel() {
    return (
        <>
            <h2 className="animate-fade-up text-3xl font-bold leading-tight">
                Welcome back. Your support bot kept working while you were away.
            </h2>
            <p className="mt-4 animate-fade-up text-blue-100 [animation-delay:100ms]">
                Check new conversations, see which questions it couldn&apos;t answer, and keep
                your documents up to date.
            </p>

            {/* a mini "dashboard" card */}
            <div className="mt-10 animate-fade-up rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md [animation-delay:200ms]">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                    Unanswered questions
                </p>
                <ul className="mt-4 space-y-3">
                    {[
                        ["Do you ship to Canada?", 90],
                        ["Can I change my order after paying?", 60],
                        ["Do you offer gift cards?", 35],
                    ].map(([q, w], i) => (
                        <li key={q as string} className="animate-fade-up" style={{ animationDelay: `${350 + i * 120}ms` }}>
                            <p className="text-sm">{q}</p>
                            <div className="mt-1.5 h-1.5 rounded-full bg-white/15">
                                <div className="h-1.5 rounded-full bg-amber-300" style={{ width: `${w}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
                <p className="mt-4 text-xs text-blue-100">
                    Example data: add these answers to a document and the bot learns them.
                </p>
            </div>
        </>
    );
}

/* New users: what they'll do next */
function RegisterPanel() {
    const steps = [
        ["Upload your PDFs", "FAQs, policies, manuals"],
        ["Create a chat widget", "Your colour, your welcome message"],
        ["Paste one line on your site", "Customers get answers 24/7"],
    ];

    return (
        <>
            <h2 className="animate-fade-up text-3xl font-bold leading-tight">
                Your AI support assistant is a few minutes away.
            </h2>
            <p className="mt-4 animate-fade-up text-blue-100 [animation-delay:100ms]">
                It answers only from your own documents, and tells customers when it doesn&apos;t
                know instead of guessing.
            </p>

            <ol className="mt-10 space-y-4">
                {steps.map(([title, text], i) => (
                    <li
                        key={title}
                        className="flex animate-fade-up items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md"
                        style={{ animationDelay: `${250 + i * 150}ms` }}
                    >
                        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white font-bold text-blue-700">
                            {i + 1}
                        </span>
                        <div>
                            <p className="font-semibold">{title}</p>
                            <p className="text-sm text-blue-100">{text}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </>
    );
}

/* ───────── Small pieces shared by the auth forms ───────── */

/** Full-width submit button with a spinner while loading */
export function AuthSubmitButton({
    loading,
    children,
    loadingText,
}: {
    loading: boolean;
    children: React.ReactNode;
    loadingText: string;
}) {
    return (
        <button
            type="submit"
            disabled={loading}
            className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/30 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
        >
            {loading ? (
                <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    {loadingText}
                </>
            ) : (
                <>
                    {children}
                    <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                </>
            )}
        </button>
    );
}

/** Red box for errors that aren't about one field (wrong password, server down…) */
export function FormAlert({ children }: { children: React.ReactNode }) {
    return (
        <div role="alert" className="flex animate-pop-in items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <svg className="mt-0.5 h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM9 6a1 1 0 1 1 2 0v4a1 1 0 1 1-2 0zm1 8.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5z" clipRule="evenodd" />
            </svg>
            <span>{children}</span>
        </div>
    );
}

/** "──── text ────" divider */
export function Divider({ children }: { children: React.ReactNode }) {
    return (
        <div className="my-6 flex items-center gap-3 text-xs text-gray-400">
            <span className="h-px flex-1 bg-gray-200" />
            {children}
            <span className="h-px flex-1 bg-gray-200" />
        </div>
    );
}
