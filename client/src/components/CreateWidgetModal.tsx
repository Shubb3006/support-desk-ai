import { api, getErrorMessage } from "../lib/api";
import type { Widget } from "../types";
import { useEffect, useState } from "react";
import InputField from "./InputFields";

interface Props {
    open: boolean,
    onClose: () => void,
    onCreated: (widget: Widget) => void
}

interface WidgetResponse {
    success: boolean,
    message: string,
    data: Widget
}

type WidgetForm = {
    name: string;
    welcomeMessage:
    string; primaryColor: string
};


const INITIAL_FORM: WidgetForm = {
    name: "",
    welcomeMessage: "Hi! How can I help you today?",
    primaryColor: "#2563eb",
};


export default function CreateWidgetModal({ open, onClose, onCreated }: Props) {
    const [widgetForm, setWidgetForm] = useState<WidgetForm>(INITIAL_FORM)
    const [error, setError] = useState<string | null>(null);
    const [creating, setCreating] = useState<boolean>(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target

        setWidgetForm((prev) => ({ ...prev, [name]: value }));
        setError(null);
    }

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        const name = widgetForm.name.trim();

        if (!name) {
            setError("Name is required")
            return;
        }
        if (name.length < 2) {
            setError("Name must be at least 2 characters")
            return;
        }
        try {
            setCreating(true)
            const body: Partial<WidgetForm> = { name, primaryColor: widgetForm.primaryColor };
            const msg = widgetForm.welcomeMessage.trim();
            if (msg) body.welcomeMessage = msg;      // leave it out → server uses its default
            const res = await api.post<WidgetResponse>("/widgets", body);
            onCreated(res.data.data)
            setWidgetForm(INITIAL_FORM)
            onClose()

        } catch (err) {
            setError(getErrorMessage(err));
        }
        finally {
            setCreating(false);
        }

    }
    const handleClose = () => {
        if (creating) return;   // don't close in the middle of a request
        setWidgetForm(INITIAL_FORM);
        setError(null);
        onClose();
    };

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);   // cleanup
    });
    if (!open) return null;

    const previewMessage = widgetForm.welcomeMessage.trim() || INITIAL_FORM.welcomeMessage;
    const previewName = widgetForm.name.trim() || "Your widget";

    return (
        // overlay: dark background, click it to close
        <div
            onClick={handleClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
        >
            {/* the box: stopPropagation so clicks inside don't close it */}
            <div
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-widget-title"
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
                {/* header */}
                <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                    <div>
                        <h2 id="create-widget-title" className="text-lg font-semibold text-gray-900">
                            New widget
                        </h2>
                        <p className="text-sm text-gray-500">
                            Customise how the chat looks on your website.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Close"
                        className="rounded-md p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
                    >
                        ✕
                    </button>
                </div>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="grid gap-6 px-6 py-5 md:grid-cols-[1fr_220px]">
                        {/* left: fields */}
                        <div className="space-y-4">
                            <InputField
                                label="Name"
                                name="name"
                                type="text"
                                value={widgetForm.name}
                                onChange={handleChange}
                                placeholder="e.g. Website support"
                                autoComplete="off"
                                error={error ?? undefined}
                            />
                            <InputField
                                label="Welcome message"
                                name="welcomeMessage"
                                type="text"
                                value={widgetForm.welcomeMessage}
                                onChange={handleChange}
                                placeholder="The first message customers see"
                                autoComplete="off"
                            />

                            <div className="flex flex-col gap-1">
                                <label htmlFor="primaryColor" className="text-sm font-medium text-gray-700">
                                    Brand colour
                                </label>
                                <div className="flex items-center gap-3">
                                    <input
                                        id="primaryColor"
                                        type="color"
                                        name="primaryColor"
                                        value={widgetForm.primaryColor}
                                        onChange={handleChange}
                                        className="h-10 w-14 cursor-pointer rounded-md border border-gray-300 bg-white p-1"
                                    />
                                    <span className="rounded bg-gray-100 px-2 py-1 font-mono text-xs uppercase text-gray-600">
                                        {widgetForm.primaryColor}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* right: live preview (reads straight from form state) */}
                        <div>
                            <p className="mb-2 text-sm font-medium text-gray-700">Preview</p>
                            <div className="flex h-full min-h-56 flex-col rounded-xl border border-gray-200 bg-gray-50 p-3">
                                {/* mini chat window */}
                                <div className="overflow-hidden rounded-lg bg-white shadow-sm">
                                    <div
                                        className="truncate px-3 py-2 text-xs font-semibold text-white"
                                        style={{ backgroundColor: widgetForm.primaryColor }}
                                    >
                                        {previewName}
                                    </div>
                                    <div className="p-3">
                                        <div
                                            className="inline-block max-w-full break-words rounded-2xl rounded-tl-sm px-3 py-2 text-xs text-white"
                                            style={{ backgroundColor: widgetForm.primaryColor }}
                                        >
                                            {previewMessage}
                                        </div>
                                    </div>
                                </div>

                                {/* launcher bubble */}
                                <span
                                    className="mt-auto ml-auto flex h-11 w-11 items-center justify-center rounded-full text-lg text-white shadow-md"
                                    style={{ backgroundColor: widgetForm.primaryColor }}
                                >
                                    💬
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* footer */}
                    <div className="flex justify-end gap-2 border-t border-gray-200 bg-gray-50 px-6 py-4">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={creating}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={creating}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {creating ? "Creating…" : "Create widget"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}