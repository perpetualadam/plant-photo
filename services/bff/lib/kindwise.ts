type SuggestionRaw = {
  name?: string;
  probability?: number;
  details?: Record<string, unknown>;
};

function pickCommonNames(details?: Record<string, unknown>): string[] {
  if (!details?.common_names) return [];
  const cn = details.common_names as Record<string, string[]>;
  const en = cn.en;
  if (Array.isArray(en)) return en;
  const first = Object.values(cn).flat();
  return first.slice(0, 8);
}

function pickTaxonomy(details?: Record<string, unknown>): Record<string, string> | undefined {
  const t = details?.taxonomy as Record<string, string> | undefined;
  if (!t || typeof t !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(t)) {
    if (typeof v === 'string' && v.length) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function pickCharacteristics(details?: Record<string, unknown>): Record<string, string> | undefined {
  const ch = details?.characteristic as Record<string, string> | undefined;
  if (!ch) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(ch)) {
    if (typeof v === 'string') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export type KindwiseSubject = 'mushroom' | 'insect';

export type NormalizedSuggestion = {
  scientificName: string;
  probability: number;
  commonNames: string[];
  taxonomy?: Record<string, string>;
  edibility?: string;
  psychoactive?: boolean;
  characteristics?: Record<string, string>;
  plantToxicity?: string;
};

export function normalizeSuggestion(raw: SuggestionRaw, kind: KindwiseSubject): NormalizedSuggestion {
  const name = raw.name || 'Unknown';
  const prob = typeof raw.probability === 'number' ? raw.probability : 0;
  const details = raw.details;
  const commonNames = pickCommonNames(details);
  const taxonomy = pickTaxonomy(details);
  let edibility: string | undefined;
  let psychoactive: boolean | undefined;
  let plantToxicity: string | undefined;

  if (kind === 'mushroom') {
    if (typeof details?.edibility === 'string') edibility = details.edibility;
    if (typeof details?.psychoactive === 'boolean') psychoactive = details.psychoactive;
  } else if (kind === 'insect') {
    if (typeof details?.toxicity === 'string') plantToxicity = details.toxicity;
  }

  return {
    scientificName: name,
    probability: prob,
    commonNames,
    taxonomy,
    edibility,
    psychoactive,
    characteristics: pickCharacteristics(details),
    plantToxicity,
  };
}

export function extractSuggestions(payload: unknown, kind: KindwiseSubject): {
  accessToken?: string;
  modelVersion?: string;
  isPlant?: number;
  suggestions: NormalizedSuggestion[];
} {
  if (!payload || typeof payload !== 'object') {
    return { suggestions: [] };
  }
  const p = payload as Record<string, unknown>;
  const result = p.result as Record<string, unknown> | undefined;
  const classification = result?.classification as Record<string, unknown> | undefined;
  const rawList = classification?.suggestions as SuggestionRaw[] | undefined;
  const suggestions = Array.isArray(rawList)
    ? rawList.map((r) => normalizeSuggestion(r, kind))
    : [];

  return {
    accessToken: typeof p.access_token === 'string' ? p.access_token : undefined,
    modelVersion: typeof p.model_version === 'string' ? p.model_version : undefined,
    isPlant: undefined,
    suggestions,
  };
}

export async function postMushroomIdentification(
  images: string[],
  apiKey: string
): Promise<unknown> {
  const qs = new URLSearchParams({
    details:
      'common_names,url,taxonomy,edibility,characteristic,psychoactive,gbif_id,wiki_description',
  });
  const res = await fetch(`https://mushroom.kindwise.com/api/v1/identification?${qs}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Key': apiKey,
    },
    body: JSON.stringify({
      images,
      similar_images: true,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Mushroom.id error ${res.status}: ${t.slice(0, 400)}`);
  }
  return res.json();
}

export async function postInsectIdentification(images: string[], apiKey: string): Promise<unknown> {
  const qs = new URLSearchParams({
    details: 'common_names,url,taxonomy,gbif_id,wiki_description,description',
  });
  const res = await fetch(`https://insect.kindwise.com/api/v1/identification?${qs}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Key': apiKey,
    },
    body: JSON.stringify({
      images,
      similar_images: true,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Insect.id error ${res.status}: ${t.slice(0, 400)}`);
  }
  return res.json();
}
