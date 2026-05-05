import pLimit from "p-limit";
import type { Config } from "../config.js";
import type { SwapiClient } from "../swapi/client.js";
import { fetchSwapiPerson, looksLikeSwapiTechListPerson } from "../swapi/personPayload.js";
import type { CatalogListProgress } from "../types/catalogProgress.js";
import type { SwapiPerson } from "../types/swapi.js";

export type PeopleSortBy = "name" | "height" | "mass";

export type PeopleLoadProgress = CatalogListProgress | { phase: "hydrate"; done: number; total: number };

export function parseSortableNumber(value: string): number | null {
  const n = Number.parseFloat(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return n;
}

function compareName(a: SwapiPerson, b: SwapiPerson): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

export function comparePeople(a: SwapiPerson, b: SwapiPerson, sortBy: PeopleSortBy): number {
  if (sortBy === "name") {
    return compareName(a, b);
  }
  const field = sortBy === "height" ? a.height : a.mass;
  const fieldB = sortBy === "height" ? b.height : b.mass;
  const na = parseSortableNumber(field);
  const nb = parseSortableNumber(fieldB);
  const aUnknown = na === null;
  const bUnknown = nb === null;
  if (aUnknown && bUnknown) return compareName(a, b);
  if (aUnknown) return 1;
  if (bUnknown) return -1;
  if (na === nb) return compareName(a, b);
  return na - nb;
}

export async function getAllPeopleSorted(
  client: SwapiClient,
  config: Config,
  sortBy: PeopleSortBy,
  onProgress?: (e: PeopleLoadProgress) => void,
): Promise<SwapiPerson[]> {
  const rows = await client.fetchAllPages<unknown>("/people/", (p) =>
    onProgress?.({ phase: "list", page: p.page, totalPages: p.totalPages }),
  );
  const limit = pLimit(config.SWAPI_CONCURRENCY);
  let hydrated = 0;
  const people = await Promise.all(
    rows.map((row) =>
      limit(async () => {
        try {
          if (looksLikeSwapiTechListPerson(row)) {
            return await fetchSwapiPerson(client, row.url, {
              name: row.name ?? "Unknown",
              url: row.url,
            });
          }
          return row as SwapiPerson;
        } finally {
          hydrated += 1;
          onProgress?.({ phase: "hydrate", done: hydrated, total: rows.length });
        }
      }),
    ),
  );
  const copy = [...people];
  copy.sort((a, b) => comparePeople(a, b, sortBy));
  return copy;
}
