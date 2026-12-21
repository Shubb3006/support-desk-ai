
import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware";
import authorizeRoles from "../middlewares/role.middleware";
import upload from "../config/multer";
import { deleteDocument, getAllDocuments, uploadDocument } from "../controllers/document.controller";


const router = Router();
router.get("/", authMiddleware, authorizeRoles("admin"), getAllDocuments)
router.post("/upload", authMiddleware, authorizeRoles("admin"), upload.single("file"), uploadDocument)
router.delete("/:documentId", authMiddleware, authorizeRoles("admin"), deleteDocument)

export default router;
