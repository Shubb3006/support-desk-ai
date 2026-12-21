import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { searchRelevantChunks } from "./services/vector-search.service.js";

import mongoose from "mongoose";
import DocumentChunk from "./models/DocumentChunk.js";
import { generateQueryEmbedding } from "./services/embedding.service.js";

dotenv.config();

const testVectorSearch = async () => {
    try {
        await connectDB();

        // const count = await DocumentChunk.countDocuments({
        //     tenantId: new mongoose.Types.ObjectId("6b26bbcb97819b472b2b22c6"),
        // });

        // // console.log("Chunks for this tenant:", count);

        // const sampleChunk = await DocumentChunk.findOne({
        //     tenantId: new mongoose.Types.ObjectId("6b26bbcb97819b472b2b22c6"),
        // });

        // console.log("Sample chunk exists:", !!sampleChunk);
        // console.log("Embedding dimensions:", sampleChunk?.embedding.length);
        // console.log("First 5 values:", sampleChunk?.embedding.slice(0, 5));

        const queryVector = await generateQueryEmbedding(
            "What projects have I developed?"
        );

        // const rawResults = await DocumentChunk.aggregate([
        //     {
        //         $vectorSearch: {
        //             index: "document_chunks_vector_index",
        //             path: "embedding",
        //             queryVector,
        //             numCandidates: 50,
        //             limit: 5,
        //             // filter: {
        //             //     tenantId: {
        //             //         $eq: new mongoose.Types.ObjectId(
        //             //             "6b26bbcb97819b472b2b22c6"
        //             //         ),
        //             //     },
        //             // },
        //         },
        //     },
        // ]);

        // console.log("Raw vector results:", rawResults.length);
        // console.log(rawResults);
        // console.log("Query vector length:", queryVector.length);
        // console.log("Query vector generated:", queryVector.length > 0);

        const results = await searchRelevantChunks({
            question: "What projects have I developed, and which technologies did I use in each project?",
            tenantId: "6b26bbcb97819b472b2b22c6",
        });

        console.log("Retrieved chunks:", results.length);

        results.forEach((chunk, index) => {
            console.log(`\nChunk ${index + 1}`);
            console.log("Text:", chunk.text);
            console.log("Score:", chunk.score);
            console.log("Document ID:", chunk.documentId);
        });

    } catch (error) {
        console.error("Vector search test failed:", error);
    } finally {
        process.exit(0);
    }
};

testVectorSearch();