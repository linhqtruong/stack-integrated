import cors from "cors";
import express from "express";
import pino from "pino";
import { pinoHttp } from "pino-http";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { existsSync } from "node:fs";
import type { Config } from "./config.js";
import { createSwapiClient } from "./swapi/client.js";
import { createPeopleRouter } from "./routes/people.js";
import { createPlanetsRouter } from "./routes/planets.js";
import { createErrorHandler } from "./middleware/errorHandler.js";

export function createApp(config: Config) {
  const logger = pino({
    level: config.NODE_ENV === "production" ? "info" : "debug",
    redact: ["req.headers.authorization"],
  });

  const client = createSwapiClient(config);
  const app = express();

  app.disable("x-powered-by");
  /** Aggregated JSON is not a static asset; ETag + browser cache → 304 + empty body breaks `fetch().json()` clients. */
  app.set("etag", false);
  app.use(
    cors({
      origin: config.CORS_ORIGIN === "*" ? true : config.CORS_ORIGIN,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req: IncomingMessage) => req.url === "/health",
      },
    }),
  );

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/people", createPeopleRouter(client, config));
  app.use("/planets", createPlanetsRouter(client, config));

  /** In container/prod we serve the built SPA from this same process. */
  const webDist = path.resolve(process.cwd(), "packages/web/dist");
  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get(/^\/(?!people|planets|health).*/, (_req, res) => {
      res.sendFile(path.join(webDist, "index.html"));
    });
  }

  app.use(createErrorHandler(logger));

  return { app, logger };
}
