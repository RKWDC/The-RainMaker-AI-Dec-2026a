import type { Investor } from '../types';
import { normalizeStages, sortStages } from './stageUtils';
import stringSimilarity from 'string-similarity';

/**
 * Strips accidental malformed wrapper characters while preserving valid
 * balanced parentheses in firm names such as "BOND (Bond Capital)" or "DCVC (Data Collective)".
 * e.g. {"Venture Capital"] -> Venture Capital
 *      ["Seed"} -> Seed
 *      '{"8VC"}' -> 8VC
 */
export function cleanMalformedString(val: any): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (!str) return '';

  let prev = '';
  // Iteratively strip braces, square brackets, quotes, backticks, and backslashes from edges
  while (str !== prev && str.length > 0) {
    prev = str;
    str = str.replace(/^[{\["'`\\]+/, '').replace(/[}\]"'`\\]+$/, '').trim();
    // Only strip unmatched stray parentheses at outer edges
    if (str.startsWith(')') && !str.includes('(')) {
      str = str.slice(1).trim();
    }
    if (str.endsWith('(') && !str.includes(')')) {
      str = str.slice(0, -1).trim();
    }
  }

  // Collapse multiple internal whitespaces
  str = str.replace(/\s+/g, ' ');
  return str;
}

/**
 * Parse string check size like "$1.5M", "$500k", "1,000,000" into clean number
 */
export function parseCheckSizeValue(val: any): number | undefined {
  if (typeof val === 'number') return isNaN(val) ? undefined : val;
  if (!val) return undefined;
  const str = cleanMalformedString(val).toLowerCase().replace(/[$,]/g, '');
  if (!str) return undefined;

  if (str.endsWith('m') || str.endsWith('mm')) {
    const num = parseFloat(str.replace(/m+/, ''));
    return isNaN(num) ? undefined : Math.round(num * 1000000);
  }
  if (str.endsWith('k')) {
    const num = parseFloat(str.replace('k', ''));
    return isNaN(num) ? undefined : Math.round(num * 1000);
  }
  if (str.endsWith('b')) {
    const num = parseFloat(str.replace('b', ''));
    return isNaN(num) ? undefined : Math.round(num * 1000000000);
  }

  const num = parseFloat(str);
  return isNaN(num) ? undefined : Math.round(num);
}

/**
 * Normalizes investor type items and fixes abbreviation/bracket pollution
 */
export function normalizeInvestorTypes(types: any): string[] {
  let rawList: string[] = [];
  if (Array.isArray(types)) {
    rawList = types.map(t => String(t));
  } else if (typeof types === 'string' && types.trim()) {
    const cleanedJson = types.trim();
    if (cleanedJson.startsWith('[') && cleanedJson.endsWith(']')) {
      try {
        const parsed = JSON.parse(cleanedJson);
        if (Array.isArray(parsed)) {
          rawList = parsed.map(t => String(t));
        }
      } catch {
        rawList = cleanedJson.slice(1, -1).split(/[,;]/);
      }
    } else {
      rawList = types.split(/[,;/]/);
    }
  }

  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawList) {
    const cleaned = cleanMalformedString(raw);
    if (!cleaned) continue;

    const lower = cleaned.toLowerCase();
    let canonical = cleaned;

    if (lower === 'vc' || lower === 'venture capital' || lower === 'venture capital firm' || lower === 'venture capital fund') {
      canonical = 'Venture Capital';
    } else if (lower === 'pe' || lower === 'private equity' || lower === 'private equity firm') {
      canonical = 'Private Equity';
    } else if (lower === 'cvc' || lower === 'corporate vc' || lower === 'corporate venture capital') {
      canonical = 'Corporate Venture Capital';
    } else if (lower === 'growth' || lower === 'growth equity' || lower === 'growth capital') {
      canonical = 'Growth Equity';
    } else if (lower === 'angel' || lower === 'angels' || lower === 'angel investor' || lower === 'angel group') {
      canonical = 'Angel';
    } else if (lower === 'accelerator' || lower === 'incubator' || lower === 'startup accelerator') {
      canonical = 'Accelerator';
    } else if (lower === 'syndicate' || lower === 'angel syndicate') {
      canonical = 'Syndicate';
    } else if (lower === 'family office' || lower === 'single family office' || lower === 'multi family office') {
      canonical = 'Family Office';
    } else if (lower === 'venture debt' || lower === 'debt') {
      canonical = 'Venture Debt';
    } else if (lower === 'sovereign wealth' || lower === 'sovereign wealth fund' || lower === 'swf') {
      canonical = 'Sovereign Wealth Fund';
    } else {
      // Preserve short acronyms like SBIC, BDC, LMM
      const isShortAcronym = cleaned === cleaned.toUpperCase() && cleaned.length <= 5 && /^[A-Z0-9/&+-]+$/.test(cleaned);
      if (!isShortAcronym && (cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase())) {
        canonical = cleaned.replace(/\b\w+/g, txt => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
      }
    }

    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(canonical);
    }
  }

  return result.length > 0 ? result : ['Venture Capital'];
}

/**
 * Normalizes stages array, cleans brackets, uses canonical stageUtils
 */
export function normalizeStagesList(stages: any): string[] {
  let rawList: string[] = [];
  if (Array.isArray(stages)) {
    rawList = stages.map(s => String(s));
  } else if (typeof stages === 'string' && stages.trim()) {
    const trimmed = stages.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) rawList = parsed.map(s => String(s));
      } catch {
        rawList = trimmed.slice(1, -1).split(/[,;]/);
      }
    } else {
      rawList = stages.split(/[,;/]/);
    }
  }

  const cleanedRaw = rawList.map(s => cleanMalformedString(s)).filter(Boolean);
  const normalized = normalizeStages(cleanedRaw);
  const sorted = sortStages(normalized);
  return sorted.length > 0 ? sorted : ['Seed', 'Series A'];
}

