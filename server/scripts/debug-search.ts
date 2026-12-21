// Debug tool: shows what the RAG search sees, WITHOUT the score cutoff.
// Read-only: it never writes to the database.
// Run from the server folder:  npx tsx scripts/debug-search.ts "your question"
import "dotenv/config";
import mongoose from "mongoose";
import Widget from "../src/models/Widget";
import DocumentModel from "../src/models/Document";
import DocumentChunk from "../src/models/DocumentChunk";
import { generateQueryEmbedding } from "../src/services/embedding.service";

const question = process.argv[2] ?? "What is the return policy?";

async function main() {
    await mongoose.connect(process.env.MONGO_URI ?? process.env.MONGODB_URI ?? "");

    const widget: any = await Widget.findOne().sort({ createdAt: -1 }).lean();
    if (!widget) throw new Error("No widgets in the database");
    const tenantId = widget.tenantId;
    console.log(`\nLatest widget: ${widget.name} (${widget.widgetId}) active=${widget.isActive}`);
    console.log(`tenantId: ${tenantId}`);

    const docs: any[] = await DocumentModel.find({ tenantId }).select("originalName status").lean();
    console.log(`\nDocuments for this tenant: ${docs.length}`);
    for (const d of docs) console.log(`  - ${d.originalName}  [${d.status}]`);

    const chunkCount = await DocumentChunk.countDocuments({ tenantId });
    console.log(`Chunks for this tenant: ${chunkCount}`);
    const sample: any = await DocumentChunk.findOne({ tenantId }).lean();
    if (sample) {
        console.log(`Sample chunk embedding length: ${sample.embedding?.length}`);
        console.log(`Sample chunk text: "${String(sample.text).slice(0, 200).replace(/\s+/g, " ")}…"`);
    }

    console.log(`\nQuestion: "${question}"`);
    const queryVector = await generateQueryEmbedding(question);
    const results = await DocumentChunk.aggregate([
        {
            $vectorSearch: {
                index: "document_chunks_vector_index",
                path: "embedding",
                queryVector,
                numCandidates: 50,
                limit: 5,
                filter: { tenantId: { $eq: new mongoose.Types.ObjectId(String(tenantId)) } },
            },
        },
        { $project: { text: 1, score: { $meta: "vectorSearchScore" } } },
    ]);

    const min = Number(process.env.VECTOR_MIN_SCORE) || 0.8;
    console.log(`\nTop ${results.length} results (cutoff VECTOR_MIN_SCORE=${min}):`);
    for (const r of results) {
        const pass = r.score >= min ? "PASS" : "cut ";
        console.log(`  ${pass}  ${r.score.toFixed(4)}  "${String(r.text).slice(0, 80).replace(/\s+/g, " ")}…"`);
    }
    if (results.length === 0) {
        console.log("  (no results at all → index/filter problem, not the cutoff)");
    }
}

main()
    .catch((e) => console.error("ERROR:", e.message ?? e))
    .finally(() => mongoose.disconnect());
