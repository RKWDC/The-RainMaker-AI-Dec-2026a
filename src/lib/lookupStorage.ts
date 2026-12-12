import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { B2BAccount, CustomerAccount, Investor, SmtpVerificationResult } from '../types';

export interface LookupSource {
  title: string;
  url: string;
}

export interface LookupContact {
  id: string;
  name: string;
  title: string;
  department?: string;
  seniority?: string;
  email?: string;
  phone?: string;
  linkedIn?: string;
  linkedInVerified?: boolean;
  linkedInConfidence?: 'HIGH' | 'MEDIUM' | 'UNVERIFIED';
  notes?: string;
  emailScore?: number;
  emailTier?: 'HIGH' | 'MEDIUM' | 'LOW' | 'INVALID';
}

export interface LookupHighlight {
  title: string;
  date?: string;
  summary?: string;
  sourceUrl?: string;
  sourcePublisher?: string;
}

export interface CompanyLookupResult {
  canonicalName: string;
  domain: string;
  website: string;
  industry: string;
  headquarters: string;
  foundedYear?: number;
  employeeRange?: string;
  employeeCount?: string;
  estimatedRevenue?: string;
  ownershipType?: string;
  description: string;
  emailPattern?: string;
  phone?: string;
  linkedInUrl?: string;
  techStack: string[];
  recentHighlights: LookupHighlight[];
  keyContacts: LookupContact[];
  sources: LookupSource[];
  usedLiveSearch?: boolean;
  lookedUpAt: string;
}

export interface ContactLookupResult {
  id: string;
  fullName: string;
  title: string;
  companyName: string;
  companyDomain: string;
  companyWebsite: string;
  department?: string;
  seniority?: string;
  location?: string;
  workEmail: string;
  alternateEmails: string[];
  emailPattern?: string;
  phone?: string;
  linkedInUrl?: string;
  linkedInVerified?: boolean;
  linkedInConfidence?: 'HIGH' | 'MEDIUM' | 'UNVERIFIED';
  bio?: string;
  companySummary?: string;
  companyIndustry?: string;
  companyHeadquarters?: string;
  companySize?: string;
  sources: LookupSource[];
  emailVerification?: SmtpVerificationResult | null;
  usedLiveSearch?: boolean;
  lookedUpAt: string;
}

export interface SavedLookupEntry {
  id: string;
  type: 'company' | 'contact';
  label: string;
  subtitle: string;
  domain?: string;
  savedAt: string;
  companyData?: CompanyLookupResult;
  contactData?: ContactLookupResult;
}

export interface LocalDirectoryMatch {
  id: string;
  source: 'investor_catalog' | 'customer_database';
  kind: 'company' | 'contact';
  name: string;
  subtitle: string;
  companyName: string;
  domain: string;
  headquarters?: string;
  email?: string;
  phone?: string;
  linkedIn?: string;
  investorRecord?: Investor;
  customerRecord?: CustomerAccount;
}

const LOCAL_LOOKUP_KEY_PREFIX = 'rm_lookup_history_';
const MAX_SAVED_ENTRIES = 100;

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)
    ? `https://${trimmed}`
    : '';
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function getLocalStorageKey(userId?: string | null): string {
  return `${LOCAL_LOOKUP_KEY_PREFIX}${userId || 'guest'}`;
}

