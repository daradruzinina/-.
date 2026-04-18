/**
 * Продуктовая схема ParsedQuery (Epic 2): теги для поиска заведений + эвристики MVP.
 * LLM возвращает только семантический JSON (см. buildSystemPrompt); original/normalized/source добавляет backend.
 */

export const ALLOWED_INTENTS = [
  "date",
  "friends",
  "family",
  "work",
  "solo",
  "celebration",
] as const;

export const ALLOWED_PLACE_TYPES = ["restaurant", "cafe", "coffee", "bar", "fastfood"] as const;

export const ALLOWED_ATMOSPHERE = [
  "cozy",
  "romantic",
  "aesthetic",
  "lively",
  "casual",
  "premium",
] as const;

export const ALLOWED_DISTRICTS = [
  "center",
  "mirabad",
  "yunusabad",
  "chilanzar",
  "yakkasaray",
  "shaykhantakhur",
  "almazar",
  "uchtepa",
  "sergeli",
  "yashnabad",
] as const;

export const ALLOWED_NOISE = ["quiet", "moderate", "loud"] as const;
export const ALLOWED_TIME = ["morning", "afternoon", "evening", "night"] as const;
export const ALLOWED_BUDGET = ["low", "medium", "high"] as const;
export const ALLOWED_COMPANION = ["partner", "friends", "family", "alone", "colleagues"] as const;
export const ALLOWED_FEATURES = [
  "wifi",
  "outdoor",
  "view",
  "desserts",
  "live_music",
  "hookah",
] as const;

export type ParserSource = "remote" | "fallback";

/** Полный ответ POST /api/parse-query (как на mobile). */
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

const LOG_PARSE = "[parse-query]";

const ALLOWED_LLM_KEYS = new Set([
  "intents",
  "placeTypes",
  "atmosphere",
  "districts",
  "noiseLevel",
  "timeOfDay",
  "budget",
  "companion",
  "features",
]);

function emptySemantic(): Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource"> {
  return {
    intents: [],
    placeTypes: [],
    atmosphere: [],
    districts: [],
    noiseLevel: null,
    timeOfDay: null,
    budget: null,
    companion: null,
    features: [],
  };
}

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  if (value === null || value === undefined || typeof value !== "string") {
    return undefined;
  }
  return allowed.includes(value as T) ? (value as T) : undefined;
}

function filterArray<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: T[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const v = pick(item, allowed);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

/** Как на mobile: lowercase, trim, один пробел. */
export function normalizeQueryText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Нормализация районов из русского текста → только допустимые slug. */
const DISTRICT_FROM_TEXT: { re: RegExp; slug: (typeof ALLOWED_DISTRICTS)[number] }[] = [
  { re: /юнусабад/i, slug: "yunusabad" },
  { re: /чиланзар/i, slug: "chilanzar" },
  { re: /яккасарай/i, slug: "yakkasaray" },
  { re: /шайхантахур/i, slug: "shaykhantakhur" },
  { re: /альмазар|алмазар/i, slug: "almazar" },
  { re: /учтепа/i, slug: "uchtepa" },
  { re: /сергели/i, slug: "sergeli" },
  { re: /яшнабад/i, slug: "yashnabad" },
  { re: /миробод|мирабад/i, slug: "mirabad" },
  /** «центр» только как отдельное слово/фраза, не подстрока */
  { re: /в центре|центральн|(^|[\s.,])(центр)([\s.,]|$)/i, slug: "center" },
];

function inferDistrictsFromText(normalized: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const { re, slug } of DISTRICT_FROM_TEXT) {
    if (re.test(normalized) && !seen.has(slug)) {
      seen.add(slug);
      found.push(slug);
    }
  }
  return found;
}

/**
 * Контролируемые эвристики MVP (дополняют LLM, не заменяют union при merge).
 */
