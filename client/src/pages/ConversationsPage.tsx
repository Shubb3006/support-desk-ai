import { useEffect, useRef, useState } from "react";
import type {
    ConversationDetail,
    ConversationDetailResponse,
    ConversationSummary,
} from "../types";
import { api, getErrorMessage } from "../lib/api";
import { formatDateTime, timeAgo } from "../lib/time";
import UnansweredQuestions from "../components/UnansweredQuestions";
import { ChatSkeleton, ConversationListSkeleton } from "../components/Skeletons";

type Tab = "all" | "unanswered";

interface ConversationResponse {
    success: boolean;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    data: ConversationSummary[];
}

const PAGE_SIZE = 20;

export default function ConversationsPage() {
    const [tab, setTab] = useState<Tab>("all");

    // ── list (left) ──
    const [conversations, setConversations] = useState<ConversationSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    // ── selected chat (right) ──
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [detail, setDetail] = useState<ConversationDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);

    // EVENT HANDLERS set state; the effects below do the fetching
    const goToPage = (p: number) => {
        setLoading(true);
        setPage(p);
    };

    // phones: "← All conversations" goes back to the list
    const closeConversation = () => {
        setSelectedId(null);
        setDetail(null);
        setDetailError(null);
        setDetailLoading(false);
    };

    const selectConversation = (id: string) => {
        if (id === selectedId) return; // already open
        setSelectedId(id);
        setDetail(null);
        setDetailError(null);
        setDetailLoading(true);
    };

    // Effect 1: keep the LIST in sync with `page`
    useEffect(() => {
        let ignore = false;
        api.get<ConversationResponse>("/conversations", { params: { page, limit: PAGE_SIZE } })
            .then((res) => {
                if (ignore) return;
                setConversations(res.data.data);
                setTotalPages(res.data.totalPages);
                setTotal(res.data.total);
            })
            .catch((err) => { if (!ignore) setError(getErrorMessage(err)); })
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, [page]);

    // Effect 2: keep the CHAT PANEL in sync with `selectedId`
    // `ignore` prevents a race: click A then B quickly → A's late reply is thrown away
    useEffect(() => {
        if (!selectedId) return;
        let ignore = false;
        api.get<ConversationDetailResponse>(`/conversations/${selectedId}`)
            .then((res) => { if (!ignore) setDetail(res.data.data); })
            .catch((err) => { if (!ignore) setDetailError(getErrorMessage(err)); })
            .finally(() => { if (!ignore) setDetailLoading(false); });
        return () => { ignore = true; };
    }, [selectedId]);

    return (
        <div>
            <h1 className="animate-fade-up text-2xl font-bold text-gray-900">Conversations</h1>
            <p className="mt-1 animate-fade-up text-sm text-gray-500 [animation-delay:60ms]">
                What customers asked your chat widget{total > 0 && ` · ${total} total`}
            </p>

            {/* tabs */}
            <div className="mt-5 flex animate-fade-up gap-6 border-b border-gray-200 [animation-delay:120ms]" role="tablist">
                <TabButton active={tab === "all"} onClick={() => setTab("all")}>
                    All conversations
                </TabButton>
                <TabButton active={tab === "unanswered"} onClick={() => setTab("unanswered")}>
                    Unanswered questions
                </TabButton>
            </div>

            {tab === "unanswered" ? (
                <UnansweredQuestions />
            ) : error ? (
                <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            ) : !loading && conversations.length === 0 ? (
                <div className="mt-6 animate-fade-up rounded-xl border-2 border-dashed border-gray-300 p-10 text-center text-sm text-gray-500 [animation-delay:200ms]">
                    No conversations yet. They'll appear here when customers chat with your widget.
                </div>
            ) : (
                <div className="mt-6 grid animate-fade-up gap-4 [animation-delay:200ms] lg:grid-cols-[340px_1fr]">
                    {/* ───────── LEFT: list ───────── */}
                    {/* phones: show the list OR the open chat; desktop (lg): both side by side */}
                    <div className={`flex-col ${selectedId ? "hidden lg:flex" : "flex"}`}>
                        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                            {loading ? (
                                <ConversationListSkeleton />
                            ) : (
                                <ul className="max-h-[70vh] divide-y divide-gray-100 overflow-y-auto">
                                    {conversations.map((c, i) => {
                                        const selected = c.id === selectedId;
                                        return (
                                            <li
                                                key={c.id}
                                                className="animate-pop-in"
                                                style={{ animationDelay: `${250 + Math.min(i, 10) * 40}ms` }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => selectConversation(c.id)}
                                                    className={`w-full border-l-4 px-4 py-3 text-left transition ${selected
                                                        ? "border-blue-600 bg-blue-50"
                                                        : "border-transparent hover:bg-gray-50"
                                                        }`}
                                                >
                                                    <div className="flex items-center justify-between gap-3">
                                                        <p className="text-sm font-medium text-gray-900">
                                                            Visitor {c.sessionId.slice(0, 6)}
                                                        </p>
                                                        <span className="shrink-0 text-xs text-gray-400">
                                                            {timeAgo(c.lastMessageAt)}
                                                        </span>
                                                    </div>
                                                    <p className="mt-0.5 truncate text-sm text-gray-600">
                                                        {c.lastMessage?.question ?? "No messages"}
                                                    </p>
                                                    <div className="mt-1 flex items-center gap-2">
                                                        <span className="text-xs text-gray-400">
                                                            {c.messageCount} {c.messageCount === 1 ? "message" : "messages"}
                                                        </span>
                                                        {c.lastMessage?.answered === false && (
                                                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                                                                Unanswered
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        {totalPages > 1 && (
                            <div className="mt-3 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => goToPage(page - 1)}
                                    disabled={page === 1 || loading}
                                    className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    ‹ Prev
                                </button>
                                <span className="text-sm text-gray-500">
                                    Page {page} of {totalPages}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => goToPage(page + 1)}
                                    disabled={page === totalPages || loading}
                                    className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Next ›
                                </button>
                            </div>
                        )}
                    </div>

                    {/* ───────── RIGHT: chat panel ───────── */}
                    <div className={`min-w-0 flex-col gap-3 ${selectedId ? "flex" : "hidden lg:flex"}`}>
                        {/* phones only: back to the list */}
                        <button
                            type="button"
                            onClick={closeConversation}
                            className="self-start rounded-md px-2 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50 lg:hidden"
                        >
                            ← All conversations
                        </button>
                        <ChatPanel
                            selectedId={selectedId}
                            detail={detail}
                            loading={detailLoading}
                            error={detailError}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

interface TabButtonProps {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode; // whatever is written between <TabButton>…</TabButton>
}

function TabButton({ active, onClick, children }: TabButtonProps) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active}
            onClick={onClick}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition ${active
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
                }`}
        >
            {children}
        </button>
    );
}

interface ChatPanelProps {
    selectedId: string | null;
    detail: ConversationDetail | null;
    loading: boolean;
    error: string | null;
}

/** The right side: shows one of 4 states — nothing selected, loading, error, or the chat. */
function ChatPanel({ selectedId, detail, loading, error }: ChatPanelProps) {
    // scroll the message box (not the whole page) to the newest message when a chat opens
    const scrollRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const box = scrollRef.current;
        if (box) box.scrollTop = box.scrollHeight;
    }, [detail]);

    const shell = "flex min-h-[50vh] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white";

    // 1. nothing selected
    if (!selectedId) {
        return (
            <div className={`${shell} items-center justify-center p-10 text-center`}>
                <span className="text-3xl">💬</span>
                <p className="mt-3 text-sm font-medium text-gray-700">Select a conversation</p>
                <p className="mt-1 text-sm text-gray-400">The full chat will appear here.</p>
            </div>
        );
    }

    // 2. loading
    if (loading) {
        return (
            <div className={shell}>
                <ChatSkeleton />
            </div>
        );
    }

    // 3. error (only this panel, the list stays usable)
    if (error || !detail) {
        return (
            <div className={`${shell} p-6`}>
                <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error ?? "Could not load this conversation."}
                </p>
            </div>
        );
    }

    // 4. the chat
    const unanswered = detail.messages.filter((m) => !m.answered).length;

    return (
        <div className={shell}>
            {/* header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
                <div>
                    <p className="font-semibold text-gray-900">Visitor {detail.sessionId.slice(0, 6)}</p>
                    <p className="text-xs text-gray-400">
                        Started {formatDateTime(detail.createdAt)} · {detail.messageCount}{" "}
                        {detail.messageCount === 1 ? "message" : "messages"}
                    </p>
                </div>
                {unanswered > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                        {unanswered} unanswered
                    </span>
                )}
            </div>

            {/* messages */}
            <div ref={scrollRef} className="max-h-[70vh] flex-1 space-y-5 overflow-y-auto bg-gray-50 px-5 py-4">
                {/* messages have no _id (server uses _id: false), and they are only
                    ever appended, never reordered — so the index is a safe key here */}
                {detail.messages.map((m, i) => (
                    <div key={i} className="animate-pop-in space-y-2" style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
                        {/* customer: right, blue */}
                        <div className="flex flex-col items-end">
                            <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-blue-600 px-3.5 py-2 text-sm text-white">
                                {m.question}
                            </div>
                            <span className="mt-1 text-[11px] text-gray-400">
                                Customer · {formatDateTime(m.createdAt)}
                            </span>
                        </div>

                        {/* bot: left, white (amber if it couldn't answer) */}
                        <div className="flex flex-col items-start">
                            <div
                                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm px-3.5 py-2 text-sm ${m.answered
                                    ? "border border-gray-200 bg-white text-gray-800"
                                    : "border border-amber-200 bg-amber-50 text-amber-900"
                                    }`}
                            >
                                {m.answer}
                            </div>
                            <span className="mt-1 text-[11px] text-gray-400">
                                🤖 Bot{!m.answered && " · couldn't answer"}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
