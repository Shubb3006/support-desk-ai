import { Router } from "express";
import { getStats } from "../controllers/stats.controller";
import authMiddleware from "../middlewares/auth.middleware";
import authorizeRoles from "../middlewares/role.middleware";
const router = Router();

router.get("/", authMiddleware, authorizeRoles("admin"), getStats);

export default router;