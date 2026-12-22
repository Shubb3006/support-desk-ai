import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { api, getErrorMessage } from "../lib/api";
import InputField from "../components/InputFields";
import AuthLayout, { AuthSubmitButton, Divider, FormAlert } from "../components/AuthLayout";
import { useAppDispatch } from "../store/hooks";
import { setCredentials } from "../store/authSlice";
import { homePathFor } from "../lib/roles";

// ---------- Types ----------

// The shape of our form
type LoginForm = {
    companySlug: string;
    email: string;
    password: string;
};

// Zero or more error messages, one per form field.
// keyof LoginForm = "companySlug" | "email" | "password"
type LoginErrors = Partial<Record<keyof LoginForm, string>>;

// What the server sends back on a successful login
interface LoginResponse {
    success: boolean;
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

const FIELDS: (keyof LoginForm)[] = ["companySlug", "email", "password"];

// ---------- Helpers (outside the component: they don't need state) ----------

// Check the form in the browser before calling the API
const validate = (data: LoginForm): LoginErrors => {
    const errors: LoginErrors = {};

    if (!data.companySlug.trim()) {
        errors.companySlug = "Company is required";
    }

    if (!data.email.trim()) {
        errors.email = "Email is required";
    } else if (!data.email.includes("@")) {
        errors.email = "Enter a valid email";
    }

    if (!data.password.trim()) {
        errors.password = "Password is required";
    }

    return errors;
};

// Check just one field (reuses validate, so the rules live in one place)
const validateField = (field: keyof LoginForm, data: LoginForm): string | undefined => {
    return validate(data)[field];
};

// Server sends { email: ["msg1", "msg2"], ... } → we keep the first message per field
const toFieldErrors = (
    serverErrors: Partial<Record<string, string[]>>
): LoginErrors => {
    const result: LoginErrors = {};

    for (const field of FIELDS) {
        const firstMessage = serverErrors[field]?.[0];
        if (firstMessage) {
            result[field] = firstMessage;
        }
    }

    return result;
};

// ---------- Reusable input with label + error ----------



// ---------- The page ----------

export default function LoginPage() {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();

    const [loginData, setLoginData] = useState<LoginForm>({
        companySlug: "",
        email: "",
        password: "",
    });
    const [fieldErrors, setFieldErrors] = useState<LoginErrors>({});
    const [generalError, setGeneralError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    // Which fields the user has left at least once
    const [touched, setTouched] = useState<Partial<Record<keyof LoginForm, boolean>>>({});

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const field = e.target.name as keyof LoginForm;
        const { value } = e.target;

        const nextData = { ...loginData, [field]: value };
        setLoginData(nextData);

        // Live check only AFTER the user has left this field once
        if (touched[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: validateField(field, nextData) }));
        } else {
            setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        const field = e.target.name as keyof LoginForm;

        setTouched((prev) => ({ ...prev, [field]: true }));
        setFieldErrors((prev) => ({ ...prev, [field]: validateField(field, loginData) }));
    };

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault(); // stop the browser from reloading the page

        setGeneralError(null);

        // 1. Validate in the browser first
        const errors = validate(loginData);
        setFieldErrors(errors);

        setTouched({ companySlug: true, email: true, password: true });

        if (Object.keys(errors).length > 0) {
            return; // don't call the API with a broken form
        }

        // 2. Call the API
        setLoading(true);

        try {
            const res = await api.post<LoginResponse>("/auth/login", {
                companySlug: loginData.companySlug.trim(),
                email: loginData.email.trim(),
                password: loginData.password,
            });

            // 3. Save the token: lib/api.ts reads this exact key on every request
            localStorage.setItem("token", res.data.data.token);

            dispatch(
                setCredentials({
                    user: res.data.data.user,
                    company: res.data.data.tenant, // server calls it "tenant", our store calls it "company"
                })
            );

            // agents → /conversations, admins → /overview
            navigate(homePathFor(res.data.data.user.role));
        } catch (err) {
            // 400 from zod: { errors: { email: ["..."] } } → show under the fields
            const serverErrors = axios.isAxiosError(err)
                ? err.response?.data?.errors
                : undefined;

            const mapped = serverErrors ? toFieldErrors(serverErrors) : {};

            if (Object.keys(mapped).length > 0) {
                setFieldErrors(mapped);
            } else {
                // 401 wrong details, 403 inactive, 429 rate limit, server down...
                setGeneralError(getErrorMessage(err));
            }
        } finally {
            // Runs after try OR catch, so loading always resets
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            side="login"
            title="Welcome back"
            subtitle="Log in to your support dashboard."
        >
            {/* noValidate: use OUR error messages, not the browser's popups */}
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                <InputField
                    label="Company ID"
                    name="companySlug"
                    type="text"
                    value={loginData.companySlug}
                    placeholder="e.g. shoes-shop"
                    autoComplete="organization"
                    error={fieldErrors.companySlug}
                    hint="The company ID you got when you signed up."
                    onChange={handleChange}
                    onBlur={handleBlur}
                />

                <InputField
                    label="Email"
                    name="email"
                    type="email"
                    value={loginData.email}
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
                    value={loginData.password}
                    placeholder="Your password"
                    autoComplete="current-password"
                    error={fieldErrors.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                />

                {generalError && <FormAlert>{generalError}</FormAlert>}

                <AuthSubmitButton loading={loading} loadingText="Logging in…">
                    Log in
                </AuthSubmitButton>
            </form>

            <Divider>New to SupportDesk AI?</Divider>

            <Link
                to="/register"
                className="block w-full rounded-lg border border-gray-300 py-2.5 text-center text-sm font-semibold text-gray-700 transition-all hover:-translate-y-0.5 hover:border-gray-400 hover:bg-gray-50"
            >
                Create a free account
            </Link>
        </AuthLayout>
    );
}
