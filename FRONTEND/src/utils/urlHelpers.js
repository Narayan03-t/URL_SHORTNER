const RESERVED_ALIASES = new Set([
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

const ALIAS_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9_-]*[a-zA-Z0-9])?$/;

const pad2 = (n) => String(n).padStart(2, "0");

export const validateUrlInput = (rawUrl) => {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) {
    return { valid: false, message: "Please enter a URL to shorten." };
  }
  if (trimmed.length > 2048) {
    return { valid: false, message: "URL cannot exceed 2048 characters." };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, message: "Only http:// and https:// URLs are supported." };
    }
    if (!parsed.hostname || (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")) {
      return { valid: false, message: "Please enter a valid domain name." };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, message: "Please enter a valid URL starting with http:// or https://" };
  }
};

export const validateAliasInput = (rawAlias) => {
  const alias = typeof rawAlias === "string" ? rawAlias.trim() : "";
  if (!alias) {
    return { valid: true, alias: "" };
  }
  if (alias.length < 3 || alias.length > 40) {
    return { valid: false, message: "Alias must be between 3 and 40 characters." };
  }
  if (!ALIAS_REGEX.test(alias) || alias.includes("--") || alias.includes("__")) {
    return {
      valid: false,
      message: "Use letters, numbers, single hyphens, or underscores (no leading/trailing symbols).",
    };
  }
  if (RESERVED_ALIASES.has(alias.toLowerCase())) {
    return { valid: false, message: `"${alias}" is a reserved path and cannot be used.` };
  }
  return { valid: true, alias: alias.toLowerCase() };
};

export const copyTextToClipboard = async (text) => {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  }
  return false;
};

export const isExpiringSoon = (expiresAt, withinDays = 7) => {
  if (!expiresAt) return false;
  const ts = new Date(expiresAt).getTime();
  if (Number.isNaN(ts)) return false;
  const now = Date.now();
  return ts > now && ts <= now + withinDays * 24 * 60 * 60 * 1000;
};

export const getUrlStatus = (url) => {
  if (!url?.isActive) {
    return { label: "Disabled", tone: "slate" };
  }
  if (url.isExpired || (url.expiresAt && new Date(url.expiresAt).getTime() <= Date.now())) {
    return { label: "Expired", tone: "rose" };
  }
  if (isExpiringSoon(url.expiresAt, 7)) {
    return { label: "Expiring soon", tone: "amber" };
  }
  return { label: "Active", tone: "emerald" };
};

export const formatRelativeExpiry = (isoDate) => {
  if (!isoDate) return "";
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "";
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (totalHours < 24) {
    return `in ${totalHours}h`;
  }
  const days = Math.ceil(totalHours / 24);
  return `in ${days}d`;
};

export const formatShortDate = (isoDate) => {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatDateTimeLocal = (isoDate) => {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export const formatFullDateTimeWithTz = (isoDate) => {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

/**
 * Converts an ISO timestamp (or Date) into a local "YYYY-MM-DDTHH:mm" string
 * suitable for <input type="datetime-local"> without shifting by UTC offset.
 */
export const toLocalDateTimeInputValue = (value) => {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
};

export const computeExpirationIso = (preset, customDateTime) => {
  if (!preset || preset === "never") return null;
  if (preset === "custom") {
    if (!customDateTime) return null;
    const d = new Date(customDateTime);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const hoursMap = {
    "24h": 24,
    "7d": 24 * 7,
    "30d": 24 * 30,
  };
  const hours = hoursMap[preset];
  if (!hours) return null;
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
};
