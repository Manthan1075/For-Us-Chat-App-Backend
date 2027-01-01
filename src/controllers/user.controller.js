import { User } from "../models/user.model.js";
import { Message } from "../models/message.model.js";
import { Session } from "../models/session.model.js";
import Token from "../models/notification.model.js";
import { uploadImage } from "../utils/imagekit.js";
import { hashPassword, issueSession, verifyPassword } from "../utils/auth.js";
import { isValidImageBuffer } from "../utils/imageValidation.js";

const publicUser = (user) => {
  if (!user) return null;
  const value = user.toObject ? user.toObject() : { ...user };
  delete value.password;
  delete value.notification;
  delete value.notificationSubscription;
  return value;
};

const usernamePattern = /^[\p{L}\p{N}_.-]{6,32}$/u;

export const createUser = async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    if (!usernamePattern.test(username) || password.length < 6 || password.length > 128) {
      return res.status(400).json({ success: false, message: "Use a 6–32 character username and a password of at least 6 characters." });
    }
    const existingUser = await User.findOne({ username });
    if (existingUser) return res.status(409).json({ success: false, message: "Username already exists." });
    const user = await User.create({ username, password: await hashPassword(password) });
    return res.status(201).json({ success: true, message: "User created successfully.", user: publicUser(user) });
  } catch (error) {
    console.error("Error creating user:", error);
    return res.status(500).json({ success: false, message: "Could not create the user." });
  }
};

export const loginUser = async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    if (!username || !password) return res.status(400).json({ success: false, message: "Username and password are required." });
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ success: false, message: "Invalid username or password." });

    const verification = await verifyPassword(password, user.password);
    if (!verification.valid) return res.status(401).json({ success: false, message: "Invalid username or password." });
    if (verification.needsUpgrade) {
      user.password = await hashPassword(password);
      await user.save();
    }

    const token = await issueSession(user._id);
    return res.status(200).json({ success: true, message: "Logged in successfully.", token, user: publicUser(user) });
  } catch (error) {
    console.error("Login failed:", error);
    return res.status(500).json({ success: false, message: "Could not log in." });
  }
};

export const getCurrentUser = (req, res) => res.json({ success: true, user: publicUser(req.user) });

export const logoutUser = async (req, res) => {
  await Session.deleteOne({ _id: req.session._id });
  return res.json({ success: true });
};

export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    return res.json({ success: true, user: publicUser(user) });
  } catch {
    return res.status(400).json({ success: false, message: "Invalid user ID." });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const userId = req.params.userId;
    if (String(req.user._id) !== userId && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "You can only update your own profile." });
    }
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });

    if (Object.hasOwn(req.body, "username")) {
      const username = String(req.body.username || "").trim();
      if (!usernamePattern.test(username)) return res.status(400).json({ success: false, message: "Username must be 6–32 characters." });
      const existing = await User.findOne({ username, _id: { $ne: user._id } });
      if (existing) return res.status(409).json({ success: false, message: "Username already exists." });
      user.username = username;
    }
    if (Object.hasOwn(req.body, "bio")) user.bio = String(req.body.bio).slice(0, 500);
    if (req.file?.buffer) {
      if (!isValidImageBuffer(req.file.buffer, req.file.mimetype)) return res.status(415).json({ success: false, message: "The uploaded file is not a supported image." });
      const image = await uploadImage(req.file.buffer, "profile_photos");
      user.profilePhoto = image.url;
    }
    await user.save();
    return res.json({ success: true, message: "Profile updated.", user: publicUser(user) });
  } catch (error) {
    console.error("Profile update failed:", error);
    return res.status(500).json({ success: false, message: "Could not update profile." });
  }
};

export const updateNotificationPreference = async (req, res) => {
  if (typeof req.body.enabled !== "boolean") {
    return res.status(400).json({ success: false, message: "enabled must be true or false." });
  }
  req.user.notificationEnabled = req.body.enabled;
  await req.user.save();
  if (!req.body.enabled) await Token.deleteMany({ userId: req.user._id });
  return res.json({ success: true, notificationEnabled: req.user.notificationEnabled });
};

export const updateLastSeen = async (req, res) => {
  req.user.lastSeen = new Date();
  await req.user.save();
  return res.json({ success: true, lastSeen: req.user.lastSeen });
};

export const deleteUser = async (req, res) => {
  const targetId = req.params.userId;
  if (String(req.user._id) !== targetId && req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "You can only delete your own account." });
  }
  await Promise.all([
    User.findByIdAndDelete(targetId),
    Session.deleteMany({ user: targetId }),
    Token.deleteMany({ userId: targetId }),
  ]);
  return res.json({ success: true, message: "Account deleted." });
};

export const changePassword = async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (typeof oldPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 6 || newPassword.length > 128) {
    return res.status(400).json({ success: false, message: "New password must contain at least 6 characters." });
  }
  const verification = await verifyPassword(oldPassword, req.user.password);
  if (!verification.valid) return res.status(401).json({ success: false, message: "Current password is incorrect." });
  req.user.password = await hashPassword(newPassword);
  await req.user.save();
  await Session.deleteMany({ user: req.user._id, _id: { $ne: req.session._id } });
  return res.json({ success: true, message: "Password changed successfully." });
};

export const getAllUsers = async (req, res) => {
  const userFilter = { _id: { $ne: req.user._id } };
  // Keep the reserved test account available to admins, but out of every
  // user picker and directory served to regular users.
  if (req.user.role !== "admin") userFilter.username = { $not: /^test$/i };
  const users = await User.find(userFilter)
    .select("username profilePhoto bio lastSeen role")
    .sort({ username: 1 })
    .lean();
  const unreadCounts = await Message.aggregate([
    { $match: { receiver: req.user._id, isDeleted: false } },
    { $addFields: {
      unreadForUser: {
        $cond: [
          { $eq: [{ $type: "$conversation" }, "missing"] },
          { $eq: ["$isSeen", false] },
          { $not: [{ $in: [req.user._id, { $ifNull: ["$readBy.user", []] }] }] },
        ],
      },
    } },
    { $match: { unreadForUser: true } },
    { $group: { _id: "$sender", count: { $sum: 1 } } },
  ]);
  const unreadBySender = new Map(unreadCounts.map((row) => [String(row._id), row.count]));
  return res.json({
    success: true,
    users: users.map((user) => ({ ...user, unreadCount: unreadBySender.get(String(user._id)) || 0 })),
  });
};
