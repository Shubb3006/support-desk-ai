import React, { useState } from "react";
import { api, getErrorMessage } from "../lib/api";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import InputField from "../components/InputFields";
import AuthLayout, { AuthSubmitButton, Divider, FormAlert } from "../components/AuthLayout";
import CopyButton from "../components/CopyButton";
import { useAppDispatch } from "../store/hooks";
import { setCredentials } from "../store/authSlice";

type RegisterForm = {
    companyName: string;
    name: string;
    email: string;
    password: string;
};

type RegisterErrors = Partial<Record<keyof RegisterForm, string>>;

interface RegisterResponse {
    success: boolean;
    message: string; // FIX #9: typo "messgage"
    data: {
        tenant: { id: string; name: string; slug: string };
        user: {
            id: string;
            name: string;
            email: string;
            role: "admin" | "agent" | "super_admin";
        };
        token: string;
    };
}

const FIELDS: (keyof RegisterForm)[] = ["companyName", "name", "email", "password"];

// FIX #2: same rules as the server's registerSchema
const validate = (data: RegisterForm): RegisterErrors => {
    const errors: RegisterErrors = {};

    const companyName = data.companyName.trim();
    if (!companyName) {
        errors.companyName = "Company name is required";
    } else if (companyName.length < 2) {
        errors.companyName = "At least 2 characters";
    } else if (companyName.length > 100) {
        errors.companyName = "At most 100 characters";
    }

    const name = data.name.trim();
    if (!name) {
        errors.name = "Name is required";
    } else if (name.length < 2) {
        errors.name = "At least 2 characters";
    } else if (name.length > 100) {
        errors.name = "At most 100 characters";
    }

    if (!data.email.trim()) {
        errors.email = "Email is required";
    } else if (!data.email.includes("@")) {
        errors.email = "Enter a valid email";
    }

    if (!data.password) {
        errors.password = "Password is required";
    } else if (data.password.length < 8) {
        errors.password = "At least 8 characters";
    } else if (data.password.length > 72) {
        errors.password = "At most 72 characters";
    }

    return errors;
};

const validateField = (field: keyof RegisterForm, data: RegisterForm): string | undefined => {
    return validate(data)[field];
};

const toFieldErrors = (
    serverErrors: Partial<Record<string, string[]>>
): RegisterErrors => {
    const result: RegisterErrors = {};

    for (const field of FIELDS) {
        const firstMessage = serverErrors[field]?.[0];
        if (firstMessage) {
            result[field] = firstMessage;
        }
    }

    return result;
};

