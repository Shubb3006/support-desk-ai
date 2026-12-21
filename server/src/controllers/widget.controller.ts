import { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import Widget from "../models/Widget";
import Tenant from "../models/Tenants";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be like #2563eb");

const createWidgetSchema = z.object({
    name: z.string().trim().min(1, "Widget name is required").max(100),
    welcomeMessage: z.string().trim().min(1).max(200).optional(),
    primaryColor: hexColor.optional(),
});

const updateWidgetSchema = z
    .object({
        name: z.string().trim().min(1).max(100).optional(),
        isActive: z.boolean().optional(),
        welcomeMessage: z.string().trim().min(1).max(200).optional(),
        primaryColor: hexColor.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field is required",
    });

// Shape we send back to the dashboard
const toWidgetResponse = (widget: any) => ({
    id: widget._id,
    widgetId: widget.widgetId,
    name: widget.name,
    isActive: widget.isActive,
    welcomeMessage: widget.welcomeMessage,
    primaryColor: widget.primaryColor,
    createdAt: widget.createdAt,
});

// ---------- Admin routes (authMiddleware + admin role) ----------

export const createWidget = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;

        const validation = createWidgetSchema.safeParse(req.body);
        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid widget details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const widget = await Widget.create({
            tenantId,
            widgetId: `wdg_${randomBytes(16).toString("hex")}`,
            ...validation.data,
        });

        res.status(201).json({
            success: true,
            message: "Widget created successfully",
            data: toWidgetResponse(widget),
        });
    } catch (error) {
        console.error("Create widget error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const getWidgets = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;

        const widgets = await Widget.find({ tenantId }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: widgets.length,
            data: widgets.map(toWidgetResponse),
        });
    } catch (error) {
        console.error("Get widgets error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const updateWidget = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid widget ID" });
            return;
        }

        const validation = updateWidgetSchema.safeParse(req.body);
        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid update details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const widget = await Widget.findOneAndUpdate(
            { _id: id, tenantId },
            { $set: validation.data },
            { new: true, runValidators: true }
        );

        if (!widget) {
            res.status(404).json({ success: false, message: "Widget not found" });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Widget updated successfully",
            data: toWidgetResponse(widget),
        });
    } catch (error) {
        console.error("Update widget error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const deleteWidget = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth!.tenantId;
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid widget ID" });
            return;
        }

        const result = await Widget.deleteOne({ _id: id, tenantId });

        if (result.deletedCount === 0) {
            res.status(404).json({ success: false, message: "Widget not found" });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Widget deleted successfully",
        });
    } catch (error) {
        console.error("Delete widget error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// ---------- Public route (called by the chat bubble on customer sites) ----------

export const getPublicWidgetConfig = async (req: Request, res: Response): Promise<void> => {
    try {
        const { widgetId } = req.params;

        if (typeof widgetId !== "string" || !widgetId.startsWith("wdg_") || widgetId.length > 100) {
            res.status(404).json({ success: false, message: "Widget not found" });
            return;
        }

        const widget = await Widget.findOne({ widgetId, isActive: true });
        if (!widget) {
            res.status(404).json({ success: false, message: "Widget not found" });
            return;
        }

        const tenant = await Tenant.findById(widget.tenantId);
        if (!tenant || tenant.status !== "active") {
            res.status(404).json({ success: false, message: "Widget not found" });
            return;
        }

        // Only send what the chat bubble needs, never tenantId
        res.status(200).json({
            success: true,
            data: {
                name: widget.name,
                welcomeMessage: widget.welcomeMessage,
                primaryColor: widget.primaryColor,
            },
        });
    } catch (error) {
        console.error("Get public widget config error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};