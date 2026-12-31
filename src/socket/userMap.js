const socketsByUser = new Map();

export const addUser = (userId, socketId) => {
  if (!socketsByUser.has(String(userId))) socketsByUser.set(String(userId), new Set());
  socketsByUser.get(String(userId)).add(socketId);
};

export const removeUser = (userId, socketId) => {
  const sockets = socketsByUser.get(String(userId));
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size > 0) return false;
  socketsByUser.delete(String(userId));
  return true;
};

export const isUserOnline = (userId) => (socketsByUser.get(String(userId))?.size || 0) > 0;
export const getAllUsers = () => [...socketsByUser.keys()];
