export type IdentifyKind = 'plant' | 'mushroom' | 'insect';

export type IdentifyRequest = {
  kind: IdentifyKind;
  /** Base64 image with or without data URL prefix */
  imageBase64: string;
};

export type SourceAttribution = {
  label: string;
  url?: string;
};

export type EnrichmentSource = {
  type: 'wikipedia' | 'inaturalist' | 'kindwise' | 'curated';
  attribution: SourceAttribution;
  excerpt?: string;
  rawUrl?: string;
};

export type PetSafetyHint = {
  toxicToPets: boolean | 'unknown';
  notes?: string;
  source?: SourceAttribution;
};

export type IdentifySuggestion = {
  scientificName: string;
  probability: number;
  commonNames?: string[];
  taxonomy?: Record<string, string>;
  edibility?: string;
  psychoactive?: boolean;
  characteristics?: Record<string, string>;
  /** Kindwise plant toxicity text when available */
  plantToxicity?: string;
};

export type IdentifyResponseBody = {
  kind: IdentifyKind;
  accessToken?: string;
  modelVersion?: string;
  topSuggestion?: IdentifySuggestion;
  alternatives: IdentifySuggestion[];
  isPlant?: number;
  enrichments: EnrichmentSource[];
  petSafety: PetSafetyHint;
  survivalChecklist: string[];
  disclaimers: string[];
  cacheHit?: boolean;
  error?: string;
};

export type IdentifyResult =
  | { ok: true; data: IdentifyResponseBody }
  | { ok: false; status: number; message: string };

export async function identifySpecies(
  bffBaseUrl: string,
  body: IdentifyRequest
): Promise<IdentifyResult> {
  const url = `${bffBaseUrl.replace(/\/$/, '')}/api/identify`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as IdentifyResponseBody & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: json.error || res.statusText || 'Request failed',
      };
    }
    return { ok: true, data: json };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Network error';
    return { ok: false, status: 0, message };
  }
}