export function loadLocalLookupHistory(userId?: string | null): SavedLookupEntry[] {
  try {
    const raw = localStorage.getItem(getLocalStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistLocalLookupHistory(userId: string | null | undefined, entries: SavedLookupEntry[]): void {
  try {
    localStorage.setItem(getLocalStorageKey(userId), JSON.stringify(entries.slice(0, MAX_SAVED_ENTRIES)));
  } catch (err) {
    console.warn('[lookupStorage] Could not persist lookup history locally:', err);
  }
}

export async function loadSavedLookups(userId?: string | null): Promise<SavedLookupEntry[]> {
  const localEntries = loadLocalLookupHistory(userId);
  if (!userId) return localEntries;

  try {
    const snap = await getDocs(collection(db, 'users', userId, 'lookupHistory'));
    const remoteEntries: SavedLookupEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as SavedLookupEntry;
      if (data && data.id && data.type) {
        remoteEntries.push(data);
      }
    });

    if (remoteEntries.length === 0) return localEntries;

    const merged = new Map<string, SavedLookupEntry>();
    for (const item of localEntries) merged.set(item.id, item);
    for (const item of remoteEntries) merged.set(item.id, item);

    const sorted = Array.from(merged.values())
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())
      .slice(0, MAX_SAVED_ENTRIES);

    persistLocalLookupHistory(userId, sorted);
    return sorted;
  } catch (err) {
    console.warn('[lookupStorage] Firestore read skipped, using local lookup history:', err);
    return localEntries;
  }
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export async function saveLookupEntry(
  userId: string | null | undefined,
  entry: SavedLookupEntry
): Promise<SavedLookupEntry[]> {
  const existing = loadLocalLookupHistory(userId);
  const filtered = existing.filter((item) => item.id !== entry.id);
  const updated = [entry, ...filtered].slice(0, MAX_SAVED_ENTRIES);
  persistLocalLookupHistory(userId, updated);

  if (userId) {
    try {
      const cleanEntry = stripUndefined(entry);
      await setDoc(doc(db, 'users', userId, 'lookupHistory', entry.id), cleanEntry, { merge: true });
    } catch (err) {
      console.warn('[lookupStorage] Firestore save skipped (kept locally):', err);
    }
  }

  return updated;
}

export async function deleteLookupEntry(
  userId: string | null | undefined,
  entryId: string
): Promise<SavedLookupEntry[]> {
  const existing = loadLocalLookupHistory(userId);
  const updated = existing.filter((item) => item.id !== entryId);
  persistLocalLookupHistory(userId, updated);

  if (userId) {
    try {
      await deleteDoc(doc(db, 'users', userId, 'lookupHistory', entryId));
    } catch (err) {
      console.warn('[lookupStorage] Firestore delete skipped:', err);
    }
  }

  return updated;
}

export function extractDomain(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
}

export function searchLocalDirectory(
  query: string,
  kindFilter: 'all' | 'company' | 'contact',
  investors: Investor[],
  customerAccounts: CustomerAccount[]
): LocalDirectoryMatch[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const matches: LocalDirectoryMatch[] = [];
  const seen = new Set<string>();

  // 1. Search saved Customer Accounts & their Contacts
  for (const acc of customerAccounts) {
    const isB2B = 'domain' in acc;
    const accDomain = isB2B ? extractDomain(acc.domain) : '';
    const accIndustry = isB2B ? acc.industry : 'Consumer';
    const accHq = isB2B ? acc.headquarters : acc.location;
    if (
      (kindFilter === 'all' || kindFilter === 'company') &&
      (acc.name.toLowerCase().includes(q) || accDomain.includes(q) || (accIndustry || '').toLowerCase().includes(q))
    ) {
      const key = `cust-co-${acc.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          id: key,
          source: 'customer_database',
          kind: 'company',
          name: acc.name,
          subtitle: [accIndustry, accHq].filter(Boolean).join(' · '),
          companyName: acc.name,
          domain: accDomain,
          headquarters: accHq,
          customerRecord: acc,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'contact') {
      for (const c of acc.contacts || []) {
        const hay = `${c.name} ${c.title} ${c.email || ''} ${acc.name} ${accDomain}`.toLowerCase();
        if (hay.includes(q)) {
          const key = `cust-ct-${acc.id}-${c.id}`;
          if (!seen.has(key)) {
            seen.add(key);
            matches.push({
              id: key,
              source: 'customer_database',
              kind: 'contact',
              name: c.name,
              subtitle: `${c.title} · ${acc.name}`,
              companyName: acc.name,
              domain: accDomain,
              email: c.email,
              phone: c.phone,
              linkedIn: c.linkedIn,
              customerRecord: acc,
            });
          }
        }
      }
    }
  }

  // 2. Search Master Investor & PE/VC Catalog (2,462+ firms & partners)
  for (const inv of investors) {
    if (matches.length >= 12) break;
    const invName = inv.canonicalName || inv.name || '';
    const invDomain = extractDomain(inv.website);

    if (
      (kindFilter === 'all' || kindFilter === 'company') &&
      (invName.toLowerCase().includes(q) || invDomain.includes(q))
    ) {
      const key = `inv-co-${inv.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          id: key,
          source: 'investor_catalog',
          kind: 'company',
          name: invName,
          subtitle: [(inv.investorTypes || [])[0] || 'Investor', inv.headquarters, inv.totalAUM].filter(Boolean).join(' · '),
          companyName: invName,
          domain: invDomain,
          headquarters: inv.headquarters,
          investorRecord: inv,
        });
      }
    }

    if (kindFilter === 'all' || kindFilter === 'contact') {
      for (const p of inv.partners || []) {
        const hay = `${p.name} ${p.title} ${p.email || ''} ${invName}`.toLowerCase();
        if (hay.includes(q)) {
          const key = `inv-ct-${inv.id}-${p.name}`;
          if (!seen.has(key)) {
            seen.add(key);
            matches.push({
              id: key,
              source: 'investor_catalog',
              kind: 'contact',
              name: p.name,
              subtitle: `${p.title} · ${invName}`,
              companyName: invName,
              domain: invDomain,
              email: p.email,
              linkedIn: p.linkedInUrl,
              investorRecord: inv,
            });
          }
        }
      }
    }
  }

  return matches.slice(0, 10);
}

