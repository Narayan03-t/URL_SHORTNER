import crypto from "node:crypto";
import { logger } from "../utils/logger.js";
import { metrics } from "../utils/metrics.js";

const VALID_REQUEST_ID = /^[a-zA-Z0-9_-]{8,64}$/;

export const requestObservability = (req, res, next) => {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && VALID_REQUEST_ID.test(incomingId)
      ? incomingId
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startNs = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    metrics.recordRequest(res.statusCode, durationMs);

    if (req.path === "/health" || req.path === "/ready") {
      return;
    }

    logger.info("HTTP request", {
      requestId,
      method: req.method,
      path: req.originalUrl?.split("?")[0] || req.path,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    });
  });

  next();
};
