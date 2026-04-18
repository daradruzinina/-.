/**
 * Семантика для поиска заведений (Epic 2), согласована с backend POST /api/parse-query.
 */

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
