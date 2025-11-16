import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./DB/database.js";
dotenv.config();

const port = process.env.PORT || 5601;

const app = express();

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log("Server is running on port :", port);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
  });

app.use(
  cors({
    origin: "*",
  })
);
