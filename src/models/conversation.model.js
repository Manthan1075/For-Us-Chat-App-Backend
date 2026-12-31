import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, enum: ["owner", "member"], default: "member" },
  joinedAt: { type: Date, default: Date.now },
}, { _id: false });

const conversationSchema = new mongoose.Schema({
  title: { type: String, trim: true, maxlength: 80, default: "" },
  isGroup: { type: Boolean, default: false, index: true },
  directKey: { type: String, unique: true, sparse: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  participants: { type: [participantSchema], validate: (v) => v.length >= 2 },
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  lastMessageAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

conversationSchema.index({ "participants.user": 1, lastMessageAt: -1 });

export const Conversation = mongoose.model("Conversation", conversationSchema);
