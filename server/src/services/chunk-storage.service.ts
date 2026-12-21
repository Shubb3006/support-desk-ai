import mongoose from "mongoose";
import DocumentChunk from "../models/DocumentChunk";

interface ChunkInput {
    chunkIndex: number;
    text: string;
    embedding: number[];
}

interface SaveChunksInput {
    tenantId: string;
    documentId: string | undefined;
    chunks: ChunkInput[];
}

export const saveDocumentChunks = async ({
    tenantId,
    documentId,
    chunks,
}: SaveChunksInput) => {
    if (!mongoose.isValidObjectId(tenantId)) {
        throw new Error("Invalid tenant ID");
    }

    if (!mongoose.isValidObjectId(documentId)) {
        throw new Error("Invalid document ID");
    }

    if (chunks.length === 0) {
        throw new Error("No chunks available to save");
    }

    const documents = chunks.map((chunk) => {
        if (chunk.embedding.length !== 768) {
            throw new Error("Invalid embedding dimensions");
        }

        return {
            tenantId: new mongoose.Types.ObjectId(tenantId),
            documentId: new mongoose.Types.ObjectId(documentId),
            chunkIndex: chunk.chunkIndex,
            text: chunk.text,
            embedding: chunk.embedding,
        };
    });

    const savedChunks = await DocumentChunk.insertMany(documents);

    return {
        savedCount: savedChunks.length,
    };
};