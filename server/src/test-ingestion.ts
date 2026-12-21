import dotenv from "dotenv";
dotenv.config();

import connectDB from "./config/db.js";
import { processPdf } from "./services/document-processing.service.js";
import { saveDocumentChunks } from "./services/chunk-storage.service.js";
import DocumentModel from "./models/Document.js";

const test = async () => {
    let documentId: string | undefined;

    try {
        await connectDB();

        // 1. Find the latest uploaded document
        const document = await DocumentModel.findOne({
            status: "uploaded",
        }).sort({ createdAt: -1 });

        if (!document) {
            throw new Error("No uploaded document found");
        }

        documentId = document._id.toString();

        // 2. Mark document as processing
        document.status = "processing";
        await document.save();

        console.log("Processing:", document.originalName);

        // 3. Extract text, create chunks and generate embeddings
        const result = await processPdf(document.storagePath);

        console.log("Generated chunks:", result.totalChunks);

        // 4. Save chunks and embeddings in MongoDB
        const saved = await saveDocumentChunks({
            tenantId: document.tenantId.toString(),
            documentId,
            chunks: result.chunks,
        });

        // 5. Mark document as processed
        document.status = "processed";
        await document.save();

        console.log("Successfully saved chunks!");
        console.log("Saved count:", saved.savedCount);
    } catch (error) {
        console.error("Ingestion failed:", error);

        if (documentId) {
            await DocumentModel.findByIdAndUpdate(documentId, {
                status: "failed",
            });
        }
    } finally {
        process.exit(0);
    }
};

test();