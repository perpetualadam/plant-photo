import type { IdentifySuggestion, EnrichmentSource } from '@plant-photo/api';

export async function fetchWikipediaSummary(
  scientificName: string
): Promise<EnrichmentSource | null> {
  const title = scientificName.trim().replace(/\s+/g, '_');
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PlantPhotoBFF/1.0 (educational)' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
      title?: string;
    };
    if (!data.extract) return null;
    return {
      type: 'wikipedia',
      attribution: {
        label: 'Wikipedia',
        url: 'https://www.wikipedia.org/',
      },
      excerpt: data.extract,
      rawUrl: data.content_urls?.desktop?.page,
    };
  } catch {
    return null;
  }
}

type InatTaxon = {
  name?: string;
  preferred_common_name?: string;
  wikipedia_url?: string;
  conservation_status_name?: string;
  ancestors?: { name?: string; rank?: string }[];
};

export async function fetchInatTaxon(
  scientificName: string
): Promise<EnrichmentSource | null> {
  const q = encodeURIComponent(scientificName);
  const url = `https://api.inaturalist.org/v1/taxa?q=${q}&per_page=5&rank=species&is_active=true`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PlantPhotoBFF/1.0 (educational)' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: InatTaxon[] };
    const results = data.results || [];
    const exact =
      results.find((t) => (t.name || '').toLowerCase() === scientificName.toLowerCase()) ||
      results[0];
    if (!exact?.name) return null;

    const lines: string[] = [`Taxon: ${exact.name}`];
    if (exact.preferred_common_name) {
      lines.push(`Common name: ${exact.preferred_common_name}`);
    }
    if (exact.conservation_status_name) {
      lines.push(`Conservation: ${exact.conservation_status_name}`);
    }
    if (exact.wikipedia_url) {
      lines.push(`Wikipedia link: ${exact.wikipedia_url}`);
    }
    if (exact.ancestors?.length) {
      const chain = exact.ancestors
        .map((a) => (a.rank && a.name ? `${a.rank}: ${a.name}` : ''))
        .filter(Boolean)
        .slice(-6)
        .join(' → ');
      if (chain) lines.push(`Taxonomy chain: ${chain}`);
    }

    return {
      type: 'inaturalist',
      attribution: {
        label: 'iNaturalist',
        url: 'https://www.inaturalist.org/',
      },
      excerpt: lines.join('\n'),
      rawUrl: exact.wikipedia_url,
    };
  } catch {
    return null;
  }
}

export function buildKindwiseEnrichment(top: IdentifySuggestion): EnrichmentSource | null {
  const parts: string[] = [];
  if (top.plantToxicity) parts.push(`Toxicity / hazard (Kindwise): ${top.plantToxicity}`);
  if (top.edibility) parts.push(`Edibility (Kindwise): ${top.edibility}`);
  if (top.psychoactive !== undefined) {
    parts.push(`Psychoactive (Kindwise / Wikidata): ${top.psychoactive ? 'reported yes' : 'reported no'}`);
  }
  if (top.characteristics && Object.keys(top.characteristics).length) {
    parts.push(
      'Characteristics: ' +
        Object.entries(top.characteristics)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ')
    );
  }
  if (!parts.length) return null;
  return {
    type: 'kindwise',
    attribution: {
      label: 'Kindwise identification API',
      url: 'https://www.kindwise.com/',
    },
    excerpt: parts.join('\n'),
  };
}
