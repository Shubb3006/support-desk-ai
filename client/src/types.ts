export type User = {
    id: string,
    name: string,
    email: string,
    role: "admin" | "agent" | "super_admin"
}

export type Company = {
    id: string,
    name: string,
    slug: string,
}

export type DocumentStatus = "uploaded" | "processing" | "processed" | "failed";

export type UploadedDocument = {
    _id: string;
    originalName: string;
    mimeType: string;
    size: number;            // in bytes
    status: DocumentStatus;
    uploadedBy: {
        _id: string;
        name: string;
        email: string;
    };
    createdAt: string;       // JSON sends dates as strings
    updatedAt: string;
};

export type Widget = {
    id: string,
    widgetId: string,
    name: string,
    isActive: boolean,
    welcomeMessage: string,
    primaryColor: string,
    createdAt: string,
}

export type ChatMessage = {
    question: string;
    answer: string;
    answered: boolean;
    createdAt: string;
};

export type ConversationSummary = {
    id: string;
    sessionId: string;
    widgetId: string;
    messageCount: number;
    lastMessageAt: string;
    lastMessage: ChatMessage | null;
};

export type ConversationDetail = {
    _id: string;
    sessionId: string;
    widgetId: string;
    messageCount: number;
    lastMessageAt: string;
    createdAt: string;
    messages: ChatMessage[];
};

export type ConversationDetailResponse = {
    success: boolean,
    data: ConversationDetail
}

export type UnansweredQuestion = {
    question: string;
    timesAsked: number;
    lastAskedAt: string
};
// A person in the company account (Team page)
export type TeamMember = {
    id: string;
    name: string;
    email: string;
    role: User["role"];   // reuse the same union: "admin" | "agent" | "super_admin"
    createdAt?: string;   // the create/update responses don't include it
};
