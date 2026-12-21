import { Router } from "express"
import { chatWithBot } from "../controllers/chat.controller";
import { rateLimit } from "express-rate-limit";

const router = Router();

const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many messages. Please wait a minute and try again.",
    },
});


router.post("/", chatLimiter, chatWithBot);

export default router;