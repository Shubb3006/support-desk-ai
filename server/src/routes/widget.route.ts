import { Router } from "express";
import {
    createWidget,
    deleteWidget,
    getPublicWidgetConfig,
    getWidgets,
    updateWidget,
} from "../controllers/widget.controller";
import authMiddleware from "../middlewares/auth.middleware";
import authorizeRoles from "../middlewares/role.middleware";

const router = Router();

// Public: no login, used by the chat bubble on customer websites.
// Must come BEFORE router.use(authMiddleware...) below.
router.get("/public/:widgetId", getPublicWidgetConfig);

// Everything below needs an admin login
router.use(authMiddleware, authorizeRoles("admin"));

router.post("/", createWidget);
router.get("/", getWidgets);
router.patch("/:id", updateWidget);
router.delete("/:id", deleteWidget);

export default router;