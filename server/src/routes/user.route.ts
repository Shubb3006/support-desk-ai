
import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware";
import { createUser, deleteUser, getAllUSers, updateUser } from "../controllers/user.controller";
import authorizeRoles from "../middlewares/role.middleware";

const router = Router();

router.get("/", authMiddleware, authorizeRoles("admin"), getAllUSers)
router.post("/", authMiddleware, authorizeRoles("admin"), createUser);
router.put("/:userId", authMiddleware, authorizeRoles("admin"), updateUser);
router.delete("/:userId", authMiddleware, authorizeRoles("admin"), deleteUser);
export default router;
