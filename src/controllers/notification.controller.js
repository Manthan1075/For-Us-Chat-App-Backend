import Token from "../models/notification.model.js";
import admin from "../config/firebase.js";

export const saveToken = async (req, res) => {
  try {
    const { userId, token } = req.body;

    if (!userId || !token) {
      return res.status(400).json({ success: false, message: "Missing data" });
    }

    await Token.deleteMany({ token });

    const response = await Token.findOneAndUpdate(
      { userId },
      { token },
      { upsert: true, new: true }
    );

    if (!response) {
      return res.status(400).json({ success: false });
    }

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false });
  }
};

export const sendNotification = async (title = "User Online", body = "Someone Comes online") => {
  try {
    const user = await Token.findOne({ userId: process.env.ADMIN_ID });
    if (!user) {
      console.log("User not found");
      return;
    }

    const message = {
      token: user?.token,
      notification: { title, body },
    };

    const response = await admin.messaging().send(message);

    if (!response) {
      console.log("Failed to send notification");
      return;
    }

  } catch (err) {
    console.log("FCM error:", err.message);
    return;
  }
};