/**
 * Normalizes sectors array, cleaning malformed brackets and deduplicating
 * while preserving legitimate acronyms like "AI/ML", "IT/OT", "B2B/SaaS", "AR/VR".
 */
export function normalizeSectorsList(sectors: any): string[] {
  let rawList: string[] = [];
  if (Array.isArray(sectors)) {
    rawList = sectors.map(s => String(s));
  } else if (typeof sectors === 'string' && sectors.trim()) {
    const trimmed = sectors.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) rawList = parsed.map(s => String(s));
      } catch {
        rawList = trimmed.slice(1, -1).split(/[,;]/);
      }
    } else {
      rawList = sectors.split(/[,;]/);
    }
  }

  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawList) {
    const cleaned = cleanMalformedString(raw);
    if (!cleaned) continue;

    let canonical = cleaned;
    const slashTokens = cleaned.split(/[\/&]/).map(t => t.trim()).filter(Boolean);
    const isAllShortAcronyms =
      cleaned === cleaned.toUpperCase() &&
      slashTokens.length > 0 &&
      slashTokens.every(t => t.length <= 4 && /^[A-Z0-9+-]+$/.test(t));

    if (!isAllShortAcronyms && (cleaned === cleaned.toLowerCase() || (cleaned === cleaned.toUpperCase() && cleaned.length > 6))) {
      canonical = cleaned.replace(/\b\w+/g, txt => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
    }

    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(canonical);
    }
  }

  return result.length > 0 ? result : ['Technology'];
}

/**
 * Normalizes website URL, ensuring https protocol and removing brackets
 */
export function normalizeWebsiteUrl(url: any): string | undefined {
  if (!url) return undefined;
  let clean = cleanMalformedString(url).replace(/\s+/g, '');
  if (!clean) return undefined;

  clean = clean.replace(/\/+$/, '');

  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `https://${clean}`;
  } else if (clean.startsWith('http://')) {
    clean = clean.replace(/^http:\/\//, 'https://');
  }

  return clean;
}

export interface FieldCorrection {
  field: string;
  before: string;
  after: string;
  reason: string;
}

export interface InvestorCorrectionItem {
  id: string;
  investorId: string;
  investorName: string;
  correction: FieldCorrection;
}

/**
 * Cleans a single investor record and reports all corrections made.
 * If `allowedFields` is provided, only corrections whose `field` is in the set are applied.
 */