export function applyControlledInference(normalized: string): Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource"> {
  const s = emptySemantic();
  const q = normalized;

  for (const slug of inferDistrictsFromText(q)) {
    if (!s.districts.includes(slug)) {
      s.districts.push(slug);
    }
  }

  // Вдвоём / пара без обязательного «свидание»
  if (/вдвоем|вдвоём|на двоих|парнем|парня|парню|с парнем/i.test(q)) {
    s.companion = s.companion ?? "partner";
  }

  // Свидание / романтика
  if (/свидан|романт|девушк/i.test(q)) {
    s.intents.push("date");
    s.companion = "partner";
    s.atmosphere.push("romantic", "cozy");
    s.noiseLevel = s.noiseLevel ?? "quiet";
    if (!/бар|паб|клуб/i.test(q)) {
      s.placeTypes.push("cafe", "restaurant");
    }
  }

  // Друзья + вечер
  if (/с друзьями|друзья|компани/i.test(q)) {
    s.intents.push("friends");
    s.companion = s.companion ?? "friends";
    if (/вечер|вечером|ночь|ночью|потусовать|тусовк/i.test(q)) {
      s.timeOfDay = s.timeOfDay ?? "evening";
      s.atmosphere.push("lively");
      s.placeTypes.push("bar", "restaurant");
    }
  }

  // Семья
  if (/семь|дети|ребен|ребёнок/i.test(q)) {
    s.intents.push("family");
    s.companion = s.companion ?? "family";
  }

  // Работа / ноутбук
  if (/работ|ноутбук|ноут|встреч.*колл|коллег|laptop/i.test(q)) {
    s.intents.push("work");
    s.companion = s.companion ?? "colleagues";
    s.noiseLevel = s.noiseLevel ?? "quiet";
    s.features.push("wifi");
    s.placeTypes.push("coffee", "cafe");
    s.atmosphere.push("casual");
  }

  // Спокойно / тихо
  if (/спокойно|тихо|тихая|тихий|без шума|потише/i.test(q)) {
    s.noiseLevel = s.noiseLevel ?? "quiet";
    s.atmosphere.push("cozy");
    if (s.placeTypes.length === 0 && !/бар|клуб|fast/i.test(q)) {
      s.placeTypes.push("cafe", "restaurant");
    }
  }

  // Уют
  if (/уютн/i.test(q)) {
    s.atmosphere.push("cozy");
  }

  // Кофейня явно
  if (/кофейн|кофе(?!н)/i.test(q)) {
    if (!s.placeTypes.includes("coffee")) {
      s.placeTypes.push("coffee", "cafe");
    }
  }

  if (/ресторан/i.test(q)) {
    s.placeTypes.push("restaurant");
  }

  if (/шумн/i.test(q)) {
    s.noiseLevel = s.noiseLevel ?? "loud";
    s.atmosphere.push("lively");
  }

  // Бар
  if (/бар|коктейл|винн|паб/i.test(q)) {
    s.placeTypes.push("bar");
  }

  // Фастфуд
  if (/фастфуд|бургер|шаверм|донер|быстро поесть/i.test(q)) {
    s.placeTypes.push("fastfood");
  }

  // Праздник
  if (/день рожден|юбилей|праздну|торжеств/i.test(q)) {
    s.intents.push("celebration");
  }

  // Один
  if (/один|одна|соло|наедине с собой/i.test(q)) {
    s.intents.push("solo");
    s.companion = s.companion ?? "alone";
  }

  // День / время суток по словам
  if (/утром|завтрак/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "morning";
  } else if (/днем|днём|обед|полдень/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "afternoon";
  } else if (/вечером|вечер/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "evening";
  } else if (/ночью|ночь|после полуночи/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "night";
  }

  // Дедуп по каждому массиву
  const uniq = (arr: string[]) => [...new Set(arr)];
  s.intents = uniq(s.intents).filter((x) => ALLOWED_INTENTS.includes(x as (typeof ALLOWED_INTENTS)[number]));
  s.placeTypes = uniq(s.placeTypes).filter((x) =>
    ALLOWED_PLACE_TYPES.includes(x as (typeof ALLOWED_PLACE_TYPES)[number]),
  );
  s.atmosphere = uniq(s.atmosphere).filter((x) =>
    ALLOWED_ATMOSPHERE.includes(x as (typeof ALLOWED_ATMOSPHERE)[number]),
  );
  s.districts = uniq(s.districts).filter((x) =>
    ALLOWED_DISTRICTS.includes(x as (typeof ALLOWED_DISTRICTS)[number]),
  );
  s.features = uniq(s.features).filter((x) =>
    ALLOWED_FEATURES.includes(x as (typeof ALLOWED_FEATURES)[number]),
  );

  if (s.noiseLevel && !ALLOWED_NOISE.includes(s.noiseLevel as (typeof ALLOWED_NOISE)[number])) {
    s.noiseLevel = null;
  }
  if (s.timeOfDay && !ALLOWED_TIME.includes(s.timeOfDay as (typeof ALLOWED_TIME)[number])) {
    s.timeOfDay = null;
  }
  if (s.budget && !ALLOWED_BUDGET.includes(s.budget as (typeof ALLOWED_BUDGET)[number])) {
    s.budget = null;
  }
  if (s.companion && !ALLOWED_COMPANION.includes(s.companion as (typeof ALLOWED_COMPANION)[number])) {
    s.companion = null;
  }

  return s;
}

function logUnknownLlmKeys(raw: Record<string, unknown>, rid: string): void {
  const keys = Object.keys(raw);
  const unknown = keys.filter((k) => !ALLOWED_LLM_KEYS.has(k));
  if (unknown.length > 0) {
    console.log(LOG_PARSE, `${rid} LLM dropped unknown keys`, { unknown, samples: unknown.map((k) => [k, raw[k]]) });
  }
}

