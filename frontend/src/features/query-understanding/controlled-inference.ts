/**
 * Дублирует backend/src/parsed-query.ts applyControlledInference для локального parseQuery.
 * При изменении правил — синхронизировать с backend.
 */

import type { ParsedQuery } from "./types";

const ALLOWED_INTENTS = [
  "date",
  "friends",
  "family",
  "work",
  "solo",
  "celebration",
] as const;

const ALLOWED_PLACE_TYPES = ["restaurant", "cafe", "coffee", "bar", "fastfood"] as const;

const ALLOWED_ATMOSPHERE = [
  "cozy",
  "romantic",
  "aesthetic",
  "lively",
  "casual",
  "premium",
] as const;

const ALLOWED_DISTRICTS = [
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

const ALLOWED_NOISE = ["quiet", "moderate", "loud"] as const;
const ALLOWED_TIME = ["morning", "afternoon", "evening", "night"] as const;
const ALLOWED_BUDGET = ["low", "medium", "high"] as const;
const ALLOWED_COMPANION = ["partner", "friends", "family", "alone", "colleagues"] as const;
const ALLOWED_FEATURES = ["wifi", "outdoor", "view", "desserts", "live_music", "hookah"] as const;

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

export function applyControlledInference(normalized: string): Omit<ParsedQuery, "originalQuery" | "normalizedQuery" | "parserSource"> {
  const s = emptySemantic();
  const q = normalized;

  for (const slug of inferDistrictsFromText(q)) {
    if (!s.districts.includes(slug)) {
      s.districts.push(slug);
    }
  }

  if (/вдвоем|вдвоём|на двоих|парнем|парня|парню|с парнем/i.test(q)) {
    s.companion = s.companion ?? "partner";
  }

  if (/свидан|романт|девушк/i.test(q)) {
    s.intents.push("date");
    s.companion = "partner";
    s.atmosphere.push("romantic", "cozy");
    s.noiseLevel = s.noiseLevel ?? "quiet";
    if (!/бар|паб|клуб/i.test(q)) {
      s.placeTypes.push("cafe", "restaurant");
    }
  }

  if (/с друзьями|друзья|компани/i.test(q)) {
    s.intents.push("friends");
    s.companion = s.companion ?? "friends";
    if (/вечер|вечером|ночь|ночью|потусовать|тусовк/i.test(q)) {
      s.timeOfDay = s.timeOfDay ?? "evening";
      s.atmosphere.push("lively");
      s.placeTypes.push("bar", "restaurant");
    }
  }

  if (/семь|дети|ребен|ребёнок/i.test(q)) {
    s.intents.push("family");
    s.companion = s.companion ?? "family";
  }

  if (/работ|ноутбук|ноут|встреч.*колл|коллег|laptop/i.test(q)) {
    s.intents.push("work");
    s.companion = s.companion ?? "colleagues";
    s.noiseLevel = s.noiseLevel ?? "quiet";
    s.features.push("wifi");
    s.placeTypes.push("coffee", "cafe");
    s.atmosphere.push("casual");
  }

  if (/спокойно|тихо|тихая|тихий|без шума|потише/i.test(q)) {
    s.noiseLevel = s.noiseLevel ?? "quiet";
    s.atmosphere.push("cozy");
    if (s.placeTypes.length === 0 && !/бар|клуб|fast/i.test(q)) {
      s.placeTypes.push("cafe", "restaurant");
    }
  }

  if (/уютн/i.test(q)) {
    s.atmosphere.push("cozy");
  }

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

  if (/бар|коктейл|винн|паб/i.test(q)) {
    s.placeTypes.push("bar");
  }

  if (/фастфуд|бургер|шаверм|донер|быстро поесть/i.test(q)) {
    s.placeTypes.push("fastfood");
  }

  if (/день рожден|юбилей|праздну|торжеств/i.test(q)) {
    s.intents.push("celebration");
  }

  if (/один|одна|соло|наедине с собой/i.test(q)) {
    s.intents.push("solo");
    s.companion = s.companion ?? "alone";
  }

  if (/утром|завтрак/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "morning";
  } else if (/днем|днём|обед|полдень/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "afternoon";
  } else if (/вечером|вечер/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "evening";
  } else if (/ночью|ночь|после полуночи/i.test(q)) {
    s.timeOfDay = s.timeOfDay ?? "night";
  }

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
