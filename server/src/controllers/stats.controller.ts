import { Request, Response } from "express";
import DocumentModel from "../models/Document";
import Widget from "../models/Widget";
import Conversation from "../models/Conversation";
import mongoose from "mongoose";

const DAYS = 14; // how many days the Overview chart shows

// "+1 if this message was NOT answered, otherwise +0" (used in two pipelines)
const countUnanswered = { $sum: { $cond: [{ $eq: ["$messages.answered", false] }, 1, 0] } };

// GET /api/v1/stats  (admins only)
export const getStats = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;
        // aggregate() does NOT convert strings to ObjectId by itself, so we do it
        const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

        // Start of the chart: midnight UTC, 13 days ago (+ today = 14 days)
        const since = new Date();
        since.setUTCHours(0, 0, 0, 0);
        since.setUTCDate(since.getUTCDate() - (DAYS - 1));

        // All 7 queries are independent, so run them at the same time
        const [
            documents,
            processedDocuments,
            widgets,
            activeWidgets,
            conversations,
            messageTotals,
            dailyResults,
            unansweredResults,
        ] = await Promise.all([
            DocumentModel.countDocuments({ tenantId }),
            DocumentModel.countDocuments({ tenantId, status: "processed" }),
            Widget.countDocuments({ tenantId }),
            Widget.countDocuments({ tenantId, isActive: true }),
            Conversation.countDocuments({ tenantId }),

            // 1. Total messages + how many were unanswered
            Conversation.aggregate([
                { $match: { tenantId: tenantObjectId } },
                { $unwind: "$messages" },          // one document per message
                {
                    $group: {
                        _id: null,                  // one single group for everything
                        messages: { $sum: 1 },      // +1 per message
                        unanswered: countUnanswered,
                    },
                },
            ]),

            // 2. Messages per day, last 14 days
            Conversation.aggregate([
                // only conversations active since `since` (uses the lastMessageAt index)
                { $match: { tenantId: tenantObjectId, lastMessageAt: { $gte: since } } },
                { $unwind: "$messages" },
                // AFTER $unwind: keep only single messages from the last 14 days
                { $match: { "messages.createdAt": { $gte: since } } },
                {
                    $group: {
                        // same day → same text → same group, e.g. "2026-12-21"
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$messages.createdAt" } },
                        total: { $sum: 1 },
                        unanswered: countUnanswered,
                    },
                },
            ]),

            // 3. Top 5 unanswered questions (same idea as /conversations/unanswered)
            Conversation.aggregate([
                { $match: { tenantId: tenantObjectId } },
                { $unwind: "$messages" },
                { $match: { "messages.answered": false } },
                {
                    $group: {
                        // lower-case + trim, so "Free shipping? " and "free shipping?" count as one
                        _id: { $toLower: { $trim: { input: "$messages.question" } } },
                        question: { $first: "$messages.question" }, // keep one original spelling
                        count: { $sum: 1 },
                        lastAskedAt: { $max: "$messages.createdAt" },
                    },
                },
                { $sort: { count: -1, lastAskedAt: -1 } },
                { $limit: 5 },
            ]),
        ]);

        // MongoDB only returns days that HAD messages. The chart needs all 14,
        // so fill the quiet days with zeros.
        const byDay = new Map<string, { total: number; unanswered: number }>(
            dailyResults.map((d: { _id: string; total: number; unanswered: number }) => [d._id, d])
        );

        const messagesPerDay = Array.from({ length: DAYS }, (_, i) => {
            const day = new Date(since);
            day.setUTCDate(since.getUTCDate() + i);
            const key = day.toISOString().slice(0, 10); // "2026-12-09"
            const found = byDay.get(key);
            return {
                date: key,
                total: found?.total ?? 0,
                unanswered: found?.unanswered ?? 0,
            };
        });

        res.status(200).json({
            success: true,
            data: {
                totals: {
                    documents,
                    processedDocuments,
                    widgets,
                    activeWidgets,
                    conversations,
                    // [] when there are no conversations yet → 0
                    messages: messageTotals[0]?.messages ?? 0,
                    unansweredMessages: messageTotals[0]?.unanswered ?? 0,
                },
                messagesPerDay,
                topUnanswered: unansweredResults.map((q: { question: string; count: number }) => ({
                    question: q.question,
                    count: q.count,
                })),
            },
        });
    } catch (error) {
        console.error("Get stats error:", error);
        res.status(500).json({ success: false, message: "Failed to load stats" });
    }
};
