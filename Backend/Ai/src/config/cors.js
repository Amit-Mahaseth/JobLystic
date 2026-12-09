const DEFAULT_PRODUCTION_ORIGIN = "https://joblystic.onrender.com";
const DEFAULT_LOCAL_ORIGIN = "http://localhost:5173";
const DEFAULT_LOCAL_IP_ORIGIN = "http://127.0.0.1:5173";

export function normalizeOrigin(origin) {
  return String(origin || "").replace(/\/+$/, "");
}

export function getAllowedOrigins() {
  const origins = new Set([
    normalizeOrigin(process.env.FRONTEND_URL),
  ]);

  if (process.env.NODE_ENV === "production") {
    origins.add(DEFAULT_PRODUCTION_ORIGIN);
  } else {
    origins.add(DEFAULT_LOCAL_ORIGIN);
    origins.add(DEFAULT_LOCAL_IP_ORIGIN);
  }

  origins.delete("");
  return [...origins];
}

export function isOriginAllowed(origin) {
  if (!origin) return true;
  return getAllowedOrigins().includes(normalizeOrigin(origin));
}
