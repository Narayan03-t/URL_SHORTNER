import express from "express";
import { getAllUserUrls, getAnalyticsOverview } from "../controller/user.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/urls", authMiddleware, getAllUserUrls);
router.get("/analytics/overview", authMiddleware, getAnalyticsOverview);

export default router;
