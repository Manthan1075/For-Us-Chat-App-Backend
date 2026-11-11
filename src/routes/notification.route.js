import express from "express";
import { saveToken } from "../controllers/notification.controller.js";

const router = express.Router();

router.post("/subscribe", saveToken);

export default router;
