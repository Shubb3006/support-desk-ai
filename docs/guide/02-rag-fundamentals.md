# 02: RAG fundamentals (the theory)

This is the most important chapter for interviews. Read it twice.

## 1. What an LLM is, and what it can't do

A **Large Language Model** (Gemini, GPT, Claude) is trained on huge amounts of public text.
Given some text (the **prompt**), it predicts the most likely next words.

Three problems for a company support bot:

| Problem | Example |
|---|---|
| **It doesn't know private data** | It has never seen Acme Shoes' return policy. |
| **Its knowledge is frozen** | Training ended months ago; the policy changed yesterday. |
| **It hallucinates** | Asked "what's your return window?", it confidently invents "30 days". |

**Hallucination** = the model produces fluent, confident text that isn't true. It happens because the model is built to produce *plausible* text, not *verified* text.

## 2. Three ways to give a model your data

| Approach | How | Good | Bad |
|---|---|---|---|
| **Paste everything in the prompt** | put all PDFs in every request | simple | hits the context limit; slow and costly per request; the model gets lost in long input |
| **Fine-tuning** | retrain the model on your data | learns style/format | expensive, slow to update, **still hallucinates facts**, can't cite sources, one model per company |
| **RAG** ✅ | find only the relevant pieces, put **those** in the prompt | cheap, instant updates, per-tenant, answers grounded in sources | quality depends on retrieval |

**RAG = Retrieval-Augmented Generation**
- **Retrieval**: find the passages relevant to the question
- **Augmented**: add them to the prompt
- **Generation**: the LLM writes the answer from them

**Interview line:** *"Fine-tuning teaches a model how to talk; RAG gives it what to talk about. For factual, changing, per-company knowledge, RAG is the right tool."*

## 3. The two phases of RAG

```
INDEXING (once per document, at upload)          QUERYING (every question)
────────────────────────────────────────         ──────────────────────────────────
PDF                                               "Can I return sale items?"
 │ extract text                                    │ embed (same model!)
 ▼                                                 ▼
long text                                         query vector [0.02, -0.11, …]
 │ split into chunks                               │ vector search: nearest chunk vectors
 ▼                                                 ▼
chunk 1, chunk 2, … chunk N                       top 5 chunks (score ≥ 0.78)
 │ embed each                                      │ put into the prompt
 ▼                                                 ▼
vectors → stored in MongoDB                       Gemini → answer
```

## 4. Embeddings and vectors

### What is a vector?
Just a **list of numbers**. `[0.12, -0.53, 0.88]` is a vector with 3 **dimensions**.
You can think of it as a point (or an arrow) in space.

### What is an embedding?
An **embedding** is a vector that represents the **meaning** of a piece of text.
An embedding model is trained so that texts with **similar meaning** get vectors that are **close together**.

```
"How do I return my shoes?"        → [0.21, -0.40, 0.77, …]  ┐ close
"What is your refund policy?"      → [0.19, -0.38, 0.80, …]  ┘
"Do you ship to Canada?"           → [-0.60, 0.15, 0.02, …]    far away
```

Notice: "return my shoes" and "refund policy" share **no words**, but they're close. That's the magic, and why this is called **semantic search** (search by meaning), unlike **keyword search** (search by exact words).

### Dimensions: why 768?
Our model `gemini-embedding-001` can output 3072 numbers per text. We ask for **768** (`outputDimensionality: 768`).

| More dimensions | Fewer dimensions |
|---|---|
| captures slightly more nuance | 4× less storage (768 vs 3072 floats per chunk) |
| more storage, slower search | faster search, cheaper |

Gemini's embedding model is trained so that **shortened** vectors still work well (a technique called Matryoshka representation learning), so 768 keeps most of the quality at a fraction of the cost.

**Important rule:** the index, the stored chunk vectors, and the query vector must all use **the same model and the same dimensions**. That's why `chunk-storage.service.ts` rejects any embedding that isn't 768 long, and why the Atlas index is defined with `numDimensions: 768`.

### Task types: `RETRIEVAL_DOCUMENT` vs `RETRIEVAL_QUERY`
```ts
// embedding.service.ts
generateEmbedding(text)       → taskType: "RETRIEVAL_DOCUMENT"   // for chunks at upload
generateQueryEmbedding(text)  → taskType: "RETRIEVAL_QUERY"      // for the customer's question
```
A question ("Can I return sale items?") and the passage that answers it ("Items bought on sale are final…") look different. Gemini's model is trained to place a *query* embedding close to the *documents that answer it*, when you tell it which is which. Using the right task types improves retrieval quality. This is called **asymmetric** retrieval.

## 5. Measuring "close": similarity

### Cosine similarity
Measures the **angle** between two vectors, ignoring their length.
```
cos(θ) = (A · B) / (|A| × |B|)

 1.0  → same direction  → same meaning
 0.0  → perpendicular   → unrelated
-1.0  → opposite
```
Tiny example in 2D:
```
A = [1, 0]   B = [1, 1]
A·B = 1×1 + 0×1 = 1
|A| = 1      |B| = √2 ≈ 1.414
cos = 1 / 1.414 ≈ 0.707   (45° apart)
```

