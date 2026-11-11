import dotenv from "dotenv";
import connectDB from "./DB/database.js";
import app from "./app.js";
import http from "http";
import { socketHandler } from "./socket/socketHandler.js";
import { Server } from "socket.io";
import { attachIO } from './middleware/socket.js'
dotenv.config();

const port = process.env.PORT || 5600;

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

app.use(attachIO(io));

socketHandler(io);


connectDB()
  .then(() => {
    server.listen(port, () => {
      console.log("Server is running on port:", port);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
  });