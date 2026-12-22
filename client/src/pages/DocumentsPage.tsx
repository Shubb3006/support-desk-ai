import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../lib/api";
import type { DocumentStatus, UploadedDocument } from "../types";
import { DocumentsSkeleton } from "../components/Skeletons";


interface DocumentResponse {
    success: boolean,
    count: number,
    data: UploadedDocument[]
}

interface UploadResponse {
    success: boolean;
    data: {
        documentId: string;
        originalName: string;
        status: DocumentStatus;
        totalChunks: number;
    };
}

// 245760 → "240 KB", 2621440 → "2.5 MB"
const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// "2026-12-21T10:30:00.000Z" → "21 Dec 2026"
const formatDate = (iso: string): string =>
    new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

// One colour per status. Record<DocumentStatus, string> forces us to cover ALL 4:
// forget one and TypeScript complains.
const statusStyles: Record<DocumentStatus, string> = {
    uploaded: "bg-gray-100 text-gray-700",
    processing: "bg-yellow-100 text-yellow-800",
    processed: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
};


export default function DocumentsPage() {
    const [documents, setDocuments] = useState<UploadedDocument[]>([]);
    const [loading, setLoading] = useState<boolean>(true)
    const [error, setError] = useState<string | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null)
    const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
    const [uploading, setUploading] = useState<boolean>(false)
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];   // the chosen file, or undefined if cancelled
        e.target.value = "";                // reset, so choosing the same file again still fires onChange

        if (!file) return;

        setUploadError(null);
        setUploadSuccess(null);
        if (file.type !== "application/pdf") {
            setUploadError("Only PDF files are allowed")
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setUploadError("File is too large. Maximum size is 5 MB")
            return
        }


        const formData = new FormData();
        formData.append("file", file);      // "file" must match upload.single("file") on the server

        setUploading(true);
        try {
            const res = await api.post<UploadResponse>("/documents/upload", formData)
            setUploadSuccess(`${res.data.data.originalName} processed: ${res.data.data.totalChunks} chunks`)

            await fetchAllDocuments();

        } catch (err) {
            setUploadError(getErrorMessage(err))
        } finally {
            setUploading(false)
        }
    };

    const handleDelete = async (doc: UploadedDocument) => {
        // Ask first: deleting is permanent
        if (!window.confirm(`Delete ${doc.originalName}? The bot will stop using it.`)) {
            return;
        }

        setUploadError(null);
        setUploadSuccess(null);
        setDeletingId(doc._id);

        try {
            await api.delete(`/documents/${doc._id}`);

            // Remove it from the list locally: no need to re-fetch everything
            setDocuments((prev) => prev.filter((d) => d._id !== doc._id));
        } catch (err) {
            setUploadError(getErrorMessage(err));
        } finally {
            setDeletingId(null);
        }
    };

    const fetchAllDocuments = async () => {
        try {
            const res = await api.get<DocumentResponse>("/documents")
            setDocuments(res.data.data)
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }

    }

    useEffect(() => {
        fetchAllDocuments();
    }, [])

    if (loading) {
        return <DocumentsSkeleton />;
    }

    if (error) {
        return (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        );
    }


    return (
        <div>
            <div className="mb-6 animate-fade-up">
                <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
                <p className="mt-1 text-sm text-gray-500">
                    PDFs your support bot uses to answer customer questions.
                </p>
            </div>

            {/* ---- Upload area ---- */}
            <div className="mb-6 animate-fade-up rounded-xl border border-gray-200 bg-white p-5 transition-shadow [animation-delay:100ms] hover:shadow-md">
                <h2 className="font-semibold text-gray-900">Upload a PDF</h2>
                <p className="mt-1 mb-4 text-sm text-gray-500">
                    PDF only, max 5 MB. Text-based PDFs work best (scanned images can't be read).
                </p>

                <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-700 disabled:opacity-60 cursor-pointer"
                />

                {uploading && (
                    <p className="mt-3 text-sm text-gray-600">
                        ⏳ Uploading and processing… this can take a few seconds.
                    </p>
                )}

                {uploadError && (
                    <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                        {uploadError}
                    </p>
                )}

                {uploadSuccess && (
                    <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                        ✓ {uploadSuccess}
                    </p>
                )}
            </div>
            {documents.length === 0 ? (
                // ---- 3. Empty ----
                <div className="animate-fade-up rounded-xl border-2 border-dashed border-gray-300 bg-white p-10 text-center [animation-delay:200ms]">
                    <p className="font-medium text-gray-900">No documents yet</p>
                    <p className="mt-1 text-sm text-gray-500">
                        Upload a PDF (return policy, FAQ, shipping info…) to train your bot.
                    </p>
                </div>
            ) : (
                // ---- 4. Table ----
                <div className="animate-fade-up overflow-x-auto rounded-xl border border-gray-200 bg-white [animation-delay:200ms]">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Name</th>
                                <th className="hidden px-4 py-3 sm:table-cell">Size</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="hidden px-4 py-3 lg:table-cell">Uploaded by</th>
                                <th className="hidden px-4 py-3 md:table-cell">Date</th>
                                <th className="px-4 py-3"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {documents.map((doc, i) => (
                                <tr
                                    key={doc._id}
                                    className="animate-pop-in transition-colors hover:bg-gray-50"
                                    style={{ animationDelay: `${300 + Math.min(i, 10) * 50}ms` }}
                                >
                                    <td className="max-w-[10rem] truncate px-4 py-3 font-medium text-gray-900 sm:max-w-xs" title={doc.originalName}>
                                        {doc.originalName}
                                    </td>
                                    <td className="hidden px-4 py-3 text-gray-600 sm:table-cell">{formatSize(doc.size)}</td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusStyles[doc.status]}`}
                                        >
                                            {doc.status}
                                        </span>
                                    </td>
                                    <td className="hidden px-4 py-3 text-gray-600 lg:table-cell">{doc.uploadedBy?.name ?? "—"}</td>
                                    <td className="hidden px-4 py-3 text-gray-600 md:table-cell">{formatDate(doc.createdAt)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(doc)}
                                            disabled={deletingId === doc._id}
                                            className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                                        >
                                            {deletingId === doc._id ? "Deleting…" : "Delete"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}