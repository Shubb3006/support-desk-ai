import mongoose, { Schema, Document } from "mongoose";

export interface IConversationMessage {
    question: string;
    answer: string;
    answered: boolean; // false = bot had no info, a gap in the company's documents
    createdAt: Date;
}

export interface IConversation extends Document {
    tenantId: mongoose.Types.ObjectId;
    widgetId: string;
    sessionId: string;
    messages: IConversationMessage[];
    messageCount: number;
    lastMessageAt: Date;
    createdAt: Date;
    updatedAt: Date;
}

const messageSchema = new Schema<IConversationMessage>(
    {
        question: { type: String, required: true },
        answer: { type: String, required: true },
        answered: { type: Boolean, required: true },
        createdAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

const conversationSchema = new Schema<IConversation>(
    {
        tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true },
        widgetId: { type: String, required: true },
        sessionId: { type: String, required: true },
        messages: { type: [messageSchema], default: [] },
        messageCount: { type: Number, default: 0 },
        lastMessageAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

// One conversation per visitor session per company
conversationSchema.index({ tenantId: 1, sessionId: 1 }, { unique: true });
// Fast "latest conversations first" list
conversationSchema.index({ tenantId: 1, lastMessageAt: -1 });

const Conversation =
    mongoose.models.Conversation ||
    mongoose.model<IConversation>("Conversation", conversationSchema);

export default Conversation;