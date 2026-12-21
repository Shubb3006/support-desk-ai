import { Request, Response } from "express";
import DocumentModel from "../models/Document";
import fs from "fs/promises"
import { processPdf } from "../services/document-processing.service.js";
import { saveDocumentChunks } from "../services/chunk-storage.service.js";
import mongoose from "mongoose";
import DocumentChunk from "../models/DocumentChunk";



export const uploadDocument = async (
    req: Request,
    res: Response
): Promise<void> => {
    let createdDocumentId: string | undefined;

    try {
        const { tenantId, userId } = req.auth!;

        if (!req.file) {
            res.status(400).json({
                success: false,
                message: "Please upload a PDF file",
            });
            return;
        }

        // 1. Save document metadata
        const document = await DocumentModel.create({
            tenantId,
            uploadedBy: userId,
            originalName: req.file.originalname,
            storagePath: req.file.path,
            mimeType: req.file.mimetype,
            size: req.file.size,
            status: "processing",
        });

        createdDocumentId = document._id.toString();

        // 2. Extract text, create chunks and generate embeddings
        const result = await processPdf(document.storagePath);

        // 3. Scanned / image-only PDF: no text to work with
        if (result.chunks.length === 0) {
            document.status = "failed";
            await document.save();
            await fs.unlink(document.storagePath).catch(() => null);

            res.status(422).json({
                success: false,
                message:
                    "No readable text found in this PDF. If it is a scanned document, please upload a text-based PDF.",
            });
            return;
        }

        // 4. Save chunks and embeddings
        const saved = await saveDocumentChunks({
            tenantId,
            documentId: createdDocumentId,
            chunks: result.chunks,
        });

        // 5. Mark as processed
        document.status = "processed";
        await document.save();

        res.status(201).json({
            success: true,
            message: "Document uploaded and processed successfully",
            data: {
                documentId: document._id,
                originalName: document.originalName,
                status: document.status,
                totalCharacters: result.totalCharacters,
                totalChunks: saved.savedCount,
            },
        });
    } catch (error) {
        console.error("Document upload/processing error:", error);

        // Clean up everything this upload created
        if (createdDocumentId) {
            await DocumentChunk.deleteMany({ documentId: createdDocumentId }).catch(() => null);
            await DocumentModel.findByIdAndUpdate(createdDocumentId, { status: "failed" }).catch(() => null);
        }

        if (req.file?.path) {
            await fs.unlink(req.file.path).catch(() => null);
        }

        res.status(500).json({
            success: false,
            message: "Document upload or processing failed",
        });
    }
};

export const getAllDocuments = async (req: Request, res: Response): Promise<void> => {
    try {

        const tenantId = req.auth?.tenantId;

        if (!tenantId) {
            res.status(401).json({
                success: false,
                message: "Authentication required",
            });
            return;
        }

        const documents = await DocumentModel.find({ tenantId })
            .select("-storagePath")
            .populate("uploadedBy", "name email")
            .sort({ createdAt: -1 })

        res.status(200).json({
            success: true,
            count: documents.length,
            data: documents,
        });

    } catch (error) {
        console.error("Get documents error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve documents",
        });
    }
}

export const deleteDocument = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth?.tenantId;
        const { documentId } = req.params;

        if (!tenantId) {
            res.status(401).json({
                success: false,
                message: "Authentication required",
            });
            return;
        }

        if (!mongoose.isValidObjectId(documentId)) {
            res.status(400).json({
                success: false,
                message: "Invalid document ID",
            });
            return;
        }

        const document = await DocumentModel.findOne({
            _id: documentId,
            tenantId,
        });

        if (!document) {
            res.status(404).json({
                success: false,
                message: "Document not found"
            })
            return;
        }

        await fs.unlink(document.storagePath).catch((error) => {
            if (error.code !== "ENOENT") {
                throw error;
            }
        });
        await DocumentChunk.deleteMany({
            documentId: document._id,
            tenantId,
        });


        await DocumentModel.deleteOne({
            _id: document._id,
            tenantId,
        });



        res.status(200).json({
            success: true,
            message: "Document deleted successfully",
        });

    } catch (error) {
        console.error("Delete document error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete document",
        });
    }
}