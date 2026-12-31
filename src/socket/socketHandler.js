import { User } from "../models/user.model.js";
import { Conversation } from "../models/conversation.model.js";
import { addUser, removeUser, getAllUsers } from "./userMap.js";
import { bearerToken, resolveSession } from "../utils/auth.js";
import { Message } from "../models/message.model.js";
import mongoose from "mongoose";
import { registerGameEvents } from "./gameManager.js";

const userRoom = (userId) => `user:${userId}`;
const conversationRoom = (conversationId) => `conversation:${conversationId}`;

export const socketHandler = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || bearerToken({ headers: socket.handshake.headers });
      const resolved = await resolveSession(token);
      if (!resolved) return next(new Error("Authentication required"));
      socket.userId = String(resolved.user._id);
      socket.userRole = resolved.user.role;
      return next();
    } catch (error) {
      console.error("Socket authentication failed:", error);
      return next(new Error("Authentication failed"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    socket.join(userRoom(userId));
    addUser(userId, socket.id);
    io.emit("online_users", getAllUsers());
    registerGameEvents(io, socket);

    socket.on("get_online_users", () => socket.emit("online_users", getAllUsers()));

    socket.on("join_conversation", async ({ conversationId } = {}) => {
      if (!mongoose.isValidObjectId(conversationId)) return;
      const member = await Conversation.exists({ _id: conversationId, "participants.user": userId });
      if (!member) return;
      socket.join(conversationRoom(conversationId));
      const undelivered = await Message.find({
        conversation: conversationId,
        sender: { $ne: userId },
        deliveredTo: { $ne: userId },
        isDeleted: false,
      }).select("_id").lean();
      if (undelivered.length) {
        await Message.updateMany(
          { _id: { $in: undelivered.map((message) => message._id) } },
          { $addToSet: { deliveredTo: userId } },
        );
        io.to(conversationRoom(conversationId)).emit("messages:delivered", {
          conversationId,
          userId,
          messageIds: undelivered.map((message) => String(message._id)),
        });
      }
    });

    socket.on("leave_conversation", ({ conversationId } = {}) => {
      if (mongoose.isValidObjectId(conversationId)) socket.leave(conversationRoom(conversationId));
    });

    socket.on("typing", async ({ conversationId, isTyping } = {}) => {
      if (!mongoose.isValidObjectId(conversationId)) return;
      const member = await Conversation.exists({ _id: conversationId, "participants.user": userId });
      if (member) {
        socket.to(conversationRoom(conversationId)).emit("typing", {
          conversationId,
          userId,
          isTyping: Boolean(isTyping),
        });
      }
    });

    socket.on("drawing", async ({ conversationId, drawing } = {}) => {
      if (!mongoose.isValidObjectId(conversationId)) return;
      const member = await Conversation.exists({ _id: conversationId, "participants.user": userId });
      if (member) socket.to(conversationRoom(conversationId)).emit("drawing", {
        conversationId,
        userId,
        drawing: Boolean(drawing),
      });
    });

    socket.on("disconnect", async () => {
      const becameOffline = removeUser(userId, socket.id);
      if (becameOffline) {
        await User.findByIdAndUpdate(userId, { lastSeen: new Date() });
        io.emit("online_users", getAllUsers());
      }
    });
  });
};

export { userRoom, conversationRoom };
