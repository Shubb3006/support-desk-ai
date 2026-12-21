import { processPdf } from "./services/document-processing.service.js";

const test = async () => {
    try {
        const result = await processPdf(
            "./uploads/47fad14c-e912-4d33-bb33-38e35bfebd4d.pdf"
        );

        console.log("Total chunks:", result.totalChunks);

        result.chunks.forEach((chunk) => {
            console.log(
                `Chunk ${chunk.chunkIndex}:`,
                chunk.embedding.length,
                "dimensions"
            );
        });
    } catch (error) {
        console.error("PDF processing failed:", error);
    }
};

test();