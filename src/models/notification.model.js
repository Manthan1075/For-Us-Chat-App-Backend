import mongoose from "mongoose";

const tokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  token: { type: String, required: true, unique: true },
  updatedAt: { type: Date, default: Date.now },
});

export default mongoose.model("NotificationToken", tokenSchema);
