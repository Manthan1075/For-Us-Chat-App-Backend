import { Message } from "../models/message.model.js";
import { User } from "../models/user.model.js";
import { uploadImage } from "../utils/imagekit.js";

export const sendMsg = async (req, res) => {
  try {
    const { text, receiver, repliedOf } = req.body;
    const sender = req.user._id;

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

    res.status(201).json({
      success: true,
      message: "Message stored successfully.",
      data: newMessage,
    });
  } catch (error) {
    console.log("Error While Storing Message ::", error);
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
    const messageId = req.params.messageId;
    console.log("Message :", messageId, text);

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

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully.",
      message,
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
    const {
      page = 1,
      limit = 25,
      isOnlyHighlighted,
      date,
      before,
      after,
    } = req.query;
    const { senderId } = req.params;
    const receiverId = req.user._id;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: "Sender not found!",
      });
    }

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

    // Support cursor-based pagination with 'before' parameter
    if (before) {
      filter.createdAt = {
        ...filter.createdAt,
        $lt: new Date(before),
      };
    }

    // Support cursor-based pagination with 'after' parameter
    if (after) {
      filter.createdAt = {
        ...filter.createdAt,
        $gt: new Date(after),
      };
    }

    await Message.updateMany(
      {
        sender: senderId,
        receiver: receiverId,
        isSeen: false,
      },
      { $set: { isSeen: true, isDelivered: true } }
    );

    // If using cursor-based pagination, don't use skip/limit based on page
    let messages;
    if (before || after) {
      messages = await Message.find(filter)
        .sort({ createdAt: -1 })
        .limit(Number(limit));
    } else {
      const skip = (page - 1) * limit;
      messages = await Message.find(filter)
        .sort({ createdAt: -1 })
        .skip(Number(skip))
        .limit(Number(limit));
    }

    const totalCount = await Message.countDocuments(
      filter.createdAt && (before || after)
        ? {
          ...filter,
          createdAt: undefined,
          ...(date ? { createdAt: filter.createdAt } : {}),
        }
        : filter
    );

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

export const reactOnMsg = async (req, res) => {
  try {
    const { senderId, reaction } = req.body;
    const messageId = req.params.messageId;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: "Sender ID is required.",
      });
    }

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

    if (reaction === null || reaction === undefined || reaction === "") {
      message.reaction = undefined;
    } else {
      message.reaction = reaction;
    }

    await message.save();

    return res.status(200).json({
      success: true,
      message: "Reaction updated successfully.",
      data: message,
    });
  } catch (error) {
    console.error("Error while reacting on message:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while reacting on the message.",
      error: error.message,
    });
  }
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
    const { receiverId } = req.body;
    const image = req.file.buffer || null;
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
        message: "Failed To Sent a Image Please Try Again",
      });
    }

    const response = await Message.create({
      image: uploadedImage.url,
      sender: userId,
      receiver: receiverId,
    });

    if (!response) {
      return res.status(400).json({
        success: false,
        message: "Failed To Sent a Image Please Try Again",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Image Sent Successfully",
      data: response,
    });
  } catch (error) {
    console.log("Error While Uploading Image : ", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Failed To Sent a Image Please Try Again",
    });
  }
};

export const sendDrawing = async (req, res) => {
  try {
    const { receiverId, image } = req.body;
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

    const uploadedImage = await uploadImage(image, "drawings");

    if (!uploadedImage) {
      return res.status(400).json({
        success: false,
        message: "Failed To Sent a Image Please Try Again",
      });
    }

    const response = await Message.create({
      image: uploadedImage.url,
      sender: userId,
      receiver: receiverId,
      isDrawing: true,
    });

    if (!response) {
      return res.status(400).json({
        success: false,
        message: "Failed To Sent a Image Please Try Again",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Image Sent Successfully",
      data: response,
    });
  } catch (error) {
    console.log("Error While Uploading Image : ", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Failed To Sent a Image Please Try Again",
    });
  }
};

export const markAsSeen = async (senderId, receiverId) => {
  try {
    await Message.updateMany(
      { sender: senderId, receiver: receiverId, isSeen: false },
      { $set: { isSeen: true, isDelivered: true } }
    );
    return { success: true, message: "Messages marked as seen." };
  } catch (error) {
    console.error("Error while marking messages as seen:", error);
    return {
      success: false,
      message: "Failed to mark messages as seen.",
      error: error.message,
    };
  }
};

export const getRepliedMessage = async (req, res) => {
  try {
    const { messageId } = req.body;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message Not Found",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Reply Not Found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Reply fetched successfully",
      data: message,
    });
  } catch (error) {
    console.log("Error To Get Reply Message :", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getMedia = async (req, res) => {
  try {
    const {
      userId,
      senderId,
      isDrawing = false,
      limit = 30,
      page = 1,
    } = req.body;

    const filter = {
      $or: [
        { sender: userId, receiver: senderId },
        { sender: senderId, receiver: userId },
      ],

      image: { $ne: null },

      isDrawing: isDrawing,
    };

    const media = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));

    const totalMedia = await Message.countDocuments(filter);

    if (!media.length) {
      return res.status(404).json({
        success: false,
        message: "No Media Found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Media Fetched Successfully",
      totalMedia,
      currentPage: page,
      media,
    });
  } catch (error) {
    console.error("Error In Fetch Media :", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error Failed To Fetch Media",
    });
  }
};
