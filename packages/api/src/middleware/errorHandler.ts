import type { ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { HttpError } from "../lib/httpError.js";

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err instanceof HttpError) {
      if (err.status >= 500) {
        logger.warn({ err, code: err.code }, err.message);
      }
      res.status(err.status).json({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
      return;
    }

    const message =
      err instanceof Error ? err.message : typeof err === "string" ? err : "An unexpected error occurred";
    logger.error({ err }, "Unhandled error");
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message,
      },
    });
  };
}
