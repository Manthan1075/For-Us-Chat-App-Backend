import { addUser, removeUser } from "./userMap.js";

export const socketHandler = (io) => {
  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    socket.on("user_connected", (userid) => {
      addUser(userid, socket.id);
    });
  });

  io.on("disconnect", (socket) => {
    removeUser(socket.id);
    console.log("Client disconnected:", socket.id);
  });
};
