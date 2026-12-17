import {
  checkAliasAvailability,
  createShortUrlRecord,
  deleteUserUrlService,
  resolveRedirectUrl,
  updateUserUrlService,
} from "../services/short_url.service.js";
import { getUrlAnalyticsService } from "../services/analytics.service.js";
import wrapAsync from "../utils/tryCatchWrapper.js";

export const createShortUrl = wrapAsync(async (req, res) => {
  const { url, slug, customAlias, expiresAt, title } = req.body || {};
  const created = await createShortUrlRecord({
    url,
    userId: req.user?._id || null,
    customAlias: customAlias ?? slug ?? null,
    expiresAt: expiresAt ?? null,
    title: title ?? "",
  });

  res.status(201).json({
    shortUrl: created.shortUrl,
    data: created,
  });
});

export const checkAlias = wrapAsync(async (req, res) => {
  const result = await checkAliasAvailability(req.params.alias);
  res.status(200).json(result);
});

export const redirectFromShortUrl = wrapAsync(async (req, res) => {
  const targetUrl = await resolveRedirectUrl(req.params.id, {
    referrerHeader: req.get("referer"),
    userAgent: req.get("user-agent"),
    isHead: req.method === "HEAD",
  });

  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.redirect(302, targetUrl);
});

export const updateUrl = wrapAsync(async (req, res) => {
  const updated = await updateUserUrlService(req.params.id, req.user._id, req.body || {});
  res.status(200).json({
    message: "Short URL updated successfully",
    data: updated,
  });
});

export const deleteUrl = wrapAsync(async (req, res) => {
  await deleteUserUrlService(req.params.id, req.user._id);
  res.status(200).json({
    message: "Short URL deleted successfully",
  });
});

export const getUrlAnalytics = wrapAsync(async (req, res) => {
  const analytics = await getUrlAnalyticsService(req.params.id, req.user._id, req.query.days);
  res.status(200).json(analytics);
});
