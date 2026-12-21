import { Request, Response } from "express";
import Widget from "../models/Widget";
import { askQuestion } from "../services/rag.service";
import Tenant from "../models/Tenants";
import z from "zod";
import { randomUUID } from "node:crypto";
import Conversation from "../models/Conversation";

const chatSchema = z.object({
    widgetId: z.string().trim().min(1).max(100),
    question: z.string().trim().min(1, "Question is required").max(500, "Question is too long (max 500 characters)"),
    sessionId: z.string().uuid().optional(),
});

export const chatWithBot = async (req: Request, res: Response): Promise<void> => {
    try {
        const validation = chatSchema.safeParse(req.body);
        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid chat request",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }


        const { widgetId, question } = req.body;
        if (!widgetId || !question) {
            res.status(400).json({
                success: false,
                message: "Widget ID and question are required"
            });
            return;
        }

        const widget = await Widget.findOne({ widgetId });
        if (!widget) {
            res.status(404).json({
                success: false,
                message: "Widget not found"
            });
            return;
        }

        if (!widget.isActive) {
            res.status(403).json({
                success: false,
                message: "This chatbot is currently inactive"
            });
            return;
        }

        const tenantId = widget.tenantId.toString();
        const tenant = await Tenant.findById(tenantId);

        if (!tenant || tenant.status !== "active") {
            res.status(403).json({
                success: false,
                message: "This chat is currently unavailable"
            })
            return;
        }

        // 4. Use the visitor's session, or start a new one
        const sessionId = validation.data.sessionId ?? randomUUID();

        // 5. Load the last few messages of this conversation (for follow-ups)
        let history: { question: string; answer: string }[] = [];

        if (validation.data.sessionId) {
            const existing: any = await Conversation.findOne({ tenantId, sessionId })
                .slice("messages", -4) // last 4 question/answer pairs is enough
                .lean();

            history = (existing?.messages ?? []).map((m: any) => ({
                question: m.question,
                answer: m.answer,
            }));
        }

        // 6. Ask the RAG pipeline
        const result = await askQuestion({ question, tenantId, history, companyName: tenant.name });

        // 6. Save the message. If saving fails, still answer the customer.
        try {
            await Conversation.findOneAndUpdate(
                { tenantId, sessionId },
                {
                    $setOnInsert: { widgetId },
                    $push: {
                        messages: {
                            $each: [
                                {
                                    question,
                                    answer: result.answer,
                                    answered: result.answered,
                                    createdAt: new Date(),
                                },
                            ],
                            $slice: -200, // keep only the last 200 messages per conversation
                        },
                    },
                    $inc: { messageCount: 1 },
                    $set: { lastMessageAt: new Date() },
                },
                { upsert: true }
            );
        } catch (saveError) {
            console.error("Failed to save conversation:", saveError);
        }

        res.status(200).json({
            success: true,
            sessionId,
            answer: result.answer,
            sources: result.sources,
        });
    } catch (error) {
        console.error("Chat error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}