/** Извлекает только разрешённые поля; лишние ключи логируются. */
export function sanitizeLlmSemanticObject(raw: unknown, rid: string): Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource"> {
  const out = emptySemantic();
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return out;
  }
  const o = raw as Record<string, unknown>;
  logUnknownLlmKeys(o, rid);

  out.intents = filterArray(o.intents, ALLOWED_INTENTS);
  out.placeTypes = filterArray(o.placeTypes, ALLOWED_PLACE_TYPES);
  out.atmosphere = filterArray(o.atmosphere, ALLOWED_ATMOSPHERE);
  out.districts = filterArray(o.districts, ALLOWED_DISTRICTS);
  out.features = filterArray(o.features, ALLOWED_FEATURES);

  out.noiseLevel = pick(o.noiseLevel, ALLOWED_NOISE) ?? null;
  out.timeOfDay = pick(o.timeOfDay, ALLOWED_TIME) ?? null;
  out.budget = pick(o.budget, ALLOWED_BUDGET) ?? null;
  out.companion = pick(o.companion, ALLOWED_COMPANION) ?? null;

  return out;
}

function mergeStringArrays(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])];
}

function mergeNullable(llm: string | null, heur: string | null): string | null {
  return llm ?? heur ?? null;
}

/** LLM поверх эвристик: скаляры — LLM если валиден, иначе эвристика; массивы — union. */
export function mergeHeuristicAndLlm(
  heuristic: Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource">,
  llm: Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource">,
): Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource"> {
  return {
    intents: mergeStringArrays(heuristic.intents, llm.intents),
    placeTypes: mergeStringArrays(heuristic.placeTypes, llm.placeTypes),
    atmosphere: mergeStringArrays(heuristic.atmosphere, llm.atmosphere),
    districts: mergeStringArrays(heuristic.districts, llm.districts),
    noiseLevel: mergeNullable(llm.noiseLevel, heuristic.noiseLevel),
    timeOfDay: mergeNullable(llm.timeOfDay, heuristic.timeOfDay),
    budget: mergeNullable(llm.budget, heuristic.budget),
    companion: mergeNullable(llm.companion, heuristic.companion),
    features: mergeStringArrays(heuristic.features, llm.features),
  };
}

export function buildSystemPrompt(): string {
  const intents = ALLOWED_INTENTS.join(" | ");
  const placeTypes = ALLOWED_PLACE_TYPES.join(" | ");
  const atmosphere = ALLOWED_ATMOSPHERE.join(" | ");
  const districts = ALLOWED_DISTRICTS.join(" | ");
  const noise = ALLOWED_NOISE.join(" | ");
  const time = ALLOWED_TIME.join(" | ");
  const budget = ALLOWED_BUDGET.join(" | ");
  const companion = ALLOWED_COMPANION.join(" | ");
  const features = ALLOWED_FEATURES.join(" | ");

  return `Ты семантический парсер запросов о местах питания в Ташкенте (кафе, рестораны, бары).
Пользователь пишет по-русски (или смешанно). Ты возвращаешь ТОЛЬКО один JSON-объект без markdown, без текста до/после, без комментариев.

Разрешённые ключи (ровно эти имена; не добавляй mood, purpose, type, location и любые другие поля):
- "intents": массив строк из списка или []
- "placeTypes": массив строк из списка или []
- "atmosphere": массив строк из списка или []
- "districts": массив строк из списка или []
- "noiseLevel": одно из списка или null
- "timeOfDay": одно из списка или null
- "budget": одно из списка или null
- "companion": одно из списка или null
- "features": массив строк из списка или []

Всегда включи все девять ключей. Пустой массив [] если нет сигнала; null если не уверен.

Допустимые значения (только они; не выдумывай синонимы в JSON):
intents: ${intents}
placeTypes: ${placeTypes}
atmosphere: ${atmosphere}
districts: ${districts}
noiseLevel: ${noise} или null
timeOfDay: ${time} или null
budget: ${budget} или null
companion: ${companion} или null
features: ${features}

Правила сопоставления (ориентиры; значения в JSON строго из списков):
- свидание / романтика / «встреча с девушкой» → intents date; companion partner; atmosphere romantic, cozy; noiseLevel quiet; placeTypes cafe, restaurant если не просят бар
- «спокойно посидеть», тишина → noiseLevel quiet; atmosphere cozy; placeTypes cafe, restaurant
- с друзьями вечером → intents friends; companion friends; timeOfDay evening; atmosphere lively; placeTypes bar, restaurant
- работа / ноутбук / кофейня для работы → intents work; companion colleagues; noiseLevel quiet; placeTypes coffee, cafe; features wifi; atmosphere casual
- районы: центр → center; Мирабад/Миробод → mirabad; Юнусабад → yunusabad; Чиланзар → chilanzar; Яккасарай → yakkasaray; Шайхантахур → shaykhantakhur; Алмазар → almazar; Учтепа → uchtepa; Сергели → sergeli; Яшнабад → yashnabad

Если в запросе нет явного сигнала для поля — пустой массив или null. Не заполняй поля абстрактными словами вне схемы.`;
}
