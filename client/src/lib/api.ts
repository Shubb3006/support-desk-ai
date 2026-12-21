import axios from "axios";

// One axios instance for the whole app
export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

// Before every request: attach the login token if we have one
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// After every response: if the token is expired/invalid, log out
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isLoginRequest = error.config?.url?.includes("/auth/login");

        if (error.response?.status === 401 && !isLoginRequest) {
            localStorage.removeItem("token");
            window.location.href = "/login";
        }

        return Promise.reject(error);
    }
);

// Turns any error into a message we can show the user
export const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message ?? "Something went wrong";
    }
    return "Something went wrong";
};