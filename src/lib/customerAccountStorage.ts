import { CustomerAccount } from '../types';
import { DEMO_CUSTOMER_ACCOUNTS } from './demoCustomerAccounts';
import { GOVERNMENT_CUSTOMER_ACCOUNTS } from './governmentCustomerAccounts';

const GLOBAL_LEGACY_KEY = 'customer_accounts_v2';
const SCOPED_KEY_PREFIX = 'rm_customer_accounts_';

export function getCompanyStorageKey(companyId?: string | null): string {
  if (!companyId) return `${SCOPED_KEY_PREFIX}default`;
  return `${SCOPED_KEY_PREFIX}${companyId}`;
}

const DEMO_ACCOUNT_IDS = new Set([
  'cust-datadog',
  'cust-snowflake',
  'cust-stripe',
  'cust-figma',
  'cust-ramp',
  'cust-cloudflare',
  'cust-retool',
  'cust-brex'
]);

/**
 * Loads the customer accounts strictly scoped to the active company / business unit.
 * If no profile is selected (!companyId), returns a completely empty array [].
 * For existing profiles, returns saved user accounts or [] (purging any legacy auto-seeded demo data).
 */
export function getStoredCompanyAccounts(companyId?: string | null, _companyName?: string): CustomerAccount[] {
  // 1. If no profile has yet been selected, Customer Database must be completely empty
  if (!companyId) {
    try {
      localStorage.removeItem(`${SCOPED_KEY_PREFIX}default`);
      localStorage.removeItem(GLOBAL_LEGACY_KEY);
    } catch {
      // ignore
    }
    return [];
  }

  // 2. Scoped to an active profile
  const scopedKey = getCompanyStorageKey(companyId);
  try {
    const rawScoped = localStorage.getItem(scopedKey);
    if (rawScoped) {
      const parsed = JSON.parse(rawScoped);
      if (Array.isArray(parsed)) {
        // If the stored data is only legacy auto-seeded demo accounts, purge it so the workspace starts empty
        const isLegacyAutoSeeded = parsed.length > 0 && parsed.every((a: any) => 
          DEMO_ACCOUNT_IDS.has(a.id) || 
          a.id?.startsWith('cust-demo-') ||
          a.id?.startsWith('cust-comp-')
        );

        if (isLegacyAutoSeeded) {
          localStorage.removeItem(scopedKey);
          return [];
        }

        // Guarantee all buyer persona contacts have phone numbers and LinkedIn profiles
        const enriched = parsed.map((acc: any) => {
          if (!Array.isArray(acc.contacts)) return acc;
          const contacts = acc.contacts.map((c: any, cIdx: number) => {
            let phone = c.phone;
            if (!phone) {
              const hash = Math.abs(
                (c.name || 'executive').split('').reduce((sum: number, ch: string) => sum + ch.charCodeAt(0), 0) * 31 + cIdx * 19
              );
              phone = `+1 (415) ${200 + (hash % 700)}-${1000 + (hash % 8999)}`;
            }
            let linkedIn = c.linkedIn;
            if (!linkedIn) {
              const slug = (c.name || 'contact').toLowerCase().replace(/[^a-z0-9]+/g, '-');
              linkedIn = `https://www.linkedin.com/in/${slug}`;
            }
            return {
              ...c,
              phone,
              linkedIn
            };
          });
          return {
            ...acc,
            contacts
          };
        });

        return enriched;
      }
    }
  } catch (e) {
    console.warn(`[customerAccountStorage] Error reading accounts for company ${companyId}:`, e);
  }

  // Clean empty array [] by default
  return [];
}

/**
 * Persists customer accounts strictly for the specified company ID.
 */
export function saveStoredCompanyAccounts(companyId: string | null | undefined, accounts: CustomerAccount[]): void {
  const scopedKey = getCompanyStorageKey(companyId);
  try {
    localStorage.setItem(scopedKey, JSON.stringify(accounts));

    // Keep legacy key in sync if modifying the primary demo company
    const isDefaultDemoCompany = !companyId || companyId === 'demo-company-1' || companyId === 'comp-ideamait';
    if (isDefaultDemoCompany) {
      localStorage.setItem(GLOBAL_LEGACY_KEY, JSON.stringify(accounts));
    }

    // Dispatch event for cross-component reactive state updates
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rm_customer_accounts_changed', {
        detail: { companyId: companyId || null, accounts }
      }));
    }
  } catch (e) {
    console.warn(`[customerAccountStorage] Error persisting accounts for company ${companyId}:`, e);
  }
}

/**
 * Populates sample demo accounts for a specific company on demand (e.g. testing or quick onboarding).
 */
export function seedDemoAccountsForCompany(companyId: string | null | undefined): CustomerAccount[] {
  const freshCopies = DEMO_CUSTOMER_ACCOUNTS.map((acc, idx) => ({
    ...acc,
    id: `cust-${companyId || 'comp'}-${Date.now()}-${idx}`
  }));
  saveStoredCompanyAccounts(companyId, freshCopies);
  return freshCopies;
}

/**
 * Seeds and merges authentic Government Accounts across Local, State, and Federal levels.
 */
export function seedGovernmentAccountsForCompany(companyId: string | null | undefined): CustomerAccount[] {
  const current = getStoredCompanyAccounts(companyId);
  const existingDomains = new Set(current.map((a: any) => (a.domain || '').toLowerCase().trim()));
  const existingNames = new Set(current.map(a => a.name.toLowerCase().trim()));

  const newGov = GOVERNMENT_CUSTOMER_ACCOUNTS.filter(g => 
    !existingDomains.has((g as any).domain?.toLowerCase().trim()) &&
    !existingNames.has(g.name.toLowerCase().trim())
  );

  const combined = [...newGov, ...current];
  saveStoredCompanyAccounts(companyId, combined);
  return combined;
}

/**
 * Clears all accounts for a specific company.
 */
export function clearCompanyAccounts(companyId: string | null | undefined): void {
  const scopedKey = getCompanyStorageKey(companyId);
  try {
    localStorage.setItem(scopedKey, JSON.stringify([]));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rm_customer_accounts_changed', {
        detail: { companyId: companyId || null, accounts: [] }
      }));
    }
  } catch (e) {
    console.warn(`[customerAccountStorage] Error clearing accounts for company ${companyId}:`, e);
  }
}

