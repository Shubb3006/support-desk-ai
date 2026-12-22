import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../lib/api";
import { useAppSelector } from "../store/hooks";
import type { DailyCount, OverviewStats, OverviewStatsResponse } from "../types";

export default function OverviewPage() {
    const user = useAppSelector((state) => state.auth.user);
    const company = useAppSelector((state) => state.auth.company);

    const [stats, setStats] = useState<OverviewStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0); // bump to fetch again ("Try again")

    useEffect(() => {
        let ignore = false;

        api.get<OverviewStatsResponse>("/stats")
            .then((res) => {
                if (!ignore) setStats(res.data.data);
            })
            .catch((err) => {
                if (!ignore) setError(getErrorMessage(err));
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [reloadKey]);

    const retry = () => {
        setError(null);
        setLoading(true);
        setReloadKey((k) => k + 1);
    };

    const firstName = user?.name?.split(" ")[0] ?? "there";

    return (
        <div className="mx-auto max-w-6xl">
            {/* ───────── Header ───────── */}
            <div className="animate-fade-up">
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    {greeting()}, {firstName} 👋
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Here&apos;s how {company?.name ?? "your"} support bot is doing.
                </p>
            </div>

            {loading && <OverviewSkeleton />}

            {!loading && error && (
                <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
                    <p className="font-medium text-red-800">Couldn&apos;t load your stats</p>
                    <p className="mt-1 text-sm text-red-700">{error}</p>
                    <button
                        type="button"
                        onClick={retry}
                        className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm ring-1 ring-red-200 hover:bg-red-100"
                    >
                        Try again
                    </button>
                </div>
            )}

            {!loading && !error && stats && <OverviewContent stats={stats} />}
        </div>
    );
}

/* ───────────────────────── Main content ───────────────────────── */

function OverviewContent({ stats }: { stats: OverviewStats }) {
    const { totals, messagesPerDay, topUnanswered } = stats;

    const answered = totals.messages - totals.unansweredMessages;
    const answerRate = totals.messages > 0 ? Math.round((answered / totals.messages) * 100) : null;
    const last14 = messagesPerDay.reduce((sum, d) => sum + d.total, 0);

    return (
        <>
            <GettingStarted stats={stats} />

            {/* ───────── Stat cards ───────── */}
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    delay={0}
                    label="Conversations"
                    value={totals.conversations.toLocaleString()}
                    sub="Chats started by visitors"
                    icon={<ChatIcon />}
                    color="from-blue-500 to-indigo-500"
                />
                <StatCard
                    delay={80}
                    label="Messages"
                    value={totals.messages.toLocaleString()}
                    sub={`${last14.toLocaleString()} in the last 14 days`}
                    icon={<BoltIcon />}
                    color="from-sky-500 to-cyan-500"
                />
                <StatCard
                    delay={160}
                    label="Answer rate"
                    value={answerRate === null ? "—" : `${answerRate}%`}
                    sub={
                        totals.messages > 0
                            ? `${totals.unansweredMessages.toLocaleString()} unanswered`
                            : "No messages yet"
                    }
                    icon={<CheckIcon />}
                    color={
                        answerRate === null || answerRate >= 80
                            ? "from-emerald-500 to-green-500"
                            : answerRate >= 50
                              ? "from-amber-500 to-orange-500"
                              : "from-red-500 to-rose-500"
                    }
                    progress={answerRate ?? undefined}
                />
                <StatCard
                    delay={240}
                    label="Knowledge base"
                    value={`${totals.processedDocuments} doc${totals.processedDocuments === 1 ? "" : "s"}`}
                    sub={`${totals.activeWidgets} of ${totals.widgets} widget${totals.widgets === 1 ? "" : "s"} live`}
                    icon={<DocIcon />}
                    color="from-violet-500 to-purple-500"
                />
            </div>

            {/* ───────── Chart + unanswered ───────── */}
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
                <MessagesChart days={messagesPerDay} />
                <TopUnanswered items={topUnanswered} />
            </div>
        </>
    );
}

/* ───────────────────────── Getting started checklist ───────────────────────── */

function GettingStarted({ stats }: { stats: OverviewStats }) {
    const { totals } = stats;
    const steps = [
        {
            done: totals.processedDocuments > 0,
            title: "Upload your first document",
            text: "Add a PDF with your FAQs or policies.",
            to: "/documents",
            cta: "Upload PDF",
        },
        {
            done: totals.widgets > 0,
            title: "Create a chat widget",
            text: "Choose a name, colour and welcome message.",
            to: "/widgets",
            cta: "Create widget",
        },
        {
            done: totals.conversations > 0,
            title: "Get your first conversation",
            text: "Paste the embed code on your site and ask it something.",
            to: "/widgets",
            cta: "Get embed code",
        },
    ];

    const doneCount = steps.filter((s) => s.done).length;
    if (doneCount === steps.length) return null; // all set up: hide the checklist

    const pct = Math.round((doneCount / steps.length) * 100);

    return (
        <div className="mt-8 animate-fade-up overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 [animation-delay:100ms]">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-gray-900">Get set up</h2>
                    <p className="text-sm text-gray-500">
                        {doneCount} of {steps.length} steps done. You&apos;re almost live.
                    </p>
                </div>
                <span className="text-sm font-semibold text-blue-700">{pct}%</span>
            </div>
            <div className="mt-3 h-2 rounded-full bg-blue-100">
                <div
                    className="h-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-700"
                    style={{ width: `${pct}%` }}
                />
            </div>

            <ol className="mt-6 grid gap-3 md:grid-cols-3">
                {steps.map((step, i) => (
                    <li
                        key={step.title}
                        className={`flex flex-col rounded-xl border p-4 transition-all ${
                            step.done
                                ? "border-green-200 bg-green-50/60"
                                : "border-gray-200 bg-white hover:-translate-y-0.5 hover:shadow-md"
                        }`}
                    >
                        <div className="flex items-center gap-2">
                            <span
                                className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                    step.done ? "bg-green-500 text-white" : "bg-gray-100 text-gray-500"
                                }`}
                            >
                                {step.done ? "✓" : i + 1}
                            </span>
                            <p className={`text-sm font-semibold ${step.done ? "text-green-800 line-through decoration-green-300" : "text-gray-900"}`}>
                                {step.title}
                            </p>
                        </div>
                        <p className="mt-2 flex-1 text-xs text-gray-500">{step.text}</p>
                        {!step.done && (
                            <Link
                                to={step.to}
                                className="mt-3 inline-flex w-fit items-center gap-1 text-sm font-semibold text-blue-600 hover:gap-2 hover:text-blue-700"
                                style={{ transition: "gap .2s" }}
                            >
                                {step.cta} →
                            </Link>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
}

/* ───────────────────────── Stat card ───────────────────────── */

function StatCard({
    label,
    value,
    sub,
    icon,
    color,
    delay,
    progress,
}: {
    label: string;
    value: string;
    sub: string;
    icon: React.ReactNode;
    color: string;
    delay: number;
    progress?: number; // 0–100, draws a small bar
}) {
    return (
        <div
            className="group relative animate-fade-up overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-gray-900/5"
            style={{ animationDelay: `${150 + delay}ms` }}
        >
            <div className={`absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${color} opacity-10 blur-xl transition-opacity group-hover:opacity-25`} />
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">{label}</p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br ${color} text-white shadow-sm`}>
                    {icon}
                </span>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">{value}</p>
            {progress !== undefined && (
                <div className="mt-2 h-1.5 rounded-full bg-gray-100">
                    <div className={`h-1.5 rounded-full bg-gradient-to-r ${color} transition-all duration-700`} style={{ width: `${progress}%` }} />
                </div>
            )}
            <p className="mt-2 text-xs text-gray-500">{sub}</p>
        </div>
    );
}

/* ───────────────────────── Bar chart (no library) ───────────────────────── */

function MessagesChart({ days }: { days: DailyCount[] }) {
    const max = Math.max(1, ...days.map((d) => d.total));
    const hasData = days.some((d) => d.total > 0);

    return (
        <div className="animate-fade-up rounded-2xl border border-gray-200 bg-white p-5 [animation-delay:350ms]">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="font-semibold text-gray-900">Messages, last 14 days</h2>
                    <p className="text-xs text-gray-500">Questions customers asked your bot each day</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" /> Answered
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Unanswered
                    </span>
                </div>
            </div>

            {!hasData ? (
                <div className="flex h-56 flex-col items-center justify-center text-center">
                    <span className="text-3xl">📭</span>
                    <p className="mt-2 text-sm font-medium text-gray-700">No messages in the last 14 days</p>
                    <p className="mt-1 text-xs text-gray-500">
                        Once customers chat with your widget, you&apos;ll see the activity here.
                    </p>
                </div>
            ) : (
                <div className="mt-6 flex h-56 items-end gap-1.5 sm:gap-2">
                    {days.map((d, i) => {
                        const answered = d.total - d.unanswered;
                        const heightPct = (d.total / max) * 100;
                        return (
                            <div key={d.date} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                                {/* tooltip */}
                                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
                                    <p className="font-semibold">{formatDay(d.date)}</p>
                                    <p>{d.total} messages · {d.unanswered} unanswered</p>
                                </div>

                                {/* the bar: amber (unanswered) on top of blue (answered) */}
                                <div
                                    className="flex w-full max-w-8 origin-bottom animate-grow-up flex-col overflow-hidden rounded-t-md transition-opacity group-hover:opacity-80"
                                    style={{ height: `${Math.max(heightPct, d.total > 0 ? 3 : 0)}%`, animationDelay: `${400 + i * 40}ms` }}
                                >
                                    {d.unanswered > 0 && <div className="bg-amber-400" style={{ flexGrow: d.unanswered }} />}
                                    {answered > 0 && <div className="bg-gradient-to-t from-blue-600 to-blue-400" style={{ flexGrow: answered }} />}
                                </div>
                                {d.total === 0 && <div className="h-0.5 w-full max-w-8 rounded bg-gray-200" />}
                            </div>
                        );
                    })}
                </div>
            )}

            {hasData && (
                <div className="mt-2 flex gap-1.5 sm:gap-2">
                    {days.map((d, i) => (
                        <span key={d.date} className="flex-1 whitespace-nowrap text-center text-[10px] text-gray-400">
                            {/* label every other day so they don't overlap */}
                            {i % 2 === days.length % 2 ? formatDay(d.date) : ""}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

/* ───────────────────────── Top unanswered ───────────────────────── */

function TopUnanswered({ items }: { items: OverviewStats["topUnanswered"] }) {
    const max = Math.max(1, ...items.map((q) => q.count));

    return (
        <div className="flex animate-fade-up flex-col rounded-2xl border border-gray-200 bg-white p-5 [animation-delay:450ms]">
            <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">Top unanswered</h2>
                <Link to="/conversations" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                    View all →
                </Link>
            </div>
            <p className="text-xs text-gray-500">Questions your documents don&apos;t cover yet</p>

            {items.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                    <span className="text-3xl">🎉</span>
                    <p className="mt-2 text-sm font-medium text-gray-700">Nothing unanswered</p>
                    <p className="mt-1 text-xs text-gray-500">Your bot answered every question.</p>
                </div>
            ) : (
                <>
                    <ol className="mt-4 flex-1 space-y-3">
                        {items.map((q, i) => (
                            <li key={q.question} className="animate-fade-up" style={{ animationDelay: `${500 + i * 70}ms` }}>
                                <div className="flex items-start justify-between gap-3">
                                    <p className="line-clamp-2 text-sm text-gray-800">{q.question}</p>
                                    <span className="flex-shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                        {q.count}×
                                    </span>
                                </div>
                                <div className="mt-1.5 h-1 rounded-full bg-gray-100">
                                    <div className="h-1 rounded-full bg-amber-400" style={{ width: `${(q.count / max) * 100}%` }} />
                                </div>
                            </li>
                        ))}
                    </ol>
                    <Link
                        to="/documents"
                        className="mt-5 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800 ring-1 ring-amber-200 transition-colors hover:bg-amber-100"
                    >
                        Add the answers in a document →
                    </Link>
                </>
            )}
        </div>
    );
}

/* ───────────────────────── Loading skeleton ───────────────────────── */

function OverviewSkeleton() {
    return (
        <div className="mt-8 animate-pulse" aria-label="Loading">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-32 rounded-2xl bg-gray-200/70" />
                ))}
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
                <div className="h-80 rounded-2xl bg-gray-200/70" />
                <div className="h-80 rounded-2xl bg-gray-200/70" />
            </div>
        </div>
    );
}

/* ───────────────────────── Helpers ───────────────────────── */

function greeting() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
}

// "2026-12-21" → "Dec 21" (the server sends UTC dates)
function formatDay(date: string) {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
    });
}

function Icon({ d }: { d: string }) {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={d} />
        </svg>
    );
}
const ChatIcon = () => <Icon d="M8 10h8M8 14h5m-8 6 2.5-3H19a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2" />;
const BoltIcon = () => <Icon d="M13 2 4 14h7l-1 8 9-12h-7z" />;
const CheckIcon = () => <Icon d="m5 13 4 4L19 7" />;
const DocIcon = () => <Icon d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5" />;
