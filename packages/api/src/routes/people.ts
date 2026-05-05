import { Router } from "express";
import { z } from "zod";
import type { Config } from "../config.js";
import type { SwapiClient } from "../swapi/client.js";
import { getAllPeopleSorted, type PeopleSortBy } from "../services/people.js";
import { HttpError } from "../lib/httpError.js";
import { runSseCatalog } from "../lib/sse.js";

const querySchema = z.object({
  sortBy: z.enum(["name", "height", "mass"]).optional(),
  stream: z.enum(["1"]).optional(),
});

export function createPeopleRouter(client: SwapiClient, config: Config): Router {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new HttpError(400, "INVALID_QUERY", "Invalid query parameters", parsed.error.flatten());
      }
      const sortBy: PeopleSortBy = parsed.data.sortBy ?? "name";

      if (parsed.data.stream === "1") {
        await runSseCatalog(res, (emit) => getAllPeopleSorted(client, config, sortBy, (e) => emit(e)));
        return;
      }

      const people = await getAllPeopleSorted(client, config, sortBy);
      res.json(people);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
