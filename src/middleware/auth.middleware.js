import { bearerToken, resolveSession } from "../utils/auth.js";

export const authMiddleware = async (req, res, next) => {
  try {
    const token = bearerToken(req);
    const resolved = await resolveSession(token);
    if (!resolved) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    req.user = resolved.user;
    req.session = resolved.session;
    req.authToken = token;
    return next();
  } catch (error) {
    console.error("Failed to authenticate request:", error);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ success: false, message: "Administrator access required." });
  }
  return next();
};
