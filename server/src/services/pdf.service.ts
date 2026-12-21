import { PDFParse } from "pdf-parse";
import { readFile } from "fs/promises";

export const extractPdfText = async (
    filePath: string
): Promise<string> => {

    // Read local PDF as a buffer
    const fileBuffer = await readFile(filePath);

    // Initialize parser with PDF data
    const parser = new PDFParse({
        data: new Uint8Array(fileBuffer),
    });

    try {
        const result = await parser.getText();

        return result.text.trim();
    } finally {
        await parser.destroy();
    }
};