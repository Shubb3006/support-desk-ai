import mongoose, { Schema, Document } from "mongoose";

export interface IDocument extends Document {
    tenantId: mongoose.Types.ObjectId;
    uploadedBy: mongoose.Types.ObjectId;
    originalName: string;
    storagePath: string;
    mimeType: string;
    size: number;
    status: "uploaded" | "processing" | "processed" | "failed";
    createdAt: Date;
    updatedAt: Date;
}

const DocumentSchema = new Schema<IDocument>(
    {
        tenantId: {
            type: mongoose.Types.ObjectId,
            ref: "Tenant",
            required: true
        },
        uploadedBy: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true
        },
        originalName: {
            type: String,
            required: true,
            trim: true,
        },
        storagePath: {
            type: String,
            required: true,
        },
        mimeType: {
            type: String,
            required: true,
        },
        size: {
            type: Number,
            required: true
        },
        status: {
            type: String,
            enum: ["uploaded", "processing", "processed", "failed"],
            default: "uploaded",
        },

    }, { timestamps: true }
)


DocumentSchema.index({ tenantId: 1, createdAt: -1 });



const DocumentModel =
    mongoose.models.Document ||
    mongoose.model<IDocument>("Document", DocumentSchema);

export default DocumentModel;