import { randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { Session } from "../models/session.model.js";
import { User } from "../models/user.model.js";

const scrypt = promisify(scryptCallback);
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password, storedPassword) {
  if (!storedPassword?.startsWith("scrypt$")) {
    return { valid: password === storedPassword, needsUpgrade: password === storedPassword };
  }

  const [, salt, expectedHex] = storedPassword.split("$");
  const expected = Buffer.from(expectedHex || "", "hex");
  if (!salt || expected.length !== 64) return { valid: false, needsUpgrade: false };

  const actual = await scrypt(password, salt, expected.length);
  return { valid: timingSafeEqual(expected, actual), needsUpgrade: false };
}

export async function issueSession(userId) {
  const token = randomBytes(32).toString("base64url");
  await Session.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function resolveSession(token) {
  if (!token || typeof token !== "string") return null;
  const session = await Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  const user = await User.findById(session.user);
  return user ? { user, session } : null;
}

export async function revokeSession(token) {
  if (!token) return;
  await Session.deleteOne({ tokenHash: hashToken(token) });
}

export function bearerToken(req) {
  const value = req.headers.authorization || "";
  return value.startsWith("Bearer ") ? value.slice(7) : null;
}
