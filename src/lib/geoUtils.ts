/**
 * Shared geospatial utilities for resolving company HQ locations to 5-digit US ZIP codes
 * (or international postal hubs) for Local Radius prospecting defaults.
 */

const CITY_ZIP_MAP: Array<[string[], string]> = [
  // DC / Maryland / Virginia (DMV)
  [['washington, dc', 'washington dc', 'washington, d.c.', 'district of columbia'], '20001'],
  [['arlington, va', 'arlington'], '22201'],
  [['alexandria, va', 'alexandria'], '22314'],
  [['reston'], '20190'],
  [['tysons', 'mclean'], '22102'],
  [['fairfax'], '22030'],
  [['herndon'], '20170'],
  [['ashburn'], '20147'],
  [['falls church'], '22046'],
  [['vienna, va'], '22180'],
  [['richmond, va', 'richmond'], '23219'],
  [['charlottesville'], '22902'],
  [['norfolk', 'virginia beach'], '23510'],
  [['bethesda'], '20814'],
  [['chevy chase'], '20815'],
  [['rockville'], '20850'],
  [['silver spring'], '20910'],
  [['gaithersburg'], '20877'],
  [['columbia, md'], '21044'],
  [['annapolis'], '21401'],
  [['baltimore'], '21201'],

  // Major US Tech & Commercial Hubs
  [['san francisco', 'sf, ca', 'sf bay'], '94105'],
  [['palo alto'], '94301'],
  [['menlo park'], '94025'],
  [['mountain view'], '94041'],
  [['sunnyvale'], '94086'],
  [['cupertino'], '95014'],
  [['san jose'], '95113'],
  [['redwood city'], '94063'],
  [['san mateo'], '94401'],
  [['oakland'], '94612'],
  [['berkeley'], '94704'],
  [['santa monica'], '90401'],
  [['los angeles', 'la, ca', 'beverly hills', 'culver city', 'venice, ca'], '90001'],
  [['san diego'], '92101'],
  [['irvine'], '92614'],
  [['sacramento'], '95814'],

  [['new york', 'nyc', 'manhattan', 'brooklyn'], '10001'],
  [['jersey city', 'hoboken'], '07302'],
  [['newark, nj'], '07102'],
  [['stamford', 'greenwich'], '06901'],

  [['boston'], '02108'],
  [['cambridge, ma', 'somerville, ma'], '02139'],
  [['philadelphia', 'philly'], '19102'],
  [['pittsburgh'], '15222'],

  [['austin'], '78701'],
  [['dallas', 'plano', 'irving, tx'], '75201'],
  [['houston'], '77002'],
  [['san antonio'], '78205'],

  [['seattle'], '98101'],
  [['bellevue', 'redmond', 'kirkland'], '98004'],
  [['portland, or', 'portland'], '97204'],

  [['chicago'], '60601'],
  [['minneapolis', 'st. paul'], '55401'],
  [['detroit', 'ann arbor'], '48226'],
  [['columbus, oh'], '43215'],
  [['cleveland'], '44114'],
  [['cincinnati'], '45202'],
  [['indianapolis'], '46204'],
  [['st. louis', 'saint louis'], '63101'],
  [['kansas city'], '64106'],
  [['milwaukee'], '53202'],

  [['miami', 'coral gables', 'brickell'], '33131'],
  [['fort lauderdale', 'boca raton'], '33301'],
  [['tampa', 'st. petersburg'], '33602'],
  [['orlando'], '32801'],
  [['jacksonville'], '32202'],
  [['atlanta'], '30303'],
  [['charlotte'], '28202'],
  [['raleigh', 'durham', 'chapel hill', 'rtp'], '27601'],
  [['nashville'], '37203'],

  [['denver'], '80202'],
  [['boulder'], '80302'],
  [['salt lake', 'lehi', 'provo'], '84101'],
  [['phoenix', 'scottsdale', 'tempe'], '85004'],
  [['las vegas'], '89101'],
  [['albuquerque'], '87102'],
  [['honolulu'], '96813'],

  // International Financial & Tech Hubs
  [['london'], 'EC2A 4NE'],
  [['toronto'], 'M5V 2T6'],
  [['vancouver'], 'V6B 1A1'],
  [['montreal'], 'H3B 2Y5'],
  [['berlin'], '10115'],
  [['munich'], '80331'],
  [['paris'], '75008'],
  [['amsterdam'], '1012'],
  [['dublin'], 'D02'],
  [['zurich'], '8001'],
  [['stockholm'], '111 22'],
  [['singapore'], '048583'],
  [['tokyo'], '100-0005'],
  [['sydney'], '2000'],
  [['melbourne'], '3000'],
];

