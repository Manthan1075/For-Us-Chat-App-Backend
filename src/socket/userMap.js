export const userMap = {};

export const addUser = (userId, socketId) => {
  userMap[userId] = socketId;
  console.log("NEW MAP :", userMap);

};

export const removeUser = (socketId) => {
  for (const [key, value] of Object.entries(userMap)) {
    if (value === socketId) {
      delete userMap[key];
      break;
    }
  }
};

export const getSocketId = (userId) => {
  return userMap[userId];
};

export const getAllUsers = () => Object.keys(userMap);