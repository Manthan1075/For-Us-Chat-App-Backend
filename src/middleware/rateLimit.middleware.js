const buckets = new Map();

export const createRateLimit = ({ max, windowMs, message = "Too many requests. Try again shortly." }) => (req, res, next) => {
  const now = Date.now();
  const identity = String(req.user?._id || req.ip || req.socket.remoteAddress || "unknown");
  const key = `${identity}:${req.baseUrl}${req.path}`;
  const current = buckets.get(key) || { start: now, count: 0 };
  if (now - current.start >= windowMs) {
    current.start = now;
    current.count = 0;
  }
  if (current.count >= max) return res.status(429).json({ success: false, message });
  current.count += 1;
  buckets.set(key, current);
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) if (now - value.start >= windowMs) buckets.delete(bucketKey);
    while (buckets.size > 5000) buckets.delete(buckets.keys().next().value);
  }
  return next();
};
