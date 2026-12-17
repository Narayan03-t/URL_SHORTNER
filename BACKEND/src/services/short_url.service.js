import mongoose from "mongoose";
import {
  deleteShortUrlById,
  findShortUrlByCode,
  findShortUrlById,
  listUserUrlsPaginated,
  recordClickHit,
  saveShortUrl,
  updateShortUrlById,
} from "../dao/short_url.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errorHandler.js";
import { formatShortUrlOutput, generateNanoId } from "../utils/helper.js";
import { metrics } from "../utils/metrics.js";
import {
  extractReferrerDomain,
  parseUserAgent,
  RESERVED_ALIASES,
  validateCustomAlias,
  validateExpiresAt,
  validateTargetUrl,
  validateTitle,
} from "../utils/validators.js";

const MAX_CODE_GENERATION_ATTEMPTS = 5;

export const serializeUrlDoc = (doc) => {
  const now = Date.now();
  const isExpired = Boolean(doc.expiresAt && new Date(doc.expiresAt).getTime() <= now);
  return {
    id: doc._id,
    _id: doc._id,
    full_url: doc.full_url,
    short_url: doc.short_url,
    shortUrl: formatShortUrlOutput(doc.short_url),
    isCustomAlias: Boolean(doc.isCustomAlias),
    title: doc.title || "",
    clicks: doc.clicks || 0,
    lastAccessedAt: doc.lastAccessedAt || null,
    expiresAt: doc.expiresAt || null,
    isActive: doc.isActive !== false,
    isExpired,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

const generateUniqueShortCode = () => {
  for (let i = 0; i < 5; i += 1) {
    const candidate = generateNanoId(7);
    if (candidate && !RESERVED_ALIASES.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return generateNanoId(8);
};

export const createShortUrlRecord = async ({
  url,
  userId = null,
  customAlias = null,
  expiresAt = null,
  title = "",
  codeGenerator = generateUniqueShortCode,
}) => {
  const validatedUrl = validateTargetUrl(url);
  const validatedExpiresAt = validateExpiresAt(expiresAt);
  const validatedTitle = validateTitle(title);

  const hasCustomAlias = typeof customAlias === "string" && customAlias.trim().length > 0;

  if (hasCustomAlias) {
    if (!userId) {
      throw new UnauthorizedError(
        "Please sign in to create a custom alias",
        "AUTH_REQUIRED_FOR_ALIAS"
      );
    }

    const aliasCheck = validateCustomAlias(customAlias);
    if (!aliasCheck.valid) {
      throw new BadRequestError(aliasCheck.reason, "INVALID_ALIAS");
    }

    const created = await saveShortUrl({
      fullUrl: validatedUrl,
      shortCode: aliasCheck.alias,
      userId,
      isCustomAlias: true,
      title: validatedTitle,
      expiresAt: validatedExpiresAt,
    });
    metrics.recordUrlCreated();
    return serializeUrlDoc(created);
  }

  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
    const shortCode = codeGenerator(attempt);
    try {
      const created = await saveShortUrl({
        fullUrl: validatedUrl,
        shortCode,
        userId,
        isCustomAlias: false,
        title: validatedTitle,
        expiresAt: validatedExpiresAt,
      });
      metrics.recordUrlCreated();
      return serializeUrlDoc(created);
    } catch (err) {
      if (err instanceof ConflictError && attempt < MAX_CODE_GENERATION_ATTEMPTS - 1) {
        continue;
      }
      throw err;
    }
  }

  throw new ConflictError("Could not allocate a unique short code, please retry", "COLLISION_RETRY_EXHAUSTED");
};

export const checkAliasAvailability = async (rawAlias) => {
  const check = validateCustomAlias(rawAlias);
  if (!check.valid) {
    return {
      alias: typeof rawAlias === "string" ? rawAlias.trim().toLowerCase() : "",
      available: false,
      reason: check.reason,
    };
  }

  const existing = await findShortUrlByCode(check.alias);
  if (existing) {
    return {
      alias: check.alias,
      available: false,
      reason: "This alias is already taken",
    };
  }

  return {
    alias: check.alias,
    available: true,
    reason: null,
  };
};

export const resolveRedirectUrl = async (shortCode, { referrerHeader, userAgent, isHead = false } = {}) => {
  if (!shortCode || typeof shortCode !== "string" || shortCode.length > 64) {
    throw new NotFoundError("Short URL not found", "SHORT_URL_NOT_FOUND");
  }

  const urlDoc = await findShortUrlByCode(shortCode.trim());
  if (!urlDoc) {
    throw new NotFoundError("Short URL not found", "SHORT_URL_NOT_FOUND");
  }

  if (urlDoc.isActive === false) {
    throw new GoneError("This short link has been disabled", "SHORT_URL_DISABLED");
  }

  if (urlDoc.expiresAt && new Date(urlDoc.expiresAt).getTime() <= Date.now()) {
    throw new GoneError("This short link has expired", "SHORT_URL_EXPIRED");
  }

  // Defense-in-depth scheme check before issuing redirect
  const parsed = new URL(urlDoc.full_url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new GoneError("Destination URL has an unsupported scheme", "UNSAFE_DESTINATION");
  }

  if (!isHead) {
    const referrerDomain = extractReferrerDomain(referrerHeader);
    const { deviceType, browser, os } = parseUserAgent(userAgent);

    await recordClickHit({
      urlDoc,
      referrerDomain,
      deviceType,
      browser,
      os,
      recordEvent: true,
    });
    metrics.recordRedirect();
  }
  return urlDoc.full_url;
};

export const getOwnedUrlOrThrow = async (id, userId) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new BadRequestError("Invalid URL identifier", "INVALID_ID");
  }
  const urlDoc = await findShortUrlById(id);
  if (!urlDoc) {
    throw new NotFoundError("Short URL not found", "SHORT_URL_NOT_FOUND");
  }
  if (!urlDoc.user || String(urlDoc.user) !== String(userId)) {
    throw new ForbiddenError("You do not have permission to access this URL", "FORBIDDEN");
  }
  return urlDoc;
};

export const getUserUrlsService = async (userId, queryParams = {}) => {
  const page = Math.max(1, Number.parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(queryParams.limit, 10) || 10));
  const search = typeof queryParams.search === "string" ? queryParams.search : "";
  const status = ["all", "active", "expired", "disabled"].includes(queryParams.status)
    ? queryParams.status
    : "all";
  const sort = ["newest", "oldest", "clicks_desc", "clicks_asc"].includes(queryParams.sort)
    ? queryParams.sort
    : "newest";

  const result = await listUserUrlsPaginated(userId, { search, status, sort, page, limit });
  return {
    urls: result.urls.map(serializeUrlDoc),
    pagination: result.pagination,
    summary: result.summary,
  };
};

