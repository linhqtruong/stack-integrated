import type { SwapiPerson } from "@/api/types";

export type PeopleSortKey = "name" | "height" | "mass";

export function parseSortableNumber(value: string): number | null {
  const n = Number.parseFloat(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return n;
}

function compareName(a: SwapiPerson, b: SwapiPerson): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

/** Mirrors server-side sorting in `packages/api/src/services/people.ts`. */
export function comparePeople(a: SwapiPerson, b: SwapiPerson, sortBy: PeopleSortKey): number {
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
