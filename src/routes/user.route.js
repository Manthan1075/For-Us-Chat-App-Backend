import express from "express";
import {
  changePassword,
  createUser,
  deleteUser,
  getAllUsers,
  getCurrentUser,
  getUserProfile,
  loginUser,
  logoutUser,
  updateNotificationPreference,
  updateUserProfile,
} from "../controllers/user.controller.js";
import { upload } from "../middleware/multer.middleware.js";
import { authMiddleware, requireAdmin } from "../middleware/auth.middleware.js";

const router = express.Router();
router.post("/login", loginUser);
router.use(authMiddleware);
router.get("/me", getCurrentUser);
router.post("/logout", logoutUser);
router.post("/register", requireAdmin, createUser);
router.get("/get-profile/:userId", getUserProfile);
router.get("/get-all-users", getAllUsers);
router.put("/update-profile/:userId", upload.single("profilePhoto"), updateUserProfile);
router.delete("/delete-user/:userId", deleteUser);
router.put("/change-password", changePassword);
router.put("/notification-preference", updateNotificationPreference);

export default router;
