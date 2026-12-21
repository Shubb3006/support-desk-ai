
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import { askQuestion } from "./services/rag.service.js";

dotenv.config();

const testRAG = async () => {
    try {
        await connectDB();

        const result = await askQuestion({
            question: " What is the refund policy?",
            tenantId: "6b26bbcb97819b472b2b22c6",
        });


        console.log("\nGenerated Answer:\n");
        console.log(result.answer);

        console.log("\nSources:\n");
        console.log(result.sources);

    } catch (error) {
        console.error("RAG test failed:", error);
    } finally {
        await import("mongoose").then(({ default: mongoose }) =>
            mongoose.disconnect()
        );
    }
};

testRAG();

