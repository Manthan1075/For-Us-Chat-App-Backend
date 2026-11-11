import express from "express";
import {
  deleteMsg,
  editMsg,
  getMedia,
  getMessages,
  reactOnMsg,
  sendDrawing,
  sendImage,
  sendMsg,
  toggleHighlightMsg,
} from "../controllers/message.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.middleware.js";

const router = express.Router();

router.use(authMiddleware);

router.route("/send-message").post(sendMsg);
router.route("/edit-message/:messageId").put(editMsg);
router.route("/send-image").post(upload.single("image"), sendImage);
router.route("/send-drawing").post(sendDrawing);
router.route("/delete-message/:messageId").delete(deleteMsg);
router.route("/get-messages").get(getMessages);
router.route("/get-media/:userId").get(getMedia);
router.route("/react-on-message/:messageId").put(reactOnMsg);
router.route("/toggle-highlight/:messageId").put(toggleHighlightMsg);

export default router;
