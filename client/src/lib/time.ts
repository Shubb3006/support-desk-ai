// Shared date helpers, used by several pages.
// One place = one fix: if the format changes, it changes everywhere.

// "2026-12-21T15:04:43Z" → "5m ago"
export function timeAgo(iso: string): string {
    const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
}

// "2026-12-21T15:04:43Z" → "21 Dec, 3:04 pm"
export function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
    });
}
