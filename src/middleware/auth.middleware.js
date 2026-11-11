import { User } from "../models/user.model.js";

export const authMiddleware = async (req, res, next) => {
  try {
    const userId = req.params.userId || req.headers["userid"];

    console.log("Authenticating User ID ::AUTH Middleware", userId);

    if (!userId) {
      return res
        .status(401)
        .json({ message: "User Is Not Authorized! Id Not Found" });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "User Is Not Authorized" });
    }

    req.user = user;

    next();
  } catch (error) {
    console.log("Failed To Authenticate User ::", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
