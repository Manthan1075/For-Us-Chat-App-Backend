import { User } from "../models/user.model.js";

export const adminAuth = async (req, res, next) => {
  try {
    const userId = req.body.addedBy;

    if (!userId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: No User ID Provided" });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Unauthorized: User Not Found" });
    }

    if (user.role === "user") {
      return res
        .status(403)
        .json({ success: false, message: "Access Denied: Admins Only" });
    }

    next();
  } catch (error) {
    console.error("Failed To Authenticate Admin ::", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
};