export default function RegisterPage() {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const [formData, setFormData] = useState<RegisterForm>({
        companyName: "",
        name: "",
        email: "",
        password: "",
    });
    const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
    const [generalError, setGeneralError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [touched, setTouched] = useState<Partial<Record<keyof RegisterForm, boolean>>>({});

    // FIX #3: after success we show the slug instead of leaving the page
    const [createdSlug, setCreatedSlug] = useState<string | null>(null);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const field = e.target.name as keyof RegisterForm;
        const { value } = e.target;

        const nextData = { ...formData, [field]: value };
        setFormData(nextData);

        if (touched[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: validateField(field, nextData) }));
        } else {
            setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        const field = e.target.name as keyof RegisterForm;

        setTouched((prev) => ({ ...prev, [field]: true }));
        setFieldErrors((prev) => ({ ...prev, [field]: validateField(field, formData) }));
    };

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setGeneralError(null);

        const errors = validate(formData);
        setFieldErrors(errors);
        setTouched({ companyName: true, name: true, email: true, password: true });

        if (Object.keys(errors).length > 0) {
            return;
        }

        setLoading(true);

        try {
            const res = await api.post<RegisterResponse>("/auth/register", {
                companyName: formData.companyName.trim(),
                name: formData.name.trim(),
                email: formData.email.trim().toLowerCase(), // FIX #10: trim too
                password: formData.password,
            });

            localStorage.setItem("token", res.data.data.token);
            dispatch(
                setCredentials({
                    user: res.data.data.user,
                    company: res.data.data.tenant, // server calls it "tenant", our store calls it "company"
                })
            );

            // FIX #3: show the success view with the slug (no navigate yet)
            setCreatedSlug(res.data.data.tenant.slug);
        } catch (err) {
            // FIX #4: company name taken → show it under the Company field
            if (axios.isAxiosError(err) && err.response?.status === 409) {
                setFieldErrors({ companyName: getErrorMessage(err) });
                return; // finally still runs, so loading resets
            }

            // 400 from zod: { errors: { email: ["..."] } } → show under the fields
            const serverErrors = axios.isAxiosError(err)
                ? err.response?.data?.errors
                : undefined;

            const mapped = serverErrors ? toFieldErrors(serverErrors) : {};

            if (Object.keys(mapped).length > 0) {
                setFieldErrors(mapped);
            } else {
                // FIX #8: correct comment. 429 rate limit, server down, etc.
                setGeneralError(getErrorMessage(err));
            }
        } finally {
            setLoading(false);
        }
    };

    // Same rule the server uses to turn the company name into the login ID (slug)
    const slugPreview = toSlug(formData.companyName);

    // success view (conditional rendering with an early return)
    if (createdSlug) {
        return (
            <AuthLayout
                side="register"
                title="Your account is ready"
                subtitle="One last thing before you start."
            >
                <div className="flex h-14 w-14 animate-pop-in items-center justify-center rounded-full bg-green-100">
                    <svg className="h-7 w-7 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m5 13 4 4L19 7" />
                    </svg>
                </div>

                <p className="mt-6 text-sm font-medium text-gray-700">Your company ID</p>
                <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
                    <span className="truncate font-mono text-lg font-semibold text-blue-700">{createdSlug}</span>
                    <CopyButton text={createdSlug} />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                    Save it: you&apos;ll need it, with your email and password, every time you log in.
                </p>

                <button
                    type="button"
                    onClick={() => navigate("/overview")}
                    className="mt-8 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:-translate-y-0.5 hover:shadow-lg"
                >
                    Go to dashboard
                </button>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout
            side="register"
            title="Create your account"
            subtitle="Set up your company's support bot in minutes. Free to start."
        >
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                <InputField
                    label="Company name"
                    name="companyName"
                    type="text"
                    value={formData.companyName}
                    placeholder="e.g. Shoes Shop"
                    autoComplete="organization"
                    error={fieldErrors.companyName}
                    hint={
                        slugPreview ? (
                            <>
                                Your company ID will be{" "}
                                <span className="font-mono font-semibold text-blue-600">{slugPreview}</span>
                            </>
                        ) : (
                            "You'll use a short company ID to log in."
                        )
                    }
                    onChange={handleChange}
                    onBlur={handleBlur}
                />

                <InputField
                    label="Your name"
                    name="name"
                    type="text"
                    value={formData.name}
                    placeholder="e.g. Vicky"
                    autoComplete="name"
                    error={fieldErrors.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                />

                <InputField
                    label="Work email"
                    name="email"
                    type="email"
                    value={formData.email}
                    placeholder="you@company.com"
                    autoComplete="email"
                    error={fieldErrors.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                />

                <div>
                    <InputField
                        label="Password"
                        name="password"
                        type="password"
                        value={formData.password}
                        placeholder="At least 8 characters"
                        autoComplete="new-password"
                        error={fieldErrors.password}
                        onChange={handleChange}
                        onBlur={handleBlur}
                    />
                    {formData.password && <PasswordStrength password={formData.password} />}
                </div>

                {generalError && <FormAlert>{generalError}</FormAlert>}

                <AuthSubmitButton loading={loading} loadingText="Creating account…">
                    Create account
                </AuthSubmitButton>
            </form>

            <Divider>Already have an account?</Divider>

            <Link
                to="/login"
                className="block w-full rounded-lg border border-gray-300 py-2.5 text-center text-sm font-semibold text-gray-700 transition-all hover:-translate-y-0.5 hover:border-gray-400 hover:bg-gray-50"
            >
                Log in
            </Link>
        </AuthLayout>
    );
}

// "Shoes Shop!" → "shoes-shop" (same rule as the server's registerCompany)
function toSlug(name: string) {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

// A simple strength meter: 1 point per rule met
function PasswordStrength({ password }: { password: string }) {
    const rules = [
        password.length >= 8,
        password.length >= 12,
        /[a-z]/.test(password) && /[A-Z]/.test(password),
        /\d/.test(password),
        /[^A-Za-z0-9]/.test(password),
    ];
    const score = rules.filter(Boolean).length; // 0–5

    const levels = [
        { label: "Too weak", color: "bg-red-500", text: "text-red-600" },
        { label: "Weak", color: "bg-orange-500", text: "text-orange-600" },
        { label: "Fair", color: "bg-amber-500", text: "text-amber-600" },
        { label: "Good", color: "bg-lime-500", text: "text-lime-600" },
        { label: "Strong", color: "bg-green-500", text: "text-green-600" },
    ];
    // under 8 characters is always "Too weak" (the server rejects it)
    const level = password.length < 8 ? levels[0] : levels[Math.min(score, 5) - 1];

    return (
        <div className="mt-2" aria-live="polite">
            <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                    <span
                        key={i}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                            i <= Math.max(score, 1) ? level.color : "bg-gray-200"
                        }`}
                    />
                ))}
            </div>
            <p className={`mt-1 text-xs font-medium ${level.text}`}>
                {level.label}
                {score < 4 && password.length >= 8 && (
                    <span className="font-normal text-gray-500"> · longer passwords with mixed characters are stronger</span>
                )}
            </p>
        </div>
    );
}
