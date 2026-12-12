export const CANONICAL_STAGES = [
  'Pre-seed',
  'Seed',
  'Early Stage',
  'Series A',
  'Series B',
  'Series C',
  'Series D+',
  'Growth',
  'Late Stage',
  'Angel',
  'Bridge',
  'Pre-IPO'
] as const;

export type CanonicalStage = typeof CANONICAL_STAGES[number];

const STAGE_ORDER: Record<string, number> = {
  'Pre-seed': 10,
  'Seed': 20,
  'Early Stage': 30,
  'Series A': 40,
  'Series B': 50,
  'Series C': 60,
  'Series D+': 70,
  'Growth': 80,
  'Late Stage': 90,
  'Angel': 100,
  'Bridge': 110,
  'Pre-IPO': 120,
};

/**
 * Normalizes a raw stage string into a canonical stage name.
 * Handles variants like:
 * - "pre-seed", "Pre-Seed", "preseed", "Pre Seed", "Pre-seed Stage" -> "Pre-seed"
 * - "seed", "SEED", "Seed stage", "Seed Stage", "Seed-Stage" -> "Seed"
 * - "early stage", "Early-Stage", "Early Stage Venture", "Early" -> "Early Stage"
 * - "series a", "series A", "Series A Stage", "Series-A" -> "Series A"
 * - "series b", "Series B Stage", "Series-B" -> "Series B"
 * - "series c", "Series C Stage", "Series-C" -> "Series C"
 * - "series d", "series d+", "series e", "Series D Stage", "Series D and Beyond" -> "Series D+"
 * - "growth", "growth stage", "growth equity", "expansion" -> "Growth"
 * - "late stage", "late-stage", "Late-Stage" -> "Late Stage"
 * - "angel", "angel investor", "angels" -> "Angel"
 * - "bridge", "bridge loan", "mezzanine" -> "Bridge"
 * - "ipo", "pre-ipo", "public" -> "Pre-IPO"
 */
export function normalizeSingleStage(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Remove outer quotes and redundant whitespace
  const cleaned = trimmed.replace(/^["'\s]+|["'\s]+$/g, '');
  const lower = cleaned.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');

  if (/^pre\s*seed/i.test(lower) || lower === 'preseed') return 'Pre-seed';
  if (/^seed(\s+stage)?$/i.test(lower) || lower === 'seed') return 'Seed';
  if (/^early(\s+stage)?(\s+venture)?$/i.test(lower) || lower === 'early') return 'Early Stage';
  if (/^series\s*a(\s+stage)?$/i.test(lower) || lower === 'series a' || lower === 'seriesa') return 'Series A';
  if (/^series\s*b(\s+stage)?$/i.test(lower) || lower === 'series b' || lower === 'seriesb') return 'Series B';
  if (/^series\s*c(\s+stage)?$/i.test(lower) || lower === 'series c' || lower === 'seriesc') return 'Series C';
  if (/^series\s*[d-z](\+)?(\s+stage)?$/i.test(lower) || /^series\s*d/i.test(lower) || lower.includes('series d')) return 'Series D+';
  if (/^growth(\s+stage|\s+equity)?$/i.test(lower) || lower === 'expansion') return 'Growth';
  if (/^late(\s+stage)?$/i.test(lower)) return 'Late Stage';
  if (/^angel(\s+investor|\s+round)?$/i.test(lower)) return 'Angel';
  if (/^bridge/i.test(lower) || lower === 'mezzanine') return 'Bridge';
  if (/^ipo|pre\s*ipo/i.test(lower)) return 'Pre-IPO';

  // Capitalize words properly if custom
  return cleaned
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes an array (or delimited string) of stages into a deduplicated, canonical array.
 * Handles split delimiters: commas, slashes, ampersands, semicolons, words like "and", "to", "&".
 */
export function normalizeStages(stagesInput: string[] | string | undefined | null): string[] {
  if (!stagesInput) return [];
  const rawList: string[] = Array.isArray(stagesInput)
    ? stagesInput
    : typeof stagesInput === 'string'
      ? [stagesInput]
      : [];

  const stageSet = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'string') continue;
    // Split by comma, slash, semicolon, pipe, or words like " to ", " and ", " & "
    const tokens = item.split(/[,/;&|]+|\band\b|\bto\b|\s+&\s+/i);
    for (const token of tokens) {
      const normalized = normalizeSingleStage(token);
      if (normalized) {
        stageSet.add(normalized);
      }
    }
  }

  return sortStages(Array.from(stageSet));
}

/**
 * Sorts stages array in logical venture lifecycle order:
 * Pre-seed -> Seed -> Early Stage -> Series A -> Series B -> Series C -> Series D+ -> Growth -> Late Stage -> Angel -> Bridge -> Pre-IPO
 */
export function sortStages(stages: string[]): string[] {
  return [...stages].sort((a, b) => {
    const orderA = STAGE_ORDER[a] ?? 999;
    const orderB = STAGE_ORDER[b] ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b);
  });
}

/**
 * Checks if an investor's stages match a selected stage filter (tolerant to case, spacing, synonyms).
 */
export function matchesStage(investorStages: string[] | undefined | null, selectedStage: string): boolean {
  if (!selectedStage || selectedStage === 'all') return true;
  if (!investorStages || investorStages.length === 0) return false;
  
  const normalizedSelected = normalizeSingleStage(selectedStage);
  const normalizedInvestorStages = normalizeStages(investorStages);
  
  if (normalizedSelected) {
    return normalizedInvestorStages.includes(normalizedSelected);
  }
  
  return normalizedInvestorStages.some(s => s.toLowerCase() === selectedStage.toLowerCase());
}
