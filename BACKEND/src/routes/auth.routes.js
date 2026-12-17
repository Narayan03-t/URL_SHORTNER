import express from "express";
import {
  get_current_user,
  login_user,
  logout_user,
  register_user,
} from "../controller/auth.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

export const createAuthRouter = (authRateLimiter) => {
  const router = express.Router();

  router.post("/register", authRateLimiter, register_user);
  router.post("/login", authRateLimiter, login_user);
  router.post("/logout", logout_user);
  router.get("/me", authMiddleware, get_current_user);

  return router;
};
