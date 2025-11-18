export const user = {};

export const addUser = (userId, socketId) => {
  user[userId] = socketId;
};

export const removeUser = (socketId) => {
  for (const [key, value] of Object.entries(user)) {
    if (value === socketId) {
      delete user[key];
      break;
    }
  }
};

export const getSocketId = (userId) => {
  return user[userId];
};
