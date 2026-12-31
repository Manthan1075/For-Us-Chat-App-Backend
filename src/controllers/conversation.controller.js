import mongoose from "mongoose";
import { Conversation } from "../models/conversation.model.js";
import { Message } from "../models/message.model.js";
import { User } from "../models/user.model.js";
import { deleteUploadedImage } from "../utils/imagekit.js";

const idOf = (value) => String(value?._id || value);
const isMember = (conversation, userId) => conversation.participants.some((participant) => idOf(participant.user) === String(userId));

async function migrateLegacyMessages(conversation) {
  if (conversation.isGroup) return;
  const participants = conversation.participants.map(({ user }) => idOf(user));
  const [first, second] = participants;
  const legacyMessages = await Message.find({
    conversation: { $exists: false },
    $or: [{ sender: first, receiver: second }, { sender: second, receiver: first }],
  }).sort({ createdAt: 1, _id: 1 });
  if (!legacyMessages.length) return;
  const operations = legacyMessages.map((message) => {
    const readBy = [{ user: message.sender, readAt: message.updatedAt || message.createdAt }];
    const deliveredTo = [message.sender];
    if (message.isSeen) readBy.push({ user: message.receiver, readAt: message.updatedAt || message.createdAt });
    if (message.isDelivered || message.isSeen) deliveredTo.push(message.receiver);
    return {
      updateOne: {
        filter: { _id: message._id, conversation: { $exists: false } },
        update: { $set: {
          conversation: conversation._id,
          readBy,
          deliveredTo,
          highlightedBy: message.isHighlighted ? [message.sender] : [],
          reactions: message.reaction ? [{ user: message.receiver, emoji: message.reaction }] : [],
        } },
      },
    };
  });
  await Message.bulkWrite(operations);
  const last = legacyMessages.at(-1);
  conversation.lastMessage = last._id;
  conversation.lastMessageAt = last.createdAt;
  await conversation.save();
}

export const createOrGetDirectConversation = async (req, res) => {
  try {
    const otherId = req.params.userId;
    if (!mongoose.isValidObjectId(otherId) || String(req.user._id) === otherId) {
      return res.status(400).json({ success: false, message: "Choose a valid person to chat with." });
    }
    const other = await User.findById(otherId).select("_id");
    if (!other) return res.status(404).json({ success: false, message: "User not found." });
    const ids = [String(req.user._id), String(other._id)].sort();
    const directKey = ids.join(":");
    let conversation = await Conversation.findOne({ directKey });
    if (!conversation) {
      try {
        conversation = await Conversation.create({
          directKey,
          isGroup: false,
          createdBy: req.user._id,
          participants: ids.map((user) => ({ user })),
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        conversation = await Conversation.findOne({ directKey });
      }
    }
    await migrateLegacyMessages(conversation);
    return res.json({ success: true, conversation });
  } catch (error) {
    console.error("Could not open direct conversation:", error);
    return res.status(500).json({ success: false, message: "Could not open the conversation." });
  }
};

export const createGroupConversation = async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    const requested = Array.isArray(req.body.participantIds) ? req.body.participantIds : [];
    const ids = [...new Set([String(req.user._id), ...requested.map(String)])];
    if (!title || title.length > 80) return res.status(400).json({ success: false, message: "Group name is required and must be at most 80 characters." });
    if (ids.length < 3 || ids.length > 100 || ids.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: "A group needs 3–100 valid participants, including you." });
    }
    const users = await User.find({ _id: { $in: ids } }).select("_id");
    if (users.length !== ids.length) return res.status(400).json({ success: false, message: "One or more participants were not found." });
    const conversation = await Conversation.create({
      title,
      isGroup: true,
      createdBy: req.user._id,
      participants: ids.map((user) => ({ user, role: String(user) === String(req.user._id) ? "owner" : "member" })),
    });
    const io = req.app.get("io");
    for (const id of ids) io?.to(`user:${id}`).emit("conversation:created", { conversationId: String(conversation._id) });
    const populated = await Conversation.findById(conversation._id).populate("participants.user", "username profilePhoto lastSeen");
    return res.status(201).json({ success: true, conversation: populated });
  } catch (error) {
    console.error("Could not create group:", error);
    return res.status(500).json({ success: false, message: "Could not create the group." });
  }
};

export const deleteGroupConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
    const conversation = await Conversation.findOne({ _id: conversationId, isGroup: true });
    if (!conversation) return res.status(404).json({ success: false, message: "Group not found." });
    const memberIds = conversation.participants.map(({ user }) => idOf(user));
    const messages = await Message.find({ conversation: conversation._id }).select("imageFileId").lean();
    await Promise.all(messages.map(({ imageFileId }) => imageFileId ? deleteUploadedImage(imageFileId).catch((error) => console.error("Could not remove group image:", error.message)) : Promise.resolve()));
    await Message.deleteMany({ conversation: conversation._id });
    await Conversation.deleteOne({ _id: conversation._id });
    const io = req.app.get("io");
    for (const id of memberIds) io?.to(`user:${id}`).emit("conversation:deleted", { conversationId: String(conversation._id) });
    return res.json({ success: true, message: "Group deleted." });
  } catch (error) {
    console.error("Could not delete group:", error);
    return res.status(500).json({ success: false, message: "Could not delete the group." });
  }
};

export const listConversations = async (req, res) => {
  const conversations = await Conversation.find({ "participants.user": req.user._id })
    .populate("participants.user", "username profilePhoto lastSeen")
    .populate({ path: "lastMessage", select: "text image isDeleted createdAt sender" })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .lean();

  const unreadRows = conversations.length ? await Message.aggregate([
    { $match: { conversation: { $in: conversations.map((item) => item._id) }, sender: { $ne: req.user._id }, isDeleted: false } },
    { $addFields: { unreadForUser: { $not: [{ $in: [req.user._id, { $ifNull: ["$readBy.user", []] }] }] } } },
    { $match: { unreadForUser: true } },
    { $group: { _id: "$conversation", count: { $sum: 1 } } },
  ]) : [];
  const unreadByConversation = new Map(unreadRows.map((row) => [String(row._id), row.count]));
  const data = conversations.map((conversation) => ({
    ...conversation,
    unreadCount: unreadByConversation.get(String(conversation._id)) || 0,
  }));
  return res.json({ success: true, conversations: data });
};

export const getConversation = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
  const conversation = await Conversation.findOne({ _id: req.params.conversationId, "participants.user": req.user._id })
    .populate("participants.user", "username profilePhoto lastSeen");
  if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
  return res.json({ success: true, conversation });
};

export const requireConversationMember = async (conversationId, userId) => {
  if (!mongoose.isValidObjectId(conversationId)) return null;
  const conversation = await Conversation.findById(conversationId);
  return conversation && isMember(conversation, userId) ? conversation : null;
};
