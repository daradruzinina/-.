import { normalizeQueryText } from "./parse-query";
import type { ParsedQuery } from "./types";

/**
 * База API без завершающего слэша.
 * Для iPhone: в mobile/.env задайте EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP-ПК>:3001 (см. .env.example).
 * localhost подходит только для симулятора на том же компьютере.
 */
const DEFAULT_DEV_API_BASE = "http://localhost:3001";

/** Таймаут fetch к backend (мс). LLM может отвечать долго; по умолчанию 90 с. */
function apiFetchTimeoutMs(): number {
  const raw = process.env.EXPO_PUBLIC_API_FETCH_TIMEOUT_MS?.trim();
  const n = raw ? Number(raw) : 90_000;
  if (!Number.isFinite(n) || n < 5000) {
    return 90_000;
  }
  return Math.min(n, 180_000);
}

const LOG = "[query-parse]";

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

/** Нормализует ответ backend к ParsedQuery (лишние поля отбрасываются). */
function normalizeRemoteBody(data: unknown, originalQuery: string, normalizedQuery: string): ParsedQuery {
  if (!isRemoteParsedQuery(data)) {
    throw new Error("invalid_response_shape");
  }
  const o = data as Record<string, unknown>;
  return {
    originalQuery: typeof o.originalQuery === "string" ? o.originalQuery : originalQuery.trim(),
    normalizedQuery: typeof o.normalizedQuery === "string" ? o.normalizedQuery : normalizedQuery,
    parserSource: o.parserSource === "remote" || o.parserSource === "fallback" ? o.parserSource : "remote",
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
 * Вызов POST /api/parse-query на backend.
 * При ошибке сети, HTTP ≠ 200 или неверной форме тела — бросает Error.
 */
export async function parseQueryRemote(originalQuery: string): Promise<ParsedQuery> {
  const normalizedQuery = normalizeQueryText(originalQuery);
  if (normalizedQuery.length === 0) {
    console.log(LOG, "remote parser failed", "empty_query");
    throw new Error("empty_query");
  }

  console.log(LOG, "remote parser started", { urlPath: "/api/parse-query", normalizedLength: normalizedQuery.length });

  const rawBase = process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_DEV_API_BASE;
  const base = rawBase.replace(/\/$/, "");
  const url = `${base}/api/parse-query`;
  const timeoutMs = apiFetchTimeoutMs();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const trimmed = originalQuery.trim();

  let res: Response;
  try {
    console.log(LOG, "fetch to backend", { timeoutMs, base });
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: trimmed }),
      signal: controller.signal,
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    const aborted = e instanceof Error && (e.name === "AbortError" || detail.includes("aborted"));
    console.log(LOG, "remote parser failed", aborted ? `timeout after ${timeoutMs}ms` : `network_error: ${detail}`);
    throw new Error(aborted ? `network_error: timeout after ${timeoutMs}ms` : `network_error: ${detail}`);
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBodyText = await res.text();

  if (!res.ok) {
    console.log(LOG, "remote raw response (error body)", rawBodyText.slice(0, 2000));
    console.log(LOG, "remote parser failed", `http_${res.status}`);
    throw new Error(`http_${res.status}`);
  }

  let data: unknown;
  try {
    data = rawBodyText.length > 0 ? JSON.parse(rawBodyText) : null;
  } catch {
    console.log(LOG, "remote raw response (invalid json)", rawBodyText.slice(0, 2000));
    console.log(LOG, "remote parser failed", "invalid_json");
    throw new Error("invalid_json");
  }

  console.log(LOG, "remote raw response", JSON.stringify(data));

  let parsed: ParsedQuery;
  try {
    parsed = normalizeRemoteBody(data, originalQuery, normalizedQuery);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.log(LOG, "remote parser failed", msg);
    throw e instanceof Error ? e : new Error(msg);
  }

  console.log(LOG, "remote parser success", { parserSource: parsed.parserSource });
  return parsed;
}