export const updateUserUrlService = async (id, userId, payload = {}) => {
  await getOwnedUrlOrThrow(id, userId);

  const updates = {};

  if (payload.url !== undefined || payload.full_url !== undefined) {
    updates.full_url = validateTargetUrl(payload.url ?? payload.full_url);
  }

  const nextAliasRaw = payload.customAlias ?? payload.slug;
  if (nextAliasRaw !== undefined) {
    const aliasCheck = validateCustomAlias(nextAliasRaw);
    if (!aliasCheck.valid) {
      throw new BadRequestError(aliasCheck.reason, "INVALID_ALIAS");
    }
    updates.short_url = aliasCheck.alias;
    updates.isCustomAlias = true;
  }

  if (payload.title !== undefined) {
    updates.title = validateTitle(payload.title);
  }

  if (payload.expiresAt !== undefined) {
    updates.expiresAt = validateExpiresAt(payload.expiresAt);
  }

  if (payload.isActive !== undefined) {
    if (typeof payload.isActive !== "boolean") {
      throw new BadRequestError("isActive must be a boolean", "INVALID_STATUS");
    }
    updates.isActive = payload.isActive;
  }

  if (Object.keys(updates).length === 0) {
    throw new BadRequestError("No valid fields provided to update", "EMPTY_UPDATE");
  }

  const updated = await updateShortUrlById(id, updates);
  return serializeUrlDoc(updated);
};

export const deleteUserUrlService = async (id, userId) => {
  await getOwnedUrlOrThrow(id, userId);
  await deleteShortUrlById(id);
};
