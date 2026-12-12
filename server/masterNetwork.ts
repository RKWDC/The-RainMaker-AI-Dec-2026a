import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';

export interface MasterContact {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  url: string;
  email: string;
  company: string;
  position: string;
  connectedOn: string;
  ownerName: string;
  ownerRole: string;
  ownerEmail: string;
  isMasterShared: boolean;
  uploadedAt: string;
  sourceFileName: string;
}

export interface NetworkPermissionsConfig {
  globalAccessAllUsers: boolean;
  permittedEmails: string[];
  permittedUserIds: string[];
  updatedAt: string;
  updatedBy: string;
}

const PERMISSIONS_FILE = path.join(process.cwd(), 'server', 'data', 'network_permissions.json');
const CSV_FILE = path.join(process.cwd(), 'public', 'assets', 'aistudio', 'RKW_LinkedIn_Connections_13000_v20261004_c826a362.csv');

let cachedContacts: MasterContact[] | null = null;
let cachedStats: any = null;
let cachedPermissions: NetworkPermissionsConfig | null = null;

const DEFAULT_PERMISSIONS: NetworkPermissionsConfig = {
  globalAccessAllUsers: false,
  permittedEmails: [
    'robertkwilliams.dc@gmail.com',
    'robert@capitalcompass.ai',
    'jenni@explorewhatif.com'
  ],
  permittedUserIds: [
    'super_admin_robert',
    'super_admin_robert_cc'
  ],
  updatedAt: new Date().toISOString(),
  updatedBy: 'Robert Williams (Platform Admin)'
};

/**
 * Loads or initializes permissions from server file
 */
export function getNetworkPermissions(): NetworkPermissionsConfig {
  if (cachedPermissions) return cachedPermissions;
  try {
    if (fs.existsSync(PERMISSIONS_FILE)) {
      const content = fs.readFileSync(PERMISSIONS_FILE, 'utf8');
      cachedPermissions = JSON.parse(content);
      return cachedPermissions!;
    }
  } catch (err) {
    console.warn('[MASTER_NETWORK] Error reading permissions file, using default:', err);
  }
  cachedPermissions = { ...DEFAULT_PERMISSIONS };
  saveNetworkPermissions(cachedPermissions);
  return cachedPermissions;
}

/**
 * Saves permissions to file and memory
 */
