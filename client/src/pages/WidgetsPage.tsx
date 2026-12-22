import { useEffect, useState } from "react";
import type { Widget } from "../types";
import { api, getErrorMessage } from "../lib/api";
import CreateWidgetModal from "../components/CreateWidgetModal";
import CopyButton from "../components/CopyButton";
import { WidgetsSkeleton } from "../components/Skeletons";

interface WidgetsResponse {
    success: boolean,
    count: number,
    data: Widget[],
}

export default function WidgetsPage() {
    const [loading, setLoading] = useState<boolean>(true);
    const [widgets, setWidgets] = useState<Widget[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [showModal, setShowModal] = useState<boolean>(false);
    const [actionError, setActionError] = useState<string | null>(null);

    const handleToggle = async (widget: Widget) => {
        const next = !widget.isActive;
        setActionError(null);

        // 1. OPTIMISTIC: change the screen first
        setWidgets((prev) =>
            prev.map((w) => (w.id === widget.id ? { ...w, isActive: next } : w))
        );

        try {
            // 2. then tell the server
            await api.patch(`/widgets/${widget.id}`, { isActive: next });
        } catch (err) {
            // 3. ROLLBACK: server said no → put the old value back
            setWidgets((prev) =>
                prev.map((w) => (w.id === widget.id ? { ...w, isActive: widget.isActive } : w))
            );
            setActionError(getErrorMessage(err));
        }
    };


    const handleDelete = async (widget: Widget) => {
        const ok = window.confirm(
            `Delete "${widget.name}"?\n\nThe chat bubble will stop working on every site using this embed code. This cannot be undone.`
        );
        if (!ok) return;

        setActionError(null);
        const index = widgets.findIndex((w) => w.id === widget.id);   // remember where it was

        // 1. OPTIMISTIC: remove from screen
        setWidgets((prev) => prev.filter((w) => w.id !== widget.id));

        try {
            // 2. tell the server
            await api.delete(`/widgets/${widget.id}`);
        } catch (err) {
            // 3. ROLLBACK: put it back at the same index
            setWidgets((prev) => {
                const copy = [...prev];
                copy.splice(index, 0, widget);   // insert at index, remove 0 items
                return copy;
            });
            setActionError(getErrorMessage(err));
        }
    };

    useEffect(() => {
        let ignore = false;
        api.get<WidgetsResponse>("/widgets")
            .then((res) => { if (!ignore) setWidgets(res.data.data); })
            .catch((err) => { if (!ignore) setError(getErrorMessage(err)); })
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, []);

    if (loading) {
        return <WidgetsSkeleton />;
    }

    if (error) {
        return (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        );
    }


    return (
        <div>
            {/* page header: title on the left, main action on the right */}
            <div className="flex animate-fade-up flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Widgets</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Create a chat widget and embed it on your website.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                    <span className="text-lg leading-none">+</span>
                    New widget
                </button>
            </div>

            {/* small count line, only when there are widgets */}
            {widgets.length > 0 && (
                <p className="mt-6 text-sm text-gray-500">
                    {widgets.length} {widgets.length === 1 ? "widget" : "widgets"}
                </p>
            )}
            {actionError && (
                <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                    {actionError}
                </p>
            )}
            {actionError && (
                <div className="mt-4 flex items-start justify-between gap-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                    <span>{actionError}</span>
                    <button
                        type="button"
                        onClick={() => setActionError(null)}
                        aria-label="Dismiss error"
                        className="text-red-400 hover:text-red-600"
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="mt-4">
                {widgets.length === 0 ? (
                    <div className="mt-4 flex animate-fade-up flex-col items-center rounded-xl border-2 border-dashed border-gray-300 px-6 py-14 text-center [animation-delay:150ms]">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-2xl">
                            💬
                        </span>
                        <h3 className="mt-4 font-semibold text-gray-900">No widgets yet</h3>
                        <p className="mt-1 max-w-sm text-sm text-gray-500">
                            Create a widget to get an embed code, then paste it on your
                            website so customers can chat with your bot.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowModal(true)}
                            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
                        >
                            <span className="text-lg leading-none">+</span>
                            Create your first widget
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {widgets.map((w, i) => (
                            <WidgetCard key={w.id} index={i} widget={w} onToggle={() => handleToggle(w)} onDelete={() => handleDelete(w)} />
                        ))}
                    </div>
                )}
            </div>

            <CreateWidgetModal
                open={showModal}
                onClose={() => setShowModal(false)}
                onCreated={(w) => setWidgets((prev) => [w, ...prev])}
            />
        </div>
    );
}

function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

// "http://localhost:5001/api/v1" → "http://localhost:5001"
// computed once when the file loads, not on every render
const SCRIPT_URL = `${new URL(import.meta.env.VITE_API_URL).origin}/widget.js`;

function getEmbedCode(widgetId: string) {
    return `<script src="${SCRIPT_URL}"\n  data-widget-id="${widgetId}" async></script>`;
}

function WidgetCard({ widget, index, onToggle, onDelete }: { widget: Widget; index: number; onToggle: () => void, onDelete: () => void }) {
    const embedCode = getEmbedCode(widget.widgetId);
    const active = widget.isActive;

    return (
        <div
            className={`flex animate-fade-up flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg ${active ? "border-gray-200" : "border-dashed border-gray-300"
                }`}
            style={{ animationDelay: `${150 + Math.min(index, 8) * 80}ms` }}
        >
            {/* colour strip in the widget's brand colour (grey when off) */}
            <div
                className="h-1.5 transition-colors"
                style={{ backgroundColor: active ? widget.primaryColor : "#d1d5db" }}
            />

            {/* header: avatar + name + switch */}
            <div className="flex items-start justify-between gap-3 px-5 pt-5">
                <div className={`flex min-w-0 items-center gap-3 transition-opacity ${active ? "" : "opacity-50"}`}>
                    <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg text-white shadow-sm"
                        style={{ backgroundColor: widget.primaryColor }}
                    >
                        💬
                    </span>
                    <div className="min-w-0">
                        <h3 className="truncate font-semibold text-gray-900" title={widget.name}>
                            {widget.name}
                        </h3>
                        <p className="text-xs text-gray-400">Created {formatDate(widget.createdAt)}</p>
                    </div>
                </div>

                <Switch checked={active} onChange={onToggle} />
            </div>

            {/* status line: tells the admin what the switch MEANS */}
            <div className="px-5 pt-3">
                <p
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"
                        }`}
                >
                    <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-green-500" : "bg-gray-400"}`} />
                    {active ? "Live — customers can chat" : "Off — chat bubble is hidden"}
                </p>
            </div>

            {/* body: faded when the widget is off */}
            <div className={`flex flex-1 flex-col gap-4 p-5 transition-opacity ${active ? "" : "opacity-50"}`}>
                {/* welcome message preview */}
                <div>
                    <p className="mb-1.5 text-xs font-medium text-gray-500">Welcome message</p>
                    <div className="rounded-lg bg-gray-50 p-3">
                        <div
                            className="inline-block max-w-full break-words rounded-2xl rounded-tl-sm px-3 py-2 text-sm text-white"
                            style={{ backgroundColor: widget.primaryColor }}
                        >
                            {widget.welcomeMessage}
                        </div>
                    </div>
                </div>

                {/* embed code */}
                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-500">Embed code</span>
                        <CopyButton text={embedCode} label="Copy code" />
                    </div>
                    <pre className="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs leading-relaxed text-gray-100">
                        <code>{embedCode}</code>
                    </pre>
                    <p className="mt-1.5 text-xs text-gray-400">
                        Paste this just before <code className="font-mono">&lt;/body&gt;</code> on your website.
                    </p>
                </div>
            </div>

            {/* footer: widget id on the left, delete on the right */}
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-5 py-3">
                <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-xs text-gray-400">ID</span>
                    <code className="truncate font-mono text-xs text-gray-600" title={widget.widgetId}>
                        {widget.widgetId}
                    </code>
                    <CopyButton text={widget.widgetId} />
                </div>

                <button
                    type="button"
                    onClick={onDelete}
                    title="Delete widget"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                    <TrashIcon />
                    Delete
                </button>
            </div>
        </div>
    );
}

/** An iOS-style on/off switch. It's a <button> so it works with keyboard (Tab + Space/Enter). */
function Switch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={checked ? "Turn widget off" : "Turn widget on"}
            title={checked ? "Turn off" : "Turn on"}
            onClick={onChange}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${checked ? "bg-green-500" : "bg-gray-300"
                }`}
        >
            <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${checked ? "left-[22px]" : "left-0.5"
                    }`}
            />
        </button>
    );
}

/** Small trash-can icon (inline SVG, so no icon library needed). currentColor = it takes the text colour. */
function TrashIcon() {
    return (
        <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 6h18" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
        </svg>
    );
}
