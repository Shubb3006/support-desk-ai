# 07: MongoDB & Mongoose

## The idea

**MongoDB** is a **document database**: it stores JSON-like documents (BSON) in **collections**, with no fixed table structure.
**Mongoose** is a library that adds **schemas, validation, defaults and model methods** on top, and works well with TypeScript.

| SQL word | MongoDB word |
|---|---|
| database | database |
| table | collection |
| row | document |
| column | field |
| JOIN | `populate()` / `$lookup`, or **embed** the data |

**MongoDB Atlas** = MongoDB as a cloud service. It also provides **Atlas Vector Search**, which is why we picked it: one database for app data **and** vectors.

## Connecting (`config/db.ts`)
`mongoose.connect(process.env.MONGODB_URI)` once at startup. Mongoose keeps a **connection pool** and reuses it for every query.

## A schema, explained (`models/Widget.ts`)

```ts
export interface IWidget extends Document {          // ① TS type for a widget document
    tenantId: mongoose.Types.ObjectId;
    widgetId: string;
    name: string;
    isActive: boolean;
    // …
}

const widgetSchema = new Schema<IWidget>(
    {
        tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },  // ②
        widgetId: { type: String, required: true, unique: true },                               // ③
        name:     { type: String, required: true, trim: true },
        isActive: { type: Boolean, required: true, default: true },
        welcomeMessage: { type: String, trim: true, default: "Hi! How can I help you today?" },
        primaryColor:   { type: String, default: "#2563eb" },
    },
    { timestamps: true }                                                                        // ④
);

const Widget = mongoose.models.Widget || mongoose.model<IWidget>("Widget", widgetSchema);       // ⑤
```
- ① The **interface** is for TypeScript; the **schema** is for MongoDB at runtime. You need both.
- ② `ref: "Tenant"` allows `populate()`; `index: true` makes "all widgets of this tenant" fast.
- ③ `unique: true` creates a **unique index**: the database itself refuses duplicates.
- ④ `timestamps` adds `createdAt` and `updatedAt` automatically.
- ⑤ `mongoose.models.Widget ||`: reuse the model if it already exists. In watch mode, files reload and defining a model twice throws `OverwriteModelError`.

### `select: false` on passwords (`models/Users.ts`)
```ts
password: { type: String, required: true, select: false },
```
The hash is **never returned** by default, so it can't leak by accident in `res.json(user)`. Login asks for it explicitly:
```ts
User.findOne({ email, tenantId: tenant._id }).select("+password");
```

## Indexes: why queries are fast

Without an index, MongoDB scans **every document** (collection scan). An index is a sorted structure, like a book's index.

| Index | Why |
|---|---|
| `User { tenantId: 1, email: 1 }` **unique** | one email per company (the same email may exist in two companies); fast login lookup |
| `DocumentChunk { tenantId, documentId, chunkIndex }` **unique** | no duplicate chunks; fast "delete all chunks of a document" |
| `Conversation { tenantId: 1, sessionId: 1 }` **unique** | exactly one conversation per visitor session per company; the upsert relies on it |
| `Conversation { tenantId: 1, lastMessageAt: -1 }` | the dashboard list "newest first" is a quick index walk, not a sort of everything |
| `Tenant { slug }` unique | company login by slug |
| `Widget { widgetId }` unique | the public lookup on every chat message |

**Compound index rule (ESR / prefix):** an index on `{ tenantId, lastMessageAt }` helps queries that filter by `tenantId` and sort by `lastMessageAt`. **Starting every index with `tenantId`** matches how a multi-tenant app queries.

## Embedding vs referencing

| | **Embed** (sub-documents inside) | **Reference** (separate collection + id) |
|---|---|---|
| We used it for | `Conversation.messages[]` | `DocumentChunk.documentId`, `User.tenantId` |
| Good when | data is read together and bounded | data is large, unbounded or queried alone |

**Messages are embedded** because we always show them as one chat, and one read gets everything.
**Chunks are separate**, not embedded in `Document`, because a document can have hundreds of chunks with 768 numbers each, and vector search must index each chunk on its own.

**MongoDB's 16 MB document limit** is why we cap messages with `$slice: -200`.

`messageSchema` uses `{ _id: false }`: sub-documents get an `_id` by default; we never address single messages, so it's wasted space.

## The chat upsert (`chat.controller.ts`): a key piece

