import express from "express";
import {
  deleteMsg,
  editMsg,
  getMessages,
  getMediaLibrary,
  markConversationRead,
  reactOnMsg,
  sendDrawing,
  sendImage,
  sendMsg,
  toggleHighlightMsg,
} from "../controllers/message.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.middleware.js";
import { createRateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router();
router.use(authMiddleware);
router.post("/", createRateLimit({ max: 60, windowMs: 60_000 }), sendMsg);
router.get("/:conversationId/messages", getMessages);
router.get("/media-library", getMediaLibrary);
router.post("/:conversationId/read", markConversationRead);
router.post("/image", createRateLimit({ max: 20, windowMs: 60_000 }), upload.single("image"), sendImage);
router.post("/drawing", createRateLimit({ max: 20, windowMs: 60_000 }), upload.single("image"), sendDrawing);
router.put("/:messageId", editMsg);
router.delete("/:messageId", deleteMsg);
router.put("/:messageId/reaction", reactOnMsg);
router.put("/:messageId/highlight", toggleHighlightMsg);

export default router;
