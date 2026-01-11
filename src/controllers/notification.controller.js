import Token from "../models/notification.model.js";
import admin from "../config/firebase.js";

export const saveToken = async (req, res) => {
  try {
    const { userId, token } = req.body;

   const response = await Token.findOneAndUpdate(
      { userId },
      { token },
      { upsert: true, new: true }
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

export const sendNotification = async (userId, title="User Online", body="Someone Comes online") => {
  try {
    console.log("I AM HERE...",userId);
    const user = await Token.findOne({ userId });
    console.log("User:", user);
    
    if (!user) return;

    const message = {
      token: user.token,
      notification: { title, body},
    };
    
    const response = await admin.messaging().send(message);
    console.log("Send Notification response:", response);
    
  } catch (err) {
    console.log("FCM error:", err.message);
  }
};