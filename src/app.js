import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import messageRouter from "./routes/message.route.js";
import userRouter from "./routes/user.route.js";
import conversationRouter from "./routes/conversation.route.js";
import notificationRouter from "./routes/notification.route.js";

dotenv.config();
const app = express();
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);

const loginAttempts = new Map();
const loginLimiter = (req, res, next) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  let bucket = loginAttempts.get(key);
  if (!bucket || now - bucket.startedAt >= 15 * 60 * 1000) bucket = { startedAt: now, count: 0 };
  if (bucket.count >= 12) return res.status(429).json({ success: false, message: "Too many login attempts. Try again in 15 minutes." });
  loginAttempts.set(key, bucket);
  res.once("finish", () => {
    if (res.statusCode !== 401) return;
    const failedAt = Date.now();
    const latest = loginAttempts.get(key);
    const failures = !latest || failedAt - latest.startedAt >= 15 * 60 * 1000
      ? { startedAt: failedAt, count: 1 }
      : { ...latest, count: latest.count + 1 };
    loginAttempts.set(key, failures);
    if (loginAttempts.size > 5000) {
      for (const [ip, item] of loginAttempts) if (failedAt - item.startedAt >= 15 * 60 * 1000) loginAttempts.delete(ip);
      while (loginAttempts.size > 5000) loginAttempts.delete(loginAttempts.keys().next().value);
    }
  });
  return next();
};

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed."));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "2mb" }));

app.get("/check-status", (_req, res) => res.json({ status: "OK", message: "Server is running", timestamp: Date.now() }));
app.use("/api/v1/users/login", loginLimiter);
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
