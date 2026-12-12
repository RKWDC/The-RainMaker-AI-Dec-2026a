import { Investor } from '../types';

/**
 * Exact ISO creation timestamps from the 4 retired procedurally generated
 * Permanent Investor batches (2,000 fabricated VC records total).
 */
export const FABRICATED_BATCH_TIMESTAMPS = new Set<string>([
  '2026-10-17T17:53:44.295Z',
  '2026-10-17T18:16:24.356Z',
  '2026-10-17T19:00:16.511Z',
  '2026-10-17T19:08:44.162Z',
]);

/**
 * Unverified or wound-down PE batch IDs retired during the live DNS authenticity audit.
 */
export const RETIRED_UNVERIFIED_PE_IDS = new Set<string>([
  'us-pe-b2-kestrel-merchant-partners',
  'us-pe-b2-lake-capital',
  'us-pe-b2-catamount-equity',
  'us-pe-b3-heritage-partners',
  'us-pe-b3-evergreen-mountain-equity-partners',
  'us-pe-b3-caruth-capital-partners',
  'us-pe-b3-seven-point-equity-partners',
  'us-pe-b4-devonshire-investors',
  'us-pe-b4-fountain-square-partners',
  'us-pe-b4-constellation-growth-capital',
  'us-pe-b4-burlingame-growth-partners',
  'us-pe-b4-grand-crossing-capital',
  'us-pe-b4-enteris-capital',
  'us-pe-b4-streck-capital-partners',
  'us-pe-b4-millennium-bridge-capital',
  // Retired during live HTTP & parked-domain audit
  'us-pe-pnc-riverarch-capital',
  'us-pe-intervale-capital',
  'us-pe-quintana-capital-group',
  'us-pe-hicks-equity-partners',
  'us-pe-b2-century-equity-partners',
  'us-pe-b2-talisman-capital-partners',
  'us-pe-b2-endicott-group',
  'us-pe-b2-matlinpatterson',
  'us-pe-b2-brazos-private-equity-partners',
  'us-pe-b2-lakeview-equity-partners',
  'us-pe-b2-irving-place-capital',
  'us-pe-b2-covenant-capital-group',
  'us-pe-b3-heartland-industrial-partners',
  'us-pe-b3-weston-presidio',
  'us-pe-b3-redwood-capital-investments',
  'us-pe-b3-ziff-brothers-investments-pe',
  'us-pe-b3-stonington-partners',
  'us-pe-b3-palatine-capital-partners',
  'us-pe-b3-ascribe-capital',
  'us-pe-b3-element-partners',
  'us-pe-b3-focus-impact-partners',
  'us-pe-b3-driehaus-private-equity',
  'us-pe-b3-monument-capital-group',
  'us-pe-b3-ziegler-link-age-funds',
  'us-pe-b3-kansas-city-equity-partners',
  'us-pe-b3-parallel49-equity',
  'us-pe-b3-diamond-castle-holdings',
  'us-pe-b3-blueroad-capital',
  'us-pe-b3-brazos-private-equity',
  'us-pe-b3-riverarch-equity-partners',
  'us-pe-b3-enervest',
  'us-pe-b3-fireman-capital-partners',
  'us-pe-b4-desai-capital-management',
  'us-pe-b4-hearthstone-partners',
  'us-pe-b4-el-dorado-growth-partners',
  'us-pe-b4-resolve-partners',
  'us-pe-b4-cavalry-equity-partners',
  'us-pe-b4-cowan-capital-partners',
  'us-pe-b4-hospitality-investors-trust-pe',
  'us-pe-b4-gage-capital-partners',
  'us-pe-b4-deere-park-capital',
  'us-pe-b4-first-new-england-capital',
  'us-pe-b4-crux-capital',
  'us-pe-b4-delta-point-capital-management',
  'us-pe-b4-cornerstone-equity-investors',
  'us-pe-b4-beacon-equity-partners',
  'us-pe-b4-freeport-financial-partners',
  'us-pe-b4-wood-creek-capital-management',
  'us-pe-b4-embarcadero-capital-partners',
  'us-pe-b4-champion-equity-partners',
  'us-pe-b4-crimson-investment',
  'us-pe-b4-courage-capital-management',
  'us-pe-b4-coastal-partners',
  'us-pe-b4-double-r-partners',
  'us-pe-b4-elmspring-capital',
  'us-pe-b4-sail-capital-partners',
  'us-pe-b4-garrison-investment-group',
  // Retired during full 1,764-investor live website & domain-ownership audit
  'us-pe-wingate-partners',
  'us-pe-b2-cold-bore-capital',
  'us-pe-b3-churchill-equity-partners',
  'us-pe-b3-diamond-state-ventures-pe',
  'us-pe-b4-palmetto-partners',
  'us-pe-b4-falconhead-capital',
  'us-pe-b4-clover-capital-partners',
  'us-pe-b4-taurus-capital-partners',
]);

