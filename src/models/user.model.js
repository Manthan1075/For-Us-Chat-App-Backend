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
   notification: {
      enabled: {
        type: Boolean,
        default: true     // normal notifications ON
      },
      secret: {
        type: Boolean,
        default: false    // hidden notifications OFF
      },
     pushSubscription: {
      endpoint: String,
      expirationTime: { type: Date, default: null },
      keys: {
        p256dh: String,
        auth: String
      }
    }

    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
