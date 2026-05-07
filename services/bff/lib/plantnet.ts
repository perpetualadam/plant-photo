import type { NormalizedSuggestion } from '@/lib/kindwise';

/** Decode data URL or raw base64 into buffer + mime (default image/jpeg). */
export function decodeIdentifyImage(imageBase64: string): { buffer: Buffer; mime: string } {
  const t = imageBase64.trim();
  const dataMatch = t.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (dataMatch) {
    const mime = dataMatch[1].toLowerCase();
    const b64 = dataMatch[2].replace(/\s/g, '');
    return { buffer: Buffer.from(b64, 'base64'), mime };
  }
  return { buffer: Buffer.from(t.replace(/\s/g, ''), 'base64'), mime: 'image/jpeg' };
}

export async function postPlantNetIdentification(
  buffer: Buffer,
  mimeType: string,
  apiKey: string,
  project: string
): Promise<unknown> {
  const safeMime = mimeType.toLowerCase().includes('png') ? 'image/png' : 'image/jpeg';
  const ext = safeMime.includes('png') ? 'png' : 'jpeg';

  const url = new URL(`https://my-api.plantnet.org/v2/identify/${encodeURIComponent(project)}`);
  url.searchParams.set('api-key', apiKey);
  url.searchParams.set('lang', 'en');

  const form = new FormData();
  const body = new Blob([new Uint8Array(buffer)], { type: safeMime });
  form.append('images', body, `specimen.${ext}`);

  const res = await fetch(url.toString(), { method: 'POST', body: form });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Pl@ntNet error ${res.status}: ${text.slice(0, 400)}`);
  }
  return res.json();
}

type PlantNetSpecies = {
  scientificNameWithoutAuthor?: string;
  scientificNameAuthorship?: string;
  scientificName?: string;
  commonNames?: string[];
  genus?: { scientificNameWithoutAuthor?: string };
  family?: { scientificNameWithoutAuthor?: string };
};

type PlantNetResultRow = {
  score?: number;
  species?: PlantNetSpecies;
};

export function extractPlantNetSuggestions(payload: unknown): {
  accessToken?: string;
  modelVersion?: string;
  isPlant?: number;
  suggestions: NormalizedSuggestion[];
} {
  if (!payload || typeof payload !== 'object') {
    return { suggestions: [] };
  }
  const p = payload as Record<string, unknown>;
  const results = p.results as PlantNetResultRow[] | undefined;
  const version = typeof p.version === 'string' ? p.version : undefined;

  const suggestions: NormalizedSuggestion[] = [];
  if (!Array.isArray(results)) {
    return { modelVersion: version, suggestions: [] };
  }

  for (const r of results) {
    const sp = r.species;
    if (!sp) continue;
    const sci = sp.scientificNameWithoutAuthor?.trim();
    if (!sci) continue;
    const score = typeof r.score === 'number' ? r.score : 0;
    const commonNames = Array.isArray(sp.commonNames)
      ? sp.commonNames.filter((x): x is string => typeof x === 'string').slice(0, 10)
      : [];

    const taxonomy: Record<string, string> = {};
    const genus = sp.genus?.scientificNameWithoutAuthor;
    const family = sp.family?.scientificNameWithoutAuthor;
    if (genus) taxonomy.genus = genus;
    if (family) taxonomy.family = family;

    suggestions.push({
      scientificName: sci,
      probability: score,
      commonNames,
      taxonomy: Object.keys(taxonomy).length ? taxonomy : undefined,
    });
  }

  return {
    modelVersion: version,
    suggestions,
  };
}
