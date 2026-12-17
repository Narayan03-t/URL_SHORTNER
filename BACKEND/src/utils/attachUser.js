import { resolveUserFromRequest } from "../middleware/auth.middleware.js";

export const attachUser = async (req, _res, next) => {
  try {
    const user = await resolveUserFromRequest(req);
    if (user) {
      req.user = user;
    }
  } catch {
    // Unauthenticated or expired token is allowed on public routes
  }
  next();
};
