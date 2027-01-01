import mongoose from "mongoose";
import { Message } from "../models/message.model.js";
import { Conversation } from "../models/conversation.model.js";
import { deleteUploadedImage, uploadImage } from "../utils/imagekit.js";
import { conversationRoom, userRoom } from "../socket/socketHandler.js";
import { sendNotification } from "./notification.controller.js";
import { isValidImageBuffer } from "../utils/imageValidation.js";

const asId = (value) => String(value?._id || value);
const roomFor = conversationRoom;

const conversationForUser = (conversationId, userId) => Conversation.findOne({
  _id: conversationId,
  "participants.user": userId,
});

function serializeMessage(message, conversation, viewerId) {
  const value = message.toObject ? message.toObject() : { ...message };
  const authorId = asId(value.sender);
  const otherMembers = conversation.participants.map((item) => asId(item.user)).filter((id) => id !== authorId);
  const deliveredIds = new Set((value.deliveredTo || []).map(asId));
  const readIds = new Set((value.readBy || []).map((item) => asId(item.user)));
  value.isDelivered = otherMembers.length > 0 && otherMembers.every((id) => deliveredIds.has(id));
  value.isSeen = otherMembers.length > 0 && otherMembers.every((id) => readIds.has(id));
  value.isHighlighted = (value.highlightedBy || []).some((id) => asId(id) === String(viewerId));
  value.reactions = (value.reactions || []).map((reaction) => ({
    user: asId(reaction.user),
    emoji: reaction.emoji,
    reactedAt: reaction.reactedAt,
  }));
  value.reaction = value.reactions.at(-1)?.emoji || value.reaction || null;
  value.cursor = encodeCursor(value);
  return value;
}

const emitConversation = (req, conversationId, event, payload) => {
  req.app.get("io")?.to(roomFor(conversationId)).emit(event, payload);
};

const emitConversationActivity = (req, conversation, message) => {
  const io = req.app.get("io");
  for (const participant of conversation.participants) {
    io?.to(userRoom(asId(participant.user))).emit("conversation:activity", {
      conversationId: String(conversation._id),
      messageId: String(message._id),
    });
  }
};

async function markActiveRecipientsDelivered(req, conversation, message) {
  const io = req.app.get("io");
  if (!io) return [];
  const memberIds = new Set(conversation.participants.map((participant) => asId(participant.user)));
  const sockets = await io.in(roomFor(conversation._id)).fetchSockets();
  const recipientIds = [...new Set(sockets.map((socket) => socket.userId).filter((id) => id && id !== String(message.sender) && memberIds.has(id)))];
  if (!recipientIds.length) return [];
  await Message.updateOne({ _id: message._id }, { $addToSet: { deliveredTo: { $each: recipientIds } } });
  message.deliveredTo.push(...recipientIds);
  return recipientIds;
}

async function notifyMembersOutsideConversation(io, conversation, sender, message) {
  const recipients = conversation.participants.map((participant) => asId(participant.user)).filter((id) => id !== String(sender._id));
  const preview = message.text || (message.isDrawing ? "Sent a drawing" : "Sent a photo");
  await Promise.all(recipients.map((id) => sendNotification(
    id,
    conversation.isGroup ? conversation.title : sender.username,
    preview.slice(0, 160),
    { conversationId: String(conversation._id), url: `/chat/${conversation._id}` },
  )));
}

function decodeCursor(cursor) {
  if (!cursor) return null;
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (mongoose.isValidObjectId(value.id) && Number.isFinite(Date.parse(value.createdAt))) return value;
  } catch { /* malformed cursors are rejected below */ }
  return null;
}

function encodeCursor(message) {
  return Buffer.from(JSON.stringify({ id: String(message._id), createdAt: message.createdAt }), "utf8").toString("base64url");
}

