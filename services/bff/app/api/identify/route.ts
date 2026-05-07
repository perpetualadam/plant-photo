import type { IdentifyKind, IdentifyRequest, IdentifyResponseBody, IdentifySuggestion } from '@plant-photo/api';
import { jsonResponse, corsHeaders } from '@/lib/cors';
import { getCached, setCached } from '@/lib/cache';
import { sha256Hex } from '@/lib/hash';
import {
  extractSuggestions,
  postInsectIdentification,
  postMushroomIdentification,
  type NormalizedSuggestion,
} from '@/lib/kindwise';
import {
  decodeIdentifyImage,
  extractPlantNetSuggestions,
  postPlantNetIdentification,
} from '@/lib/plantnet';
import { buildKindwiseEnrichment, fetchInatTaxon, fetchWikipediaSummary } from '@/lib/enrichment';
import { buildResponseSkeleton, survivalChecklist } from '@/lib/disclaimers';
import { lookupPetToxicity } from '@/lib/pet-toxic';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 1000 * 60 * 60 * 24;

const KINDS: IdentifyKind[] = ['plant', 'mushroom', 'insect'];

function mushroomOrInsectImages(imageBase64: string): string[] {
  const t = imageBase64.trim();
  if (t.startsWith('data:')) {
    const parts = t.split(',');
    return [parts[1] ?? parts[0]];
  }
  return [t];
}

function mapSuggestion(n: NormalizedSuggestion): IdentifySuggestion {
  return {
    scientificName: n.scientificName,
    probability: n.probability,
    commonNames: n.commonNames.length ? n.commonNames : undefined,
    taxonomy: n.taxonomy,
    edibility: n.edibility,
    psychoactive: n.psychoactive,
    characteristics: n.characteristics,
    plantToxicity: n.plantToxicity,
  };
}

function buildPetSafety(kind: IdentifyKind, top: IdentifySuggestion) {
  const curated = lookupPetToxicity(top.scientificName, kind);
  if (curated) {
    return {
      toxicToPets: curated.toxicToPets as boolean | 'unknown',
      notes: curated.notes,
      source: {
        label: 'Curated local list — verify with ASPCA / APCC or your vet',
        url: 'https://www.aspca.org/pet-care/animal-poison-control',
      },
    };
  }

  if (kind === 'plant' && top.plantToxicity) {
    return {
      toxicToPets: 'unknown' as const,
      notes: `General plant toxicity hint: ${top.plantToxicity}. Not a pet-specific diagnosis.`,
      source: {
        label: 'Pl@ntNet & companions',
        url: 'https://plantnet.org/',
      },
    };
  }

  if (kind === 'insect' && top.plantToxicity) {
    return {
      toxicToPets: 'unknown' as const,
      notes: `General hazard / toxicity hint from identification service: ${top.plantToxicity}. Not species-specific pet guidance; stings and bites are separate risks.`,
      source: {
        label: 'Kindwise',
        url: 'https://www.kindwise.com/',
      },
    };
  }

  if (kind === 'mushroom' && top.edibility && top.edibility !== 'edible') {
    return {
      toxicToPets: 'unknown' as const,
      notes: `Edibility class reported as “${top.edibility}”. Assume unsafe for pets and people unless an expert confirms.`,
      source: { label: 'Kindwise', url: 'https://www.kindwise.com/' },
    };
  }

  if (kind === 'insect') {
    return {
      toxicToPets: 'unknown' as const,
      notes:
        'Stings, bites, and allergic reactions are common with insects and arachnids. Do not let pets hunt or eat unknown bugs; seek veterinary care for facial swelling, vomiting after a sting, or breathing difficulty.',
      source: {
        label: 'ASPCA Animal Poison Control',
        url: 'https://www.aspca.org/pet-care/animal-poison-control',
      },
    };
  }

  return {
    toxicToPets: 'unknown' as const,
    notes:
      kind === 'plant'
        ? 'No curated pet entry. Check toxic plant lists or call a vet if your pet chewed foliage.'
        : 'Pet toxicity data is limited for fungi. Contact a vet immediately if ingestion is possible.',
    source: {
      label: 'ASPCA Animal Poison Control',
      url: 'https://www.aspca.org/pet-care/animal-poison-control',
    },
  };
}

export async function OPTIONS() {
  return new Response(null, { headers: corsHeaders });
}

