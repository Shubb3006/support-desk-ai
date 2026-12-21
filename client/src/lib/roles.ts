import type { User } from "../types";

// Where each role lands by default (agents can't open admin pages)
export function homePathFor(role: User["role"] | undefined) {
    return role === "agent" ? "/conversations" : "/documents";
}
