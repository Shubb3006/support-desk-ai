import { extractPdfText } from "./pdf.service.js";
import { splitIntoChunks } from "./chunk.service.js";
import { generateEmbedding } from "./embedding.service.js";

const BATCH_SIZE = 5;   // how many embeddings to request at the same time
const MAX_RETRIES = 3;  // retries when Gemini rate-limits us

interface EmbeddedChunk {
    chunkIndex: number;
    text: string;
    embedding: number[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry only on rate-limit (429) errors, waiting longer each time: 2s, 4s
const embedWithRetry = async (text: string): Promise<number[]> => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await generateEmbedding(text);
        } catch (error: any) {
            const isRateLimit = error?.status === 429;

            if (!isRateLimit || attempt >= MAX_RETRIES) {
                throw error;
            }

            console.warn(`Gemini rate limit hit, retrying (attempt ${attempt})...`);
            await sleep(1000 * 2 ** attempt);
        }
    }
};

export const processPdf = async (filePath: string) => {
    // 1. Extract text
    const extractedText = await extractPdfText(filePath);

    // 2. Split into chunks
    const chunks = splitIntoChunks(extractedText);

    // 3. Generate embeddings in small batches
    const embeddedChunks: EmbeddedChunk[] = [];

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE);

        const embeddings = await Promise.all(
            batch.map((text) => embedWithRetry(text))
        );

        batch.forEach((text, j) => {
            embeddedChunks.push({
                chunkIndex: i + j,
                text,
                embedding: embeddings[j],
            });
        });
    }

    return {
        totalCharacters: extractedText.length,
        totalChunks: embeddedChunks.length,
        chunks: embeddedChunks,
    };
};