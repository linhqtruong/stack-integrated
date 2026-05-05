import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "./config.js";

describe("loadConfig", () => {
  it("rewrites swapi.dev to swapi.py4e.com", () => {
    const c = loadConfig({
      NODE_ENV: "test",
      SWAPI_BASE_URL: "https://swapi.dev/api",
      SWAPI_TIMEOUT_MS: "5000",
      SWAPI_CONCURRENCY: "4",
    });
    expect(c.SWAPI_BASE_URL).toBe("https://swapi.py4e.com/api");
  });

  it("warns when rewriting outside test", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    loadConfig({
      NODE_ENV: "development",
      SWAPI_BASE_URL: "https://swapi.dev/api/",
      SWAPI_TIMEOUT_MS: "5000",
      SWAPI_CONCURRENCY: "4",
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
