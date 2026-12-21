# 03: The ingestion pipeline (PDF → vectors)

**Ingestion** (or **indexing**) = everything that happens when an admin uploads a PDF, so it can be searched later.

```
POST /api/v1/documents/upload
  authMiddleware → authorizeRoles("admin") → multer → uploadDocument
     1. Document {status: "processing"}
     2. processPdf():  extractPdfText → splitIntoChunks → embed in batches (with retry)
     3. 0 chunks? → status "failed", 422
     4. saveDocumentChunks(): validate → insertMany
     5. status "processed" → 201
     on any error → delete chunks, status "failed", delete file → 500
```

## Step 0: receiving the file (multer)

`server/src/config/multer.ts`
```ts
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, _file, cb) => cb(null, `${randomUUID()}.pdf`),   // ① never trust the user's file name
});

const fileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
    if (file.mimetype !== "application/pdf") {                         // ② PDFs only
        cb(new Error("Only PDF files are allowed"));
        return;
    }
    cb(null, true);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024, files: 1 } }); // ③ 5 MB, 1 file
```

- **What multer is:** Express middleware that parses `multipart/form-data` (the format browsers use to upload files). `express.json()` can't read files.
- ① **Random file name:** a user-supplied name like `../../server.ts` could be a **path traversal** attack, and two users uploading `faq.pdf` would overwrite each other. A UUID avoids both. The original name is kept in the database for display.
- ② **The mimetype** comes from the browser and can be faked. It's a first filter only; `pdf-parse` failing on a non-PDF is the real second check. (Checking the file's "magic bytes" `%PDF` would be stronger.)
- ③ **Limits** protect the server from huge uploads (memory, disk, Gemini cost).
- Errors from multer are turned into clean 400 responses by the central error handler in `server.ts`.

**Route order matters:**
```ts
router.post("/upload", authMiddleware, authorizeRoles("admin"), upload.single("file"), uploadDocument)
```
Auth runs **before** multer, so an anonymous user can't even make us write a file to disk.

## Step 1: a Document record with a status

```ts
const document = await DocumentModel.create({
    tenantId, uploadedBy: userId,
    originalName: req.file.originalname, storagePath: req.file.path,
    mimeType: req.file.mimetype, size: req.file.size,
    status: "processing",
});
```
`tenantId` and `userId` come from `req.auth`, which comes from the verified JWT, **never from the request body**.

The **status** (`processing → processed | failed`) is a small **state machine**. The dashboard shows it as a badge, and if the server crashes mid-way, the record honestly says "processing" or "failed" instead of pretending to be ready.

## Step 2: extract text (`pdf.service.ts`)

```ts
export const extractPdfText = async (filePath: string): Promise<string> => {
    const fileBuffer = await readFile(filePath);                         // bytes from disk
    const parser = new PDFParse({ data: new Uint8Array(fileBuffer) });
    try {
        const result = await parser.getText();
        return result.text.trim();
    } finally {
        await parser.destroy();                                          // always free memory
    }
};
```
- `try … finally`: `destroy()` runs **whether `getText` succeeds or throws**. That prevents memory leaks.
- **Limitation:** scanned PDFs are images. They have no text layer, so we get an empty string. Fixing that needs **OCR** (optical character recognition). We detect it instead (step 3).

## Step 3: split into chunks (`chunk.service.ts`)

```ts
export const splitIntoChunks = (text: string, options: ChunkOptions = {}): string[] => {
    const chunkSize = options.chunkSize ?? 1000;
    const overlap = options.overlap ?? 200;

    if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {          // ①
        throw new Error("Invalid chunk size or overlap");
    }

    const cleanedText = text.replace(/\s+/g, " ").trim();                  // ②
    if (!cleanedText) return [];

    const chunks: string[] = [];
    let start = 0;

    while (start < cleanedText.length) {
        const end = Math.min(start + chunkSize, cleanedText.length);
        const chunk = cleanedText.slice(start, end).trim();
        if (chunk) chunks.push(chunk);

        if (end === cleanedText.length) break;                             // ③
        start = end - overlap;                                             // ④
    }
    return chunks;
};
```
- ① **Guard:** if `overlap >= chunkSize`, `start` would never move forward → **infinite loop**. This check prevents that.
- ② **Normalise whitespace:** PDFs produce many line breaks and double spaces. `\s+` → one space makes chunks cleaner and saves tokens.
- ③ **Stop** at the end, otherwise the last chunk would be repeated.
- ④ **Step back by the overlap** for the next chunk.
- `??` (nullish coalescing): use 1000 only when `chunkSize` is `null`/`undefined`. With `||`, a value of `0` would also be replaced.

**Worked example** with chunkSize 10, overlap 3 on `"abcdefghijklmnopqrst"` (20 chars):
```
start 0  → "abcdefghij"   end 10 → start = 7
start 7  → "hijklmnopq"   end 17 → start = 14
start 14 → "opqrst"       end 20 = length → stop
```

**Number of chunks** ≈ `length / (chunkSize - overlap)` = length / 800. A 40,000-character PDF → about 50 chunks.

## Step 4: embed every chunk, in batches, with retry

