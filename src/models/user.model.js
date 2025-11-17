import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    profilePhoto: {
      type: String,
    },
    lastSeen: {
      type: Date,
    },
    bio: {
      type: String,
    },
    isNotificationOn: {
      type: Boolean,
      default: true,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    devices: [
      {
        type: String,
      },
    ],
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
