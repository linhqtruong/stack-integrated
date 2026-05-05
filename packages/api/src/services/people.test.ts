import { describe, expect, it } from "vitest";
import { comparePeople, parseSortableNumber } from "./people.js";
import type { SwapiPerson } from "../types/swapi.js";

function person(partial: Partial<SwapiPerson> & Pick<SwapiPerson, "name">): SwapiPerson {
  return {
    height: "170",
    mass: "80",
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
    url: "",
    ...partial,
  };
}

describe("parseSortableNumber", () => {
  it("parses numeric strings", () => {
    expect(parseSortableNumber("77")).toBe(77);
    expect(parseSortableNumber("1,234")).toBe(1234);
  });

  it("returns null for unknown", () => {
    expect(parseSortableNumber("unknown")).toBeNull();
  });
});

describe("comparePeople", () => {
  it("sorts by name", () => {
    const a = person({ name: "Zam" });
    const b = person({ name: "Anakin" });
    expect(comparePeople(a, b, "name")).toBeGreaterThan(0);
  });

  it("sorts by height numerically", () => {
    const short = person({ name: "A", height: "96" });
    const tall = person({ name: "B", height: "202" });
    expect(comparePeople(short, tall, "height")).toBeLessThan(0);
  });

  it("places unknown mass after known", () => {
    const known = person({ name: "A", mass: "100" });
    const unknown = person({ name: "B", mass: "unknown" });
    expect(comparePeople(known, unknown, "mass")).toBeLessThan(0);
  });

  it("ties break by name", () => {
    const a = person({ name: "B", height: "180" });
    const b = person({ name: "A", height: "180" });
    expect(comparePeople(a, b, "height")).toBeGreaterThan(0);
  });
});
