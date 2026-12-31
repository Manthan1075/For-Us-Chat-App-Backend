import express from "express";
import { removeToken, saveToken } from "../controllers/notification.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();
router.use(authMiddleware);
router.post("/subscribe", saveToken);
router.delete("/subscribe", removeToken);
export default router;
