import petData from '@/data/pet-toxic.json';

export type PetToxicEntry = {
  names: string[];
  toxicToPets: boolean;
  notes: string;
};

type PetDataFile = {
  plants: PetToxicEntry[];
  mushrooms: PetToxicEntry[];
  insects: PetToxicEntry[];
};

const data = petData as PetDataFile;

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function tokens(name: string): string[] {
  return norm(name)
    .split(/\s+/)
    .filter(Boolean);
}

export function lookupPetToxicity(
  scientificName: string,
  kind: 'plant' | 'mushroom' | 'insect'
): { toxicToPets: boolean; notes: string } | null {
  const list = kind === 'mushroom' ? data.mushrooms : kind === 'insect' ? data.insects : data.plants;
  const sci = norm(scientificName);
  const sciTokens = new Set(tokens(scientificName));

  for (const entry of list) {
    for (const alias of entry.names) {
      const a = norm(alias);
      if (sci === a || sci.startsWith(`${a} `) || sci.endsWith(` ${a}`)) {
        return { toxicToPets: entry.toxicToPets, notes: entry.notes };
      }
      if (a.split(/\s+/).length === 1 && sciTokens.has(a)) {
        return { toxicToPets: entry.toxicToPets, notes: entry.notes };
      }
    }
  }
  return null;
}
