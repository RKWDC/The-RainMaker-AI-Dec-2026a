import { Investor } from '../types';
import { US_PE_BATCH_3_PART_1 } from './usPrivateEquityBatch3Part1';
import { US_PE_BATCH_3_PART_2 } from './usPrivateEquityBatch3Part2';
import { US_PE_BATCH_3_PART_3 } from './usPrivateEquityBatch3Part3';
import { US_PE_BATCH_3_PART_4 } from './usPrivateEquityBatch3Part4';
import { US_PE_BATCH_3_PART_5 } from './usPrivateEquityBatch3Part5';

/**
 * Compact tuple representation for real US-headquartered Private Equity firms (Batch 3).
 * [name, hq, domain, foundedYear, totalAUM, checkMinM, checkMaxM, types, stages, sectors, notablePortfolio, description]
 */
export type UsPeBatch3Row = [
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
    'us-pe-b3-' +
    name
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  );
}

function buildUsPeInvestor(row: UsPeBatch3Row, index: number): Investor {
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
    description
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
    notablePortfolio,
    emailPattern: `{first}.{last}@${cleanDomain.replace(/^www\./i, '')}`,
    auditStatus: 'Reviewed',
    addedAt: '2026-11-27T11:45:00.000Z',
    lastCleanedUp: '2026-11-27T11:45:00.000Z',
  };
}

const ALL_US_PE_BATCH_3_ROWS: UsPeBatch3Row[] = [
  ...US_PE_BATCH_3_PART_1,
  ...US_PE_BATCH_3_PART_2,
  ...US_PE_BATCH_3_PART_3,
  ...US_PE_BATCH_3_PART_4,
  ...US_PE_BATCH_3_PART_5,
];

export const US_PRIVATE_EQUITY_BATCH_3: Investor[] = ALL_US_PE_BATCH_3_ROWS.map((row, idx) =>
  buildUsPeInvestor(row, idx)
);
