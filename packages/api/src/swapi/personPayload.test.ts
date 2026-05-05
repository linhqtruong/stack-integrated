import { describe, expect, it } from "vitest";
import { normalizeSwapiPersonJson } from "./personPayload.js";

describe("normalizeSwapiPersonJson", () => {
  it("maps swapi.tech detail wrapper to flat SwapiPerson", () => {
    const json = {
      message: "ok",
      result: {
        properties: {
          name: "Ackbar",
          gender: "male",
          height: "180",
          mass: "83",
          birth_year: "41BBY",
          hair_color: "none",
          skin_color: "brown mottle",
          eye_color: "orange",
          homeworld: "https://www.swapi.tech/api/planets/31",
          films: ["https://www.swapi.tech/api/films/3"],
          vehicles: [],
          starships: [],
          created: "2026-05-05T01:09:02.717Z",
          edited: "2026-05-05T01:09:02.717Z",
          url: "https://www.swapi.tech/api/people/27",
        },
        uid: "27",
      },
    };

    const person = normalizeSwapiPersonJson(json, { name: "fallback", url: "https://x" });

    expect(person.name).toBe("Ackbar");
    expect(person.height).toBe("180");
    expect(person.mass).toBe("83");
    expect(person.birth_year).toBe("41BBY");
    expect(person.gender).toBe("male");
    expect(person.films).toEqual(["https://www.swapi.tech/api/films/3"]);
    expect(person.url).toBe("https://www.swapi.tech/api/people/27");
  });

  it("passes through classic flat person objects", () => {
    const flat = {
      name: "Luke",
      height: "172",
      mass: "77",
      hair_color: "blond",
      skin_color: "fair",
      eye_color: "blue",
      birth_year: "19BBY",
      gender: "male",
      homeworld: "https://swapi.dev/api/planets/1/",
      films: [],
      species: [],
      vehicles: [],
      starships: [],
      created: "2014-12-09T13:50:51.644000Z",
      edited: "2014-12-20T21:17:56.891000Z",
      url: "https://swapi.dev/api/people/1/",
    };

    const person = normalizeSwapiPersonJson(flat, { name: "x", url: "y" });
    expect(person).toEqual(flat);
  });
});