export const sendMsg = async (req, res) => {
  try {
    const { conversationId, text, repliedOf } = req.body;
    if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
    const cleanText = typeof text === "string" ? text.trim() : "";
    if (!cleanText || cleanText.length > 10000) return res.status(400).json({ success: false, message: "Message must contain 1–10,000 characters." });
    const conversation = await conversationForUser(conversationId, req.user._id);
    if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });

    let replyTarget = null;
    if (repliedOf) {
      replyTarget = await Message.findOne({ _id: repliedOf, conversation: conversation._id, isDeleted: false });
      if (!replyTarget) return res.status(400).json({ success: false, message: "Reply target is not in this conversation." });
    }

    const peer = !conversation.isGroup
      ? conversation.participants.find((item) => asId(item.user) !== String(req.user._id))?.user
      : undefined;
    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      receiver: peer,
      text: cleanText,
      repliedOf: replyTarget?._id || null,
      readBy: [{ user: req.user._id, readAt: new Date() }],
      deliveredTo: [req.user._id],
    });
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    const io = req.app.get("io");
    const deliveredTo = await markActiveRecipientsDelivered(req, conversation, message);
    const messageData = serializeMessage(message, conversation, req.user._id);
    io?.to(roomFor(conversation._id)).emit("message:new", { conversationId: String(conversation._id), message: messageData });
    emitConversationActivity(req, conversation, message);
    if (deliveredTo.length) io?.to(roomFor(conversation._id)).emit("messages:delivered", { conversationId: String(conversation._id), userIds: deliveredTo, messageIds: [String(message._id)] });
    void notifyMembersOutsideConversation(io, conversation, req.user, message).catch((error) => console.error("Message notification failed:", error.message));
    return res.status(201).json({ success: true, message: "Message sent.", data: messageData });
  } catch (error) {
    console.error("Could not send message:", error);
    return res.status(500).json({ success: false, message: "Could not send the message." });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
    const conversation = await conversationForUser(conversationId, req.user._id);
    if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { conversation: conversation._id };
    if (req.query.isOnlyHighlighted === "true") filter.highlightedBy = req.user._id;

    const cursor = decodeCursor(req.query.before || req.query.after);
    if ((req.query.before || req.query.after) && !cursor) return res.status(400).json({ success: false, message: "Invalid message cursor." });
    if (cursor) {
      const createdAt = new Date(cursor.createdAt);
      const id = new mongoose.Types.ObjectId(cursor.id);
      const comparison = req.query.before ? "$lt" : "$gt";
      filter.$or = [
        { createdAt: { [comparison]: createdAt } },
        { createdAt, _id: { [comparison]: id } },
      ];
    }

    let query = Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1);
    if (req.query.after) query = Message.find(filter).sort({ createdAt: 1, _id: 1 }).limit(limit + 1);
    const found = await query.lean();
    const hasMore = found.length > limit;
    const pageRows = found.slice(0, limit);
    // Keep the database ordering intact for cursor selection. Reversing the
    // page in place made the next `before` cursor point at the newest row,
    // which repeated the same page on subsequent requests.
    const ordered = req.query.after ? pageRows : [...pageRows].reverse();
    const data = ordered.map((message) => serializeMessage(message, conversation, req.user._id));
    // Before pages are fetched newest-to-oldest, so the last raw row is the
    // oldest one. After pages are fetched oldest-to-newest, where the last
    // row is the newest one. Both are the correct boundary for the next page.
    const cursorRow = pageRows.at(-1);
    const newestRow = req.query.after ? pageRows.at(-1) : pageRows.at(0);
    return res.json({
      success: true,
      data,
      pagination: {
        hasMore,
        nextCursor: hasMore && cursorRow ? encodeCursor(cursorRow) : null,
        latestCursor: newestRow ? encodeCursor(newestRow) : null,
      },
    });
  } catch (error) {
    console.error("Could not fetch conversation messages:", error);
    return res.status(500).json({ success: false, message: "Could not load messages." });
  }
};

