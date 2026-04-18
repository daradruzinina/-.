import { applyControlledInference } from "./controlled-inference";
import type { ParsedQuery } from "./types";

/** Lowercase, trim, одна пробел между словами. */
function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Разбор запроса по ключевым словам (MVP, без внешних API).
 */
export function parseQuery(text: string): ParsedQuery {
  const trimmed = text.trim();
  const normalizedQuery = normalizeText(text);
  const semantic = applyControlledInference(normalizedQuery);
  return {
    originalQuery: trimmed,
    normalizedQuery,
    parserSource: "fallback",
    ...semantic,
  };
}