const STATE_FALLBACK_ZIPS: Array<[RegExp, string]> = [
  [/\b(?:dc|d\.c\.)\b/i, '20001'],
  [/,\s*va\b|\bvirginia\b/i, '22201'],
  [/,\s*md\b|\bmaryland\b/i, '20814'],
  [/,\s*ca\b|\bcalifornia\b/i, '94105'],
  [/,\s*ny\b|\bnew york\b/i, '10001'],
  [/,\s*tx\b|\btexas\b/i, '78701'],
  [/,\s*ma\b|\bmassachusetts\b/i, '02108'],
  [/,\s*wa\b|\bwashington\b/i, '98101'],
  [/,\s*il\b|\billinois\b/i, '60601'],
  [/,\s*fl\b|\bflorida\b/i, '33131'],
  [/,\s*co\b|\bcolorado\b/i, '80202'],
  [/,\s*ga\b|\bgeorgia\b/i, '30303'],
  [/,\s*pa\b|\bpennsylvania\b/i, '19102'],
  [/,\s*nc\b|\bnorth carolina\b/i, '27601'],
  [/,\s*az\b|\barizona\b/i, '85004'],
  [/,\s*ut\b|\butah\b/i, '84101'],
  [/,\s*tn\b|\btennessee\b/i, '37203'],
  [/,\s*nj\b|\bnew jersey\b/i, '07302'],
  [/,\s*oh\b|\bohio\b/i, '43215'],
  [/,\s*mn\b|\bminnesota\b/i, '55401'],
  [/,\s*or\b|\boregon\b/i, '97204'],
];

/**
 * Synchronously extracts or resolves a postal/ZIP code from a headquarters string.
 */
export function extractHqZipCode(headquarters?: string | null): string {
  if (!headquarters) return '';
  const raw = headquarters.trim();
  if (!raw) return '';

  // 1. Direct US 5-digit ZIP code embedded in headquarters string
  const explicitZip = raw.match(/\b(\d{5})(?:-\d{4})?\b/);
  if (explicitZip) return explicitZip[1];

  const loc = raw.toLowerCase();

  // 2. Match known city / metro hubs
  for (const [keywords, zip] of CITY_ZIP_MAP) {
    if (keywords.some((kw) => loc.includes(kw))) {
      return zip;
    }
  }

  // 3. Fallback to US state primary commercial hub
  for (const [pattern, zip] of STATE_FALLBACK_ZIPS) {
    if (pattern.test(raw)) {
      return zip;
    }
  }

  return '';
}

/**
 * Resolves a headquarters string to a postal/ZIP code, falling back to the server Gemini resolver
 * if the city is not in the instant lookup table.
 */
export async function resolveHqZipCodeAsync(headquarters?: string | null): Promise<string> {
  const instant = extractHqZipCode(headquarters);
  if (instant) return instant;
  if (!headquarters || !headquarters.trim()) return '';

  try {
    const resp = await fetch('/api/gemini/get-zip-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: headquarters.trim() }),
    });
    if (resp.ok) {
      const data = await resp.json();
      const zip = typeof data?.result === 'string' ? data.result.trim() : '';
      if (zip) return zip;
    }
  } catch {
    // Non-blocking
  }
  return '';
}
