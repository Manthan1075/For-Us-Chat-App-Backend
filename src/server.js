import dotenv from "dotenv";
import connectDB from "./DB/database.js";
import app from "./app.js";
import http from "http";
import { socketHandler } from "./socket/socketHandler.js";
import { Server } from "socket.io";
import { User } from "./models/user.model.js";
import { hashPassword } from "./utils/auth.js";
dotenv.config();

const port = process.env.PORT || 5600;

const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);

async function bootstrapFirstAdmin() {
  if (await User.exists({})) return;
  const username = String(process.env.INITIAL_ADMIN_USERNAME || "").trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD || "";
  if (!username || password.length < 10) {
    console.warn("No accounts exist. Set INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD to create the first administrator.");
    return;
  }
  await User.create({ username, password: await hashPassword(password), role: "admin", notificationEnabled: false });
  console.log("Created the initial administrator account.");
}

async function migrateLegacyPasswords() {
  const cursor = User.find({ password: { $not: /^scrypt\$/ } }).select("_id password").cursor();
  let migrated = 0;
  for await (const user of cursor) {
    user.password = await hashPassword(user.password);
    await user.save();
    migrated += 1;
  }
  if (migrated) console.log(`Upgraded ${migrated} legacy password(s) to secure hashes.`);
}

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

app.set("io", io);
socketHandler(io);


connectDB()
  .then(() => migrateLegacyPasswords())
  .then(() => {
    return bootstrapFirstAdmin();
  })
  .then(() => {
    server.listen(port, () => {
      console.log("Server is running on port:", port);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
  });
