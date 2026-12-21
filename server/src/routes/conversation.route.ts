import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware";
import authorizeRoles from "../middlewares/role.middleware";
import {
    getConversationById,
    getConversations,
    getUnansweredQuestions,
} from "../controllers/conversation.controller";

const router = Router();

// Admins AND agents can read conversations
router.use(authMiddleware, authorizeRoles("admin", "agent"));

router.get("/", getConversations);
router.get("/unanswered", getUnansweredQuestions); // must be BEFORE "/:id"
router.get("/:id", getConversationById);

export default router;