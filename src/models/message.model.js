import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      index: true,
    },
    text: {
      type: String,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    reaction: {
      type: String,
    },
    reactions: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      emoji: { type: String, required: true, maxlength: 16 },
      reactedAt: { type: Date, default: Date.now },
    }],
    highlightedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    readBy: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      readAt: { type: Date, default: Date.now },
    }],
    isHighlighted: {
      type: Boolean,
      default: false,
    },
    isDelivered: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    isDrawing : {
      type: Boolean,
      default: false,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    edits: [
      {
        type: String,
      },
    ],
    repliedOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
    imageFileId: { type: String, default: null },
    isSeen: {
      type: Boolean,
      default: false,
    }
  },
  { timestamps: true }
);

messageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
messageSchema.index({ conversation: 1, createdAt: -1, _id: -1 });
messageSchema.index({ conversation: 1, sender: 1, createdAt: -1 });

export const Message = mongoose.model("Message", messageSchema);