export function buildCompanyLookupFromInvestor(inv: Investor): CompanyLookupResult {
  const domain = extractDomain(inv.website);
  return {
    canonicalName: inv.canonicalName || inv.name || 'Firm',
    domain,
    website: safeExternalUrl(inv.website) || (domain ? `https://${domain}` : ''),
    industry: (inv.investorTypes || ['Private Equity / Venture Capital']).join(', '),
    headquarters: inv.headquarters || 'United States',
    foundedYear: inv.foundedYear,
    employeeRange: '',
    employeeCount: '',
    estimatedRevenue: inv.totalAUM ? `${inv.totalAUM} AUM` : '',
    ownershipType: (inv.investorTypes || [])[0] || 'Investment Firm',
    description: inv.description || `${inv.canonicalName} is an investment firm focused on ${(inv.sectors || []).slice(0, 4).join(', ')}.`,
    emailPattern: inv.emailPattern || (domain ? `first.last@${domain}` : ''),
    phone: '',
    linkedInUrl: '',
    techStack: inv.sectors || [],
    recentHighlights: inv.latestAnnouncement
      ? [{ title: inv.latestAnnouncement, date: inv.lastAnnouncementResearch || '', summary: '' }]
      : [],
    keyContacts: (inv.partners || []).map((p, idx) => ({
      id: p.id || `inv-partner-${idx}`,
      name: p.name,
      title: p.title,
      department: 'Investments',
      seniority: 'Partner',
      email: p.email || '',
      phone: '',
      linkedIn: p.linkedInUrl || '',
      linkedInVerified: p.linkedInVerified,
      linkedInConfidence: p.linkedInConfidence,
      notes: p.bio || (p.focusAreas?.length ? `Focus: ${p.focusAreas.join(', ')}` : ''),
    })),
    sources: [],
    usedLiveSearch: false,
    lookedUpAt: new Date().toISOString(),
  };
}

export function buildCompanyLookupFromCustomer(acc: CustomerAccount): CompanyLookupResult {
  const b2b: B2BAccount | null = 'domain' in acc ? acc : null;
  const domain = b2b ? extractDomain(b2b.domain) : '';
  return {
    canonicalName: acc.name,
    domain,
    website: domain ? `https://${domain}` : '',
    industry: b2b?.industry || 'Consumer / B2C',
    headquarters: b2b?.headquarters || ('location' in acc ? acc.location : '') || 'United States',
    employeeRange: b2b?.employeeCount || '',
    employeeCount: b2b?.employeeExact
      ? `${b2b.employeeExact.toLocaleString()} employees`
      : b2b?.employeeCount || '',
    estimatedRevenue: b2b?.estimatedARR || '',
    ownershipType: acc.gtmModel || 'B2B',
    description: acc.description || '',
    emailPattern: domain ? `first.last@${domain}` : '',
    phone: '',
    linkedInUrl: '',
    techStack: b2b?.techStack || [],
    recentHighlights: (acc.signals || []).map((s) => ({
      title: s.title,
      date: s.date,
      summary: s.description || s.summary || '',
      sourceUrl: s.sourceUrl,
      sourcePublisher: s.sourcePublisher,
    })),
    keyContacts: (acc.contacts || []).map((c) => ({
      id: c.id,
      name: c.name,
      title: c.title,
      department: c.department || c.personaType,
      seniority: c.personaType,
      email: c.email || '',
      phone: c.phone || '',
      linkedIn: c.linkedIn || '',
      linkedInVerified: c.linkedInVerified,
      linkedInConfidence: c.linkedInConfidence,
      notes: c.notes || '',
    })),
    sources: [],
    usedLiveSearch: false,
    lookedUpAt: new Date().toISOString(),
  };
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  // Mitigate spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadLookupCsv(
  filename: string,
  rows: {
    company: string;
    domain: string;
    industry: string;
    headquarters: string;
    contactName: string;
    title: string;
    department: string;
    email: string;
    phone: string;
    linkedIn: string;
    notes: string;
  }[]
): void {
  const headers = [
    'Company',
    'Domain',
    'Industry',
    'Headquarters',
    'Contact Name',
    'Title',
    'Department',
    'Email',
    'Phone',
    'LinkedIn',
    'Notes',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.company,
        r.domain,
        r.industry,
        r.headquarters,
        r.contactName,
        r.title,
        r.department,
        r.email,
        r.phone,
        r.linkedIn,
        r.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