export function cleanInvestorRecord(
  inv: Investor,
  allowedFields?: Set<string>
): {
  cleaned: Investor;
  corrections: FieldCorrection[];
} {
  const corrections: FieldCorrection[] = [];
  const updated: Investor = { ...inv };
  const canApply = (field: string) => !allowedFields || allowedFields.has(field);

  // 1. Canonical Name
  const origName = inv.canonicalName || '';
  const cleanName = cleanMalformedString(origName);
  if (cleanName && cleanName !== origName && canApply('canonicalName')) {
    corrections.push({
      field: 'canonicalName',
      before: origName,
      after: cleanName,
      reason: 'Cleaned bracket / quote pollution in investor name'
    });
    updated.canonicalName = cleanName;
  }

  // 2. Investor Types (e.g. {"Venture Capital"] -> Venture Capital)
  const origTypesStr = JSON.stringify(inv.investorTypes || []);
  const cleanTypes = normalizeInvestorTypes(inv.investorTypes);
  const cleanTypesStr = JSON.stringify(cleanTypes);
  if (origTypesStr !== cleanTypesStr && canApply('investorTypes')) {
    corrections.push({
      field: 'investorTypes',
      before: Array.isArray(inv.investorTypes) ? inv.investorTypes.join(', ') : String(inv.investorTypes),
      after: cleanTypes.join(', '),
      reason: 'Corrected bracket syntax / normalized types to canonical form'
    });
    updated.investorTypes = cleanTypes;
  }

  // 3. Stages
  const origStagesStr = JSON.stringify(inv.stages || []);
  const cleanStages = normalizeStagesList(inv.stages);
  const cleanStagesStr = JSON.stringify(cleanStages);
  if (origStagesStr !== cleanStagesStr && canApply('stages')) {
    corrections.push({
      field: 'stages',
      before: Array.isArray(inv.stages) ? inv.stages.join(', ') : String(inv.stages),
      after: cleanStages.join(', '),
      reason: 'Sanitized stage brackets and aligned to canonical stages'
    });
    updated.stages = cleanStages;
  }

  // 4. Sectors
  const origSectorsStr = JSON.stringify(inv.sectors || []);
  const cleanSectors = normalizeSectorsList(inv.sectors);
  const cleanSectorsStr = JSON.stringify(cleanSectors);
  if (origSectorsStr !== cleanSectorsStr && canApply('sectors')) {
    corrections.push({
      field: 'sectors',
      before: Array.isArray(inv.sectors) ? inv.sectors.join(', ') : String(inv.sectors),
      after: cleanSectors.join(', '),
      reason: 'Cleaned sector formatting, brackets, and duplicates'
    });
    updated.sectors = cleanSectors;
  }

  // 5. Headquarters
  if (inv.headquarters) {
    const cleanHQ = cleanMalformedString(inv.headquarters);
    if (cleanHQ !== inv.headquarters && canApply('headquarters')) {
      corrections.push({
        field: 'headquarters',
        before: inv.headquarters,
        after: cleanHQ,
        reason: 'Cleaned bracket / quote pollution in headquarters'
      });
      updated.headquarters = cleanHQ;
    }
  }

  // 6. Website
  if (inv.website) {
    const cleanWeb = normalizeWebsiteUrl(inv.website);
    if (cleanWeb && cleanWeb !== inv.website && canApply('website')) {
      corrections.push({
        field: 'website',
        before: inv.website,
        after: cleanWeb,
        reason: 'Enforced HTTPS protocol and stripped syntax wrapping'
      });
      updated.website = cleanWeb;
    }
  }

  // 7. Check Sizes (parsing string dollar amounts or inverted min/max)
  const cleanMin = parseCheckSizeValue(inv.initialCheckMin);
  const cleanMax = parseCheckSizeValue(inv.initialCheckMax);

  if (cleanMin !== undefined && cleanMin !== inv.initialCheckMin && canApply('initialCheckMin')) {
    corrections.push({
      field: 'initialCheckMin',
      before: String(inv.initialCheckMin),
      after: `$${cleanMin.toLocaleString()}`,
      reason: 'Standardized check size string to numeric value'
    });
    updated.initialCheckMin = cleanMin;
  }

  if (cleanMax !== undefined && cleanMax !== inv.initialCheckMax && canApply('initialCheckMax')) {
    corrections.push({
      field: 'initialCheckMax',
      before: String(inv.initialCheckMax),
      after: `$${cleanMax.toLocaleString()}`,
      reason: 'Standardized check size string to numeric value'
    });
    updated.initialCheckMax = cleanMax;
  }

  // Check min > max inversion fix
  if (
    updated.initialCheckMin &&
    updated.initialCheckMax &&
    updated.initialCheckMin > updated.initialCheckMax &&
    canApply('checkSizeRange')
  ) {
    const temp = updated.initialCheckMin;
    updated.initialCheckMin = updated.initialCheckMax;
    updated.initialCheckMax = temp;
    corrections.push({
      field: 'checkSizeRange',
      before: `Min ($${temp.toLocaleString()}) > Max ($${updated.initialCheckMin.toLocaleString()})`,
      after: `$${updated.initialCheckMin.toLocaleString()} - $${updated.initialCheckMax.toLocaleString()}`,
      reason: 'Fixed inverted minimum/maximum check size bounds'
    });
  }

  // 8. Description & Latest Announcement
  if (inv.description) {
    const cleanDesc = cleanMalformedString(inv.description);
    if (cleanDesc !== inv.description && canApply('description')) {
      corrections.push({
        field: 'description',
        before: inv.description.slice(0, 40) + (inv.description.length > 40 ? '...' : ''),
        after: cleanDesc.slice(0, 40) + (cleanDesc.length > 40 ? '...' : ''),
        reason: 'Stripped bracket/quote wrapping on description'
      });
      updated.description = cleanDesc;
    }
  }

  if (inv.latestAnnouncement) {
    const cleanNews = cleanMalformedString(inv.latestAnnouncement);
    if (cleanNews !== inv.latestAnnouncement && canApply('latestAnnouncement')) {
      corrections.push({
        field: 'latestAnnouncement',
        before: inv.latestAnnouncement.slice(0, 40) + (inv.latestAnnouncement.length > 40 ? '...' : ''),
        after: cleanNews.slice(0, 40) + (cleanNews.length > 40 ? '...' : ''),
        reason: 'Stripped bracket/quote wrapping on announcement'
      });
      updated.latestAnnouncement = cleanNews;
    }
  }

  // 9. Partners (avoid false-positive diffs on undefined email/title)
  if (Array.isArray(inv.partners) && inv.partners.length > 0 && canApply('partners')) {
    let partnersChanged = false;
    const cleanPartners = inv.partners.map((p, idx) => {
      const cleanNameP = p.name ? cleanMalformedString(p.name) : '';
      const cleanTitleP = p.title ? cleanMalformedString(p.title) : '';
      const cleanEmailP = p.email ? cleanMalformedString(p.email) : '';
      const nameDiff = Boolean(p.name && cleanNameP !== p.name);
      const titleDiff = Boolean(p.title && cleanTitleP !== p.title);
      const emailDiff = Boolean(p.email && cleanEmailP !== p.email);
      if (nameDiff || titleDiff || emailDiff) {
        partnersChanged = true;
      }
      const nextPartner = {
        ...p,
        id: p.id || `partner-${updated.id}-${idx}`,
        name: nameDiff ? cleanNameP : p.name,
        title: titleDiff ? cleanTitleP : p.title,
      };
      if (p.email !== undefined) {
        nextPartner.email = emailDiff ? cleanEmailP : p.email;
      }
      return nextPartner;
    });

    if (partnersChanged) {
      corrections.push({
        field: 'partners',
        before: `${inv.partners.length} partner profile${inv.partners.length === 1 ? '' : 's'}`,
        after: 'Sanitized malformed partner names, titles, or emails',
        reason: 'Cleaned partner names/emails syntax formatting'
      });
      updated.partners = cleanPartners;
    }
  }

  // 10. Update timestamps only when corrections are actually applied
  if (corrections.length > 0) {
    const nowIso = new Date().toISOString();
    updated.lastCleanedUp = nowIso;
    if (!updated.addedAt && !updated.addedDateTime) {
      updated.addedAt = nowIso;
    }
    if (updated.latestAnnouncement && !updated.lastAnnouncementResearch) {
      updated.lastAnnouncementResearch = nowIso;
    }
    updated.auditStatus = 'Reviewed';
    updated.lastAuditedAt = nowIso;
  }

  return { cleaned: updated, corrections };
}

export type DuplicateConfidence = 'high' | 'review';

export type DuplicateMatchType =
  | 'exact_name'
  | 'website_and_name'
  | 'shared_website_distinct_arm'
  | 'fuzzy_brand_stem';

