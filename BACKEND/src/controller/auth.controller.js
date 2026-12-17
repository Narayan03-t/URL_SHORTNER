import { getClearCookieOptions, getCookieOptions } from "../config/config.js";
import { loginUser, registerUser } from "../services/auth.service.js";
import wrapAsync from "../utils/tryCatchWrapper.js";

export const register_user = wrapAsync(async (req, res) => {
  const { name, email, password } = req.body || {};
  const { token, user } = await registerUser(name, email, password);
  res.cookie("accessToken", token, getCookieOptions());
  res.status(201).json({ user, message: "Registration successful" });
});

export const login_user = wrapAsync(async (req, res) => {
  const { email, password } = req.body || {};
  const { token, user } = await loginUser(email, password);
  res.cookie("accessToken", token, getCookieOptions());
  res.status(200).json({ user, message: "Login successful" });
});

export const logout_user = wrapAsync(async (_req, res) => {
  res.clearCookie("accessToken", getClearCookieOptions());
  res.status(200).json({ message: "Logged out successfully" });
});

export const get_current_user = wrapAsync(async (req, res) => {
  res.status(200).json({ user: req.user });
});
