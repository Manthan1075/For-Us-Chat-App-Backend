import express from "express";
import cors from "cors";
import messageRouter from "./routes/message.route.js";
import userRouter from "./routes/user.route.js";
import helmet from "helmet";
import compression from "compression";

const app = express();

app.use(
  cors({
    // origin: process.env.CLIENT_URL,
    origin: '*',
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  })
);

app.get("/check-status", (req, res) => {
  setTimeout(() => {
    return res.json({
      status: "OK",
      message: "Server is running",
      timestamp: Date.now(),
    });
  }, 5000);
});


app.use(express.json());
app.use(helmet());
app.use(compression());
app.use("/api/v1/messages", messageRouter);
app.use("/api/v1/users", userRouter);

export default app;
