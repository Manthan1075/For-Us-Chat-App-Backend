import { Message } from "../models/message.model.js";
import { User } from "../models/user.model.js";
import { uploadImage } from "../utils/imagekit.js";
import { getSocketId } from "../socket/userMap.js";

export const sendMsg = async (req, res) => {
  try {
    const { text, receiver, repliedOf } = req.body;
    const sender = req.user.id;

    console.log("Req Body In sendMsg :", req.body);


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

    const newMessage = new Message({
      text,
      sender,
      receiver,
      repliedOf: repliedOf || null,
    });

    await newMessage.save();

    const receiverSocketId = getSocketId(receiver);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit(
        "receive_message",
        {
          message: newMessage,
        },
        async (ack) => {
          if (ack) {
            newMessage.isDelivered = true;
            await newMessage.save();
          } else {
            newMessage.isDelivered = false;
            await newMessage.save();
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

export const editMsg = async (req, res) => {
  try {
    const { text } = req.body;
    const messageId = req.params.id;

    if (!text) {
      return res.status(404).json({
        success: false,
        message: "Message Required.",
      });
    }

    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message Not Found.",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message Not Found.",
      });
    }

    message.edits.push(message.text);
    message.text = text;
    message.isSeen = false;
    message.isEdited = true;
    message.isDelivered = false;

    message.save();

    const receiverSocketId = getSocketId(message.receiver);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit(
        "receive_message",
        {
          message: message,
        },
        (ack) => {
          if (ack) {
            message.isDelivered = true;
            message.save();
          } else {
            message.isDelivered = false;
            message.save();
          }
        }
      );
    }

    res.status(200).json({
      success: true,
      message: "Message Edited Successfully.",
      data: message,
    });
  } catch (error) {
    console.log("Error While Updating Message ::", error);

    res.status(500).json({
      success: false,
      message: "An error occurred while editing the message.",
      error: error.message,
    });
  }
};

export const deleteMsg = async (req, res) => {
  try {
    const messageId = req.params.messageId;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message ID is required.",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    message.isDeleted = true;
    await message.save();

    const receiverSocketId = getSocketId(message.receiver);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit("delete_message", {
        messageId: messageId,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully.",
    });
  } catch (error) {
    console.log("Error While Deleting Message ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the message.",
    });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { page = 1, limit = 25, isOnlyHighlighted, date } = req.query;
    const { senderId } = req.params;
    const receiverId = req.user._id;
    console.log("REQ QUERY :", req.query);

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: "Sender not found!",
      });
    }

    const skip = (page - 1) * limit;

    const filter = {
      $or: [
        { sender: receiverId, receiver: senderId },
        { sender: senderId, receiver: receiverId },
      ],
    };

    if (isOnlyHighlighted === "true") {
      filter.isHighlighted = true;
    }

    if (date) {
      filter.createdAt = {
        $gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
        $lt: new Date(new Date(date).setHours(23, 59, 59, 999)),
      };
    }

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .skip(Number(skip))
      .limit(Number(limit));

    const totalCount = await Message.countDocuments(filter);

    res.status(200).json({
      success: true,
      message: "Messages fetched successfully",
      data: messages,
      pagination: {
        currentPage: Number(page),
        limit: Number(limit),
        totalMessages: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });

  } catch (error) {
    console.error("Error while getting messages", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const markAsSeen = async (req, res) => {
  try {
    const { senderId } = req.body;
    const receiverId = req.user.id;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: "Sender ID is required.",
      });
    }

    const result = await Message.updateMany(
      {
        sender: senderId,
        receiver: receiverId,
        isSeen: false,
      },
      { $set: { isSeen: true } }
    );

    const senderSocketId = getSocketId(senderId);

    if (senderSocketId) {
      req.io.to(senderSocketId).emit("messages_seen", {
        senderId: senderId,
        receiverId: receiverId,
        messageSeen: true,
      });
    }

    res.status(200).json({
      success: true,
      message: "Messages marked as seen successfully.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error marking messages as seen.",
      error: error.message,
    });
  }
};

export const reactOnMsg = async (req, res) => {
  try {
    const { senderId, reaction } = req.body;
    const messageId = req.params.messageId;
    const receiverId = req.user.id;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: "Sender ID is required.",
      });
    }

    const result = await Message.findByIdAndUpdate(messageId, {
      $set: { reaction: reaction },
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Failed To React On Message.",
      });
    }

    const senderSocketId = getSocketId(senderId);

    if (senderSocketId) {
      req.io.to(senderSocketId).emit("message_reacted", {
        messageId,
        reaction: reaction,
      });
    }

    res.status(200).json({
      success: true,
      message: "Reaction added to the message successfully.",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) { }
};

export const toggleHighlightMsg = async (req, res) => {
  try {
    const messageId = req.params.messageId;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message ID is required.",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    message.isHighlighted = !message.isHighlighted;
    await message.save();

    const receiverSocketId = getSocketId(message.receiver);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit("highlight_message", {
        messageId: messageId,
        isHighlighted: message.isHighlighted,
      });
    }

    res.status(200).json({
      success: true,
      message: `Message ${message.isHighlighted ? "highlighted" : "unhighlight"
        } successfully.`,
      data: message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "An error occurred while toggling highlight on the message.",
      error: error.message,
    });
  }
};


export const sendImage = async (req, res) => {
  try {
    const { receiverId } = req.body
    const image = req.file.path || null;
    const userId = req.user._id;

    if (!image) {
      return res.status(400).json({
        success: false,
        message: "Image is required.",
      });
    }

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User Not Found!",
      });
    }

    const uploadedImage = await uploadImage(image);

    if (!uploadedImage) {
      return res.status(400).json({
        success: false,
        message: "Failed To Sent a Image Please Try Again"
      })
    }

    const response = await Message.create({
      image: uploadedImage.url,
      sender: userId,
      receiver: receiverId,
    })

    if (!response) {
      return res.status(400).json({
        success: false,
        message: "Failed To Sent a Image Please Try Again"
      })
    }

    const receiverSocketId = getSocketId(receiverId);

    if (receiverSocketId) {
      req.io.to(receiverSocketId).emit(
        "image_message",
        {
          image: uploadedImage.url,
        },
        async (ack) => {
          if (ack) {
            response.isDelivered = true;
            await response.save();
          } else {
            response.isDelivered = false;
            await response.save();
          }
        }
      );
    }


    res.status(200).json({
      success: true,
      message: "Image Sent Successfully",
      data: response,
    });

  } catch (error) {
    console.log("Error While Uploading Image : ", error)
    res.status(400).json({
      success: false,
      message: error.message || "Failed To Sent a Image Please Try Again"
    })
  }
}