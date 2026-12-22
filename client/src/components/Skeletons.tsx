// Loading placeholders shaped like the real content.
// A skeleton shows WHERE things will appear, so the page doesn't jump when data arrives
// and it feels faster than a "Loading…" line.

/** The basic grey block. Pass sizes with className, e.g. <Bone className="h-4 w-32" /> */
export function Bone({ className = "" }: { className?: string }) {
    // default corners only when the caller didn't choose (else rounded-md could beat rounded-full)
    const corners = className.includes("rounded") ? "" : "rounded-md";
    return <div className={`${corners} bg-gray-200/80 ${className}`} />;
}

/** Wraps a skeleton: pulses, and tells screen readers the page is loading. */
function Pulse({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={`animate-pulse ${className}`} role="status" aria-label="Loading">
            {children}
        </div>
    );
}

/** Page title + subtitle, optionally with a button on the right. */
function HeaderBones({ withButton = false }: { withButton?: boolean }) {
    return (
        <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
                <Bone className="h-7 w-40" />
                <Bone className="h-4 w-72 max-w-full" />
            </div>
            {withButton && <Bone className="h-9 w-32 rounded-lg" />}
        </div>
    );
}

/** A table with `rows` rows. The first column is wider and has a 2-line cell. */
function TableBones({ rows = 5, cols = 4, avatar = false }: { rows?: number; cols?: number; avatar?: boolean }) {
    return (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex gap-6 border-b border-gray-200 bg-gray-50 px-4 py-3">
                {Array.from({ length: cols }, (_, i) => (
                    <Bone key={i} className={`h-3 ${i === 0 ? "w-24" : "w-14"} ${i > 1 ? "hidden sm:block" : ""}`} />
                ))}
            </div>
            {Array.from({ length: rows }, (_, r) => (
                <div key={r} className="flex items-center gap-6 border-b border-gray-100 px-4 py-4 last:border-0">
                    <div className="flex flex-1 items-center gap-3">
                        {avatar && <Bone className="h-9 w-9 flex-shrink-0 rounded-full" />}
                        <div className="flex-1 space-y-2">
                            {/* vary widths a little so it looks like real text */}
                            <Bone className={`h-4 ${["w-48", "w-36", "w-56", "w-40", "w-44"][r % 5]} max-w-full`} />
                            <Bone className="h-3 w-24" />
                        </div>
                    </div>
                    {Array.from({ length: cols - 1 }, (_, c) => (
                        <Bone key={c} className={`h-5 w-16 rounded-full ${c > 0 ? "hidden sm:block" : ""}`} />
                    ))}
                </div>
            ))}
        </div>
    );
}

/* ───────────────────────── One per page ───────────────────────── */

export function DocumentsSkeleton() {
    return (
        <Pulse>
            <HeaderBones />
            {/* upload box */}
            <div className="mt-6 space-y-3 rounded-xl border border-gray-200 bg-white p-5">
                <Bone className="h-5 w-32" />
                <Bone className="h-4 w-80 max-w-full" />
                <Bone className="h-10 w-full rounded-lg" />
            </div>
            <div className="mt-6">
                <TableBones rows={4} cols={5} />
            </div>
        </Pulse>
    );
}

export function WidgetsSkeleton() {
    return (
        <Pulse>
            <div className="border-b border-gray-200 pb-6">
                <HeaderBones withButton />
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
                {[0, 1].map((i) => (
                    <div key={i} className="rounded-xl border border-gray-200 bg-white p-5">
                        <div className="flex items-center gap-3">
                            <Bone className="h-10 w-10 rounded-lg" />
                            <div className="flex-1 space-y-2">
                                <Bone className="h-4 w-36" />
                                <Bone className="h-3 w-20" />
                            </div>
                            <Bone className="h-6 w-14 rounded-full" />
                        </div>
                        <Bone className="mt-5 h-3 w-full" />
                        <Bone className="mt-2 h-3 w-2/3" />
                        <Bone className="mt-5 h-16 w-full rounded-lg" />
                    </div>
                ))}
            </div>
        </Pulse>
    );
}

export function TeamSkeleton() {
    return (
        <Pulse className="max-w-5xl">
            <div className="border-b border-gray-200 pb-6">
                <HeaderBones withButton />
            </div>
            <div className="mt-6">
                <TableBones rows={3} cols={4} avatar />
            </div>
        </Pulse>
    );
}

/** Left column of the Conversations page. */
export function ConversationListSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <Pulse>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="space-y-2 border-b border-gray-100 px-4 py-4 last:border-0">
                    <div className="flex items-center justify-between">
                        <Bone className="h-4 w-28" />
                        <Bone className="h-3 w-12" />
                    </div>
                    <Bone className={`h-3 ${["w-full", "w-4/5", "w-11/12", "w-3/4"][i % 4]}`} />
                    <Bone className="h-3 w-16" />
                </div>
            ))}
        </Pulse>
    );
}

/** Right side of the Conversations page: chat bubbles, left and right. */
export function ChatSkeleton() {
    return (
        <Pulse className="flex flex-1 flex-col">
            <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
                <Bone className="h-9 w-9 rounded-full" />
                <div className="space-y-2">
                    <Bone className="h-4 w-32" />
                    <Bone className="h-3 w-20" />
                </div>
            </div>
            <div className="flex-1 space-y-4 p-5">
                {[
                    { right: true, w: "w-48" },
                    { right: false, w: "w-72" },
                    { right: true, w: "w-40" },
                    { right: false, w: "w-64" },
                ].map((b, i) => (
                    <div key={i} className={`flex ${b.right ? "justify-end" : "justify-start"}`}>
                        <Bone className={`h-12 ${b.w} max-w-[80%] rounded-2xl`} />
                    </div>
                ))}
            </div>
        </Pulse>
    );
}

/** The "Unanswered questions" tab. */
export function UnansweredSkeleton() {
    return (
        <Pulse className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4">
                    <div className="flex-1 space-y-2">
                        <Bone className={`h-4 ${["w-2/3", "w-1/2", "w-3/5", "w-2/5"][i]}`} />
                        <Bone className="h-3 w-32" />
                    </div>
                    <Bone className="h-6 w-10 rounded-full" />
                </div>
            ))}
        </Pulse>
    );
}

/** Whole-app placeholder while we check the saved login (sidebar + content). */
export function AppSkeleton() {
    return (
        <div className="flex min-h-screen bg-gray-50">
            <Pulse className="hidden w-64 flex-shrink-0 flex-col gap-3 border-r border-gray-200 bg-white p-4 md:flex">
                <div className="mb-4 flex items-center gap-2">
                    <Bone className="h-8 w-8 rounded-lg" />
                    <Bone className="h-4 w-28" />
                </div>
                {[0, 1, 2, 3, 4].map((i) => (
                    <Bone key={i} className="h-9 w-full rounded-lg" />
                ))}
            </Pulse>
            <main className="flex-1 p-6 sm:p-8">
                <Pulse>
                    <HeaderBones />
                    <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {[0, 1, 2, 3].map((i) => (
                            <Bone key={i} className="h-28 rounded-2xl" />
                        ))}
                    </div>
                    <Bone className="mt-6 h-72 rounded-2xl" />
                </Pulse>
            </main>
        </div>
    );
}