export const getMediaLibrary = async (req, res) => {
  try {
    const { type = "all", direction = "all", from, to } = req.query;
    const filter = {
      conversation: { $in: await Conversation.find({ "participants.user": req.user._id }).distinct("_id") },
      image: { $ne: null },
      isDeleted: false,
    };
    if (type === "images") filter.isDrawing = false;
    if (type === "drawings") filter.isDrawing = true;
    if (direction === "sent") filter.sender = req.user._id;
    if (direction === "received") filter.sender = { $ne: req.user._id };
    if (from || to) {
      filter.createdAt = {};
      if (from && Number.isFinite(Date.parse(from))) filter.createdAt.$gte = new Date(from);
      if (to && Number.isFinite(Date.parse(to))) filter.createdAt.$lte = new Date(`${to}T23:59:59.999`);
      if (!Object.keys(filter.createdAt).length) delete filter.createdAt;
    }
    const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(500)
      .populate("sender", "username profilePhoto")
      .populate({ path: "conversation", select: "title isGroup participants", populate: { path: "participants.user", select: "username" } }).lean();
    return res.json({ success: true, data: messages });
  } catch (error) {
    console.error("Could not load media library:", error);
    return res.status(500).json({ success: false, message: "Could not load media library." });
  }
};

export const markConversationRead = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
  const conversation = await conversationForUser(req.params.conversationId, req.user._id);
  if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
  const now = new Date();
  await Message.updateMany(
    { conversation: conversation._id, sender: { $ne: req.user._id }, "readBy.user": { $ne: req.user._id }, isDeleted: false },
    { $push: { readBy: { user: req.user._id, readAt: now } } },
  );
  emitConversation(req, conversation._id, "messages:read", { conversationId: String(conversation._id), userId: String(req.user._id), readAt: now });
  for (const participant of conversation.participants) {
    req.app.get("io")?.to(userRoom(asId(participant.user))).emit("conversation:activity", { conversationId: String(conversation._id), messageId: null });
  }
  return res.json({ success: true, readAt: now });
};

export const editMsg = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ success: false, message: "Invalid message." });
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 10000) return res.status(400).json({ success: false, message: "Message must contain 1–10,000 characters." });
  const message = await Message.findById(req.params.messageId);
  if (!message || message.isDeleted) return res.status(404).json({ success: false, message: "Message not found." });
  const conversation = await conversationForUser(message.conversation, req.user._id);
  if (!conversation) return res.status(404).json({ success: false, message: "Message not found." });
  if (String(message.sender) !== String(req.user._id)) return res.status(403).json({ success: false, message: "You can only edit your own messages." });
  message.edits.push(message.text || "");
  message.text = text;
  message.isEdited = true;
  await message.save();
  const data = serializeMessage(message, conversation, req.user._id);
  emitConversation(req, conversation._id, "message:updated", { conversationId: String(conversation._id), message: data });
  emitConversationActivity(req, conversation, message);
  return res.json({ success: true, message: "Message edited.", data });
};

export const deleteMsg = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ success: false, message: "Invalid message." });
  const message = await Message.findById(req.params.messageId);
  if (!message) return res.status(404).json({ success: false, message: "Message not found." });
  const conversation = await conversationForUser(message.conversation, req.user._id);
  if (!conversation) return res.status(404).json({ success: false, message: "Message not found." });
  if (String(message.sender) !== String(req.user._id)) return res.status(403).json({ success: false, message: "You can only delete your own messages." });
  message.isDeleted = true;
  const imageFileId = message.imageFileId;
  message.text = undefined;
  message.image = null;
  message.imageFileId = null;
  message.reaction = undefined;
  message.reactions = [];
  message.edits = [];
  await message.save();
  if (imageFileId) deleteUploadedImage(imageFileId).catch((error) => console.error("Could not remove deleted image:", error.message));
  const data = serializeMessage(message, conversation, req.user._id);
  emitConversation(req, conversation._id, "message:deleted", { conversationId: String(conversation._id), message: data });
  emitConversationActivity(req, conversation, message);
  return res.json({ success: true, message: "Message deleted.", data });
};

