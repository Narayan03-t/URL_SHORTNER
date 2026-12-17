import { logger } from "./logger.js";

export class AppError extends Error {
  statusCode;
  isOperational;
  code;

  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad request", code = "BAD_REQUEST") {
    super(message, 400, code);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized", code = "UNAUTHORIZED") {
    super(message, 401, code);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden", code = "FORBIDDEN") {
    super(message, 403, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", code = "NOT_FOUND") {
    super(message, 404, code);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict occurred", code = "CONFLICT") {
    super(message, 409, code);
  }
}

export class GoneError extends AppError {
  constructor(message = "Resource is no longer available", code = "GONE") {
    super(message, 410, code);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests", code = "RATE_LIMITED") {
    super(message, 429, code);
  }
}

const wantsHtml = (req) =>
  typeof req.headers?.accept === "string" &&
  req.headers.accept.includes("text/html") &&
  !req.path.startsWith("/api/");

const renderStatusHtml = (statusCode, title, message) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${statusCode} - ${title}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      main { max-width: 28rem; background: #1e293b; border: 1px solid #334155; border-radius: 1rem; padding: 2rem; text-align: center; }
      .code { font-size: 2.5rem; font-weight: 700; color: #38bdf8; margin: 0 0 0.5rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #94a3b8; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <main>
      <p class="code">${statusCode}</p>
      <h1>${title}</h1>
      <p>${message}</p>
    </main>
  </body>
</html>`;

export const errorHandler = (err, req, res, _next) => {
  // Handle malformed JSON bodies from express.json()
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      code: "INVALID_JSON",
      message: "Malformed JSON request body",
      requestId: req.requestId,
    });
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      code: "INVALID_ID",
      message: "Invalid resource identifier",
      requestId: req.requestId,
    });
  }

  if (err instanceof AppError) {
    if (wantsHtml(req) && (err.statusCode === 404 || err.statusCode === 410)) {
      const title = err.statusCode === 410 ? "Link Unavailable" : "Link Not Found";
      const safeMsg =
        err.statusCode === 410
          ? "This short link has expired or been disabled by its owner."
          : "We could not find a destination for this short link.";
      return res.status(err.statusCode).type("html").send(renderStatusHtml(err.statusCode, title, safeMsg));
    }

    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      requestId: req.requestId,
    });
  }

  logger.error("Unhandled server error", {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    errorName: err?.name,
    errorMessage: err?.message,
  });

  const isProd = process.env.NODE_ENV === "production";
  return res.status(500).json({
    success: false,
    code: "INTERNAL_ERROR",
    message: isProd ? "Internal Server Error" : err?.message || "Internal Server Error",
    requestId: req.requestId,
  });
};