export async function POST(req: Request) {
  let body: IdentifyRequest;
  try {
    body = (await req.json()) as IdentifyRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
    return jsonResponse({ error: 'imageBase64 is required' }, { status: 400 });
  }
  if (!KINDS.includes(body.kind)) {
    return jsonResponse({ error: 'kind must be plant, mushroom, or insect' }, { status: 400 });
  }

  const plantnetKey = process.env.PLANTNET_API_KEY;
  const mushKey = process.env.MUSHROOM_ID_API_KEY;
  const insectKey = process.env.INSECT_ID_API_KEY;
  const plantnetProject = process.env.PLANTNET_PROJECT?.trim() || 'all';

  if (body.kind === 'plant' && !plantnetKey) {
    return jsonResponse(
      {
        error:
          'Server missing PLANTNET_API_KEY. Create a key at https://my.plantnet.org/ (optional: PLANTNET_PROJECT, default all).',
      },
      { status: 503 }
    );
  }
  if (body.kind === 'mushroom' && !mushKey) {
    return jsonResponse(
      { error: 'Server missing MUSHROOM_ID_API_KEY. Add keys from https://admin.kindwise.com/' },
      { status: 503 }
    );
  }
  if (body.kind === 'insect' && !insectKey) {
    return jsonResponse(
      { error: 'Server missing INSECT_ID_API_KEY. Add keys from https://admin.kindwise.com/' },
      { status: 503 }
    );
  }

  const cacheKey = sha256Hex(`${body.kind}:${body.imageBase64}`);
  const cached = getCached<IdentifyResponseBody>(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cacheHit: true });
  }

  try {
    let extracted: {
      accessToken?: string;
      modelVersion?: string;
      isPlant?: number;
      suggestions: NormalizedSuggestion[];
    };

    if (body.kind === 'plant') {
      const { buffer, mime } = decodeIdentifyImage(body.imageBase64);
      const raw = await postPlantNetIdentification(buffer, mime, plantnetKey!, plantnetProject);
      extracted = extractPlantNetSuggestions(raw);
    } else {
      const raw =
        body.kind === 'mushroom'
          ? await postMushroomIdentification(mushroomOrInsectImages(body.imageBase64), mushKey!)
          : await postInsectIdentification(mushroomOrInsectImages(body.imageBase64), insectKey!);
      extracted = extractSuggestions(raw, body.kind);
    }

    const alts = extracted.suggestions.map(mapSuggestion);
    const top = alts[0];

    const skeleton = buildResponseSkeleton(body.kind, {
      accessToken: extracted.accessToken,
      modelVersion: extracted.modelVersion,
      isPlant: extracted.isPlant,
      topSuggestion: top,
      alternatives: alts.slice(1, 6),
      petSafety: top ? buildPetSafety(body.kind, top) : { toxicToPets: 'unknown' },
      survivalChecklist: survivalChecklist(body.kind, top?.scientificName),
    });

    const enrichments = [...skeleton.enrichments];
    if (top) {
      const [wiki, inat] = await Promise.all([
        fetchWikipediaSummary(top.scientificName),
        fetchInatTaxon(top.scientificName),
      ]);
      const kw = buildKindwiseEnrichment(top);
      if (kw) enrichments.push(kw);
      if (wiki) enrichments.push(wiki);
      if (inat) enrichments.push(inat);
    }

    if (body.kind === 'plant') {
      enrichments.push({
        type: 'curated',
        attribution: { label: 'Pl@ntNet', url: 'https://plantnet.org/' },
        excerpt:
          'Plant identification is provided by Pl@ntNet. Follow their terms, attribute images correctly if you reuse similar photos, and cite Pl@ntNet when publishing results.',
      });
    }

    enrichments.push({
      type: 'curated',
      attribution: { label: 'References & hotlines', url: 'https://www.poison.org/' },
      excerpt: [
        'US Poison Help: 1-800-222-1222 (US).',
        'ASPCA Animal Poison Control (US, fee may apply): https://www.aspca.org/pet-care/animal-poison-control',
        'For mushrooms: contact a local mycological society or certified identifier before eating.',
        'For serious sting reactions (breathing trouble, throat tightness): call emergency services.',
      ].join('\n'),
    });

    const payload: IdentifyResponseBody = { ...skeleton, enrichments };
    setCached(cacheKey, payload, CACHE_TTL_MS);
    return jsonResponse(payload);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Identification failed';
    return jsonResponse({ error: message }, { status: 502 });
  }
}