export const reactOnMsg = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ success: false, message: "Invalid message." });
  const message = await Message.findById(req.params.messageId);
  if (!message || message.isDeleted) return res.status(404).json({ success: false, message: "Message not found." });
  const conversation = await conversationForUser(message.conversation, req.user._id);
  if (!conversation) return res.status(404).json({ success: false, message: "Message not found." });
  const emoji = req.body.emoji;
  if (emoji !== null && emoji !== undefined && (typeof emoji !== "string" || emoji.length > 16)) {
    return res.status(400).json({ success: false, message: "Reaction is invalid." });
  }
  const existing = message.reactions.find((item) => String(item.user) === String(req.user._id));
  if (existing) {
    if (!emoji || existing.emoji === emoji) message.reactions = message.reactions.filter((item) => String(item.user) !== String(req.user._id));
    else existing.emoji = emoji;
  } else if (emoji) {
    message.reactions.push({ user: req.user._id, emoji });
  }
  message.reaction = message.reactions.at(-1)?.emoji;
  await message.save();
  const data = serializeMessage(message, conversation, req.user._id);
  emitConversation(req, conversation._id, "message:updated", { conversationId: String(conversation._id), message: data });
  emitConversationActivity(req, conversation, message);
  return res.json({ success: true, message: "Reaction updated.", data });
};

export const toggleHighlightMsg = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ success: false, message: "Invalid message." });
  const message = await Message.findById(req.params.messageId);
  if (!message || message.isDeleted) return res.status(404).json({ success: false, message: "Message not found." });
  const conversation = await conversationForUser(message.conversation, req.user._id);
  if (!conversation) return res.status(404).json({ success: false, message: "Message not found." });
  const alreadyHighlighted = message.highlightedBy.some((id) => String(id) === String(req.user._id));
  if (alreadyHighlighted) message.highlightedBy.pull(req.user._id);
  else message.highlightedBy.addToSet(req.user._id);
  message.isHighlighted = message.highlightedBy.length > 0;
  await message.save();
  const data = serializeMessage(message, conversation, req.user._id);
  emitConversation(req, conversation._id, "message:updated", { conversationId: String(conversation._id), message: data });
  emitConversationActivity(req, conversation, message);
  return res.json({ success: true, message: "Highlight updated.", data });
};

async function saveMedia(req, res, isDrawing = false) {
  try {
    const { conversationId, text, repliedOf } = req.body;
    if (!req.file?.buffer) return res.status(400).json({ success: false, message: "Choose an image first." });
    if (!mongoose.isValidObjectId(conversationId)) return res.status(400).json({ success: false, message: "Invalid conversation." });
    if (!isValidImageBuffer(req.file.buffer, req.file.mimetype)) return res.status(415).json({ success: false, message: "The uploaded file is not a supported image." });
    const conversation = await conversationForUser(conversationId, req.user._id);
    if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
    let replyTarget = null;
    if (repliedOf) {
      replyTarget = await Message.findOne({ _id: repliedOf, conversation: conversation._id, isDeleted: false });
      if (!replyTarget) return res.status(400).json({ success: false, message: "Reply target is not in this conversation." });
    }
    const uploaded = await uploadImage(req.file.buffer, isDrawing ? "drawings" : "messages", req.file.originalname);
    const peer = !conversation.isGroup ? conversation.participants.find((item) => String(item.user) !== String(req.user._id))?.user : undefined;
    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      receiver: peer,
      text: typeof text === "string" ? text.trim().slice(0, 2000) : undefined,
      image: uploaded.url,
      imageFileId: uploaded.fileId,
      isDrawing,
      repliedOf: replyTarget?._id || null,
      readBy: [{ user: req.user._id, readAt: new Date() }],
      deliveredTo: [req.user._id],
    });
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();
    const deliveredTo = await markActiveRecipientsDelivered(req, conversation, message);
    const data = serializeMessage(message, conversation, req.user._id);
    emitConversation(req, conversation._id, "message:new", { conversationId: String(conversation._id), message: data });
    emitConversationActivity(req, conversation, message);
    if (deliveredTo.length) emitConversation(req, conversation._id, "messages:delivered", { conversationId: String(conversation._id), userIds: deliveredTo, messageIds: [String(message._id)] });
    void notifyMembersOutsideConversation(req.app.get("io"), conversation, req.user, message).catch((error) => console.error("Message notification failed:", error.message));
    return res.status(201).json({ success: true, message: "Image sent.", data });
  } catch (error) {
    console.error("Media send failed:", error);
    return res.status(500).json({ success: false, message: "Could not upload the image." });
  }
}

export const sendImage = (req, res) => saveMedia(req, res, false);
export const sendDrawing = (req, res) => saveMedia(req, res, true);
