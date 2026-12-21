import dotenv from "dotenv";
import { generateEmbedding } from "./services/embedding.service.js";

dotenv.config();

const test = async () => {
    try {
        const text =
            "Customers can request a refund within 30 days of purchase.";

        const embedding = await generateEmbedding(text);

        console.log("Embedding generated successfully!");
        console.log("Vector dimensions:", embedding.length);
        console.log("First 10 values:", embedding.slice(0, 10));
    } catch (error) {
        console.error("Embedding generation failed:", error);
    }
};

test();