import mongoose from "mongoose";
import { getClickBreakdowns, getTopUserUrls, listUserUrlsPaginated } from "../dao/short_url.js";
import { getOwnedUrlOrThrow, serializeUrlDoc } from "./short_url.service.js";

const buildDateSeries = (days, rawCounts) => {
  const map = new Map(rawCounts.map((item) => [item.date, item.clicks]));
  const series = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    series.push({ date: key, clicks: map.get(key) || 0 });
  }
  return series;
};

const clampDays = (rawDays, fallback = 30) => {
  const parsed = Number.parseInt(rawDays, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(90, parsed);
};

export const getUrlAnalyticsService = async (urlId, userId, rawDays) => {
  const urlDoc = await getOwnedUrlOrThrow(urlId, userId);
  const days = clampDays(rawDays, 30);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const breakdowns = await getClickBreakdowns({
    shortUrlId: new mongoose.Types.ObjectId(String(urlDoc._id)),
    clickedAt: { $gte: since },
  });

  return {
    url: serializeUrlDoc(urlDoc),
    periodDays: days,
    clicksByDay: buildDateSeries(days, breakdowns.clicksByDay),
    referrers: breakdowns.referrers,
    devices: breakdowns.devices,
    browsers: breakdowns.browsers,
    operatingSystems: breakdowns.operatingSystems,
    privacyNote:
      "Analytics record aggregate click events without storing IP addresses or tracking cookies; counts represent total clicks rather than unique visitors.",
  };
};

export const getUserAnalyticsOverviewService = async (userId, rawDays) => {
  const days = clampDays(rawDays, 14);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [listData, topUrls, breakdowns] = await Promise.all([
    listUserUrlsPaginated(userId, { page: 1, limit: 1 }),
    getTopUserUrls(userId, 5),
    getClickBreakdowns({
      userId: new mongoose.Types.ObjectId(String(userId)),
      clickedAt: { $gte: since },
    }),
  ]);

  return {
    periodDays: days,
    summary: listData.summary,
    topUrls: topUrls.map(serializeUrlDoc),
    clicksByDay: buildDateSeries(days, breakdowns.clicksByDay),
    referrers: breakdowns.referrers,
    devices: breakdowns.devices,
    browsers: breakdowns.browsers,
    privacyNote:
      "Analytics aggregate click events without storing IP addresses or tracking cookies; counts reflect total clicks rather than unique visitors.",
  };
};