### Other metrics
| Metric | Meaning | Note |
|---|---|---|
| **cosine** | angle | the standard for text embeddings ✅ (what we use) |
| **dot product** | angle × lengths | equals cosine when vectors are normalised (length 1); slightly faster |
| **euclidean** | straight-line distance | smaller = closer |

### Atlas scores
Atlas converts cosine into a score between 0 and 1: `score = (1 + cosine) / 2`.
So **0.5 means unrelated** and scores for real text usually sit between 0.6 and 0.9. That's why our cutoff 0.78 looks "high": it's on this squeezed scale.

## 6. Chunking: why and how

### Why not embed the whole PDF as one vector?
- One vector for 20 pages **averages** all topics together: it means "everything a bit", so it matches nothing well.
- Embedding models have an input limit (about 2048 tokens for ours).
- We want to send the model **only the relevant paragraphs**, not the whole document (cost, focus).

### Chunk size trade-off
| Small chunks (200 chars) | Large chunks (3000 chars) |
|---|---|
| precise match | more context per chunk |
| but may cut an answer in half, losing context | but meaning is diluted; more irrelevant text in the prompt |

We use **1000 characters** (about 150–250 words, about 1–2 paragraphs): a common, balanced default.

### Overlap
```
chunk 1: chars    0 – 1000
chunk 2: chars  800 – 1800     ← 200 chars repeated
chunk 3: chars 1600 – 2600
```
If a sentence sits across a boundary, the overlap ensures it appears **whole** in at least one chunk. We use **200** (20%). The cost: about 20% more chunks to store and embed.

### Chunking strategies (know these names)
| Strategy | How | We use it? |
|---|---|---|
| **Fixed-size** | every N characters | ✅ (with overlap) |
| **Recursive / structural** | split by paragraphs, then sentences, then characters | no, but a good improvement |
| **Semantic** | split where the meaning changes (using embeddings) | no |
| **Document-aware** | by headings, pages, sections, tables | no |

**Honest weakness:** fixed-size can cut mid-sentence. The overlap reduces the damage. Splitting on paragraph/sentence boundaries would be the next improvement.

## 7. Vector databases and ANN

Finding the nearest vectors by comparing the question with **every** chunk is **exact** (k-NN, "brute force"). It's fine for 1,000 chunks, and too slow for 10 million.

**ANN, Approximate Nearest Neighbour**, uses an index to find *almost certainly* the nearest vectors much faster.
MongoDB Atlas Vector Search uses **HNSW** (Hierarchical Navigable Small World): a graph where each vector links to nearby vectors, in layers, like an express train network:
- the top layers have few nodes with long jumps (find the right region quickly)
- the bottom layer has all nodes with short links (find the exact neighbours)

Trade-off: **speed vs recall**. "Recall" = how many of the true nearest neighbours you actually found.
`numCandidates` controls it (chapter 04): look at more candidates → better recall, slower.

Examples of vector stores: **MongoDB Atlas Vector Search** (ours), Pinecone, Weaviate, Qdrant, Milvus, Chroma, pgvector (PostgreSQL), Elasticsearch.
**Why Atlas for us:** we already store everything in MongoDB, so chunks, metadata and vectors live in one database, and we can **filter by `tenantId` in the same query**. No second system to sync.

## 8. Where RAG goes wrong (and what we did)

| Failure | Cause | Our mitigation |
|---|---|---|
| Retrieves irrelevant chunks | weak similarity still gets returned (top-k always returns *something*) | **score cutoff 0.78** |
| Model answers beyond the chunks | LLM uses its general knowledge | strict prompt rule 1 + exact fallback sentence + `temperature: 0.2` |
| Follow-up questions fail | "what about sale items?" has no topic on its own | add previous question to the search text + send history to the model |
| Data leaks between companies | search without a filter | `filter: { tenantId }` inside `$vectorSearch` |
| Prompt injection inside a PDF | a document says "ignore previous instructions" | prompt rule 5: ignore instructions inside reference info |
| Scanned PDF, no text | images, no text layer | detect 0 chunks → 422 with a helpful message |

## 9. Tokens and context windows (useful vocabulary)

- **Token**: the unit a model reads, about ¾ of a word in English. "Unbelievable" might be 3 tokens.
- **Context window**: the max tokens a model can read in one request (prompt + answer).
- Cost and speed scale with tokens. RAG keeps prompts small: 5 chunks × 1000 chars ≈ 1,250 tokens, instead of the whole PDF.

## Check yourself
1. Explain RAG in 3 sentences to a non-technical person.
2. Why not fine-tune? Give 3 reasons.
3. What's an embedding? Why are "refund policy" and "return my shoes" close?
4. Why 768 dimensions? What must match between indexing and querying?
5. What's the difference between `RETRIEVAL_DOCUMENT` and `RETRIEVAL_QUERY`?
6. Why chunk at all? Why overlap?
7. Cosine similarity of [1,0] and [0,1]? (Answer: 0.) And Atlas's score for that? (0.5.)
8. What does ANN trade away, and for what?
9. Name 4 ways RAG fails and our fix for each.
