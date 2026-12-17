import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { getConfig } from "./config/config.js";
import { securityHeaders } from "./middleware/security.js";
import { createRateLimiter } from "./middleware/rateLimiter.js";
import { requestObservability } from "./middleware/observability.js";
import { attachUser } from "./utils/attachUser.js";
import { errorHandler, ForbiddenError, NotFoundError } from "./utils/errorHandler.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createUrlRouter } from "./routes/short_url.route.js";
import userRoutes from "./routes/user.routes.js";
import opsRoutes from "./routes/ops.routes.js";
import { createShortUrl, redirectFromShortUrl } from "./controller/short_url.controller.js";
import { getAnalyticsOverview } from "./controller/user.controller.js";
import { authMiddleware } from "./middleware/auth.middleware.js";

export const createApp = () => {
  const config = getConfig();
  const app = express();

  app.disable("x-powered-by");
  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.use(requestObservability);
  app.use(securityHeaders);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        if (config.corsOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new ForbiddenError("Origin not allowed by CORS", "CORS_FORBIDDEN"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: true, limit: "64kb" }));
  app.use(cookieParser());

  const generalLimiter = createRateLimiter({
    windowMs: config.rateLimits.windowMs,
    max: config.rateLimits.generalMax,
    keyPrefix: "api",
    message: "Too many API requests, please try again later",
    skip: (req) => req.path === "/health" || req.path === "/ready",
  });

  const authLimiter = createRateLimiter({
    windowMs: config.rateLimits.windowMs,
    max: config.rateLimits.authMax,
    keyPrefix: "auth",
    message: "Too many authentication attempts, please try again later",
  });

  const createLimiter = createRateLimiter({
    windowMs: config.rateLimits.windowMs,
    max: config.rateLimits.createMax,
    keyPrefix: "create",
    message: "Too many URL creation requests, please slow down",
  });

  const redirectLimiter = createRateLimiter({
    windowMs: config.rateLimits.redirectWindowMs,
    max: config.rateLimits.redirectMax,
    keyPrefix: "redirect",
    message: "Too many redirect requests, please slow down",
  });

  app.use(opsRoutes);
  app.use("/api", generalLimiter);
  app.use(attachUser);

  app.use("/api/auth", createAuthRouter(authLimiter));
  app.use("/api/urls", createUrlRouter(createLimiter));
  app.use("/api/user", userRoutes);
  app.get("/api/analytics/overview", authMiddleware, getAnalyticsOverview);
  // Legacy alias kept for backward compatibility
  app.post("/api/create", createLimiter, createShortUrl);

  app.use("/api", (_req, _res, next) => {
    next(new NotFoundError("API endpoint not found", "API_NOT_FOUND"));
  });

  app.get("/favicon.ico", (_req, res) => res.status(204).end());
  app.get("/robots.txt", (_req, res) => res.type("text/plain").send("User-agent: *\nAllow: /\n"));

  app.get("/:id", redirectLimiter, redirectFromShortUrl);
  app.head("/:id", redirectLimiter, redirectFromShortUrl);

  app.use((_req, _res, next) => {
    next(new NotFoundError("Route not found", "NOT_FOUND"));
  });

  app.use(errorHandler);
  return app;
};
