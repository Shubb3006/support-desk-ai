import { splitIntoChunks } from "./services/chunk.service.js";

const sampleText = `
Our refund policy allows customers to request a refund
within 30 days of purchase.

Products must be unused and in their original packaging.

Refunds are processed within 5-7 business days.
`;

const chunks = splitIntoChunks(sampleText, {
    chunkSize: 100,
    overlap: 20,
});

console.log("Total chunks:", chunks.length);

chunks.forEach((chunk, index) => {
    console.log(`\nChunk ${index + 1}:`);
    console.log(chunk);
});