export interface MergeRecord {
  id: string;
  primaryName: string;
  primaryId: string;
  primaryWebsite?: string;
  primaryHeadquarters?: string;
  primaryTypes?: string[];
  primaryPartnerCount: number;
  duplicateName: string;
  duplicateId: string;
  duplicateWebsite?: string;
  duplicateHeadquarters?: string;
  duplicateTypes?: string[];
  duplicatePartnerCount: number;
  reason: string;
  confidence: DuplicateConfidence;
  matchType: DuplicateMatchType;
  mergedFields: string[];
}

// Generic domains that must NEVER be used to claim two investors are the same entity
const GENERIC_DOMAINS = new Set([
  'linkedin.com',
  'twitter.com',
  'x.com',
  'crunchbase.com',
  'angel.co',
  'wellfound.com',
  'medium.com',
  'substack.com',
  'github.com',
  'facebook.com',
  'instagram.com',
  'youtube.com',
  'google.com',
  'gmail.com',
  'yahoo.com',
  'example.com',
  'localhost',
]);

// Generic finance/legal words stripped when extracting the distinctive core brand stem
const GENERIC_FIRM_TOKENS = new Set([
  'capital', 'partners', 'partner', 'ventures', 'venture', 'vc', 'pe',
  'equity', 'private', 'management', 'mgmt', 'group', 'fund', 'funds',
  'holdings', 'holding', 'investments', 'investment', 'investors', 'investor',
  'advisors', 'advisory', 'associates', 'company', 'co', 'llc', 'lp', 'llp',
  'inc', 'corp', 'ltd', 'limited', 'global', 'us', 'usa', 'north', 'america',
  'american', 'the', 'and', 'of', 'for', 'in', 'at', 'asset', 'assets',
  'financial', 'wealth', 'strategic', 'opportunity', 'opportunities',
  'industrial', 'industries', 'growth', 'direct', 'enterprises', 'enterprise',
  'international', 'corporation', 'services', 'solutions', 'networks',
]);

// Distinct strategy / arm qualifiers that indicate two sibling funds under one parent house
const DISTINCT_ARM_KEYWORDS: Array<{ group: string; pattern: RegExp }> = [
  { group: 'venture', pattern: /\b(ventures?|vc)\b/i },
  { group: 'private_equity', pattern: /\b(private equity|buyouts?|lbo|capital management)\b/i },
  { group: 'growth', pattern: /\b(growth|growth equity|growth partners)\b/i },
  { group: 'credit', pattern: /\b(credit|debt|mezzanine|lending|special situations|distressed)\b/i },
  { group: 'real_estate', pattern: /\b(real estate|realty|properties|real assets)\b/i },
  { group: 'infrastructure', pattern: /\b(infrastructure|infra|energy|climate|transition)\b/i },
  { group: 'healthcare_bio', pattern: /\b(health|healthcare|bio|biopharma|life sciences|medtech)\b/i },
  { group: 'secondaries', pattern: /\b(secondaries|secondary|co-invest|strategic equity)\b/i },
  { group: 'impact', pattern: /\b(impact|double impact|rise|sustainability)\b/i },
  { group: 'heritage_family', pattern: /\b(heritage|family office|wealth|endowment)\b/i },
  { group: 'crypto', pattern: /\b(crypto|web3|digital assets)\b/i },
];

function extractCleanDomain(url?: string): string {
  if (!url) return '';
  let raw = cleanMalformedString(url).toLowerCase().trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (!host || !host.includes('.') || GENERIC_DOMAINS.has(host)) return '';
    return host;
  } catch {
    const fallback = raw.replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0].split('?')[0];
    if (!fallback || !fallback.includes('.') || GENERIC_DOMAINS.has(fallback)) return '';
    return fallback;
  }
}

