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

    if (!response) {
      return res.status(400).json({ success: false });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

export const sendNotification = async (title="User Online", body="Someone Comes online") => {
  try {
    const user = await Token.findOne({ userId : process.env.ADMIN_ID });
    if (!user) {
      console.log("User not found");
      return;
    }

    const message = {
      token: user?.token,
      notification: { title, body},
    };
    
    const response = await admin.messaging().send(message);
    console.log("Send Notification response:", response);
    
  } catch (err) {
    console.log("FCM error:", err.message);
  }
};