import mongoose from "mongoose";
import DocumentChunk from "../models/DocumentChunk.js";
import { generateQueryEmbedding } from "./embedding.service.js";

// Chunks scoring below this are treated as "not relevant".
// Tune it using the scores printed in your terminal.
const MIN_SCORE = Number(process.env.VECTOR_MIN_SCORE) || 0.80;

interface SearchInput {
    question: string;
    tenantId: string;
}

export const searchRelevantChunks = async ({
    question,
    tenantId,
}: SearchInput) => {
    if (!mongoose.isValidObjectId(tenantId)) {
        throw new Error("Invalid tenant ID");
    }

    const queryVector = await generateQueryEmbedding(question);

    const results = await DocumentChunk.aggregate([
        {
            $vectorSearch: {
                index: "document_chunks_vector_index",
                path: "embedding",
                queryVector,
                numCandidates: 50,
                limit: 5,
                filter: {
                    tenantId: {
                        $eq: new mongoose.Types.ObjectId(
                            tenantId
                        ),
                    },
                },

            },
        },
        {
            $project: {
                _id: 1,
                text: 1,
                documentId: 1,
                chunkIndex: 1,
                score: {
                    $meta: "vectorSearchScore",
                },
            },
        },
        {
            $match: {
                score: { $gte: MIN_SCORE }
            }
        }
    ]);

    console.log(
        "Vector search scores:",
        results.map((chunk) => chunk.score)
    );
    return results;
};