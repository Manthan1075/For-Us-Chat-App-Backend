import express from "express";
import cors from "cors";
import messageRouter from './routes/message.route.js';
import userRouter from './routes/user.route.js';

const app = express();

app.use(
  cors({
    origin: "*",
    credentials: true,
  })
);
app.use(express.json());

app.use('/api/v1/messages', messageRouter);
app.use('/api/v1/users', userRouter);

export default app;