function normalizeFullName(name?: string): string {
  return cleanMalformedString(name || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extracts the distinctive brand tokens (excluding generic finance/legal words)
 * so "VSS Capital Partners" -> ["vss"] and "KPS Capital Partners" -> ["kps"].
 */
function extractDistinctiveBrandTokens(name?: string): string[] {
  const cleaned = cleanMalformedString(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ') // strip parenthetical aliases for base comparison
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .filter(tok => tok.length > 0 && !GENERIC_FIRM_TOKENS.has(tok));
}

function extractArmGroups(name?: string): Set<string> {
  const text = cleanMalformedString(name || '');
  const groups = new Set<string>();
  for (const { group, pattern } of DISTINCT_ARM_KEYWORDS) {
    if (pattern.test(text)) {
      groups.add(group);
    }
  }
  return groups;
}

/**
 * Returns true if two firm names explicitly denote different arms/strategies
 * (e.g. "Cerberus Capital Management" vs "Cerberus Ventures", or "Bain Capital" vs "Bain Capital Ventures").
 */
function hasDistinctArmQualifiers(nameA: string, nameB: string): boolean {
  const armsA = extractArmGroups(nameA);
  const armsB = extractArmGroups(nameB);
  if (armsA.size === 0 && armsB.size === 0) return false;
  if (armsA.size !== armsB.size) return true;
  for (const g of armsA) {
    if (!armsB.has(g)) return true;
  }
  return false;
}

/**
 * Checks whether two names on the same website domain are likely aliases of the
 * exact same entity (e.g., "P72 Ventures" vs "Point72 Ventures", "a16z" vs "Andreessen Horowitz",
 * "Beringea PE" vs "Beringea US PE") vs two different entities sharing a parent domain.
 */
function areNamesCompatibleOnSameDomain(nameA: string, nameB: string): boolean {
  if (hasDistinctArmQualifiers(nameA, nameB)) return false;

  const fullA = normalizeFullName(nameA);
  const fullB = normalizeFullName(nameB);
  if (fullA === fullB) return true;
  if (fullA.includes(fullB) || fullB.includes(fullA)) return true;

  const tokensA = extractDistinctiveBrandTokens(nameA);
  const tokensB = extractDistinctiveBrandTokens(nameB);
  const stemA = tokensA.join('');
  const stemB = tokensB.join('');

  if (stemA && stemB) {
    if (stemA === stemB) return true;
    if (stemA.length >= 3 && stemB.length >= 3 && (stemA.includes(stemB) || stemB.includes(stemA))) {
      return true;
    }
    // Handle numeric/abbreviation aliases like "P72" vs "Point72" (share digits + starting letter)
    const digitsA = stemA.replace(/\D/g, '');
    const digitsB = stemB.replace(/\D/g, '');
    if (digitsA.length >= 2 && digitsA === digitsB && stemA[0] === stemB[0]) {
      return true;
    }
    // Handle initials / acronyms (e.g. "KPCB" vs "Kleiner Perkins Caufield Byers")
    const initialsA = tokensA.map(t => t[0]).join('');
    const initialsB = tokensB.map(t => t[0]).join('');
    if ((stemA.length >= 2 && stemA === initialsB) || (stemB.length >= 2 && stemB === initialsA)) {
      return true;
    }
    // Handle high similarity on distinctive brand stems
    if (stemA.length >= 4 && stemB.length >= 4) {
      const sim = stringSimilarity.compareTwoStrings(stemA, stemB);
      if (sim >= 0.85) return true;
    }
  }

  return false;
}

function getCompletenessScore(inv: Investor): number {
  let score = 0;
  if (inv.canonicalName) score += 10;
  if (inv.website) score += 15;
  if (inv.headquarters && inv.headquarters !== 'Unknown') score += 10;
  if (inv.description) score += 10;
  if (inv.latestAnnouncement) score += 10;
  if (inv.initialCheckMin || inv.initialCheckMax) score += 10;
  if (inv.stages && inv.stages.length > 0) score += inv.stages.length * 2;
  if (inv.sectors && inv.sectors.length > 0) score += inv.sectors.length * 2;
  if (inv.partners && inv.partners.length > 0) score += inv.partners.length * 5;
  if (inv.activityScore) score += inv.activityScore / 10;
  return score;
}

/**
 * Computes the merged Investor record and list of fields enriched when
 * `primary` absorbs `duplicate` (pure — does NOT mutate inputs).
 */
export function mergeInvestorPair(
  primaryInput: Investor,
  duplicate: Investor
): { merged: Investor; mergedFields: string[] } {
  const primary: Investor = { ...primaryInput };
  const mergedFields: string[] = [];

  if (!primary.website && duplicate.website) {
    primary.website = duplicate.website;
    mergedFields.push('website');
  }
  if ((!primary.headquarters || primary.headquarters === 'Unknown') && duplicate.headquarters && duplicate.headquarters !== 'Unknown') {
    primary.headquarters = duplicate.headquarters;
    mergedFields.push('headquarters');
  }
  if (!primary.description && duplicate.description) {
    primary.description = duplicate.description;
    mergedFields.push('description');
  }
  if (!primary.latestAnnouncement && duplicate.latestAnnouncement) {
    primary.latestAnnouncement = duplicate.latestAnnouncement;
    mergedFields.push('latestAnnouncement');
  }
  if (!primary.initialCheckMin && duplicate.initialCheckMin) {
    primary.initialCheckMin = duplicate.initialCheckMin;
    mergedFields.push('initialCheckMin');
  }
  if (!primary.initialCheckMax && duplicate.initialCheckMax) {
    primary.initialCheckMax = duplicate.initialCheckMax;
    mergedFields.push('initialCheckMax');
  }
  if (!primary.totalAUM && duplicate.totalAUM) {
    primary.totalAUM = duplicate.totalAUM;
    mergedFields.push('totalAUM');
  }
  if (!primary.foundedYear && duplicate.foundedYear) {
    primary.foundedYear = duplicate.foundedYear;
    mergedFields.push('foundedYear');
  }

  // Merge timestamps
  const primaryAdded = primary.addedAt || primary.addedDateTime;
  const duplicateAdded = duplicate.addedAt || duplicate.addedDateTime;
  if (!primaryAdded && duplicateAdded) {
    primary.addedAt = duplicateAdded;
    mergedFields.push('addedAt');
  } else if (primaryAdded && duplicateAdded) {
    try {
      if (new Date(duplicateAdded).getTime() < new Date(primaryAdded).getTime()) {
        primary.addedAt = duplicateAdded;
      }
    } catch {}
  }

  const primaryClean = primary.lastCleanedUp;
  const duplicateClean = duplicate.lastCleanedUp;
  if (!primaryClean && duplicateClean) {
    primary.lastCleanedUp = duplicateClean;
    mergedFields.push('lastCleanedUp');
  } else if (primaryClean && duplicateClean) {
    try {
      if (new Date(duplicateClean).getTime() > new Date(primaryClean).getTime()) {
        primary.lastCleanedUp = duplicateClean;
      }
    } catch {}
  }

  const primaryResearch = primary.lastAnnouncementResearch;
  const duplicateResearch = duplicate.lastAnnouncementResearch;
  if (!primaryResearch && duplicateResearch) {
    primary.lastAnnouncementResearch = duplicateResearch;
    mergedFields.push('lastAnnouncementResearch');
  } else if (primaryResearch && duplicateResearch) {
    try {
      if (new Date(duplicateResearch).getTime() > new Date(primaryResearch).getTime()) {
        primary.lastAnnouncementResearch = duplicateResearch;
      }
    } catch {}
  }

  // Merge arrays
  const mergedStages = normalizeStagesList([
    ...(primary.stages || []),
    ...(duplicate.stages || [])
  ]);
  if (mergedStages.length > (primary.stages?.length || 0)) {
    primary.stages = mergedStages;
    mergedFields.push('stages');
  }

  const mergedSectors = normalizeSectorsList([
    ...(primary.sectors || []),
    ...(duplicate.sectors || [])
  ]);
  if (mergedSectors.length > (primary.sectors?.length || 0)) {
    primary.sectors = mergedSectors;
    mergedFields.push('sectors');
  }

  const mergedTypes = normalizeInvestorTypes([
    ...(primary.investorTypes || []),
    ...(duplicate.investorTypes || [])
  ]);
  if (mergedTypes.length > (primary.investorTypes?.length || 0)) {
    primary.investorTypes = mergedTypes;
    mergedFields.push('investorTypes');
  }

  // Merge partners
  if (duplicate.partners && duplicate.partners.length > 0) {
    const existingEmails = new Set((primary.partners || []).map(p => p.email?.toLowerCase()).filter(Boolean));
    const existingNames = new Set((primary.partners || []).map(p => p.name?.toLowerCase()).filter(Boolean));
    const newPartners = duplicate.partners.filter(p =>
      (!p.email || !existingEmails.has(p.email.toLowerCase())) &&
      (!p.name || !existingNames.has(p.name.toLowerCase()))
    );
    if (newPartners.length > 0) {
      primary.partners = [...(primary.partners || []), ...newPartners];
      mergedFields.push(`partners (+${newPartners.length})`);
    }
  }

  if ((duplicate.activityScore || 0) > (primary.activityScore || 0)) {
    primary.activityScore = duplicate.activityScore;
    mergedFields.push('activityScore');
  }

  primary.lastCleanedUp = new Date().toISOString();

  return {
    merged: primary,
    mergedFields: mergedFields.length > 0 ? mergedFields : ['consolidated record']
  };
}

/**
 * Precision duplicate detector that:
 * 1. NEVER merges two firms with different verified website domains.
 * 2. Strips generic finance suffixes ("Capital Partners", "Ventures", etc.) before name matching
 *    so unrelated firms like "VSS Capital Partners" and "KPS Capital Partners" are never paired.
 * 3. Flags shared parent-house domains with distinct strategy arms (e.g., "Cerberus Capital Management"
 *    vs "Cerberus Ventures") as 'review' confidence so admins explicitly choose whether to merge them.
 * 4. Guarantees every duplicate record is matched at most once and never appears as both Primary and Absorbed.
 */
export function detectDuplicateCandidates(investors: Investor[]): MergeRecord[] {
  interface IndexedInv {
    inv: Investor;
    domain: string;
    fullName: string;
    brandStem: string;
    score: number;
  }

  const indexed: IndexedInv[] = investors
    .filter(inv => Boolean(inv?.id))
    .map(inv => ({
      inv,
      domain: extractCleanDomain(inv.website),
      fullName: normalizeFullName(inv.canonicalName),
      brandStem: extractDistinctiveBrandTokens(inv.canonicalName).join(''),
      score: getCompletenessScore(inv),
    }));

  // Sort descending by completeness so the richest record naturally anchors each group
  indexed.sort((a, b) => b.score - a.score);

  const absorbedIds = new Set<string>();
  const mergeRecords: MergeRecord[] = [];

  const registerMerge = (
    primaryEntry: IndexedInv,
    dupEntry: IndexedInv,
    reason: string,
    confidence: DuplicateConfidence,
    matchType: DuplicateMatchType
  ) => {
    if (absorbedIds.has(primaryEntry.inv.id) || absorbedIds.has(dupEntry.inv.id)) return;
    if (primaryEntry.inv.id === dupEntry.inv.id) return;

    absorbedIds.add(dupEntry.inv.id);
    const { mergedFields } = mergeInvestorPair(primaryEntry.inv, dupEntry.inv);

    mergeRecords.push({
      id: `merge::${primaryEntry.inv.id}::${dupEntry.inv.id}`,
      primaryName: primaryEntry.inv.canonicalName || 'Unnamed Firm',
      primaryId: primaryEntry.inv.id,
      primaryWebsite: primaryEntry.domain || primaryEntry.inv.website,
      primaryHeadquarters: primaryEntry.inv.headquarters,
      primaryTypes: primaryEntry.inv.investorTypes,
      primaryPartnerCount: primaryEntry.inv.partners?.length || 0,
      duplicateName: dupEntry.inv.canonicalName || 'Unnamed Firm',
      duplicateId: dupEntry.inv.id,
      duplicateWebsite: dupEntry.domain || dupEntry.inv.website,
      duplicateHeadquarters: dupEntry.inv.headquarters,
      duplicateTypes: dupEntry.inv.investorTypes,
      duplicatePartnerCount: dupEntry.inv.partners?.length || 0,
      reason,
      confidence,
      matchType,
      mergedFields,
    });
  };

  // Pass 1: Exact normalized full name match (with non-conflicting domains)
  const byFullName = new Map<string, IndexedInv[]>();
  for (const item of indexed) {
    if (item.fullName.length < 2) continue;
    const bucket = byFullName.get(item.fullName) || [];
    bucket.push(item);
    byFullName.set(item.fullName, bucket);
  }
  for (const bucket of byFullName.values()) {
    if (bucket.length < 2) continue;
    const anchor = bucket[0];
    for (let k = 1; k < bucket.length; k++) {
      const candidate = bucket[k];
      if (absorbedIds.has(candidate.inv.id)) continue;
      // Never auto-merge if they have explicitly different websites
      if (anchor.domain && candidate.domain && anchor.domain !== candidate.domain) continue;
      registerMerge(
        anchor,
        candidate,
        `Exact normalized name match (${anchor.inv.canonicalName})`,
        'high',
        'exact_name'
      );
    }
  }

  // Pass 2: Identical verified website domain
  const byDomain = new Map<string, IndexedInv[]>();
  for (const item of indexed) {
    if (absorbedIds.has(item.inv.id) || !item.domain) continue;
    const bucket = byDomain.get(item.domain) || [];
    bucket.push(item);
    byDomain.set(item.domain, bucket);
  }
  for (const [domain, bucket] of byDomain.entries()) {
    if (bucket.length < 2) continue;
    const anchor = bucket[0];
    for (let k = 1; k < bucket.length; k++) {
      const candidate = bucket[k];
      if (absorbedIds.has(candidate.inv.id)) continue;

      const compatible = areNamesCompatibleOnSameDomain(
        anchor.inv.canonicalName || '',
        candidate.inv.canonicalName || ''
      );

      if (compatible) {
        registerMerge(
          anchor,
          candidate,
          `Identical verified website (${domain})`,
          'high',
          'website_and_name'
        );
      } else {
        registerMerge(
          anchor,
          candidate,
          `Shared website (${domain}) — distinct arm or sub-fund; review before merging`,
          'review',
          'shared_website_distinct_arm'
        );
      }
    }
  }

  // Pass 3: High-precision distinctive brand stem matching (ONLY when domains do NOT conflict)
  // Bucket by first 2 characters of distinctive brand stem for fast O(n) execution
  const byStemPrefix = new Map<string, IndexedInv[]>();
  for (const item of indexed) {
    if (absorbedIds.has(item.inv.id)) continue;
    // Require distinctive brand stem of at least 5 chars to exclude short acronyms (VSS, KPS, HM, JMC, etc.)
    if (item.brandStem.length < 5) continue;
    const prefix = item.brandStem.slice(0, 2);
    const bucket = byStemPrefix.get(prefix) || [];
    bucket.push(item);
    byStemPrefix.set(prefix, bucket);
  }

  for (const bucket of byStemPrefix.values()) {
    if (bucket.length < 2) continue;
    for (let i = 0; i < bucket.length; i++) {
      const a = bucket[i];
      if (absorbedIds.has(a.inv.id)) continue;

      for (let j = i + 1; j < bucket.length; j++) {
        const b = bucket[j];
        if (absorbedIds.has(b.inv.id)) continue;

        // Hard rule: different verified websites => different firms!
        if (a.domain && b.domain && a.domain !== b.domain) continue;

        // Hard rule: distinct arm qualifiers (e.g. Ventures vs Private Equity / Credit) => skip fuzzy match
        if (hasDistinctArmQualifiers(a.inv.canonicalName || '', b.inv.canonicalName || '')) continue;

        const lenDiff = Math.abs(a.brandStem.length - b.brandStem.length);
        if (lenDiff > 2) continue;

        if (a.brandStem === b.brandStem) {
          // Identical distinctive brand stem (e.g. "Sequoia Capital" vs "Sequoia Capital Partners") with compatible/missing domains
          registerMerge(
            a,
            b,
            `Identical core brand name ("${a.brandStem}") — review to confirm same fund`,
            'review',
            'fuzzy_brand_stem'
          );
        } else if (a.brandStem.length >= 6 && b.brandStem.length >= 6) {
          const sim = stringSimilarity.compareTwoStrings(a.brandStem, b.brandStem);
          if (sim >= 0.92) {
            registerMerge(
              a,
              b,
              `Near-identical core brand name (${Math.round(sim * 100)}% stem match) — review spelling variant`,
              'review',
              'fuzzy_brand_stem'
            );
          }
        }
      }
    }
  }

  // Sort high-confidence merges first so admins see unambiguous duplicates at the top
  mergeRecords.sort((a, b) => {
    if (a.confidence !== b.confidence) {
      return a.confidence === 'high' ? -1 : 1;
    }
    return a.primaryName.localeCompare(b.primaryName);
  });

  return mergeRecords;
}

/**
 * Legacy helper preserved for backwards compatibility — runs precision deduplication
 * on high-confidence matches only.
 */
export function autoDeduplicateInvestors(investors: Investor[]): {
  remainingInvestors: Investor[];
  deletedIds: string[];
  mergeRecords: MergeRecord[];
} {
  const candidates = detectDuplicateCandidates(investors);
  const highConfidence = candidates.filter(m => m.confidence === 'high');
  const byId = new Map<string, Investor>(investors.map(i => [i.id, { ...i }]));
  const deletedSet = new Set<string>();

  for (const m of highConfidence) {
    const primary = byId.get(m.primaryId);
    const dup = byId.get(m.duplicateId);
    if (!primary || !dup || deletedSet.has(m.primaryId) || deletedSet.has(m.duplicateId)) continue;
    const { merged } = mergeInvestorPair(primary, dup);
    byId.set(m.primaryId, merged);
    deletedSet.add(m.duplicateId);
  }

  return {
    remainingInvestors: investors
      .filter(i => !deletedSet.has(i.id))
      .map(i => byId.get(i.id) || i),
    deletedIds: Array.from(deletedSet),
    mergeRecords: highConfidence,
  };
}

export interface BatchCleanUpExecutionResult {
  cleanedInvestors: Investor[];
  deletedIds: string[];
  totalRecordsProcessed: number;
  totalCorrectionsCount: number;
  investorsCorrectedCount: number;
  deduplicatedCount: number;
  highConfidenceMergesCount: number;
  reviewMergesCount: number;
  allCorrections: InvestorCorrectionItem[];
  mergeRecords: MergeRecord[];
}

/**
 * Analyzes the investor directory and produces a non-destructive preview plan
 * containing all proposed field corrections and duplicate merge candidates
 * (tagged with 'high' vs 'review' confidence so the admin can selectively approve).
 */
export function executeBatchCleanUp(investors: Investor[]): BatchCleanUpExecutionResult {
  let investorsCorrectedCount = 0;
  let totalCorrectionsCount = 0;
  const allCorrections: InvestorCorrectionItem[] = [];

  // Phase 1: Inspect field corrections (without mutating input records)
  const sanitizedInvestors: Investor[] = [];

  for (const inv of investors) {
    const { cleaned, corrections } = cleanInvestorRecord(inv);
    if (corrections.length > 0) {
      investorsCorrectedCount++;
      totalCorrectionsCount += corrections.length;
      corrections.forEach(c => {
        allCorrections.push({
          id: `${inv.id}::${c.field}`,
          investorId: inv.id,
          investorName: inv.canonicalName || 'Unknown Investor',
          correction: c
        });
      });
    }
    sanitizedInvestors.push(cleaned);
  }

  // Phase 2: Detect duplicate candidates on the sanitized names/websites
  const mergeRecords = detectDuplicateCandidates(sanitizedInvestors);
  const highConfidenceMergesCount = mergeRecords.filter(m => m.confidence === 'high').length;
  const reviewMergesCount = mergeRecords.filter(m => m.confidence === 'review').length;

  // Default preview reflects all corrections + high-confidence merges
  const highConfIds = new Set(mergeRecords.filter(m => m.confidence === 'high').map(m => m.id));
  const allCorrIds = new Set(allCorrections.map(c => c.id));
  const defaultApplied = applySelectedCleanUp(
    investors,
    allCorrections,
    mergeRecords,
    allCorrIds,
    highConfIds
  );

  return {
    cleanedInvestors: defaultApplied.finalInvestors,
    deletedIds: defaultApplied.deletedIds,
    totalRecordsProcessed: investors.length,
    totalCorrectionsCount,
    investorsCorrectedCount,
    deduplicatedCount: mergeRecords.length,
    highConfidenceMergesCount,
    reviewMergesCount,
    allCorrections,
    mergeRecords,
  };
}

export interface SelectiveCleanUpResult {
  finalInvestors: Investor[];
  modifiedInvestors: Investor[];
  deletedIds: string[];
  appliedCorrectionsCount: number;
  appliedInvestorsCorrectedCount: number;
  appliedMergesCount: number;
}

/**
 * Applies ONLY the user-selected field corrections and user-selected duplicate merges
 * (honoring any Primary <-> Absorbed swaps). Returns both the complete resulting catalog
 * and the minimal `modifiedInvestors` + `deletedIds` needed for efficient Firestore writes.
 */
export function applySelectedCleanUp(
  originalInvestors: Investor[],
  allCorrections: InvestorCorrectionItem[],
  mergeRecords: MergeRecord[],
  selectedCorrectionIds: Set<string>,
  selectedMergeIds: Set<string>,
  swappedMergeIds?: Set<string>
): SelectiveCleanUpResult {
  // Group selected correction fields by investorId
  const selectedFieldsByInvestor = new Map<string, Set<string>>();
  for (const item of allCorrections) {
    if (!selectedCorrectionIds.has(item.id)) continue;
    const set = selectedFieldsByInvestor.get(item.investorId) || new Set<string>();
    set.add(item.correction.field);
    selectedFieldsByInvestor.set(item.investorId, set);
  }

  const workingMap = new Map<string, Investor>();
  const modifiedIds = new Set<string>();
  let appliedCorrectionsCount = 0;
  let appliedInvestorsCorrectedCount = 0;

  // Step 1: Apply ONLY selected field corrections
  for (const inv of originalInvestors) {
    const allowedFields = selectedFieldsByInvestor.get(inv.id);
    if (allowedFields && allowedFields.size > 0) {
      const { cleaned, corrections } = cleanInvestorRecord(inv, allowedFields);
      workingMap.set(inv.id, cleaned);
      if (corrections.length > 0) {
        modifiedIds.add(inv.id);
        appliedInvestorsCorrectedCount++;
        appliedCorrectionsCount += corrections.length;
      }
    } else {
      workingMap.set(inv.id, inv);
    }
  }

  // Step 2: Apply ONLY selected merges
  const deletedIds = new Set<string>();
  let appliedMergesCount = 0;

  for (const m of mergeRecords) {
    if (!selectedMergeIds.has(m.id)) continue;
    const isSwapped = Boolean(swappedMergeIds?.has(m.id));
    const keepId = isSwapped ? m.duplicateId : m.primaryId;
    const absorbId = isSwapped ? m.primaryId : m.duplicateId;

    if (deletedIds.has(keepId) || deletedIds.has(absorbId)) continue;
    const keepInv = workingMap.get(keepId);
    const absorbInv = workingMap.get(absorbId);
    if (!keepInv || !absorbInv) continue;

    const { merged } = mergeInvestorPair(keepInv, absorbInv);
    workingMap.set(keepId, merged);
    modifiedIds.add(keepId);
    deletedIds.add(absorbId);
    modifiedIds.delete(absorbId);
    appliedMergesCount++;
  }

  const finalInvestors = originalInvestors
    .filter(inv => !deletedIds.has(inv.id))
    .map(inv => workingMap.get(inv.id) || inv);

  const modifiedInvestors = Array.from(modifiedIds)
    .map(id => workingMap.get(id))
    .filter((inv): inv is Investor => Boolean(inv));

  return {
    finalInvestors,
    modifiedInvestors,
    deletedIds: Array.from(deletedIds),
    appliedCorrectionsCount,
    appliedInvestorsCorrectedCount,
    appliedMergesCount,
  };
}
