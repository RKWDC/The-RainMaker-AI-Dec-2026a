import { doc, getDocs, collection, writeBatch, deleteDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { LinkedInConnection } from '../types';

export const SAMPLE_CONNECTIONS: Partial<LinkedInConnection>[] = [];

/**
 * Checks if a connection record is fake / sample / demo data
 */
export function isSampleConnection(c: Partial<LinkedInConnection>): boolean {
  if (!c) return true;
  if (c.isMasterShared) return false;
  if (c.ownerName === 'Robert Williams' || c.ownerName === 'Robert Williams (Platform Admin & Partner)') return false;
  const id = c.id || '';
  if (id.startsWith('rkw_conn_')) return false;
  if (id.startsWith('sample_') || id.startsWith('demo-') || id.startsWith('fake_')) return true;
  if (c.ownerName === 'Elena Rostova (Co-Founder & CTO)' || c.ownerName === 'Marcus Vance (Advisor & Board)' || c.ownerName === 'Sarah Jenkins (VP Partnerships)') return true;
  if (c.fullName === 'Ian Mann' && c.company === 'Point72 Ventures') return true;
  if (c.fullName === 'Sri Chandrasekar' && c.company === 'Point72 Ventures') return true;
  return false;
}

/**
 * Robust CSV string parser handling quotes, commas, escaped quotes, newlines, and UTF-8 BOM
 */
export function parseCSV(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote
          currentCell += '"';
          i++; // Skip next quote
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r') {
        if (nextChar === '\n') i++; // Skip \n
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else if (char === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows;
}

/**
 * Parses LinkedIn Connections.csv text into structured LinkedInConnection items
 */
export function parseLinkedInCSVText(
  csvText: string, 
  options?: { ownerName?: string; ownerRole?: string; ownerEmail?: string; sourceFileName?: string }
): LinkedInConnection[] {
  const rows = parseCSV(csvText);
  if (!rows || rows.length === 0) {
    throw new Error('The uploaded file appears to be empty.');
  }

  let headerRowIndex = -1;

  // Find header row by checking for standard LinkedIn column names
  for (let i = 0; i < Math.min(60, rows.length); i++) {
    const row = rows[i].map(c => c.toLowerCase());
    const hasFirstName = row.some(c => c.includes('first name') || c === 'firstname');
    const hasCompany = row.some(c => c.includes('company') || c.includes('organization') || c.includes('employer'));
    const hasPosition = row.some(c => c.includes('position') || c.includes('title') || c.includes('role') || c.includes('occupation'));
    const hasLastName = row.some(c => c.includes('last name') || c === 'lastname');

    if ((hasFirstName && hasLastName) || (hasFirstName && (hasCompany || hasPosition)) || (hasLastName && hasCompany)) {
      headerRowIndex = i;
      break;
    }
  }

  if (headerRowIndex === -1) {
    // If not found yet, search any row with "company" and "position" or "first name"
    for (let i = 0; i < Math.min(60, rows.length); i++) {
      const row = rows[i].map(c => c.toLowerCase());
      if (row.some(c => c.includes('first name') || c.includes('company') || c.includes('position'))) {
        headerRowIndex = i;
        break;
      }
    }
  }

  if (headerRowIndex === -1) {
    throw new Error("Could not find header row in CSV. Please ensure you uploaded LinkedIn's official Connections.csv export.");
  }

  const headers = rows[headerRowIndex].map(h => h.toLowerCase().trim());
  const firstNameIdx = headers.findIndex(h => h.includes('first name') || h === 'firstname');
  const lastNameIdx = headers.findIndex(h => h.includes('last name') || h === 'lastname');
  const companyIdx = headers.findIndex(h => h.includes('company') || h.includes('organization') || h.includes('employer'));
  const positionIdx = headers.findIndex(h => h.includes('position') || h.includes('title') || h.includes('role') || h.includes('job'));
  const emailIdx = headers.findIndex(h => h.includes('email'));
  const urlIdx = headers.findIndex(h => h.includes('url') || h.includes('profile') || h.includes('link'));
  const connectedOnIdx = headers.findIndex(h => h.includes('connected') || h.includes('date'));

  const parsed: LinkedInConnection[] = [];
  const now = Date.now();
  const assignedOwner = options?.ownerName?.trim() || 'Me (Founder)';
  const uploadIso = new Date().toISOString();

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0 || row.every(cell => !cell.trim())) continue;

    const firstName = firstNameIdx !== -1 ? (row[firstNameIdx] || '').trim() : '';
    const lastName = lastNameIdx !== -1 ? (row[lastNameIdx] || '').trim() : '';
    const company = companyIdx !== -1 ? (row[companyIdx] || '').trim() : '';
    const position = positionIdx !== -1 ? (row[positionIdx] || '').trim() : '';
    const email = emailIdx !== -1 ? (row[emailIdx] || '').trim() : '';
    const url = urlIdx !== -1 ? (row[urlIdx] || '').trim() : '';
    const connectedOn = connectedOnIdx !== -1 ? (row[connectedOnIdx] || '').trim() : '';

    if (!firstName && !lastName && !company) continue;

    const fullName = `${firstName} ${lastName}`.trim() || 'LinkedIn Connection';
    const id = `lic_${i}_${now}_${Math.random().toString(36).substring(2, 7)}`;

    parsed.push({
      id,
      firstName,
      lastName,
      fullName,
      company: company || 'Independent',
      position: position || 'Professional',
      email,
      url,
      connectedOn,
      ownerName: assignedOwner,
      ownerRole: options?.ownerRole?.trim(),
      ownerEmail: options?.ownerEmail?.trim(),
      uploadedAt: uploadIso,
      sourceFileName: options?.sourceFileName
    });
  }

  if (parsed.length === 0) {
    throw new Error('No valid connections found in the CSV. Please verify the file contains connection records.');
  }

  return parsed;
}

