import type { AddressInfo } from "node:net";
import { loadConfig } from "./config.js";
import { createApp } from "./createApp.js";

const config = loadConfig();
const { app, logger } = createApp(config);

const server = app.listen(config.PORT);

server.on("listening", () => {
  const addr = server.address() as AddressInfo | string | null;
  const port = typeof addr === "object" && addr ? addr.port : config.PORT;
  logger.info({ port }, "API listening");
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    logger.error(
      { port: config.PORT, code: err.code },
      `Port ${config.PORT} is already in use. Stop the other process, or set PORT in .env (and set VITE_API_BASE_URL in packages/web to the same host:port). Example: PORT=3001`,
    );
  } else {
    logger.error({ err, code: err.code }, "Server failed to start");
  }
  process.exit(1);
});
