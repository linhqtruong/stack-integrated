import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../config.js";
import { createSwapiClient } from "./client.js";
import type { SwapiPerson } from "../types/swapi.js";

describe("createSwapiClient.fetchAllPages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("follows next links until exhausted", async () => {
    const config = loadConfig({
      SWAPI_BASE_URL: "https://swapi.test/api",
      SWAPI_TIMEOUT_MS: "5000",
      SWAPI_PAGE_DELAY_MS: "0",
      SWAPI_CONCURRENCY: "4",
      NODE_ENV: "test",
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/people/")) {
        return {
          ok: true,
          json: async () => ({
            next: "https://swapi.test/api/people/?page=2",
            results: [{ name: "One" } as SwapiPerson],
          }),
        };
      }
      if (url.includes("page=2")) {
        return {
          ok: true,
          json: async () => ({
            next: null,
            results: [{ name: "Two" } as SwapiPerson],
          }),
        };
      }
      throw new Error(`unexpected url ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    const client = createSwapiClient(config);
    const all = await client.fetchAllPages<SwapiPerson>("/people/");

    expect(all.map((p) => p.name)).toEqual(["One", "Two"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses total_pages fast path without inter-page delay (swapi.tech shape)", async () => {
    const config = loadConfig({
      SWAPI_BASE_URL: "https://swapi.test/api",
      SWAPI_TIMEOUT_MS: "5000",
      SWAPI_PAGE_DELAY_MS: "9999",
      SWAPI_CONCURRENCY: "2",
      NODE_ENV: "test",
    });

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/people/") && !url.includes("page=")) {
        return {
          ok: true,
          json: async () => ({
            total_pages: 3,
            next: "https://swapi.test/api/people?page=2&limit=10",
            results: [{ name: "P1" } as SwapiPerson],
          }),
        };
      }
      if (url.includes("page=2")) {
        return {
          ok: true,
          json: async () => ({
            results: [{ name: "P2" } as SwapiPerson],
          }),
        };
      }
      if (url.includes("page=3")) {
        return {
          ok: true,
          json: async () => ({
            results: [{ name: "P3" } as SwapiPerson],
          }),
        };
      }
      throw new Error(`unexpected url ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    const client = createSwapiClient(config);
    const all = await client.fetchAllPages<SwapiPerson>("/people/");

    expect(all.map((p) => p.name)).toEqual(["P1", "P2", "P3"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("retries on 429 then succeeds", async () => {
    const config = loadConfig({
      SWAPI_BASE_URL: "https://swapi.test/api",
      SWAPI_TIMEOUT_MS: "5000",
      SWAPI_PAGE_DELAY_MS: "0",
      SWAPI_RATE_LIMIT_BASE_MS: "50",
      SWAPI_RATE_LIMIT_MAX_ATTEMPTS: "5",
      NODE_ENV: "test",
    });

    let n = 0;
    const fetchMock = vi.fn(async () => {
      n += 1;
      if (n === 1) {
        return {
          ok: false,
          status: 429,
          headers: new Headers(),
          text: async () => "",
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ name: "Recovered" }),
      };
    });

    vi.stubGlobal("fetch", fetchMock);

    const client = createSwapiClient(config);
    const data = await client.fetchJson<{ name: string }>("/people/1/");

    expect(data.name).toBe("Recovered");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
