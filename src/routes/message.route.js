import express from "express";
import { sendMsg } from "../controllers/message.controller.js";

const router = express.Router();

router.post("/send-message", sendMsg);

export default router;
