# 04: Vector search (finding the right chunks)

## The idea

Given the customer's question, find the **5 chunks of this company's documents** whose meaning is closest,
and **throw away** anything that isn't close enough.

## The Atlas Vector Search index

Created in the Atlas UI (Atlas Search → Create Index → JSON editor) on collection `test.documentchunks`:
```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "tenantId" }
  ]
}
```
Name: `document_chunks_vector_index`.

| Field | Meaning |
|---|---|
| `type: "vector"` on `embedding` | build the HNSW graph from this array |
| `numDimensions: 768` | must equal our embedding length, or those documents are skipped |
| `similarity: "cosine"` | how "close" is measured |
| `type: "filter"` on `tenantId` | allows `filter: { tenantId }` inside `$vectorSearch` (pre-filtering) |

**This index is NOT a normal MongoDB index.** You can't create it with `schema.index(...)` in Mongoose by default; it lives in Atlas Search. It's also **separate per cluster**, which is why the bot stopped answering when the index was missing (chapter 13).

## The query (`vector-search.service.ts`)

```ts
const MIN_SCORE = Number(process.env.VECTOR_MIN_SCORE) || 0.80;

export const searchRelevantChunks = async ({ question, tenantId }: SearchInput) => {
    if (!mongoose.isValidObjectId(tenantId)) throw new Error("Invalid tenant ID");

    const queryVector = await generateQueryEmbedding(question);          // ① RETRIEVAL_QUERY

    const results = await DocumentChunk.aggregate([
        {
            $vectorSearch: {
                index: "document_chunks_vector_index",
                path: "embedding",
                queryVector,
                numCandidates: 50,                                         // ②
                limit: 5,                                                  // ③
                filter: { tenantId: { $eq: new mongoose.Types.ObjectId(tenantId) } },  // ④
            },
        },
        {
            $project: {                                                    // ⑤
                _id: 1, text: 1, documentId: 1, chunkIndex: 1,
                score: { $meta: "vectorSearchScore" },
            },
        },
        { $match: { score: { $gte: MIN_SCORE } } },                        // ⑥
    ]);
    return results;
};
```

### ① The query embedding
Same model and dimensions as the chunks, but `taskType: "RETRIEVAL_QUERY"`.

### ② `numCandidates: 50`, ③ `limit: 5`
HNSW explores the graph and collects **50 candidates**, then returns the **best 5**.
- Higher `numCandidates` → better recall (less chance of missing a true neighbour), slower.
- Atlas recommends `numCandidates` around **10–20× `limit`**. 50 / 5 = 10×.
- **Why 5 chunks?** About 5,000 characters of context: enough to answer most support questions, small enough to keep the prompt focused and cheap.

### ④ The tenant filter: THE security line
```ts
filter: { tenantId: { $eq: new mongoose.Types.ObjectId(tenantId) } }
```
- The filter runs **inside** the vector search (**pre-filter**): only Acme's chunks are candidates at all.
- If you filtered **after** (`$match` later), the top 5 might all belong to other companies, and you'd end up with 0 results even though Acme has the answer. Pre-filtering is both **correct** and **secure**.
- `tenantId` comes from the **Widget record in our database** (`widget.tenantId`), never from the visitor.
- It must be an `ObjectId`: `aggregate()` does **not** convert strings automatically like `find()` does.

### ⑤ `$project` and `$meta: "vectorSearchScore"`
Keep only the fields we need. **Don't return `embedding`**: 768 numbers × 5 chunks is wasted bandwidth. `$meta` exposes the similarity score Atlas computed.

### ⑥ The score cutoff
Vector search **always** returns the top 5, even when the question has nothing to do with the documents. "What's the weather?" still gets 5 "nearest" chunks, just far away ones. Without a cutoff, the model gets irrelevant text and may answer badly.

## How we chose 0.78 (a great interview story)

We built `server/scripts/debug-search.ts`, which prints raw scores **without** the cutoff:
```bash
cd server && npx tsx scripts/debug-search.ts "What are Shubham's skills?"
```
Measured on real data:

| Question type | Scores |
|---|---|
| relevant (answer is in the PDF) | 0.79 – 0.86 |
| irrelevant ("free shipping?", not in the PDF) | 0.74 – 0.76 |

So **0.78** sits in the gap. It's in `.env` as `VECTOR_MIN_SCORE`, so it can be tuned without a code change.

| Threshold too high | Threshold too low |
|---|---|
| bot says "I don't know" for things it knows (false negatives) | bot gets irrelevant text and may answer wrongly (false positives) |

**Interview line:** *"The threshold isn't universal: it depends on the embedding model, the dimensions, and the content. I measured the score distributions for relevant and irrelevant questions and placed the cutoff in the gap. In production you'd build a small labelled evaluation set and re-tune whenever the model changes."*

The second safety net is the prompt: even if a weak chunk passes, the model must say the fallback sentence when the chunks don't contain the answer (chapter 05).

## Follow-up questions (in `rag.service.ts`)

```ts
const previousQuestion = history[history.length - 1]?.question;
const searchText = previousQuestion ? `${previousQuestion}\n${question}` : question;
```
"What about sale items?" alone has no topic; its embedding wouldn't match the return-policy chunks.
Adding the previous question ("Can I return shoes?") gives the search the topic.

This is a simple version of **query rewriting**. The advanced version asks an LLM to rewrite the follow-up into a standalone question ("Can I return shoes bought on sale?") before embedding.

## Building the context string

```ts
const context = chunks
    .map((chunk, index) => `Source ${index + 1}:\n${chunk.text}`)
    .join("\n\n");
```
Labelled sources help the model keep passages apart. We also return `sources` (documentId, chunkIndex, score) in the API response for debugging and future citations.

## Other retrieval techniques (know the names)

| Technique | What | Why |
|---|---|---|
| **Hybrid search** | combine vector search with keyword search (BM25 / Atlas Search) | catches exact terms: product codes, names, error numbers |
| **Reranking** | a cross-encoder model re-scores the top 20, keep the best 5 | more accurate ordering |
| **MMR** (max marginal relevance) | pick chunks that are relevant **and** different from each other | avoids 5 near-duplicate chunks |
| **Metadata filtering** | filter by document type, date, language | we already do it with `tenantId` |
| **Query rewriting / HyDE** | rewrite the question, or embed a hypothetical answer | better matches for vague questions |

## Check yourself
1. What 4 things does the Atlas index definition specify?
2. What do `numCandidates` and `limit` control? What's the trade-off?
3. Pre-filter vs post-filter: which is correct and why?
4. Why must `tenantId` be an `ObjectId` in `aggregate()`?
5. Why is a score cutoff needed at all?
6. How did you pick 0.78? What happens if it's 0.9? 0.6?
7. Why add the previous question to the search text?
8. Name 3 techniques to improve retrieval and what each fixes.
