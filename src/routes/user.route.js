import express from "express";
import {
  changePassword,
  createUser,
  deleteUser,
  getAllUsers,
  getUserProfile,
  loginUser,
  toggleNotification,
  updateLastSeen,
  updateUserProfile,
} from "../controllers/user.controller.js";
import { upload } from "../middleware/multer.middleware.js";
import { adminAuth } from "../middleware/adminAuth.middleware.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.route("/register").post(authMiddleware, createUser);
router.route("/login").post(loginUser);
router.route("/get-profile/:userId").get(authMiddleware, getUserProfile);
router.route("/get-all-users").get(authMiddleware, getAllUsers);
router
  .route("/update-profile/:userId")
  .put(upload.single("profilePhoto"), authMiddleware, updateUserProfile);
router.route("/delete-user/:userId").delete(authMiddleware, deleteUser);
router.route("/change-password/:userId").put(authMiddleware, changePassword);
router
  .route("/toggle-notification/:userId")
  .put(authMiddleware, toggleNotification);
router.route("/update-last-seen").put(authMiddleware, updateLastSeen);

export default router;
