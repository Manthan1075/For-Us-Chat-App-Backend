const deployedFrontendOrigin = "https://forus-inky.vercel.app";

const normalizeOrigin = (value) => {
  try { return new URL(value.trim()).origin; }
  catch { return null; }
};

export const allowedOrigins = [...new Set([
  deployedFrontendOrigin,
  ...String(process.env.CLIENT_URL || "http://localhost:5173").split(",").map(normalizeOrigin).filter(Boolean),
])];
