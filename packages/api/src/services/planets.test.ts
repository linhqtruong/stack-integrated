import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../config.js";
import type { SwapiClient } from "../swapi/client.js";
import type { SwapiPerson, SwapiPlanet } from "../types/swapi.js";
import { getAllPlanetsWithResidentNames } from "./planets.js";

describe("getAllPlanetsWithResidentNames", () => {
  it("fetches each unique resident url once", async () => {
    const shared = "https://swapi.test/api/people/1/";
    const planets: SwapiPlanet[] = [
      {
        name: "P1",
        rotation_period: "",
        orbital_period: "",
        diameter: "",
        climate: "",
        gravity: "",
        terrain: "",
        surface_water: "",
        population: "",
        residents: [shared, shared],
        films: [],
        created: "",
        edited: "",
        url: "https://swapi.test/api/planets/1/",
      },
      {
        name: "P2",
        rotation_period: "",
        orbital_period: "",
        diameter: "",
        climate: "",
        gravity: "",
        terrain: "",
        surface_water: "",
        population: "",
        residents: [shared],
        films: [],
        created: "",
        edited: "",
        url: "https://swapi.test/api/planets/2/",
      },
    ];

    const fetchJson = vi.fn(async (url: string) => {
      if (url === shared) {
        return { name: "Luke Skywalker" } as SwapiPerson;
      }
      throw new Error(`unexpected ${url}`);
    });

    const client: SwapiClient = {
      fetchAllPages: vi.fn(async () => planets),
      fetchJson,
    };

    const config = loadConfig({
      SWAPI_PAGE_DELAY_MS: "0",
      SWAPI_CONCURRENCY: "4",
      NODE_ENV: "test",
    });

    const result = await getAllPlanetsWithResidentNames(client, config);

    expect(fetchJson).toHaveBeenCalledTimes(1);
    expect(result[0]?.residents).toEqual(["Luke Skywalker", "Luke Skywalker"]);
    expect(result[1]?.residents).toEqual(["Luke Skywalker"]);
  });

  it("treats missing residents as empty (no throw, no person fetches)", async () => {
    const bare = {
      name: "Empty",
      rotation_period: "",
      orbital_period: "",
      diameter: "",
      climate: "",
      gravity: "",
      terrain: "",
      surface_water: "",
      population: "",
      films: [],
      created: "",
      edited: "",
      url: "https://swapi.test/api/planets/99/",
    } as SwapiPlanet;
    Reflect.deleteProperty(bare as object, "residents");

    const fetchJson = vi.fn();
    const client: SwapiClient = {
      fetchAllPages: vi.fn(async () => [bare]),
      fetchJson,
    };

    const config = loadConfig({
      SWAPI_PAGE_DELAY_MS: "0",
      SWAPI_CONCURRENCY: "2",
      NODE_ENV: "test",
    });

    const result = await getAllPlanetsWithResidentNames(client, config);

    expect(fetchJson).not.toHaveBeenCalled();
    expect(result[0]?.residents).toEqual([]);
  });
});