/**
 * Summarizes all unique colleagues / team members from the current connections dataset
 */
export function getColleaguesSummary(connections: LinkedInConnection[]) {
  const map = new Map<string, {
    name: string;
    role?: string;
    email?: string;
    count: number;
    lastUploadedAt?: string;
    sampleCompanies: string[];
  }>();

  connections.forEach(c => {
    const owner = (c.ownerName || 'Unassigned').trim();
    const existing = map.get(owner) || {
      name: owner,
      role: c.ownerRole || undefined,
      email: c.ownerEmail || undefined,
      count: 0,
      lastUploadedAt: c.uploadedAt,
      sampleCompanies: []
    };

    existing.count += 1;
    if (c.ownerRole && !existing.role) existing.role = c.ownerRole;
    if (c.ownerEmail && !existing.email) existing.email = c.ownerEmail;
    if (c.uploadedAt && (!existing.lastUploadedAt || c.uploadedAt > existing.lastUploadedAt)) {
      existing.lastUploadedAt = c.uploadedAt;
    }
    if (c.company && !existing.sampleCompanies.includes(c.company) && existing.sampleCompanies.length < 4) {
      existing.sampleCompanies.push(c.company);
    }

    map.set(owner, existing);
  });

  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

/**
 * Removes all connections belonging to a specific colleague
 */
export async function deleteColleagueConnections(
  userId: string | null | undefined, 
  colleagueName: string, 
  allConnections: LinkedInConnection[]
): Promise<LinkedInConnection[]> {
  const targetName = colleagueName.trim();
  if (targetName === 'Robert Williams' || targetName.toLowerCase().includes('robert williams')) {
    // Robert's master network is managed via Platform Admin access rights, not individual user deletion
    return allConnections;
  }
  const remaining = allConnections.filter(c => (c.ownerName || '').trim() !== targetName);
  const deleted = allConnections.filter(c => (c.ownerName || '').trim() === targetName && !c.isMasterShared);

  // 1. Update localStorage
  const prefix = userId || 'guest';
  const storageKey = `linkedInConnections_${prefix}`;
  try {
    localStorage.setItem(storageKey, JSON.stringify(remaining));
  } catch (e) {
    console.warn('LocalStorage error in deleteColleagueConnections', e);
  }

  // 2. Delete from Firestore if authenticated
  if (userId && deleted.length > 0) {
    try {
      const BATCH_SIZE = 400;
      for (let i = 0; i < deleted.length; i += BATCH_SIZE) {
        const chunk = deleted.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(item => {
          const ref = doc(db, 'users', userId, 'linkedInConnections', item.id);
          batch.delete(ref);
        });
        await batch.commit();
      }
    } catch (e) {
      console.error('Firestore delete batch error in deleteColleagueConnections', e);
    }
  }

  return remaining;
}

/**
 * Updates all connections belonging to a colleague with new name, role, and optional email
 */
export async function updateColleagueAttribution(
  userId: string | null | undefined,
  oldName: string,
  newName: string,
  newRole?: string,
  newEmail?: string,
  allConnections: LinkedInConnection[] = []
): Promise<LinkedInConnection[]> {
  const trimmedOld = oldName.trim();
  const trimmedNew = newName.trim();

  const updated = allConnections.map(c => {
    if ((c.ownerName || '').trim() === trimmedOld) {
      return {
        ...c,
        ownerName: trimmedNew,
        ownerRole: newRole !== undefined ? newRole.trim() : c.ownerRole,
        ownerEmail: newEmail !== undefined ? newEmail.trim() : c.ownerEmail
      };
    }
    return c;
  });

  await persistLinkedInConnections(userId, updated);
  return updated;
}

/**
 * Exports current connection set to CSV with full colleague ownership details
 */
export function exportConnectionsToCSV(connections: LinkedInConnection[]): string {
  const headers = ['First Name', 'Last Name', 'Full Name', 'Company', 'Position', 'Email', 'LinkedIn URL', 'Connected On', 'Colleague Owner', 'Colleague Role', 'Upload Date'];
  const rows = connections.map(c => [
    `"${(c.firstName || '').replace(/"/g, '""')}"`,
    `"${(c.lastName || '').replace(/"/g, '""')}"`,
    `"${(c.fullName || '').replace(/"/g, '""')}"`,
    `"${(c.company || '').replace(/"/g, '""')}"`,
    `"${(c.position || '').replace(/"/g, '""')}"`,
    `"${(c.email || '').replace(/"/g, '""')}"`,
    `"${(c.url || '').replace(/"/g, '""')}"`,
    `"${(c.connectedOn || '').replace(/"/g, '""')}"`,
    `"${(c.ownerName || '').replace(/"/g, '""')}"`,
    `"${(c.ownerRole || '').replace(/"/g, '""')}"`,
    `"${(c.uploadedAt || '').replace(/"/g, '""')}"`
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
}

/**
 * Saves connections safely to Firestore in chunks of <= 400 items, and updates user-scoped localStorage.
 */
export async function persistLinkedInConnections(userId: string | null | undefined, connections: LinkedInConnection[]): Promise<void> {
  const prefix = userId || 'guest';
  const storageKey = `linkedInConnections_${prefix}`;

  // 1. Always save in user-scoped localStorage immediately
  try {
    localStorage.setItem(storageKey, JSON.stringify(connections));
  } catch (e) {
    console.warn('LocalStorage save error:', e);
  }

  // 2. Persist to Firestore in safe chunks if user is authenticated with matching UID
  const isAuthUser = auth.currentUser && userId && !userId.startsWith('demo-') && auth.currentUser.uid === userId;
  if (isAuthUser) {
    try {
      const BATCH_SIZE = 400; // Safe threshold well under Firestore's 500 limit
      for (let i = 0; i < connections.length; i += BATCH_SIZE) {
        const chunk = connections.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        chunk.forEach(item => {
          const ref = doc(db, 'users', userId, 'linkedInConnections', item.id);
          const cleanItem = Object.fromEntries(
            Object.entries(item).filter(([_, v]) => v !== undefined)
          );
          batch.set(ref, cleanItem);
        });
        await batch.commit();
      }
    } catch (e) {
      console.warn('Firestore batch commit warning for connections:', e);
    }
  }
}

// In-memory cache for Robert Williams' master network connections
let cachedSharedMasterConnections: LinkedInConnection[] | null = null;

/**
 * Fetches Robert Williams' master LinkedIn network (12,441 contacts) if current user has access
 */
export async function fetchMasterSharedNetwork(userEmail?: string, userId?: string): Promise<LinkedInConnection[]> {
  if (cachedSharedMasterConnections && cachedSharedMasterConnections.length > 0) {
    return cachedSharedMasterConnections;
  }

  const effectiveEmail = userEmail || auth.currentUser?.email || '';
  const effectiveId = userId || auth.currentUser?.uid || '';

  try {
    const url = `/api/network/master-network/all-for-user?userEmail=${encodeURIComponent(effectiveEmail)}&userId=${encodeURIComponent(effectiveId)}`;
    const res = await fetch(url);
    if (!res.ok) {
      // 403 means user is restricted from accessing Robert's network
      return [];
    }
    const data = await res.json();
    if (data.success && Array.isArray(data.contacts)) {
      cachedSharedMasterConnections = data.contacts;
      return cachedSharedMasterConnections || [];
    }
  } catch (err) {
    console.warn('[MASTER_NETWORK] Could not load shared master network:', err);
  }
  return [];
}

/**
 * Loads user connections from Firestore/local storage, and merges Robert Williams' 12,441 master connections
 * if the user has been granted access in Platform Admin.
 */
export async function loadUserLinkedInConnections(
  userId: string | null | undefined,
  userEmail?: string | null | undefined
): Promise<LinkedInConnection[]> {
  const prefix = userId || 'guest';
  const storageKey = `linkedInConnections_${prefix}`;

  let personalLoaded: LinkedInConnection[] = [];
  const isAuthUser = auth.currentUser && userId && !userId.startsWith('demo-') && auth.currentUser.uid === userId;

  if (!isAuthUser) {
    const local = localStorage.getItem(storageKey);
    if (local) {
      try {
        const parsed: LinkedInConnection[] = JSON.parse(local);
        personalLoaded = parsed.filter(c => !isSampleConnection(c) && !c.isMasterShared);
      } catch (e) {
        console.error('Failed to parse local connections:', e);
      }
    }
  } else {
    try {
      const snap = await getDocs(collection(db, 'users', userId, 'linkedInConnections'));
      const loaded: LinkedInConnection[] = [];
      const sampleDocIds: string[] = [];

      snap.forEach(d => {
        const item = { id: d.id, ...d.data() } as LinkedInConnection;
        if (isSampleConnection(item)) {
          sampleDocIds.push(d.id);
        } else if (!item.isMasterShared) {
          loaded.push(item);
        }
      });

      if (sampleDocIds.length > 0) {
        const batch = writeBatch(db);
        sampleDocIds.forEach(id => {
          batch.delete(doc(db, 'users', userId, 'linkedInConnections', id));
        });
        batch.commit().catch(e => console.warn('Purged sample docs error:', e));
      }

      if (loaded.length > 0) {
        personalLoaded = loaded;
        try {
          localStorage.setItem(storageKey, JSON.stringify(loaded));
        } catch (e) {
          console.warn("Storage quota exceeded syncing to local storage", e);
        }
      } else {
        const local = localStorage.getItem(storageKey);
        if (local) {
          const parsed: LinkedInConnection[] = JSON.parse(local);
          personalLoaded = parsed.filter(c => !isSampleConnection(c) && !c.isMasterShared);
        }
      }
    } catch (e) {
      console.warn('Note reading Firestore connections, using local cache fallback:', e);
      const local = localStorage.getItem(storageKey);
      if (local) {
        try {
          const parsed: LinkedInConnection[] = JSON.parse(local);
          personalLoaded = parsed.filter(c => !isSampleConnection(c) && !c.isMasterShared);
        } catch (err) {
          console.error(err);
        }
      }
    }
  }

  // Next, fetch Robert Williams' master network if permitted
  const sharedMaster = await fetchMasterSharedNetwork(userEmail || undefined, userId || undefined);

  if (sharedMaster.length === 0) {
    return personalLoaded;
  }

  // Merge personal connections with master shared connections
  const existingIds = new Set(personalLoaded.map(c => c.id));
  const merged: LinkedInConnection[] = [...personalLoaded];

  for (const masterConn of sharedMaster) {
    if (!existingIds.has(masterConn.id)) {
      merged.push(masterConn);
      existingIds.add(masterConn.id);
    }
  }

  return merged;
}

/**
 * API client helpers for Master Network administration and requests
 */
export async function fetchMasterNetworkPermissions() {
  const res = await fetch('/api/network/master-network/permissions');
  if (!res.ok) throw new Error('Failed to fetch permissions');
  return res.json();
}

export async function saveMasterNetworkPermissions(config: {
  globalAccessAllUsers: boolean;
  permittedEmails: string[];
  permittedUserIds: string[];
  updatedBy?: string;
}) {
  const res = await fetch('/api/network/master-network/permissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config)
  });
  if (!res.ok) throw new Error('Failed to save network permissions');
  return res.json();
}

export async function fetchMasterNetworkStats() {
  const res = await fetch('/api/network/master-network/stats');
  if (!res.ok) throw new Error('Failed to fetch network stats');
  return res.json();
}

export async function searchMasterNetworkContacts(params: {
  query?: string;
  company?: string;
  limit?: number;
  offset?: number;
  userEmail?: string;
  userId?: string;
}) {
  const qs = new URLSearchParams();
  if (params.query) qs.set('query', params.query);
  if (params.company) qs.set('company', params.company);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  if (params.userEmail) qs.set('userEmail', params.userEmail);
  if (params.userId) qs.set('userId', params.userId);

  const res = await fetch(`/api/network/master-network/contacts?${qs.toString()}`);
  return res.json();
}

export async function submitWarmIntroRequest(params: {
  requesterEmail: string;
  requesterName?: string;
  targetContactName: string;
  targetCompany: string;
  targetPosition?: string;
  targetUrl?: string;
  contextType: 'capital' | 'customer';
  blurb: string;
}) {
  const res = await fetch('/api/network/master-network/request-intro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  if (!res.ok) throw new Error('Failed to submit warm intro request');
  return res.json();
}

export async function fetchWarmIntroRequests() {
  const res = await fetch('/api/network/master-network/intro-requests');
  if (!res.ok) throw new Error('Failed to fetch intro requests');
  return res.json();
}

/**
 * Clears all LinkedIn connections for the user from both Firestore and local storage.
 */
export async function clearAllLinkedInConnections(userId: string | null | undefined): Promise<void> {
  const prefix = userId || 'guest';
  const storageKey = `linkedInConnections_${prefix}`;
  try {
    localStorage.removeItem(storageKey);
  } catch (e) {
    console.warn("Error removing local storage", e);
  }
  const isAuthUser = auth.currentUser && userId && !userId.startsWith('demo-') && auth.currentUser.uid === userId;
  if (isAuthUser) {
    try {
      const snap = await getDocs(collection(db, 'users', userId, 'linkedInConnections'));
      const batch = writeBatch(db);
      snap.forEach(d => {
        batch.delete(d.ref);
      });
      await batch.commit();
    } catch (e) {
      console.warn('Failed to clear Firestore connections:', e);
    }
  }
}

/**
 * Normalizes firm name into key identifying aliases
 */
export function getFirmAliases(firmName: string): string[] {
  if (!firmName) return [];
  const clean = firmName.toLowerCase().trim();
  const aliases = new Set<string>([clean]);
  
  // Strip common VC suffixes
  const stripped = clean
    .replace(/\b(ventures|venture|capital|partners|fund|funds|management|growth|group|holdings|advisors|llc|lp|inc)\b/gi, '')
    .trim();
  if (stripped.length >= 3) {
    aliases.add(stripped);
    aliases.add(stripped.replace(/\s+/g, ''));
  }

  // Handle well-known VC aliases
  if (clean.includes('andreessen') || clean.includes('horowitz') || clean.includes('a16z')) {
    aliases.add('a16z');
    aliases.add('andreessen horowitz');
    aliases.add('andreessen');
  }
  if (clean.includes('point72') || clean.includes('point 72') || clean.includes('p72')) {
    aliases.add('point72');
    aliases.add('point 72');
    aliases.add('p72');
    aliases.add('point72 ventures');
    aliases.add('sac capital');
  }
  if (clean.includes('sequoia')) {
    aliases.add('sequoia');
    aliases.add('sequoia capital');
  }
  if (clean.includes('founders fund')) {
    aliases.add('founders fund');
  }
  if (clean.includes('bessemer')) {
    aliases.add('bessemer');
    aliases.add('bvp');
  }
  if (clean.includes('lightspeed')) {
    aliases.add('lightspeed');
    aliases.add('lsvp');
  }
  if (clean.includes('general catalyst')) {
    aliases.add('general catalyst');
  }
  if (clean.includes('kleiner') || clean.includes('perkins') || clean.includes('kpcb')) {
    aliases.add('kleiner perkins');
    aliases.add('kleiner');
    aliases.add('kpcb');
  }
  if (clean.includes('insight')) {
    aliases.add('insight partners');
    aliases.add('insight venture partners');
  }
  if (clean.includes('y combinator') || clean === 'yc') {
    aliases.add('y combinator');
    aliases.add('yc');
  }

  return Array.from(aliases);
}

/**
 * Checks if a LinkedIn connection works or worked directly at the specified investment firm.
 */
export function isDirectFirmMatch(conn: LinkedInConnection, investorName: string): boolean {
  if (!conn || !investorName) return false;
  const comp = (conn.company || '').toLowerCase();
  const pos = (conn.position || '').toLowerCase();
  const aliases = getFirmAliases(investorName);

  return aliases.some(alias => {
    if (alias.length < 3) return false;
    return comp === alias || comp.includes(alias) || pos.includes(alias);
  });
}

export interface SectorMatchResult {
  connection: LinkedInConnection;
  matchedSector: string;
}

/**
 * Checks if a connection is an Ecosystem / Sector Peer (i.e. does NOT work at the firm,
 * but operates in overlapping sectors, fund structures, or leadership roles).
 */
export function isSectorEcosystemMatch(
  conn: LinkedInConnection, 
  investorName: string, 
  sectors?: string[]
): { isMatch: boolean; matchedSector?: string } {
  if (!conn) return { isMatch: false };
  if (isDirectFirmMatch(conn, investorName)) return { isMatch: false };

  const comp = (conn.company || '').toLowerCase();
  const pos = (conn.position || '').toLowerCase();

  // 1. Check against firm-specific investment sectors
  if (sectors && sectors.length > 0) {
    for (const sector of sectors) {
      const sLower = sector.toLowerCase().trim();
      if (sLower.length >= 3 && (comp.includes(sLower) || pos.includes(sLower))) {
        return { isMatch: true, matchedSector: sector };
      }
    }
  }

  // 2. Check for general VC / Institutional Ecosystem roles
  const ecosystemKeywords = [
    { kw: 'venture capital', label: 'Venture Capital' },
    { kw: 'general partner', label: 'Fund GP' },
    { kw: 'managing partner', label: 'Fund Managing Partner' },
    { kw: 'angel investor', label: 'Angel Investor' },
    { kw: 'corporate development', label: 'Corp Dev / M&A' },
    { kw: 'fintech', label: 'FinTech' },
    { kw: 'artificial intelligence', label: 'AI & Data' },
    { kw: 'enterprise software', label: 'Enterprise Software' },
    { kw: 'restructuring', label: 'Advisory & Restructuring' }
  ];

  for (const { kw, label } of ecosystemKeywords) {
    if (comp.includes(kw) || pos.includes(kw)) {
      return { isMatch: true, matchedSector: label };
    }
  }

  return { isMatch: false };
}

/**
 * Separates loaded LinkedIn connections into Direct Firm Insiders vs Sector/Ecosystem Peers
 */
export function categorizeInvestorConnections(
  connections: LinkedInConnection[], 
  investorName: string, 
  sectors?: string[]
): {
  directFirmMatches: LinkedInConnection[];
  sectorMatches: SectorMatchResult[];
} {
  const directFirmMatches: LinkedInConnection[] = [];
  const sectorMatches: SectorMatchResult[] = [];

  connections.forEach(conn => {
    if (isDirectFirmMatch(conn, investorName)) {
      directFirmMatches.push(conn);
    } else {
      const sectorCheck = isSectorEcosystemMatch(conn, investorName, sectors);
      if (sectorCheck.isMatch && sectorCheck.matchedSector) {
        sectorMatches.push({
          connection: conn,
          matchedSector: sectorCheck.matchedSector
        });
      }
    }
  });

  return { directFirmMatches, sectorMatches };
}
