import Token from "../models/notification.model.js";
import { User } from "../models/user.model.js";
import admin from "../config/firebase.js";

export const saveToken = async (req, res) => {
  if (!req.user.notificationEnabled) return res.status(403).json({ success: false, message: "Enable notifications in your preferences first." });
  const token = req.body.token;
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    return res.status(400).json({ success: false, message: "Invalid notification token." });
  }
  await Token.findOneAndUpdate(
    { token },
    { token, userId: req.user._id, updatedAt: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return res.json({ success: true });
};

export const removeToken = async (req, res) => {
  if (req.body.token) await Token.deleteOne({ userId: req.user._id, token: req.body.token });
  else await Token.deleteMany({ userId: req.user._id });
  return res.json({ success: true });
};

export const sendNotification = async (userId, title, body, data = {}) => {
  if (!admin) return;
  const user = await User.findById(userId).select("notificationEnabled").lean();
  if (!user?.notificationEnabled) return;
  const tokens = await Token.find({ userId }).select("token").lean();
  const clientOrigin = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
  let clickLink = clientOrigin;
  try { clickLink = new URL(data.url || "/", clientOrigin).href; } catch { /* use the configured client origin */ }
  await Promise.all(tokens.map(async ({ token }) => {
    try {
      await admin.messaging().send({
        token,
        notification: { title, body },
        data: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value)])),
        webpush: { fcmOptions: { link: clickLink } },
      });
    } catch (error) {
      if (["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(error.code)) {
        await Token.deleteOne({ token });
      } else {
        console.error("Push notification failed:", error.code || error.message);
      }
    }
  }));
};