`document-processing.service.ts`
```ts
const BATCH_SIZE = 5;
const MAX_RETRIES = 3;

const embedWithRetry = async (text: string): Promise<number[]> => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await generateEmbedding(text);
        } catch (error: any) {
            const isRateLimit = error?.status === 429;
            if (!isRateLimit || attempt >= MAX_RETRIES) throw error;          // ①
            await sleep(1000 * 2 ** attempt);                                  // ② 2s, 4s
        }
    }
};

for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const embeddings = await Promise.all(batch.map((text) => embedWithRetry(text)));   // ③
    batch.forEach((text, j) => {
        embeddedChunks.push({ chunkIndex: i + j, text, embedding: embeddings[j] });    // ④
    });
}
```
- **Why batches?** 3 options:
  | Approach | 50 chunks |
  |---|---|
  | one at a time (`for … await`) | 50 sequential calls: slow |
  | all at once (`Promise.all` on 50) | 50 simultaneous calls: **429 Too Many Requests** from Gemini |
  | **batches of 5** ✅ | 10 rounds of 5 parallel calls: fast **and** polite |
- ① **Only retry 429.** Retrying a 400 (bad input) or 401 (bad key) would just fail again.
- ② **Exponential backoff:** wait longer each time (2s, 4s). This gives the rate limit time to reset. A production system would add **jitter** (a random extra delay) so many clients don't retry at the same instant.
- ③ `Promise.all` keeps the **order**: `embeddings[j]` belongs to `batch[j]`. If **any** promise rejects, `Promise.all` rejects, and the whole upload fails and is cleaned up. That's what we want: a half-indexed document would give wrong answers.
- ④ `chunkIndex = i + j` = the position in the whole document. Useful for ordering and for the unique index.

`embedding.service.ts`:
```ts
const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
    config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: 768 },
});
const embedding = response.embeddings?.[0]?.values;      // optional chaining: no crash if missing
if (!embedding) throw new Error("Failed to generate embedding");
```

## Step 5: store the chunks (`chunk-storage.service.ts`)

```ts
if (!mongoose.isValidObjectId(tenantId)) throw new Error("Invalid tenant ID");
if (chunks.length === 0) throw new Error("No chunks available to save");

const documents = chunks.map((chunk) => {
    if (chunk.embedding.length !== 768) throw new Error("Invalid embedding dimensions");   // ①
    return {
        tenantId: new mongoose.Types.ObjectId(tenantId),                                  // ②
        documentId: new mongoose.Types.ObjectId(documentId),
        chunkIndex: chunk.chunkIndex, text: chunk.text, embedding: chunk.embedding,
    };
});
const savedChunks = await DocumentChunk.insertMany(documents);                              // ③
```
- ① **Defensive check:** a vector of the wrong length would be **silently ignored** by the vector index. Failing loudly is better.
- ② Stored as a real `ObjectId`, because the vector search filter compares with an `ObjectId`. If one side were a string, nothing would match.
- ③ `insertMany` = **one** round trip for all chunks, instead of 50 `create` calls.

**The model** (`DocumentChunk.ts`) has a unique compound index:
```ts
documentChunkSchema.index({ tenantId: 1, documentId: 1, chunkIndex: 1 }, { unique: true });
```
It prevents saving the same chunk twice (for example, if a retry ran twice).

**Why store the text next to the vector?** The vector is only for **finding**. The model needs the **text** to answer. Keeping both in one document means one query gets both.

## Step 6: success, or clean up everything

```ts
} catch (error) {
    if (createdDocumentId) {
        await DocumentChunk.deleteMany({ documentId: createdDocumentId }).catch(() => null);
        await DocumentModel.findByIdAndUpdate(createdDocumentId, { status: "failed" }).catch(() => null);
    }
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => null);
    res.status(500).json({ success: false, message: "Document upload or processing failed" });
}
```
**Compensating actions**: MongoDB writes here aren't in one transaction, so if step 4 fails after half the chunks were saved, we **undo** by hand. `.catch(() => null)` makes sure one failing cleanup step doesn't stop the others.

## Deleting a document

`deleteDocument` checks the document belongs to `req.auth.tenantId`, deletes the file (ignoring `ENOENT` = file already gone), the chunks, then the record. If the chunks weren't deleted, the bot would keep answering from a deleted document.

## Design decision: synchronous processing

The HTTP request **waits** while we extract, chunk and embed. For a 5 MB PDF this can take 10–60 seconds.

| Synchronous (ours) | Background job (better at scale) |
|---|---|
| simple; the admin sees success/failure immediately | respond `202 Accepted` at once, process in a queue (BullMQ, SQS) |
| a long request can time out; a server restart loses the work | survives restarts; retries; progress updates |

**Interview line:** *"For an MVP, synchronous was simpler and the status field already models the lifecycle, so moving to a queue later only changes who runs `processPdf`, not the data model."*

## Check yourself
1. Why does auth run before multer?
2. Why rename the uploaded file to a UUID?
3. What would happen if `overlap` equalled `chunkSize`?
4. Why batches of 5 and not `Promise.all` on everything?
5. What's exponential backoff? Which errors do we retry, and why only those?
6. Why do we store `text` next to `embedding`?
7. What happens to already-saved chunks if embedding chunk 37 fails?
8. What breaks if `tenantId` is stored as a string but filtered as an ObjectId?