export function saveNetworkPermissions(config: Partial<NetworkPermissionsConfig>): NetworkPermissionsConfig {
  const current = getNetworkPermissions();
  const updated: NetworkPermissionsConfig = {
    globalAccessAllUsers: config.globalAccessAllUsers !== undefined ? config.globalAccessAllUsers : current.globalAccessAllUsers,
    permittedEmails: Array.from(new Set([
      ...(config.permittedEmails || current.permittedEmails).map(e => (e || '').toLowerCase().trim())
    ])).filter(Boolean),
    permittedUserIds: Array.from(new Set([
      ...(config.permittedUserIds || current.permittedUserIds).map(id => (id || '').trim())
    ])).filter(Boolean),
    updatedAt: new Date().toISOString(),
    updatedBy: config.updatedBy || current.updatedBy || 'Platform Admin'
  };

  try {
    const dir = path.dirname(PERMISSIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(PERMISSIONS_FILE, JSON.stringify(updated, null, 2), 'utf8');
  } catch (err) {
    console.error('[MASTER_NETWORK] Error writing permissions file:', err);
  }

  cachedPermissions = updated;
  return updated;
}

/**
 * Checks whether a given user has access to Robert Williams' network
 */
export function checkUserHasNetworkAccess(userEmail?: string, userId?: string): boolean {
  const email = (userEmail || '').toLowerCase().trim();
  const id = (userId || '').trim();

  // Root Super Admin always has full access
  if (
    email === 'robertkwilliams.dc@gmail.com' ||
    email === 'robert@capitalcompass.ai' ||
    id === 'super_admin_robert' ||
    id === 'super_admin_robert_cc'
  ) {
    return true;
  }

  const perms = getNetworkPermissions();
  if (perms.globalAccessAllUsers) {
    return true;
  }

  if (email && perms.permittedEmails.includes(email)) {
    return true;
  }

  if (id && perms.permittedUserIds.includes(id)) {
    return true;
  }

  return false;
}

/**
 * Parses and indexes the 12,441 connections from Robert Williams' CSV
 */
export function getMasterContacts(): MasterContact[] {
  if (cachedContacts) return cachedContacts;

  try {
    if (!fs.existsSync(CSV_FILE)) {
      console.error('[MASTER_NETWORK] Master CSV file not found at:', CSV_FILE);
      return [];
    }

    const csvContent = fs.readFileSync(CSV_FILE, 'utf8');
    const parsed = Papa.parse<any>(csvContent, { header: true, skipEmptyLines: true });
    
    const validRows = parsed.data.filter((r: any) => 
      (r['First Name'] && r['First Name'].trim()) || 
      (r['Last Name'] && r['Last Name'].trim()) || 
      (r['Company'] && r['Company'].trim())
    );

    const contacts: MasterContact[] = validRows.map((r: any, idx: number) => {
      const firstName = (r['First Name'] || '').trim();
      const lastName = (r['Last Name'] || '').trim();
      const fullName = `${firstName} ${lastName}`.trim() || 'LinkedIn Connection';
      const company = (r['Company'] || '').trim() || 'Independent';
      const position = (r['Position'] || '').trim() || 'Professional';
      const url = (r['URL'] || '').trim();
      const email = (r['Email Address'] || '').trim();
      const connectedOn = (r['Connected On'] || '').trim();

      return {
        id: `rkw_conn_${idx + 1}`,
        firstName,
        lastName,
        fullName,
        url,
        email,
        company,
        position,
        connectedOn,
        ownerName: 'Robert Williams',
        ownerRole: 'Platform Admin & Partner',
        ownerEmail: 'RobertKWilliams.DC@gmail.com',
        isMasterShared: true,
        uploadedAt: '2026-10-04T00:00:00.000Z',
        sourceFileName: 'RKW_LinkedIn_Connections_13000_v20261004_c826a362.csv'
      };
    });

    cachedContacts = contacts;
    console.log(`[MASTER_NETWORK] Successfully indexed ${contacts.length} first-degree LinkedIn connections for Robert Williams`);
    return cachedContacts;
  } catch (err) {
    console.error('[MASTER_NETWORK] Error loading master CSV:', err);
    return [];
  }
}

/**
 * Computes network intelligence statistics: top companies, roles, and totals
 */
export function getMasterNetworkStats() {
  if (cachedStats) return cachedStats;

  const contacts = getMasterContacts();
  const companyCounts: Record<string, number> = {};
  const positionCounts: Record<string, number> = {};

  for (const c of contacts) {
    if (c.company && c.company !== 'Independent') {
      companyCounts[c.company] = (companyCounts[c.company] || 0) + 1;
    }
    if (c.position && c.position !== 'Professional') {
      const simplified = c.position.split(/[,-|/]/)[0].trim();
      if (simplified.length > 2) {
        positionCounts[simplified] = (positionCounts[simplified] || 0) + 1;
      }
    }
  }

  const topCompanies = Object.entries(companyCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([name, count]) => ({ name, count }));

  const topPositions = Object.entries(positionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([title, count]) => ({ title, count }));

  cachedStats = {
    totalCount: contacts.length,
    ownerName: 'Robert Williams',
    ownerRole: 'Platform Admin & Partner',
    ownerEmail: 'RobertKWilliams.DC@gmail.com',
    sourceFileName: 'RKW_LinkedIn_Connections_13000_v20261004_c826a362.csv',
    indexedAt: new Date().toISOString(),
    topCompanies,
    topPositions
  };

  return cachedStats;
}
