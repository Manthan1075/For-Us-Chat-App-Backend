import { addUser, removeUser, getAllUsers } from "./userMap.js";

export const socketHandler = (io) => {
  io.on("connection", (socket) => {

    const userId = socket.handshake.query.userId;
    addUser(userId, socket.id);

    io.emit("online_users", getAllUsers());

    socket.broadcast.emit("user_online", userId);

    socket.on("disconnect", () => {
      removeUser(socket.id);
      
      io.emit("online_users", getAllUsers());
    });
  });
};
