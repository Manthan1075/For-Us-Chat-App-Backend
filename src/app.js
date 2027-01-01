import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import messageRouter from "./routes/message.route.js";
import userRouter from "./routes/user.route.js";
import conversationRouter from "./routes/conversation.route.js";
import notificationRouter from "./routes/notification.route.js";
import { allowedOrigins } from "./config/allowedOrigins.js";

dotenv.config();
const app = express();

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "2mb" }));

app.get("/check-status", (_req, res) => res.json({ status: "OK", message: "Server is running", timestamp: Date.now() }));
app.use("/notification", notificationRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/conversations", conversationRouter);
app.use("/api/v1/messages", messageRouter);

app.use((error, _req, res, _next) => {
  if (error?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ success: false, message: "Images must be 10 MB or smaller." });
  if (error?.message?.startsWith("Upload a ")) return res.status(415).json({ success: false, message: error.message });
  console.error("Unhandled request error:", error);
  return res.status(500).json({ success: false, message: "Internal server error." });
});

export default app;
