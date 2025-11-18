import { Message } from "../models/message.model.js";
import { User } from "../models/user.model.js";
import { uploadImage } from "../utils/imagekit.js";
import { getSocketId } from "../socket/userMap.js";

export const sendMsg = async (req, res) => {
  try {
    const { text, receiver, isHighlighted, repliedOf } = req.body;
    const image = req.file ? req.file.path : null;
    const sender = req.user.id;

    if (!sender) {
      return res.status(400).json({
        success: false,
        message: "Sender information is missing.",
      });
    }

    if (!text || !receiver) {
      return res.status(400).json({
        success: false,
        message: "Text and receiver information are required.",
      });
    }

    const senderExists = await User.findById(sender);
    if (!senderExists) {
      return res.status(404).json({
        success: false,
        message: "Sender not found. Please Try Again",
      });
    }

    const receiverExists = await User.findById(receiver);
    if (!receiverExists) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found. Please Try Again",
      });
    }

    let imageUrl = null;
    if (image) {
      imageUrl = await uploadImage(image);

      if (!imageUrl) {
        return res.status(500).json({
          success: false,
          message: "Failed to upload image.",
        });
      }
    }

    const newMessage = new Message({
      text,
      sender,
      receiver,
      isHighlighted: isHighlighted || false,
      repliedOf: repliedOf || null,
      image: imageUrl || null,
    });

    await newMessage.save();

    const receiverSocketId = getSocketId(receiver);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit(
        "receive_message",
        {
          message: newMessage,
        },
        (ack) => {
          if (ack) {
            newMessage.isDelivered = true;
            newMessage.save();
          } else {
            newMessage.isDelivered = false;
            newMessage.save();
          }
        }
      );
    }

    res.status(201).json({
      success: true,
      message: "Message stored successfully.",
      data: newMessage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "An error occurred while storing the message.",
      error: error.message,
    });
  }
};
