import type { ParsedQuery } from "./types";

const DEFAULT_BASE = "http://localhost:3001";

function coerceStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) {
    return [];
  }
  return v.filter((x): x is string => typeof x === "string");
}

function isRemoteParsedQuery(data: unknown): data is ParsedQuery {
  if (data === null || typeof data !== "object") {
    return false;
  }
  const o = data as Record<string, unknown>;
  if (typeof o.originalQuery !== "string" || typeof o.normalizedQuery !== "string") {
    return false;
  }
  if (o.parserSource !== "remote" && o.parserSource !== "fallback") {
    return false;
  }
  if (!Array.isArray(o.intents) || !Array.isArray(o.placeTypes) || !Array.isArray(o.atmosphere)) {
    return false;
  }
  if (!Array.isArray(o.districts) || !Array.isArray(o.features)) {
    return false;
  }
  const nl = o.noiseLevel;
  const td = o.timeOfDay;
  const b = o.budget;
  const c = o.companion;
  if (nl !== null && typeof nl !== "string") {
    return false;
  }
  if (td !== null && typeof td !== "string") {
    return false;
  }
  if (b !== null && typeof b !== "string") {
    return false;
  }
  if (c !== null && typeof c !== "string") {
    return false;
  }
  return true;
}

function normalizeRemoteBody(data: unknown): ParsedQuery | null {
  if (!isRemoteParsedQuery(data)) {
    return null;
  }
  const o = data as Record<string, unknown>;
  return {
    originalQuery: o.originalQuery as string,
    normalizedQuery: o.normalizedQuery as string,
    parserSource: o.parserSource as ParsedQuery["parserSource"],
    intents: coerceStringArray(o.intents),
    placeTypes: coerceStringArray(o.placeTypes),
    atmosphere: coerceStringArray(o.atmosphere),
    districts: coerceStringArray(o.districts),
    noiseLevel: o.noiseLevel === null || o.noiseLevel === undefined ? null : String(o.noiseLevel),
    timeOfDay: o.timeOfDay === null || o.timeOfDay === undefined ? null : String(o.timeOfDay),
    budget: o.budget === null || o.budget === undefined ? null : String(o.budget),
    companion: o.companion === null || o.companion === undefined ? null : String(o.companion),
    features: coerceStringArray(o.features),
  };
}

/**
 * Разбор через backend POST /api/parse-query. При любой ошибке сети или ответа — null (тогда используйте parseQuery).
 */
export async function parseQueryRemote(query: string): Promise<ParsedQuery | null> {
  const rawBase = import.meta.env.VITE_PARSE_QUERY_URL ?? DEFAULT_BASE;
  const base = rawBase.replace(/\/$/, "");

  try {
    const res = await fetch(`${base}/api/parse-query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: query.trim() }),
    });
    if (!res.ok) {
      return null;
    }
    const data: unknown = await res.json();
    return normalizeRemoteBody(data);
  } catch {
    return null;
  }
}
