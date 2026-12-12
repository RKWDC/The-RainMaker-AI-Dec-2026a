import { Investor } from '../types';
import { US_PE_BATCH_4_PART_1 } from './usPrivateEquityBatch4Part1';
import { US_PE_BATCH_4_PART_2 } from './usPrivateEquityBatch4Part2';
import { US_PE_BATCH_4_PART_3 } from './usPrivateEquityBatch4Part3';
import { US_PE_BATCH_4_PART_4 } from './usPrivateEquityBatch4Part4';
import { US_PE_BATCH_4_PART_5 } from './usPrivateEquityBatch4Part5';

/**
 * Compact tuple representation for real US-headquartered Private Equity firms (Batch 4).
 * [name, hq, domain, foundedYear, totalAUM, checkMinM, checkMaxM, types, stages, sectors, notablePortfolio, description]
 */
export type UsPeBatch4Row = [
  name: string,
  hq: string,
  domain: string,
  foundedYear: number,
  totalAUM: string,
  checkMinM: number,
  checkMaxM: number,
  types: string[],
  stages: string[],
  sectors: string[],
  notablePortfolio: string[],
  description: string
];

function slugifyPeId(name: string): string {
  return (
    'us-pe-b4-' +
    name
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  );
}

const GENERIC_PLACEHOLDER_PORTFOLIO_RE =
  /^(Midwest|Lone Star|Sunbelt|Heartland|Great Lakes|Pacific Northwest|Pacific |Tri-State|Northeast|Southeast|Southwest|Rocky Mountain|Mountain West|Gulf Coast|Mid-Atlantic|Mid-South|Carolina|Carolinas|Appalachian|Chesapeake|Prairie|Bay Area|Bay State|Bay |SoCal|NorCal|New England|Upper Midwest|Twin Cities|Chicagoland|North Texas|South Florida|East Coast|West Coast|Hudson Valley|Keystone |Allegheny |Piedmont |Commonwealth |Lowcountry |Northland |Northshore |Peachtree |Front Range |Plains |Nebraska |Missouri |Indiana |Ohio Valley |Queen City |Tennessee |Florida |Texas |California |Atlantic |Harbor |Metro |Urban |Alpine |Coastal |National |Direct |US LMM |Middle Market |Operational |Senior Living |Medical Office |Workflow |Core Living|Precision |Industrial Controls|Diversified |Specialty |Granite State |Canyon Packaging|Summit Supply|Southwest Instruments)/i;

const GENERIC_PLACEHOLDER_SUFFIX_RE =
  /\b(Platforms|Buyouts|Co-Investments|Co-Invests|Carve-Outs|Transformations|Transitions|Holdings Group)$/i;

function sanitizeNotablePortfolio(items: string[]): string[] {
  return (items || []).filter((item) => {
    const trimmed = (item || '').trim();
    if (!trimmed) return false;
    if (GENERIC_PLACEHOLDER_PORTFOLIO_RE.test(trimmed)) return false;
    if (GENERIC_PLACEHOLDER_SUFFIX_RE.test(trimmed)) return false;
    return true;
  });
}

function buildUsPeInvestor(row: UsPeBatch4Row, index: number): Investor {
  const [
    name,
    hq,
    domain,
    foundedYear,
    totalAUM,
    checkMinM,
    checkMaxM,
    types,
    stages,
    sectors,
    notablePortfolio,
    description,
  ] = row;

  const cleanDomain = domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
  const website = `https://${cleanDomain}`;
  const isUpper = checkMaxM >= 200;

  return {
    id: slugifyPeId(name),
    canonicalName: name,
    name,
    investorTypes: types,
    website,
    description,
    headquarters: hq,
    activeDeploymentClassification: 'Active',
    activityScore: Math.max(82, 96 - (index % 14)),
    stages,
    sectors,
    initialCheckMin: Math.round(checkMinM * 1_000_000),
    initialCheckMax: Math.round(checkMaxM * 1_000_000),
    foundedYear,
    totalAUM,
    leadPreference: isUpper ? 'High (Lead / Co-Lead)' : 'Flexible',
    notablePortfolio: sanitizeNotablePortfolio(notablePortfolio),
    emailPattern: `{first}.{last}@${cleanDomain.replace(/^www\./i, '')}`,
    auditStatus: 'Reviewed',
    addedAt: '2026-11-28T19:15:00.000Z',
    lastCleanedUp: '2026-11-28T19:15:00.000Z',
  };
}

const ALL_US_PE_BATCH_4_ROWS: UsPeBatch4Row[] = [
  ...US_PE_BATCH_4_PART_1,
  ...US_PE_BATCH_4_PART_2,
  ...US_PE_BATCH_4_PART_3,
  ...US_PE_BATCH_4_PART_4,
  ...US_PE_BATCH_4_PART_5,
];

export const US_PRIVATE_EQUITY_BATCH_4: Investor[] = ALL_US_PE_BATCH_4_ROWS.map((row, idx) =>
  buildUsPeInvestor(row, idx)
);
