import crypto from "crypto";

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeBaseUrl = (url, fallback) => {
  const raw = (url || fallback || "").trim();
  return raw.replace(/\/+$/, "");
};

const parseCorsOrigins = (raw) => {
  const value = (raw || "http://localhost:5173").trim();
  return value
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
};

// In development/test, generate an ephemeral fallback secret only if JWT_SECRET is unset
// so accidental startups fail fast in production while tests stay isolated.
let devFallbackSecret = null;
export const getJwtSecret = () => {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set to at least 16 characters in production");
  }
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0) {
    return process.env.JWT_SECRET.trim();
  }
  if (!devFallbackSecret) {
    devFallbackSecret = crypto.randomBytes(32).toString("hex");
  }
  return devFallbackSecret;
};

export const getConfig = () => {
  const nodeEnv = process.env.NODE_ENV || "development";
  const port = parsePositiveInt(process.env.PORT, 5000);
  const defaultAppUrl = `http://localhost:${port}`;

  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    isTest: nodeEnv === "test",
    port,
    mongoUri: process.env.MONGO_URI || "",
    appUrl: normalizeBaseUrl(process.env.APP_URL, defaultAppUrl),
    corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS || process.env.FRONTEND_URL),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1h",
    trustProxy: process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1",
    allowPrivateNetworkUrls: process.env.ALLOW_PRIVATE_NETWORK_URLS === "true",
    rateLimits: {
      windowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
      generalMax: parsePositiveInt(process.env.RATE_LIMIT_GENERAL_MAX, 300),
      createMax: parsePositiveInt(process.env.RATE_LIMIT_CREATE_MAX, 60),
      authMax: parsePositiveInt(process.env.RATE_LIMIT_AUTH_MAX, 20),
      redirectWindowMs: parsePositiveInt(process.env.RATE_LIMIT_REDIRECT_WINDOW_MS, 60 * 1000),
      redirectMax: parsePositiveInt(process.env.RATE_LIMIT_REDIRECT_MAX, 600),
    },
  };
};

export const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction && process.env.COOKIE_SECURE !== "false",
    sameSite: process.env.COOKIE_SAME_SITE || "lax",
    path: "/",
    maxAge: parsePositiveInt(process.env.COOKIE_MAX_AGE_MS, 60 * 60 * 1000), // 1 hour
  };
};

export const getClearCookieOptions = () => {
  const { httpOnly, secure, sameSite, path } = getCookieOptions();
  return { httpOnly, secure, sameSite, path };
};
