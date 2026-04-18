import { describe, expect, it } from "vitest";
import { parseQuery } from "../parse-query";

describe("parseQuery (Epic 02)", () => {
  it("пример: кофейня, тихо, работа, центр", () => {
    const input = "тихая кофейня в центре для работы";
    expect(parseQuery(input)).toEqual({
      originalQuery: input,
      normalizedQuery: "тихая кофейня в центре для работы",
      parserSource: "fallback",
      intents: ["work"],
      placeTypes: ["coffee", "cafe"],
      atmosphere: ["casual", "cozy"],
      districts: ["center"],
      noiseLevel: "quiet",
      timeOfDay: null,
      budget: null,
      companion: "colleagues",
      features: ["wifi"],
    });
  });

  it("пример: ресторан, романтика, свидание", () => {
    const input = "романтичный ресторан для свидания";
    expect(parseQuery(input)).toEqual({
      originalQuery: input,
      normalizedQuery: "романтичный ресторан для свидания",
      parserSource: "fallback",
      intents: ["date"],
      placeTypes: ["cafe", "restaurant"],
      atmosphere: ["romantic", "cozy"],
      districts: [],
      noiseLevel: "quiet",
      timeOfDay: null,
      budget: null,
      companion: "partner",
      features: [],
    });
  });

  it("пример: уютная кофейня", () => {
    const input = "уютная кофейня";
    expect(parseQuery(input)).toEqual({
      originalQuery: input,
      normalizedQuery: "уютная кофейня",
      parserSource: "fallback",
      intents: [],
      placeTypes: ["coffee", "cafe"],
      atmosphere: ["cozy"],
      districts: [],
      noiseLevel: null,
      timeOfDay: null,
      budget: null,
      companion: null,
      features: [],
    });
  });

  it("пример: бар, шумно, чиланзар", () => {
    const input = "шумный бар   на   чиланзаре";
    expect(parseQuery(input)).toEqual({
      originalQuery: "шумный бар   на   чиланзаре",
      normalizedQuery: "шумный бар на чиланзаре",
      parserSource: "fallback",
      intents: [],
      placeTypes: ["bar"],
      atmosphere: ["lively"],
      districts: ["chilanzar"],
      noiseLevel: "loud",
      timeOfDay: null,
      budget: null,
      companion: null,
      features: [],
    });
  });
});
