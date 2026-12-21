interface ChunkOptions {
    chunkSize?: number;
    overlap?: number;
}

export const splitIntoChunks = (
    text: string,
    options: ChunkOptions = {}
): string[] => {
    const chunkSize = options.chunkSize ?? 1000;
    const overlap = options.overlap ?? 200;

    if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
        throw new Error("Invalid chunk size or overlap");
    }

    const cleanedText = text.replace(/\s+/g, " ").trim();

    if (!cleanedText) {
        return [];
    }

    const chunks: string[] = [];
    let start = 0;

    while (start < cleanedText.length) {
        const end = Math.min(start + chunkSize, cleanedText.length);

        const chunk = cleanedText.slice(start, end).trim();

        if (chunk) {
            chunks.push(chunk);
        }

        if (end === cleanedText.length) {
            break;
        }

        start = end - overlap;
    }

    return chunks;
};