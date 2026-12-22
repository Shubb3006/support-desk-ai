import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { UnansweredQuestion } from "../types";
import { api, getErrorMessage } from "../lib/api";
import { formatDateTime, timeAgo } from "../lib/time";
import { UnansweredSkeleton } from "./Skeletons";

interface UnansweredResponse {
    success: boolean;
    count: number;
    data: UnansweredQuestion[];
}

// the server lowercases questions to group them → make them readable again
function capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Questions the bot couldn't answer, most-asked first.
 * Fetches its OWN data, only when this tab is opened (mounted).
 */
export default function UnansweredQuestions() {
    const [items, setItems] = useState<UnansweredQuestion[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let ignore = false;
        api.get<UnansweredResponse>("/conversations/unanswered")
            .then((res) => { if (!ignore) setItems(res.data.data); })
            .catch((err) => { if (!ignore) setError(getErrorMessage(err)); })
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, []);

    // the biggest count, so each row's bar can be drawn relative to it
    const maxCount = items.reduce((max, q) => Math.max(max, q.timesAsked), 0);
    const totalAsks = items.reduce((sum, q) => sum + q.timesAsked, 0);

    return (
        <div className="mt-6">
            {/* explain WHY this list matters */}
            <div className="flex animate-fade-up flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-sm text-amber-900">
                    <span className="font-semibold">Questions your bot couldn't answer.</span>{" "}
                    Upload documents that cover them, and the bot will answer them next time.
                </p>
                <Link
                    to="/documents"
                    className="shrink-0 rounded-md bg-white px-3 py-1.5 text-sm font-medium text-amber-800 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-100"
                >
                    Upload documents →
                </Link>
            </div>

            <div className="mt-4">
                {loading ? (
                    <UnansweredSkeleton />
                ) : error ? (
                    <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
                ) : items.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-gray-300 p-10 text-center">
                        <span className="text-3xl">🎉</span>
                        <p className="mt-3 font-medium text-gray-800">No unanswered questions</p>
                        <p className="mt-1 text-sm text-gray-500">Your bot answered everything customers asked.</p>
                    </div>
                ) : (
                    <>
                        <p className="mb-2 text-sm text-gray-500">
                            {items.length} {items.length === 1 ? "question" : "different questions"} · asked{" "}
                            {totalAsks} {totalAsks === 1 ? "time" : "times"} in total
                        </p>

                        <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
                            {items.map((q, i) => (
                                <li
                                    key={q.question}
                                    className="flex animate-pop-in items-center gap-4 px-4 py-3 transition-colors hover:bg-amber-50/40"
                                    style={{ animationDelay: `${150 + Math.min(i, 10) * 50}ms` }}
                                >
                                    {/* rank */}
                                    <span className="w-6 shrink-0 text-right text-sm font-medium text-gray-400">
                                        {i + 1}
                                    </span>

                                    {/* question + popularity bar */}
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium text-gray-900" title={q.question}>
                                            {capitalize(q.question)}
                                        </p>
                                        <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-gray-100">
                                            <div
                                                className="h-full rounded-full bg-amber-400"
                                                style={{ width: `${(q.timesAsked / maxCount) * 100}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* count + last asked */}
                                    <div className="shrink-0 text-right">
                                        <span
                                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${q.timesAsked >= 3
                                                ? "bg-amber-500 text-white"
                                                : "bg-amber-100 text-amber-800"
                                                }`}
                                        >
                                            {q.timesAsked}×
                                        </span>
                                        <p className="mt-1 text-xs text-gray-400" title={formatDateTime(q.lastAskedAt)}>
                                            {timeAgo(q.lastAskedAt)}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>
        </div>
    );
}
