// The landing page's "Try the live demo" button.
// It loads OUR REAL widget.js (the same file customers paste on their sites),
// pointed at a demo company whose knowledge base is a sample FAQ PDF.
//
// The demo widget's ID comes from VITE_DEMO_WIDGET_ID. If it isn't set,
// the button is simply not shown.

const DEMO_WIDGET_ID = import.meta.env.VITE_DEMO_WIDGET_ID as string | undefined;
const SCRIPT_URL = `${new URL(import.meta.env.VITE_API_URL).origin}/widget.js`;

export const hasDemo = Boolean(DEMO_WIDGET_ID);

// widget.js puts its bubble in <div id="chatbot-widget-<id>">
const hostElement = () => document.getElementById(`chatbot-widget-${DEMO_WIDGET_ID}`);

function sendOpen() {
    window.dispatchEvent(new CustomEvent("supportdesk:open", { detail: { widgetId: DEMO_WIDGET_ID } }));
}

/**
 * Opens the demo chat. The first time, it loads widget.js and waits until the
 * widget says it's ready. A free Render server may need ~a minute to wake up,
 * so we wait up to 90 s.
 */
export function openDemoChat(): Promise<void> {
    if (!DEMO_WIDGET_ID) return Promise.reject(new Error("No demo widget configured"));

    // Already loaded (e.g. the user came back to the landing page): show + open
    const host = hostElement();
    if (host) {
        host.style.display = "";
        sendOpen();
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
            window.removeEventListener("supportdesk:ready", onReady);
            reject(new Error("The demo took too long to start"));
        }, 90_000);

        function onReady(e: Event) {
            const detail = (e as CustomEvent<{ widgetId: string }>).detail;
            if (detail?.widgetId !== DEMO_WIDGET_ID) return;
            window.clearTimeout(timer);
            window.removeEventListener("supportdesk:ready", onReady);
            sendOpen();
            resolve();
        }
        window.addEventListener("supportdesk:ready", onReady);

        // Add the script only once, even if the button is clicked twice
        if (!document.querySelector(`script[data-widget-id="${DEMO_WIDGET_ID}"]`)) {
            const script = document.createElement("script");
            script.src = SCRIPT_URL;
            script.async = true;
            script.dataset.widgetId = DEMO_WIDGET_ID;
            script.onerror = () => {
                window.clearTimeout(timer);
                window.removeEventListener("supportdesk:ready", onReady);
                reject(new Error("Couldn't load the demo"));
            };
            document.body.appendChild(script);
        }
    });
}

/** Hide the demo bubble when leaving the landing page (it lives on <body>, outside React). */
export function hideDemoChat() {
    const host = hostElement();
    if (host) host.style.display = "none";
}
