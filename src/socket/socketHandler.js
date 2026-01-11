  import { User } from "../models/user.model.js";
import { addUser, removeUser, getAllUsers, getSocketId } from "./userMap.js";
import { sendNotification } from '../controllers/notification.controller.js'

const sendOnlineNotification = async (userId) => {
  const user = await User.findById(userId);
  if (user && user.role == "admin") {
    await sendNotification(userId,"User Online","Someone Comes Online")
  }
}

export const socketHandler = (io) => {
  io.on("connection", (socket) => {
    const userId = socket.handshake.query.userId;
    addUser(userId, socket.id);
    io.emit("online_users", getAllUsers());

    if (userId != '691bfce4fec5b1e4a3e70594')
    {
      sendOnlineNotification(userId);
    }

    socket.on("get_online_users", () => {
      io.emit("online_users", getAllUsers());
    });

    socket.on("send_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);

      if (receiverSocket) {
        io.to(receiverSocket).emit("receive_message", data);
      }
    });

    socket.on("edit_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("edit_message", data);
      }
    });

    socket.on("delete_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("delete_message", data);
      }
    });

    socket.on("message_reacted", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("message_reacted", data);
      }
    });

    socket.on("highlight_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("highlight_message", data);
      }
    });

    socket.on("image_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("image_message", data);
      }
    });

    socket.on("seen_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("seen_message", data);
      }
    })

    socket.on("delivered_message", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("delivered_message", data);
      }
    })

    socket.on("typing", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("typing", data);
      }
    })
    socket.on("drawing", (data) => {
      const receiverSocket = getSocketId(data.receiver);
      if (receiverSocket) {
        io.to(receiverSocket).emit("drawing", data);
      }
    })

    socket.on("disconnect", async () => {
      removeUser(socket.id);

      if (userId) {
        await User.findByIdAndUpdate(userId, {
          lastSeen: new Date(),
        });
      }

      io.emit("online_users", getAllUsers());
    });
  });
};
