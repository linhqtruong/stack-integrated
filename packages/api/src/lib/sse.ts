import type { Response } from "express";
import { HttpError } from "./httpError.js";

/** Minimal SSE framing; payload must be JSON-serializable (no raw newlines in strings beyond JSON escaping). */
export function writeSse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function initSse(res: Response): void {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

/**
 * Runs catalog aggregation with `progress` SSE events, then `done` with the JSON payload or `error`.
 */
export async function runSseCatalog<T>(
  res: Response,
  work: (emitProgress: (evt: unknown) => void) => Promise<T>,
): Promise<void> {
  initSse(res);
  try {
    const result = await work((evt) => writeSse(res, "progress", evt));
    writeSse(res, "done", result);
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const code = err instanceof HttpError ? err.code : "ERROR";
    writeSse(res, "error", { code, message });
    res.end();
  }
}
