import { Request, Response } from "express";
import mongoose from "mongoose";
import Conversation from "../models/Conversation";

// GET /api/v1/conversations?page=1&limit=20
export const getConversations = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

        const [conversations, total] = await Promise.all([
            Conversation.find({ tenantId })
                .sort({ lastMessageAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .slice("messages", -1), // only the latest message, for a preview
            Conversation.countDocuments({ tenantId }),
        ]);

        res.status(200).json({
            success: true,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            data: conversations.map((c: any) => ({
                id: c._id,
                sessionId: c.sessionId,
                widgetId: c.widgetId,
                messageCount: c.messageCount,
                lastMessageAt: c.lastMessageAt,
                lastMessage: c.messages[0] ?? null,
            })),
        });
    } catch (error) {
        console.error("Get conversations error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// GET /api/v1/conversations/:id
export const getConversationById = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid conversation ID" });
            return;
        }

        const conversation = await Conversation.findOne({ _id: id, tenantId });

        if (!conversation) {
            res.status(404).json({ success: false, message: "Conversation not found" });
            return;
        }

        res.status(200).json({ success: true, data: conversation });
    } catch (error) {
        console.error("Get conversation error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// GET /api/v1/conversations/unanswered
// Questions the bot couldn't answer, most asked first: what docs to add
export const getUnansweredQuestions = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;

        const results = await Conversation.aggregate([
            // aggregate() does NOT auto-convert strings, so convert tenantId ourselves
            { $match: { tenantId: new mongoose.Types.ObjectId(tenantId) } },
            { $unwind: "$messages" },
            { $match: { "messages.answered": false } },
            {
                $group: {
                    _id: { $toLower: "$messages.question" },
                    count: { $sum: 1 },
                    lastAskedAt: { $max: "$messages.createdAt" },
                },
            },
            { $sort: { count: -1, lastAskedAt: -1 } },
            { $limit: 50 },
        ]);

        res.status(200).json({
            success: true,
            count: results.length,
            data: results.map((r: any) => ({
                question: r._id,
                timesAsked: r.count,
                lastAskedAt: r.lastAskedAt,
            })),
        });
    } catch (error) {
        console.error("Get unanswered questions error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};