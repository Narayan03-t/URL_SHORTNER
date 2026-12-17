import express from "express";
import { checkDbReadiness } from "../config/mongo.config.js";
import { metrics } from "../utils/metrics.js";

const router = express.Router();

router.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "url-shortener-api",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get("/ready", async (_req, res) => {
  const db = await checkDbReadiness();
  if (!db.ready) {
    return res.status(503).json({
      status: "not_ready",
      dependencies: { mongodb: db },
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    status: "ready",
    dependencies: { mongodb: db },
    timestamp: new Date().toISOString(),
  });
});

router.get("/metrics", (_req, res) => {
  res.status(200).json(metrics.snapshot());
});

export default router;
