import type { SwapiClient } from "./client.js";
import type { SwapiPerson } from "../types/swapi.js";

function emptyPerson(fallback: { name: string; url: string }): SwapiPerson {
  return {
    name: fallback.name,
    height: "",
    mass: "",
    hair_color: "",
    skin_color: "",
    eye_color: "",
    birth_year: "",
    gender: "",
    homeworld: "",
    films: [],
    species: [],
    vehicles: [],
    starships: [],
    created: "",
    edited: "",
    url: fallback.url,
  };
}

function propsToPerson(props: Record<string, unknown>, fallback: { name: string; url: string }): SwapiPerson {
  const str = (key: string): string => {
    const v = props[key];
    return typeof v === "string" ? v : "";
  };
  const arr = (key: string): string[] => {
    const v = props[key];
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === "string");
  };
  return {
    name: str("name") || fallback.name,
    height: str("height"),
    mass: str("mass"),
    hair_color: str("hair_color"),
    skin_color: str("skin_color"),
    eye_color: str("eye_color"),
    birth_year: str("birth_year"),
    gender: str("gender"),
    homeworld: str("homeworld"),
    films: arr("films"),
    species: arr("species"),
    vehicles: arr("vehicles"),
    starships: arr("starships"),
    created: str("created"),
    edited: str("edited"),
    url: str("url") || fallback.url,
  };
}

/**
 * swapi.tech person details use `{ result: { properties: { ... } } }`.
 * Classic SWAPI (e.g. swapi.dev) returns a flat person object.
 */
export function normalizeSwapiPersonJson(json: unknown, fallback: { name: string; url: string }): SwapiPerson {
  if (!json || typeof json !== "object") {
    return emptyPerson(fallback);
  }
  const root = json as Record<string, unknown>;
  const result = root.result;
  if (result && typeof result === "object" && result !== null) {
    const props = (result as Record<string, unknown>).properties;
    if (props && typeof props === "object") {
      return propsToPerson(props as Record<string, unknown>, fallback);
    }
  }
  if (typeof root.name === "string") {
    return root as unknown as SwapiPerson;
  }
  return emptyPerson(fallback);
}

/** swapi.tech list pages return `{ uid, name, url }` only — details require a follow-up GET. */
export function looksLikeSwapiTechListPerson(row: unknown): row is { uid: string; name?: string; url: string } {
  if (!row || typeof row !== "object") return false;
  const r = row as Record<string, unknown>;
  return typeof r.uid === "string" && typeof r.url === "string" && r.url.length > 0 && r.height === undefined;
}

export async function fetchSwapiPerson(
  client: SwapiClient,
  url: string,
  fallback: { name: string; url: string },
): Promise<SwapiPerson> {
  const json = await client.fetchJson<unknown>(url);
  return normalizeSwapiPersonJson(json, fallback);
}
