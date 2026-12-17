import { findUserById } from "../dao/user.dao.js";
import { verifyToken } from "../utils/helper.js";
import { UnauthorizedError } from "../utils/errorHandler.js";

export const resolveUserFromRequest = async (req) => {
  const token = req.cookies?.accessToken;
  if (!token) return null;

  const userId = verifyToken(token);
  if (!userId) return null;

  return await findUserById(userId);
};

export const authMiddleware = async (req, _res, next) => {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return next(new UnauthorizedError("Authentication required", "UNAUTHORIZED"));
    }
    req.user = user;
    return next();
  } catch {
    return next(new UnauthorizedError("Invalid or expired session", "INVALID_TOKEN"));
  }
};
