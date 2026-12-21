import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config()

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
}

const ai = new GoogleGenAI({ apiKey });

export const generateEmbedding = async (
    text: string
): Promise<number[]> => {
    const response = await ai.models.embedContent({
        model: "gemini-embedding-001",
        contents: text,
        config: {
            taskType: "RETRIEVAL_DOCUMENT",
            outputDimensionality: 768,
        },
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding) {
        throw new Error("Failed to generate embedding");
    }

    return embedding;
};


export const generateQueryEmbedding = async (
    text: string
): Promise<number[]> => {
    const response = await ai.models.embedContent({
        model: "gemini-embedding-001",
        contents: text,
        config: {
            taskType: "RETRIEVAL_QUERY",
            outputDimensionality: 768,
        },
    });

    const embedding = response.embeddings?.[0]?.values;

    if (!embedding) {
        throw new Error("Failed to generate query embedding");
    }

    return embedding;
};