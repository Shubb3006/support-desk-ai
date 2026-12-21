import mongoose, { Schema, Document } from "mongoose";

export interface IDocumentChunk extends Document {
    tenantId: mongoose.Types.ObjectId;
    documentId: mongoose.Types.ObjectId;
    chunkIndex: number;
    text: string;
    embedding: number[];
    createdAt: Date;
    updatedAt: Date;
}

const documentChunkSchema = new Schema<IDocumentChunk>(
    {
        tenantId: {
            type: Schema.Types.ObjectId,
            ref: "Tenant",
            required: true,
        },
        documentId: {
            type: Schema.Types.ObjectId,
            ref: "Document",
            required: true,
        },
        chunkIndex: {
            type: Number,
            required: true,
        },
        text: {
            type: String,
            required: true,
        },
        embedding: {
            type: [Number],
            required: true,
        },
    },
    { timestamps: true }
);

documentChunkSchema.index(
    { tenantId: 1, documentId: 1, chunkIndex: 1 },
    { unique: true }
);

const DocumentChunk =
    mongoose.models.DocumentChunk ||
    mongoose.model<IDocumentChunk>("DocumentChunk", documentChunkSchema);

export default DocumentChunk;