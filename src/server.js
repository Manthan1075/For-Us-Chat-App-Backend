import dotenv from "dotenv";
import connectDB from "./DB/database.js";
import app from "./app.js";
import http from "http";
dotenv.config();

const port = process.env.PORT || 5600;

const server = http.createServer(app);



connectDB()
  .then(() => {
    server.listen(port, () => {
      console.log("Server is running on port:", port);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
  });

function sentMessageToClient(socketId, message) {
  io.to(socketId).emit("receive_message", message);
}
