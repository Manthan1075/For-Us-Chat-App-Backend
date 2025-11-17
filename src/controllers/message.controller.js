import { Message } from "../models/message.model.js";

export const storeMsg = async (req, res) => {
  try {
    const { text, receiver, isHighlighted, repliedOf, image } = req.body;
    const sender = req.user.id;

    

  } catch (error) {}
};
