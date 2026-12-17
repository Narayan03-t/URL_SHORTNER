import mongoose from "mongoose";
import UrlModel from "../models/short_url.model.js";
import ClickEvent from "../models/click_event.model.js";
import { ConflictError } from "../utils/errorHandler.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const saveShortUrl = async ({
  fullUrl,
  shortCode,
  userId = null,
  isCustomAlias = false,
  title = "",
  expiresAt = null,
}) => {
  try {
    const newUrl = new UrlModel({
      full_url: fullUrl,
      short_url: shortCode,
      isCustomAlias,
      title,
      expiresAt,
      user: userId || null,
    });
    return await newUrl.save();
  } catch (err) {
    if (err.code === 11000) {
      throw new ConflictError("This short URL or alias is already taken", "ALIAS_UNAVAILABLE");
    }
    throw err;
  }
};

export const findShortUrlByCode = async (shortCode) => {
  return await UrlModel.findOne({ short_url: shortCode }).lean();
};

export const findShortUrlById = async (id) => {
  return await UrlModel.findById(id);
};

export const recordClickHit = async ({
  urlDoc,
  referrerDomain = "Direct",
  deviceType = "unknown",
  browser = "Other",
  os = "Other",
  recordEvent = true,
}) => {
  const now = new Date();
  const tasks = [
    UrlModel.updateOne(
      { _id: urlDoc._id },
      { $inc: { clicks: 1 }, $set: { lastAccessedAt: now } }
    ),
  ];

  if (recordEvent) {
    tasks.push(
      ClickEvent.create({
        shortUrlId: urlDoc._id,
        shortCode: urlDoc.short_url,
        userId: urlDoc.user || null,
        clickedAt: now,
        referrerDomain,
        deviceType,
        browser,
        os,
      })
    );
  }

  await Promise.all(tasks);
};

export const updateShortUrlById = async (id, updates) => {
  try {
    return await UrlModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
  } catch (err) {
    if (err.code === 11000) {
      throw new ConflictError("This custom alias is already taken", "ALIAS_UNAVAILABLE");
    }
    throw err;
  }
};

export const deleteShortUrlById = async (id) => {
  const [deleted] = await Promise.all([
    UrlModel.findByIdAndDelete(id),
    ClickEvent.deleteMany({ shortUrlId: id }),
  ]);
  return deleted;
};

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  clicks_desc: { clicks: -1, createdAt: -1 },
  clicks_asc: { clicks: 1, createdAt: -1 },
};

export const listUserUrlsPaginated = async (
  userId,
  { search = "", status = "all", sort = "newest", page = 1, limit = 10 }
) => {
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const baseMatch = { user: new mongoose.Types.ObjectId(String(userId)) };
  const query = { ...baseMatch };

  const cleanSearch = search.trim();
  if (cleanSearch) {
    const regex = new RegExp(escapeRegex(cleanSearch), "i");
    query.$or = [{ full_url: regex }, { short_url: regex }, { title: regex }];
  }

  if (status === "active") {
    query.isActive = true;
    query.$and = [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }];
  } else if (status === "expired") {
    query.expiresAt = { $lte: now };
  } else if (status === "disabled") {
    query.isActive = false;
  }

  const sortOrder = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [urls, total, summaryAgg] = await Promise.all([
    UrlModel.find(query).sort(sortOrder).skip(skip).limit(limit).lean(),
    UrlModel.countDocuments(query),
    UrlModel.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          totalUrls: { $sum: 1 },
          totalClicks: { $sum: "$clicks" },
          activeUrls: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$isActive", true] },
                    {
                      $or: [
                        { $eq: ["$expiresAt", null] },
                        { $gt: ["$expiresAt", now] },
                      ],
                    },
                  ],
                },
                1,
                0,
              ],
            },
          },
          expiringSoonUrls: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$isActive", true] },
                    { $ne: ["$expiresAt", null] },
                    { $gt: ["$expiresAt", now] },
                    { $lte: ["$expiresAt", sevenDaysFromNow] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0]
    ? {
        totalUrls: summaryAgg[0].totalUrls,
        totalClicks: summaryAgg[0].totalClicks,
        activeUrls: summaryAgg[0].activeUrls,
        expiringSoonUrls: summaryAgg[0].expiringSoonUrls,
      }
    : { totalUrls: 0, totalClicks: 0, activeUrls: 0, expiringSoonUrls: 0 };

  return {
    urls,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    summary,
  };
};

export const getTopUserUrls = async (userId, limit = 5) => {
  return await UrlModel.find({ user: userId })
    .sort({ clicks: -1, createdAt: -1 })
    .limit(limit)
    .lean();
};

export const getClickBreakdowns = async (matchFilter) => {
  const [result] = await ClickEvent.aggregate([
    { $match: matchFilter },
    {
      $facet: {
        clicksByDay: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$clickedAt" } },
              clicks: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: "$_id", clicks: 1 } },
        ],
        referrers: [
          { $group: { _id: "$referrerDomain", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 8 },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        devices: [
          { $group: { _id: "$deviceType", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        browsers: [
          { $group: { _id: "$browser", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
        operatingSystems: [
          { $group: { _id: "$os", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 6 },
          { $project: { _id: 0, name: "$_id", count: 1 } },
        ],
      },
    },
  ]);

  return (
    result || {
      clicksByDay: [],
      referrers: [],
      devices: [],
      browsers: [],
      operatingSystems: [],
    }
  );
};
