import { parseQuery } from "../../query-understanding/query-parser";
import { parseQueryRemote } from "../../query-understanding/parse-query-remote";
import type { ParsedQuery } from "../../query-understanding/types";

const LOG = "[query-parse]";

/**
 * Режим только для проверки AI: fallback отключён.
 * В `.env`: EXPO_PUBLIC_DEBUG_AI_ONLY=1
 */
function isDebugAiOnly(): boolean {
  const v = process.env.EXPO_PUBLIC_DEBUG_AI_ONLY;
  return v === "1" || v === "true";
}

/**
 * Сначала remote (AI через backend), при любой проблеме — локальный rule-based парсер
 * (если не включён EXPO_PUBLIC_DEBUG_AI_ONLY).
 */
export async function submitQuery(originalQuery: string): Promise<ParsedQuery> {
  const trimmed = originalQuery.trim();
  if (trimmed.length === 0) {
    throw new Error("Пустой запрос");
  }

  try {
    return await parseQueryRemote(originalQuery);
  } catch (remoteError) {
    const detail = remoteError instanceof Error ? remoteError.message : String(remoteError);
    console.log(LOG, "remote parser failed (caught in submitQuery)", detail);

    if (isDebugAiOnly()) {
      throw new Error(
        `[AI-only] Remote не сработал: ${detail}. Fallback отключён (EXPO_PUBLIC_DEBUG_AI_ONLY). Смотрите логи [query-parse].`,
      );
    }

    console.log(LOG, "fallback parser started");
    const parsed = parseQuery(originalQuery);
    console.log(LOG, "fallback parser success", { parserSource: parsed.parserSource });
    return parsed;
  }
}
