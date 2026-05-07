import type { IdentifyKind, IdentifyResponseBody } from '@plant-photo/api';

export function baseDisclaimers(): string[] {
  return [
    'This app does not replace expert identification. Many toxic plants, mushrooms, and stinging or venomous insects have look-alikes.',
    'Do not eat wild plants or mushrooms based solely on an algorithmic match. Do not handle live insects for ID if stings or bites are a risk.',
    'Pet safety notes are educational and incomplete; they are not veterinary advice. Contact a veterinarian or pet poison hotline if you suspect ingestion or a serious sting or bite reaction.',
    'In emergencies (human or animal), contact local emergency services or a poison control center.',
  ];
}

export function survivalChecklist(kind: IdentifyKind, topName?: string): string[] {
  const label = topName ? `"${topName}"` : 'this organism';
  if (kind === 'mushroom') {
    return [
      `Treat ${label} as unidentified until an expert confirms spore print, staining, habitat, and seasonal traits.`,
      'Photograph cap, gills/pores, stem base (including volva/rings), and habitat; note trees nearby.',
      'Never mix survival foraging assumptions with app probabilities — poisoning can be delayed and fatal.',
    ];
  }
  if (kind === 'insect') {
    return [
      `Treat ${label} as unidentified until habitat, size (use a reference), markings, and behavior match trusted keys or an entomologist.`,
      'Do not pick up unknown bees, wasps, spiders, caterpillars, or brightly patterned larvae; photograph from a safe distance.',
      'Seek urgent care for severe sting reactions (throat swelling, trouble breathing, widespread hives).',
    ];
  }
  return [
    `Verify ${label} with a regional field guide, extension service, or botanist before relying on it.`,
    'Check leaf arrangement, flowers, fruits, sap, smell, and habitat; toxic look-alikes are common.',
    'Assume unknown plants are unsafe for food or medicine unless a qualified expert agrees.',
  ];
}

export function buildResponseSkeleton(
  kind: IdentifyKind,
  partial: Partial<IdentifyResponseBody>
): IdentifyResponseBody {
  return {
    kind,
    alternatives: [],
    enrichments: [],
    petSafety: { toxicToPets: 'unknown' },
    survivalChecklist: survivalChecklist(kind, partial.topSuggestion?.scientificName),
    disclaimers: baseDisclaimers(),
    ...partial,
  };
}
