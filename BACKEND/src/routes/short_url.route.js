import express from "express";
import {
  checkAlias,
  createShortUrl,
  deleteUrl,
  getUrlAnalytics,
  updateUrl,
} from "../controller/short_url.controller.js";
import { getAllUserUrls } from "../controller/user.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

export const createUrlRouter = (createRateLimiter) => {
  const router = express.Router();

  router.post("/", createRateLimiter, createShortUrl);
  router.get("/", authMiddleware, getAllUserUrls);
  router.get("/check-alias/:alias", createRateLimiter, checkAlias);
  router.get("/:id/analytics", authMiddleware, getUrlAnalytics);
  router.patch("/:id", authMiddleware, updateUrl);
  router.delete("/:id", authMiddleware, deleteUrl);

  return router;
};
