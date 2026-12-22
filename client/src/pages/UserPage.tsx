import { useEffect, useState } from "react";
import type { TeamMember } from "../types";
import { api, getErrorMessage } from "../lib/api";
import { useAppSelector } from "../store/hooks";
import InputField from "../components/InputFields";
import { TeamSkeleton } from "../components/Skeletons";

// ── API response shapes (from user.controller.ts) ──
// GET /users returns the raw Mongoose docs under "users", with _id
interface RawUser {
    _id: string;
    name: string;
    email: string;
    role: TeamMember["role"];
    createdAt: string;
}
interface UsersResponse {
    success: boolean;
    count: number;
    users: RawUser[];
}
// POST /users → data.user   ·   PUT /users/:id → user
interface CreateUserResponse {
    success: boolean;
    data: { user: TeamMember };
}
interface UpdateUserResponse {
    success: boolean;
    user: TeamMember;
}

// _id → id, so the whole page uses one shape
const toMember = (u: RawUser): TeamMember => ({
    id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
});

function formatDate(iso?: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function initials(name: string) {
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join("");
}

// the modal is either closed, adding a new agent, or editing someone
type ModalState = { mode: "closed" } | { mode: "add" } | { mode: "edit"; member: TeamMember };

export default function UsersPage() {
    const currentUserId = useAppSelector((s) => s.auth.user?.id);

    const [members, setMembers] = useState<TeamMember[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [modal, setModal] = useState<ModalState>({ mode: "closed" });

    useEffect(() => {
        let ignore = false;
        api.get<UsersResponse>("/users")
            .then((res) => { if (!ignore) setMembers(res.data.users.map(toMember)); })
            .catch((err) => { if (!ignore) setError(getErrorMessage(err)); })
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, []);

    const handleSaved = (member: TeamMember, isNew: boolean) => {
        setActionError(null);
        if (isNew) {
            setMembers((prev) => [{ ...member, createdAt: new Date().toISOString() }, ...prev]);
            setNotice(`${member.name} was added. Share their email and password with them so they can log in.`);
        } else {
            // keep createdAt from the old row: the update response doesn't send it
            setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, ...member } : m)));
            setNotice(`${member.name} was updated.`);
        }
        setModal({ mode: "closed" });
    };

    const handleDelete = async (member: TeamMember) => {
        const ok = window.confirm(
            `Remove ${member.name} (${member.email}) from the team?\n\nThey will no longer be able to log in. This cannot be undone.`
        );
        if (!ok) return;

        setActionError(null);
        setNotice(null);
        setDeletingId(member.id);
        try {
            await api.delete(`/users/${member.id}`);
            setMembers((prev) => prev.filter((m) => m.id !== member.id));
            setNotice(`${member.name} was removed.`);
        } catch (err) {
            setActionError(getErrorMessage(err));
        } finally {
            setDeletingId(null);
        }
    };

    if (loading) return <TeamSkeleton />;
    if (error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;

    const agentCount = members.filter((m) => m.role === "agent").length;

    return (
        <div className="max-w-5xl">
            {/* header */}
            <div className="flex animate-fade-up flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Team</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Agents can read customer conversations. Only admins can manage documents, widgets and the team.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => { setNotice(null); setModal({ mode: "add" }); }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
                >
                    <span className="text-lg leading-none">+</span>
                    Add agent
                </button>
            </div>

            {notice && (
                <div className="mt-4 flex items-start justify-between gap-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
                    <span>{notice}</span>
                    <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="text-green-500 hover:text-green-700">✕</button>
                </div>
            )}
            {actionError && (
                <div className="mt-4 flex items-start justify-between gap-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                    <span>{actionError}</span>
                    <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss" className="text-red-400 hover:text-red-600">✕</button>
                </div>
            )}

            <p className="mt-6 animate-fade-up text-sm text-gray-500 [animation-delay:100ms]">
                {members.length} {members.length === 1 ? "member" : "members"} · {agentCount}{" "}
                {agentCount === 1 ? "agent" : "agents"}
            </p>

            {/* table */}
            <div className="mt-3 animate-fade-up overflow-x-auto rounded-xl border border-gray-200 bg-white [animation-delay:150ms]">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                        <tr>
                            <th className="px-4 py-3 font-medium">Member</th>
                            <th className="px-4 py-3 font-medium">Role</th>
                            <th className="hidden px-4 py-3 font-medium sm:table-cell">Added</th>
                            <th className="px-4 py-3 text-right font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {members.map((m, i) => {
                            const isSelf = m.id === currentUserId;
                            // same rules as the server: edit agents or yourself, delete agents (not yourself)
                            const canEdit = m.role === "agent" || isSelf;
                            const canDelete = m.role === "agent" && !isSelf;

                            return (
                                <tr
                                    key={m.id}
                                    className="animate-pop-in transition-colors hover:bg-gray-50"
                                    style={{ animationDelay: `${250 + Math.min(i, 10) * 50}ms` }}
                                >
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                                                {initials(m.name)}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-gray-900">
                                                    {m.name}
                                                    {isSelf && (
                                                        <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-500">
                                                            You
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="truncate text-xs text-gray-500">{m.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${m.role === "admin"
                                                ? "bg-purple-100 text-purple-700"
                                                : "bg-gray-100 text-gray-700"
                                                }`}
                                        >
                                            {m.role.replace("_", " ")}
                                        </span>
                                    </td>
                                    <td className="hidden px-4 py-3 text-gray-500 sm:table-cell">{formatDate(m.createdAt)}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex justify-end gap-1">
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setNotice(null); setModal({ mode: "edit", member: m }); }}
                                                    className="rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                                                >
                                                    Edit
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(m)}
                                                    disabled={deletingId === m.id}
                                                    className="rounded-md px-2.5 py-1 text-xs font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                                >
                                                    {deletingId === m.id ? "Removing…" : "Remove"}
                                                </button>
                                            )}
                                            {!canEdit && !canDelete && <span className="text-xs text-gray-300">—</span>}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {members.length <= 1 && (
                <div className="mt-6 animate-fade-up rounded-xl border-2 border-dashed border-gray-300 p-8 text-center [animation-delay:250ms]">
                    <p className="font-medium text-gray-800">It's just you so far</p>
                    <p className="mt-1 text-sm text-gray-500">
                        Add support agents so they can read customer conversations.
                    </p>
                </div>
            )}

            {modal.mode !== "closed" && (
                <MemberModal
                    // a new key when switching who we edit → fresh form state
                    key={modal.mode === "edit" ? modal.member.id : "add"}
                    member={modal.mode === "edit" ? modal.member : null}
                    onClose={() => setModal({ mode: "closed" })}
                    onSaved={handleSaved}
                />
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────
// Add / edit modal (one component, two modes)
// ─────────────────────────────────────────────────────────────

type MemberForm = { name: string; email: string; password: string };
type MemberErrors = Partial<Record<keyof MemberForm, string>>;

interface MemberModalProps {
    member: TeamMember | null; // null = add a new agent
    onClose: () => void;
    onSaved: (member: TeamMember, isNew: boolean) => void;
}

function MemberModal({ member, onClose, onSaved }: MemberModalProps) {
    const isEdit = member !== null;

    const [form, setForm] = useState<MemberForm>({
        name: member?.name ?? "",
        email: member?.email ?? "",
        password: "",
    });
    const [errors, setErrors] = useState<MemberErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const handleClose = () => {
        if (!saving) onClose();
    };

    // Esc closes (cleanup removes the listener when the modal unmounts)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !saving) onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [saving, onClose]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: undefined }));
        setFormError(null);
    };

    // same rules as the server's zod schemas
    const validate = (): MemberErrors => {
        const e: MemberErrors = {};
        const name = form.name.trim();
        if (name.length < 2) e.name = "Name must be at least 2 characters";
        else if (name.length > 100) e.name = "Name must be at most 100 characters";
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email";
        // password: required when adding, optional when editing
        if (!isEdit || form.password) {
            if (form.password.length < 8) e.password = "Password must be at least 8 characters";
            else if (form.password.length > 72) e.password = "Password must be at most 72 characters";
        }
        return e;
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const found = validate();
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        setSaving(true);
        try {
            if (isEdit) {
                // send only what changed
                const body: Partial<MemberForm> = {};
                if (form.name.trim() !== member.name) body.name = form.name.trim();
                if (form.email.trim().toLowerCase() !== member.email) body.email = form.email.trim();
                if (form.password) body.password = form.password;
                if (Object.keys(body).length === 0) {
                    onClose(); // nothing changed
                    return;
                }
                const res = await api.put<UpdateUserResponse>(`/users/${member.id}`, body);
                onSaved(res.data.user, false);
            } else {
                const res = await api.post<CreateUserResponse>("/users", {
                    name: form.name.trim(),
                    email: form.email.trim(),
                    password: form.password,
                });
                onSaved(res.data.data.user, true);
            }
        } catch (err) {
            const message = getErrorMessage(err);
            // 409 = email taken → show it under the email field
            if (message.toLowerCase().includes("email")) setErrors({ email: message });
            else setFormError(message);
            setSaving(false);
        }
    };

    return (
        <div
            onClick={handleClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="member-modal-title"
                className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                    <div>
                        <h2 id="member-modal-title" className="text-lg font-semibold text-gray-900">
                            {isEdit ? `Edit ${member.name}` : "Add an agent"}
                        </h2>
                        <p className="text-sm text-gray-500">
                            {isEdit ? "Leave the password empty to keep it." : "They'll log in with this email and password."}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Close"
                        className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                        ✕
                    </button>
                </div>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="space-y-4 px-6 py-5">
                        <InputField
                            label="Name"
                            name="name"
                            type="text"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="e.g. Priya Sharma"
                            autoComplete="off"
                            error={errors.name}
                        />
                        <InputField
                            label="Email"
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="agent@company.com"
                            autoComplete="off"
                            error={errors.email}
                        />
                        <InputField
                            label={isEdit ? "New password (optional)" : "Password"}
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={handleChange}
                            placeholder="At least 8 characters"
                            autoComplete="new-password"
                            error={errors.password}
                        />
                        {formError && (
                            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 border-t border-gray-200 bg-gray-50 px-6 py-4">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={saving}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving ? "Saving…" : isEdit ? "Save changes" : "Add agent"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
