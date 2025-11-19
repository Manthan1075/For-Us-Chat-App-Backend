import express from "express";
import {
  deleteMsg,
  editMsg,
  getMessages,
  markAsSeen,
  reactOnMsg,
  sendMsg,
  toggleHighlightMsg,
} from "../controllers/message.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);

router.route("/send-message").post(sendMsg);
router.route("/edit-message/:messageId").put(editMsg);
router.route("/delete-message/:messageId").delete(deleteMsg);
router.route("/get-messages").get(getMessages);
router.route("/mark-as-seen").post(markAsSeen);
router.route("/react-on-message/:messageId").post(reactOnMsg);
router.route("/toggle-highlight/:messageId").post(toggleHighlightMsg);

export default router;