```ts
await Conversation.findOneAndUpdate(
    { tenantId, sessionId },                                   // find this visitor's conversation
    {
        $setOnInsert: { widgetId },                            // ① only when creating
        $push: {
            messages: {
                $each: [{ question, answer: result.answer, answered: result.answered, createdAt: new Date() }],
                $slice: -200,                                  // ② keep the last 200
            },
        },
        $inc: { messageCount: 1 },                             // ③ counter
        $set: { lastMessageAt: new Date() },                   // ④ for sorting
    },
    { upsert: true }                                           // ⑤ create if missing
);
```
- ⑤ **Upsert** = update, or insert if nothing matches. **One atomic operation**, so there's no race between "does it exist?" and "create it". Two messages arriving at the same moment can't create two conversations (the unique index backs this up).
- ① `$setOnInsert` sets fields only on creation.
- ② `$push` + `$each` + `$slice` appends and trims **in the same operation**.
- ③ `$inc` increments atomically, with no read-modify-write race.
- ④ `$set` updates the timestamp for "newest first".
- It's wrapped in its own `try/catch`: if saving fails, the customer **still gets the answer**. Logging is less important than answering.

## Reading only what you need

```ts
// load the last 4 messages for follow-ups, as plain objects
Conversation.findOne({ tenantId, sessionId }).slice("messages", -4).lean();
```
- `.slice("messages", -4)` is a **projection**: MongoDB sends only the last 4 messages, not 200.
- `.lean()` returns plain JS objects instead of full Mongoose documents: faster and lighter when you won't call `.save()`.

The conversations list also uses `.slice("messages", -1)` to show only the **last message** as a preview. That's the **list/detail** pattern: the list is light; the full chat is loaded only when clicked (`GET /conversations/:id`).

## Pagination
```ts
const skip = (page - 1) * limit;
Conversation.find({ tenantId }).sort({ lastMessageAt: -1 }).skip(skip).limit(limit);
Conversation.countDocuments({ tenantId });    // for totalPages
```
`skip/limit` is simple; for very deep pages, **cursor pagination** (`lastMessageAt < X`) is faster because `skip` still walks past skipped documents.

## The aggregation pipeline: unanswered questions

```ts
Conversation.aggregate([
    { $match: { tenantId: new mongoose.Types.ObjectId(tenantId) } },   // ① this company only
    { $unwind: "$messages" },                                          // ② one document per message
    { $match: { "messages.answered": false } },                        // ③ only unanswered
    { $group: {                                                        // ④ group same questions
        _id: { $toLower: "$messages.question" },
        count: { $sum: 1 },
        lastAskedAt: { $max: "$messages.createdAt" },
    } },
    { $sort: { count: -1, lastAskedAt: -1 } },                         // ⑤ most asked first
    { $limit: 50 },
]);
```
An **aggregation pipeline** is a list of stages; each stage transforms the documents and passes them on, like Unix pipes.
- ① Filter **first**, so later stages process less data and the index can be used.
- ② `$unwind` turns `{messages: [a, b, c]}` into 3 documents, one per message.
- ④ `$group` by the lower-cased question, so "Free shipping?" and "free shipping?" count as one. `$sum: 1` counts; `$max` finds the latest time. (Adding `$trim` would also merge "free shipping? " with a trailing space.)
- **`new ObjectId(tenantId)`** is required: `aggregate()` does **not** cast strings like `find()` does. Forgetting this returns **zero results** silently, a classic bug.

**Business value:** the company sees "Do you ship to Canada? 14×" and knows exactly which document to add.

## Transactions (and why we don't use them)

Registration creates a Tenant **and** a User. If creating the user fails, we **manually delete** the tenant (compensating action). MongoDB supports multi-document **transactions** (on replica sets, which Atlas is), so a session + `withTransaction` would be the cleaner way. It's in chapter 15.

## Check yourself
1. Why do we need both an `interface` and a `Schema`?
2. What does `select: false` protect against?
3. Why is the `User` index `{ tenantId, email }` and not just `{ email }`?
4. Why are messages embedded, but chunks referenced?
5. Explain each operator in the chat upsert. Why is an upsert race-free?
6. What does `.lean()` do? When is it safe?
7. Walk through the unanswered-questions pipeline stage by stage.
8. Why `new ObjectId(tenantId)` in `aggregate` but not in `find`?
