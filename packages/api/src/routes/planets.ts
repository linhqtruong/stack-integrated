import { Router } from "express";
import { z } from "zod";
import type { Config } from "../config.js";
import type { SwapiClient } from "../swapi/client.js";
import { getAllPlanetsWithResidentNames } from "../services/planets.js";
import { HttpError } from "../lib/httpError.js";
import { runSseCatalog } from "../lib/sse.js";

const querySchema = z.object({
  stream: z.enum(["1"]).optional(),
});

export function createPlanetsRouter(client: SwapiClient, config: Config): Router {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new HttpError(400, "INVALID_QUERY", "Invalid query parameters", parsed.error.flatten());
      }

      if (parsed.data.stream === "1") {
        await runSseCatalog(res, (emit) => getAllPlanetsWithResidentNames(client, config, (e) => emit(e)));
        return;
      }

      const planets = await getAllPlanetsWithResidentNames(client, config);
      res.json(planets);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
