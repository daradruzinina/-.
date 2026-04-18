/**
 * Парсинг запроса через LLM (OpenAI-совместимый Chat Completions API).
 * URL: AI_API_URL или OpenRouter по умолчанию.
 * Секреты только из process.env (загрузка через dotenv в index.ts).
 *
 * Переменные окружения:
 * - AI_API_KEY (обязательно)
 * - AI_MODEL (обязательно)
 * - AI_API_URL (опционально)
 * - AI_SITE_URL, AI_SITE_NAME (опционально, заголовки для OpenRouter)
 * - AI_DEBUG=1 — доп. логи
 * - AI_LLM_TIMEOUT_MS — таймаут HTTP к LLM (мс), по умолчанию 45000
 */

import { buildSystemPrompt } from "./parsed-query.js";

const OPENROUTER_CHAT_COMPLETIONS_URL = "https://openrouter.ai/api/v1/chat/completions";

const LOG_LLM = "[llm]";

function llmTimeoutMs(): number {
  const raw = process.env.AI_LLM_TIMEOUT_MS?.trim();
  const n = raw ? Number(raw) : 45_000;
  if (!Number.isFinite(n) || n < 3000) {
    return 45_000;
  }
  return Math.min(n, 120_000);
}

/** Ответ OpenRouter совместим с OpenAI: choices[0].message.content */
function extractOpenRouterMessageText(data: unknown): string | null {
  if (typeof data === "string") {
    return data;
  }
  if (!data || typeof data !== "object") {
    return null;
  }
  const root = data as Record<string, unknown>;
  const choice0 = (root.choices as Record<string, unknown>[] | undefined)?.[0];
  const msg = choice0?.message as Record<string, unknown> | undefined;
  const content = msg?.content;
  if (typeof content === "string" && content.trim()) {
    return content;
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((c) =>
        typeof c === "object" && c && "text" in c ? String((c as { text?: string }).text ?? "") : String(c),
      )
      .join("");
    if (joined.trim()) {
      return joined;
    }
  }
  return null;
}

function extractJsonContent(raw: string): string {
  const trimmed = raw.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed);
  if (fence) {
    return fence[1].trim();
  }
  return trimmed;
}

export type AiParseResult =
  | { ok: true; raw: Record<string, unknown> }
  | { ok: false; reason: "invalid_response" | "upstream_error"; detail?: string };

/**
 * POST на OpenRouter Chat Completions (URL из AI_API_URL или дефолт).
 * @param requestId — для связки логов с [backend]
 */
export async function parseQueryWithAi(query: string, requestId?: string): Promise<AiParseResult> {
  const rid = requestId ? ` ${requestId}` : "";
  const url = process.env.AI_API_URL?.trim() || OPENROUTER_CHAT_COMPLETIONS_URL;
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    console.log(LOG_LLM, `${rid} LLM request skipped: AI_API_KEY is not set`);
    return { ok: false, reason: "upstream_error", detail: "AI_API_KEY is not set" };
  }

  const model = process.env.AI_MODEL?.trim();
  if (!model) {
    console.log(LOG_LLM, `${rid} LLM request skipped: AI_MODEL is not set`);
    return { ok: false, reason: "upstream_error", detail: "AI_MODEL is not set" };
  }

  const systemPrompt = buildSystemPrompt();
  const body = {
    model,
    temperature: 0.2,
    messages: [
      { role: "system" as const, content: systemPrompt },
      { role: "user" as const, content: query },
    ],
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  const siteUrl = process.env.AI_SITE_URL?.trim();
  const siteName = process.env.AI_SITE_NAME?.trim();
  if (siteUrl) {
    headers["HTTP-Referer"] = siteUrl;
  }
  if (siteName) {
    headers["X-Title"] = siteName;
  }

  const debugAi = process.env.AI_DEBUG === "1" || process.env.AI_DEBUG === "true";
  const timeoutMs = llmTimeoutMs();
  console.log(LOG_LLM, `${rid} LLM request started`, {
    model,
    queryLength: query.length,
    timeoutMs,
    urlHost: (() => {
      try {
        return new URL(url).host;
      } catch {
        return "(bad url)";
      }
    })(),
  });
  if (debugAi) {
    console.log(LOG_LLM, `${rid} LLM target`, { url: url.replace(/\?.*$/, "") });
  }

  let res: Response;
  const tFetch0 = Date.now();
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    const elapsed = Date.now() - tFetch0;
    const isAbort =
      e instanceof Error &&
      (e.name === "AbortError" || detail.includes("aborted") || detail.includes("The operation was aborted"));
    if (isAbort) {
      console.log(LOG_LLM, `${rid} LLM request failed: timeout after ${timeoutMs}ms (elapsed ${elapsed}ms)`);
      return {
        ok: false,
        reason: "upstream_error",
        detail: `llm_fetch_timeout_${timeoutMs}ms`,
      };
    }
    console.log(LOG_LLM, `${rid} LLM request failed: network`, { detail, elapsedMs: elapsed });
    return { ok: false, reason: "upstream_error", detail };
  }

  console.log(LOG_LLM, `${rid} LLM HTTP response in ${Date.now() - tFetch0}ms`, { status: res.status });

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    console.log(LOG_LLM, `${rid} LLM request failed: response body not JSON`);
    return { ok: false, reason: "upstream_error", detail: `HTTP ${res.status}: not JSON` };
  }

  if (!res.ok) {
    console.log(LOG_LLM, `${rid} LLM request failed: HTTP`, res.status);
    return {
      ok: false,
      reason: "upstream_error",
      detail: `HTTP ${res.status}: ${JSON.stringify(data)}`,
    };
  }

  const rawText = extractOpenRouterMessageText(data);
  if (!rawText) {
    console.log(LOG_LLM, `${rid} LLM request failed: empty message content`);
    return { ok: false, reason: "invalid_response" };
  }

  const jsonStr = extractJsonContent(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    console.log(LOG_LLM, `${rid} LLM request failed: JSON parse from model text`, {
      preview: jsonStr.slice(0, 400),
    });
    return { ok: false, reason: "invalid_response", detail: "json_parse" };
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    console.log(LOG_LLM, `${rid} LLM request failed: root JSON is not an object`);
    return { ok: false, reason: "invalid_response", detail: "not_object" };
  }

  console.log(LOG_LLM, `${rid} LLM request success (raw keys)`, { keys: Object.keys(parsed as object) });

  return { ok: true, raw: parsed as Record<string, unknown> };
}
