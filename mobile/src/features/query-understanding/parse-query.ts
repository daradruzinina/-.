import { applyControlledInference } from "./controlled-inference";
import type { ParsedQuery } from "./types";

/** Lowercase, trim, один пробел между словами (как в web). */
export function normalizeQueryText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Локальный rule-based парсер (fallback, без AI).
 */
export function parseQuery(originalQuery: string): ParsedQuery {
  const trimmed = originalQuery.trim();
  const normalizedQuery = normalizeQueryText(originalQuery);
  const semantic = applyControlledInference(normalizedQuery);
  return {
    originalQuery: trimmed,
    normalizedQuery,
    parserSource: "fallback",
    ...semantic,
  };
}
