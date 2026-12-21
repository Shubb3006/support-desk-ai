import React, { useState } from "react";
import { api, getErrorMessage } from "../lib/api";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import InputField from "../components/InputFields";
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

    // FIX #3: success view (conditional rendering with an early return)
    if (createdSlug) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
                <div className="w-full max-w-sm rounded-xl bg-white p-6 sm:p-8 text-center shadow">
                    <h1 className="text-2xl font-bold text-gray-900">Your account is ready 🎉</h1>

                    <p className="mt-4 text-sm text-gray-600">Your company login ID is:</p>
                    <p className="mt-2 rounded-md bg-blue-50 px-3 py-2 font-mono text-lg font-semibold text-blue-700">
                        {createdSlug}
                    </p>
                    <p className="mt-2 text-xs text-gray-500">
                        Save it, you'll need it every time you log in.
                    </p>

                    <button
                        type="button"
                        onClick={() => navigate("/documents")}
                        className="mt-6 w-full rounded-md bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        Go to dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-6 sm:p-8 shadow">
                {/* FIX #5: register text, not login text */}
                <h1 className="text-2xl font-bold text-gray-900">Create your account</h1>
                <p className="mt-1 mb-6 text-sm text-gray-500">
                    Set up your company's support bot in minutes
                </p>

                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                    <InputField
                        label="Company name"
                        name="companyName"
                        type="text"
                        value={formData.companyName}
                        placeholder="e.g. Shoes Shop" // FIX #6: a name, not a slug
                        autoComplete="organization"
                        error={fieldErrors.companyName}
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
                        label="Email"
                        name="email"
                        type="email"
                        value={formData.email}
                        placeholder="you@company.com"
                        autoComplete="email"
                        error={fieldErrors.email}
                        onChange={handleChange}
                        onBlur={handleBlur}
                    />

                    <InputField
                        label="Password"
                        name="password"
                        type="password"
                        value={formData.password}
                        placeholder="At least 8 characters"
                        autoComplete="new-password" // FIX #7: sign-up, not login
                        error={fieldErrors.password}
                        onChange={handleChange}
                        onBlur={handleBlur}
                    />

                    {generalError && (
                        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                            {generalError}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="rounded-md bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Creating account…" : "Create account"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-gray-500">
                    Already have an account?{" "}
                    <Link to="/login" className="font-medium text-blue-600 hover:underline">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    );
}