/** Согласовано с backend POST /api/parse-query и mobile (Epic 2). */

export type ParserSource = "remote" | "fallback";

export type ParsedQuery = {
  originalQuery: string;
  normalizedQuery: string;
  parserSource: ParserSource;
  intents: string[];
  placeTypes: string[];
  atmosphere: string[];
  districts: string[];
  noiseLevel: string | null;
  timeOfDay: string | null;
  budget: string | null;
  companion: string | null;
  features: string[];
};
