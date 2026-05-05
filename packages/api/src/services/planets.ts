import pLimit from "p-limit";
import type { Config } from "../config.js";
import type { SwapiClient } from "../swapi/client.js";
import { fetchSwapiPerson } from "../swapi/personPayload.js";
import type { CatalogListProgress } from "../types/catalogProgress.js";
import type { PlanetWithResidentNames, SwapiPlanet } from "../types/swapi.js";

export type PlanetsLoadProgress = CatalogListProgress | { phase: "residents"; done: number; total: number };

export async function getAllPlanetsWithResidentNames(
  client: SwapiClient,
  config: Config,
  onProgress?: (e: PlanetsLoadProgress) => void,
): Promise<PlanetWithResidentNames[]> {
  const planets = await client.fetchAllPages<SwapiPlanet>("/planets/", (p) =>
    onProgress?.({ phase: "list", page: p.page, totalPages: p.totalPages }),
  );
  const uniqueUrls = new Set<string>();
  for (const p of planets) {
    const urls = p.residents ?? [];
    for (const url of urls) {
      if (typeof url === "string" && url.length > 0) uniqueUrls.add(url);
    }
  }

  const limit = pLimit(config.SWAPI_CONCURRENCY);
  const nameByUrl = new Map<string, string>();

  let resolved = 0;
  const residentTotal = uniqueUrls.size;

  await Promise.all(
    [...uniqueUrls].map((url) =>
      limit(async () => {
        try {
          const person = await fetchSwapiPerson(client, url, { name: "", url });
          nameByUrl.set(url, person.name || url);
        } finally {
          resolved += 1;
          onProgress?.({ phase: "residents", done: resolved, total: residentTotal });
        }
      }),
    ),
  );

  return planets.map((planet) => ({
    ...planet,
    residents: (planet.residents ?? []).map((url) => nameByUrl.get(url) ?? url),
  }));
}
