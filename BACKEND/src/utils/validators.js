import net from "node:net";
import { BadRequestError } from "./errorHandler.js";
import { getConfig } from "../config/config.js";

export const MAX_URL_LENGTH = 2048;
export const MIN_ALIAS_LENGTH = 3;
export const MAX_ALIAS_LENGTH = 40;
export const ALIAS_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9_-]*[a-zA-Z0-9])?$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const RESERVED_ALIASES = new Set([
  "api",
  "auth",
  "login",
  "register",
  "logout",
  "dashboard",
  "health",
  "ready",
  "metrics",
  "admin",
  "static",
  "assets",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "urls",
  "user",
  "create",
  "docs",
  "swagger",
]);

const isPrivateIPv4 = (ip) => {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
};

const isPrivateIPv6 = (ip) => {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }
  if (normalized.startsWith("::ffff:")) {
    return isPrivateIPv4(normalized.slice(7));
  }
  return false;
};

const isDisallowedHostname = (hostname) => {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const stripped = lower.replace(/^\[|\]$/g, "");
  const ipVersion = net.isIP(stripped);
  if (ipVersion === 4) return isPrivateIPv4(stripped);
  if (ipVersion === 6) return isPrivateIPv6(stripped);
  return false;
};

export const validateTargetUrl = (rawUrl) => {
  if (typeof rawUrl !== "string") {
    throw new BadRequestError("URL must be a non-empty string", "INVALID_URL");
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new BadRequestError("URL is required", "INVALID_URL");
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    throw new BadRequestError(`URL cannot exceed ${MAX_URL_LENGTH} characters`, "INVALID_URL");
  }
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    throw new BadRequestError("URL contains invalid control characters", "INVALID_URL");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestError("Please enter a valid http:// or https:// URL", "INVALID_URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new BadRequestError("Only http:// and https:// URLs are supported", "UNSUPPORTED_SCHEME");
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestError("URLs with embedded credentials are not allowed", "INVALID_URL");
  }

  if (!parsed.hostname || !parsed.hostname.includes(".") && net.isIP(parsed.hostname.replace(/^\[|\]$/g, "")) === 0 && parsed.hostname !== "localhost") {
    throw new BadRequestError("URL must contain a valid domain name", "INVALID_URL");
  }

  const { appUrl, allowPrivateNetworkUrls } = getConfig();
  if (!allowPrivateNetworkUrls && isDisallowedHostname(parsed.hostname)) {
    throw new BadRequestError("Local or private network URLs are not allowed", "DISALLOWED_HOST");
  }

  try {
    const appOrigin = new URL(appUrl);
    if (parsed.host.toLowerCase() === appOrigin.host.toLowerCase()) {
      throw new BadRequestError("Cannot shorten a link pointing to this service", "SELF_REDIRECT");
    }
  } catch (err) {
    if (err instanceof BadRequestError) throw err;
  }

  return parsed.toString();
};

export const validateCustomAlias = (rawAlias) => {
  if (typeof rawAlias !== "string") {
    return { valid: false, reason: "Alias must be a string" };
  }
  const alias = rawAlias.trim();
  if (!alias) {
    return { valid: false, reason: "Alias cannot be empty" };
  }
  if (alias.length < MIN_ALIAS_LENGTH || alias.length > MAX_ALIAS_LENGTH) {
    return {
      valid: false,
      reason: `Alias must be between ${MIN_ALIAS_LENGTH} and ${MAX_ALIAS_LENGTH} characters`,
    };
  }
  if (!ALIAS_REGEX.test(alias) || alias.includes("--") || alias.includes("__")) {
    return {
      valid: false,
      reason: "Alias may only contain letters, numbers, single hyphens, or underscores, and must start and end with a letter or number",
    };
  }
  if (RESERVED_ALIASES.has(alias.toLowerCase())) {
    return { valid: false, reason: `"${alias}" is a reserved word and cannot be used` };
  }
  return { valid: true, alias: alias.toLowerCase() };
};

export const validateExpiresAt = (rawDate) => {
  if (rawDate === undefined || rawDate === null || rawDate === "") {
    return null;
  }
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestError("Invalid expiration date", "INVALID_EXPIRATION");
  }
  if (date.getTime() <= Date.now()) {
    throw new BadRequestError("Expiration date must be in the future", "INVALID_EXPIRATION");
  }
  return date;
};

export const validateTitle = (rawTitle) => {
  if (rawTitle === undefined || rawTitle === null) return "";
  if (typeof rawTitle !== "string") {
    throw new BadRequestError("Title must be a string", "INVALID_TITLE");
  }
  const trimmed = rawTitle.trim();
  if (trimmed.length > 120) {
    throw new BadRequestError("Title cannot exceed 120 characters", "INVALID_TITLE");
  }
  return trimmed;
};

export const validateRegisterInput = ({ name, email, password }) => {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new BadRequestError("Name must be between 2 and 80 characters", "INVALID_NAME");
  }
  if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 254) {
    throw new BadRequestError("Please enter a valid email address", "INVALID_EMAIL");
  }
  if (rawPassword.length < 6 || rawPassword.length > 128) {
    throw new BadRequestError("Password must be between 6 and 128 characters", "INVALID_PASSWORD");
  }

  return { name: cleanName, email: cleanEmail, password: rawPassword };
};

export const validateLoginInput = ({ email, password }) => {
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  if (!EMAIL_REGEX.test(cleanEmail) || !rawPassword) {
    throw new BadRequestError("Valid email and password are required", "INVALID_CREDENTIALS");
  }

  return { email: cleanEmail, password: rawPassword };
};

export const extractReferrerDomain = (refererHeader) => {
  if (!refererHeader || typeof refererHeader !== "string") return "Direct";
  try {
    const parsed = new URL(refererHeader);
    return parsed.hostname.toLowerCase() || "Direct";
  } catch {
    return "Direct";
  }
};

export const parseUserAgent = (uaHeader = "") => {
  const ua = typeof uaHeader === "string" ? uaHeader : "";
  const lower = ua.toLowerCase();

  let deviceType = "desktop";
  if (!ua) {
    deviceType = "unknown";
  } else if (/bot|crawler|spider|slurp|curl|wget|python-requests|postman|insomnia/i.test(lower)) {
    deviceType = "bot";
  } else if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(lower)) {
    deviceType = "tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i.test(lower)) {
    deviceType = "mobile";
  }

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = "Safari";
  else if (deviceType === "bot") browser = "Bot/CLI";

  let os = "Other";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { deviceType, browser, os };
};
