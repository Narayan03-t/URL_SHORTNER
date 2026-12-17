import wrapAsync from "../utils/tryCatchWrapper.js";
import { getUserUrlsService } from "../services/short_url.service.js";
import { getUserAnalyticsOverviewService } from "../services/analytics.service.js";

export const getAllUserUrls = wrapAsync(async (req, res) => {
  const result = await getUserUrlsService(req.user._id, req.query);
  res.status(200).json({
    message: "success",
    ...result,
  });
});

export const getAnalyticsOverview = wrapAsync(async (req, res) => {
  const overview = await getUserAnalyticsOverviewService(req.user._id, req.query.days);
  res.status(200).json(overview);
});
