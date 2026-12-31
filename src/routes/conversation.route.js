import express from "express";
import { authMiddleware, requireAdmin } from "../middleware/auth.middleware.js";
import {
  createGroupConversation,
  createOrGetDirectConversation,
  deleteGroupConversation,
  getConversation,
  listConversations,
} from "../controllers/conversation.controller.js";

const router = express.Router();
router.use(authMiddleware);
router.get("/", listConversations);
router.post("/direct/:userId", createOrGetDirectConversation);
router.post("/groups", requireAdmin, createGroupConversation);
router.delete("/groups/:conversationId", requireAdmin, deleteGroupConversation);
router.get("/:conversationId", getConversation);

export default router;
