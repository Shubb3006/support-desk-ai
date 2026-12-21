
import { Router } from "express";
import { getMe, login, registerCompany } from "../controllers/auth.controller";
import authMiddleware from "../middlewares/auth.middleware";
import { rateLimit } from "express-rate-limit";

const router = Router();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many attempts. Please try again in 15 minutes.",
    },
});

router.post("/register", authLimiter, registerCompany);
router.post("/login", authLimiter, login)
router.get("/me", authMiddleware, getMe)

export default router;
