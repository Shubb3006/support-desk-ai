import { useEffect, useRef, useState } from "react";

type CopyStatus = "idle" | "copied" | "failed";

interface Props {
    text: string;          // what gets copied
    label?: string;        // button text when idle
    className?: string;    // extra classes from the parent
}

/**
 * A button that copies `text` to the clipboard and shows
 * "Copied!" (or "Copy failed") for 2 seconds.
 * Each CopyButton has its OWN state, so two buttons never affect each other.
 */
export default function CopyButton({ text, label = "Copy", className = "" }: Props) {
    const [status, setStatus] = useState<CopyStatus>("idle");

    // useRef keeps the timer id between renders WITHOUT causing a re-render
    const timerRef = useRef<number | null>(null);

    // cleanup: if the component unmounts (user leaves the page) before
    // the 2 seconds are up, cancel the timer so we don't set state on
    // a component that no longer exists
    useEffect(() => {
        return () => {
            if (timerRef.current) window.clearTimeout(timerRef.current);
        };
    }, []);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setStatus("copied");
        } catch {
            // fails on non-HTTPS sites or when the browser blocks clipboard access
            setStatus("failed");
        }

        // clicking twice quickly: cancel the old timer before starting a new one
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setStatus("idle"), 2000);
    };

    const buttonText =
        status === "copied" ? "✓ Copied!" : status === "failed" ? "Copy failed" : label;

    const colour =
        status === "copied"
            ? "border-green-300 bg-green-50 text-green-700"
            : status === "failed"
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100";

    return (
        <button
            type="button"
            onClick={handleCopy}
            aria-live="polite"
            className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition ${colour} ${className}`}
        >
            {buttonText}
        </button>
    );
}
