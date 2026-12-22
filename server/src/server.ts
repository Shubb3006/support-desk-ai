import "dotenv/config"; // must be the FIRST line: loads .env before anything else

import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import connectDB from "./config/db";
import authRoutes from "./routes/auth.route";
import userRoutes from "./routes/user.route";
import documentRoutes from "./routes/document.route";
import widgetRoutes from "./routes/widget.route";
import chatRoutes from "./routes/chat.route";
import conversationRoutes from "./routes/conversation.route";
import statsRoutes from "./routes/stats.route";

import path from "path";


const PORT = Number(process.env.PORT) || 5001;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();

// Behind a host like Render/Railway, requests come through their proxy.
// Without this, every visitor looks like the proxy's IP and they would all
// share ONE rate limit. 1 = trust the first proxy in front of us.
app.set("trust proxy", 1);


// ---------- Security headers ----------
app.use(
    helmet({
        // lets customer websites load our widget script later
        crossOriginResourcePolicy: { policy: "cross-origin" },
    })
);

// ---------- Static files (widget.js, test.html) ----------
// after helmet so these files get the security headers too
app.use(express.static(path.join(__dirname, "..", "public")));

// ---------- CORS ----------
// Public endpoints: called from ANY customer website
const publicCors = cors({
    origin: "*",
    methods: ["GET", "POST"],
});

// Dashboard API: only our own admin dashboard
const dashboardCors = cors({
    origin: CLIENT_URL,
});

const isPublicRoute = (path: string) =>
    path.startsWith("/api/v1/chat") ||
    path.startsWith("/api/v1/widgets/public");

app.use((req, res, next) => {
    if (isPublicRoute(req.path)) {
        publicCors(req, res, next);
    } else {
        dashboardCors(req, res, next);
    }
});

// ---------- Body parsing ----------
app.use(express.json({ limit: "100kb" }));

// ---------- Routes ----------
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/documents", documentRoutes);
app.use("/api/v1/widgets", widgetRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/conversations", conversationRoutes);
app.use("/api/v1/stats", statsRoutes);

app.get("/api", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "Chat bot is running",
    });
});

// ---------- 404 for unknown routes ----------
app.use((_req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});

// ---------- Central error handler (must have 4 parameters) ----------
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "File is too large. Maximum size is 5 MB"
                : err.message;

        res.status(400).json({ success: false, message });
        return;
    }

    if (err instanceof Error && err.message === "Only PDF files are allowed") {
        res.status(400).json({ success: false, message: err.message });
        return;
    }

    if (err instanceof SyntaxError && "body" in err) {
        res.status(400).json({ success: false, message: "Invalid JSON in request body" });
        return;
    }

    console.error("Unhandled error:", err);
    res.status(500).json({
        success: false,
        message: "Internal server error",
    });
});

// ---------- Start ----------
const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

startServer();