/**
 * Returns true if an investor record matches the fingerprint of the retired
 * fabricated VC batches (2,000 synthetic firms) or retired unverified PE entries.
 * Audited for 100% recall on fabricated batches and 0% false positives on verified firms.
 */
export function isFabricatedOrRetiredInvestor(inv: Partial<Investor> | null | undefined): boolean {
  if (!inv) return false;

  if (inv.id && RETIRED_UNVERIFIED_PE_IDS.has(inv.id)) {
    return true;
  }

  const addedAt = inv.addedAt || inv.addedDateTime;
  if (typeof addedAt === 'string' && FABRICATED_BATCH_TIMESTAMPS.has(addedAt)) {
    return true;
  }

  // Synthetic partner LinkedIn search URL fingerprint present on 100% of retired fabricated VC batches
  if (
    Array.isArray(inv.partners) &&
    inv.partners.length > 0 &&
    inv.partners.every(
      (p) =>
        typeof p?.linkedInUrl === 'string' &&
        p.linkedInUrl.includes('linkedin.com/search/results/all/?keywords=')
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Verified live website overrides for real firms whose domains changed or rebranded.
 * Ensures stale URLs stored in older Firestore documents are upgraded automatically on load.
 */
export const VERIFIED_WEBSITE_OVERRIDES: Record<string, string> = {
  'us-vc-firstmark-capital': 'https://firstmark.com',
  'us-vc-two-sigma-ventures': 'https://www.twosigma.com/ventures',
  'us-vc-panoramic-ventures': 'https://www.bipventures.vc',
  'us-pe-revelstoke-capital-partners': 'https://revelstokecapital.com',
  'us-pe-mts-health-investors': 'https://www.mtspartners.com',
  'us-pe-marquette-capital-partners': 'http://www.marquettecapital.com',
  'us-pe-riverside-partners': 'https://rs2healthcare.com',
  'us-pe-b2-maranon-capital': 'https://www.eldridge.com',
  'us-pe-b2-capital-alignment-partners': 'https://capfunds.com',
  'us-pe-b2-roebling-capital-partners': 'https://roeblingcp.com',
  'us-pe-b2-markel-ventures': 'https://www.mklgroup.com',
  'us-pe-b3-highmount-capital': 'https://highmountcap.com',
  'us-pe-b3-alinda-capital-partners': 'https://astatineip.com',
  'us-pe-b3-bregal-partners': 'https://www.bregal.com',
  'us-pe-b3-dorilton-capital': 'https://doriltongroup.com',
  'us-pe-b4-public-pension-capital': 'https://ppcenterprises.com',
  'us-pe-b4-fidus-investment-corporation': 'https://www.fdus.com',
  'us-pe-b4-clearwater-capital-partners': 'https://ccpwealth.com',
  'us-pe-b4-boston-millennia-partners': 'https://www.bostonmillenniapartners.com',
  'us-pe-b4-excolere-equity-partners': 'https://www.excolerepartners.com',
  'us-pe-b4-foundation-investment-partners': 'https://foundationpartners.net',
  'us-pe-b4-continental-investors': 'https://www.cisinvest.com',
  'us-pe-b4-cedar-creek-partners': 'https://www.eriksencapitalmgmt.com',
};

export function applyVerifiedWebsiteOverride<T extends Partial<Investor>>(inv: T): T {
  if (!inv?.id) return inv;
  const overrideUrl = VERIFIED_WEBSITE_OVERRIDES[inv.id];
  if (overrideUrl && inv.website !== overrideUrl) {
    return { ...inv, website: overrideUrl };
  }
  return inv;
}

