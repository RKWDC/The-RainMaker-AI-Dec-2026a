/**
 * RainMaker AI - Storage Migration & Quota Protection Utility
 * Prevents browser localStorage 5MB quota exhaustion (which can block Firebase Auth sign-in)
 * by avoiding duplicate mirror keys and automatically reclaiming bloated cache entries.
 */

const KNOWN_BLOATED_CACHE_KEYS = [
  'cc_saved_investors',
  'rm_saved_investors',
  'cc_demo_companies',
  'cc_demo_company',
  'rm_audit_logs',
];

/**
 * Checks whether localStorage can accept a write of `probeBytes` bytes.
 */
function hasLocalStorageHeadroom(probeBytes = 65_536): boolean {
  if (typeof window === 'undefined') return true;
  const probeKey = '__rm_quota_probe__';
  try {
    localStorage.setItem(probeKey, 'x'.repeat(probeBytes));
    localStorage.removeItem(probeKey);
    return true;
  } catch {
    try {
      localStorage.removeItem(probeKey);
    } catch {
      // ignore
    }
    return false;
  }
}

/**
 * Reclaims bloated non-essential caches in localStorage so Firebase Auth
 * (`firebase:authUser:...`) always has ample headroom to persist user sessions.
 * Never deletes `firebase:*` auth keys or small user preferences.
 */
export function reclaimLocalStorageQuota(aggressive = false): void {
  if (typeof window === 'undefined') return;
  try {
    // 1. Always remove legacy duplicate investor mirror key (live catalog is in code + Firestore)
    const legacyInvestors = localStorage.getItem('cc_saved_investors');
    if (legacyInvestors && legacyInvestors.length > 50_000) {
      localStorage.removeItem('cc_saved_investors');
    }

    // 2. If rm_saved_investors holds a full catalog dump (> 250KB), clear it — master catalog is in memory & Firestore
    const rmInvestors = localStorage.getItem('rm_saved_investors');
    if (rmInvestors && rmInvestors.length > 250_000) {
      localStorage.removeItem('rm_saved_investors');
    }

    // 3. Check headroom; if tight (or aggressive mode requested), evict largest non-auth cache entries first
    if (!aggressive && hasLocalStorageHeadroom(65_536)) {
      return;
    }

    // Clear known large caches first
    for (const key of KNOWN_BLOATED_CACHE_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }

    if (!aggressive && hasLocalStorageHeadroom(65_536)) {
      return;
    }

    // Evict any remaining non-Firebase entries > 80KB (largest first) until we have clean headroom
    const entries: Array<{ key: string; size: number }> = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      // Preserve Firebase auth session keys and tiny settings
      if (k.startsWith('firebase:') || k === 'cc_remember_me' || k === 'activeCompanyId') continue;
      const val = localStorage.getItem(k);
      const size = val ? val.length : 0;
      if (size > 80_000 || aggressive) {
        entries.push({ key: k, size });
      }
    }

    entries.sort((a, b) => b.size - a.size);
    for (const entry of entries) {
      if (!aggressive && hasLocalStorageHeadroom(96_000)) break;
      try {
        localStorage.removeItem(entry.key);
      } catch {
        // ignore
      }
      if (aggressive && hasLocalStorageHeadroom(128_000)) break;
    }
  } catch (e) {
    console.warn('[RainMaker AI] Quota reclaim note:', e);
  }
}

// Run lightweight automatic reclaim immediately on module load so existing users
// with bloated legacy investor caches recover before Firebase Auth initializes.
if (typeof window !== 'undefined') {
  reclaimLocalStorageQuota(false);
}

export function getMigratedStorageItem(newKey: string, oldKey: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const newVal = localStorage.getItem(newKey);
    if (newVal !== null) return newVal;

    const oldVal = localStorage.getItem(oldKey);
    if (oldVal !== null) {
      try {
        // Migrate to newKey and remove oldKey so we never store duplicate copies
        localStorage.setItem(newKey, oldVal);
        if (oldKey !== newKey) {
          localStorage.removeItem(oldKey);
        }
      } catch {
        // If quota is tight, just return oldVal without duplicating
      }
      return oldVal;
    }
  } catch (e) {
    console.warn(`[RainMaker AI] Error in getMigratedStorageItem for ${newKey}/${oldKey}:`, e);
  }
  return null;
}

export function setMigratedStorageItem(newKey: string, oldKey: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    // Write only to newKey and remove oldKey to avoid doubling localStorage usage
    if (oldKey && oldKey !== newKey) {
      localStorage.removeItem(oldKey);
    }
    localStorage.setItem(newKey, value);
  } catch (e) {
    // On QuotaExceededError, reclaim bloated caches and retry once if value is reasonably sized
    reclaimLocalStorageQuota(false);
    if (value.length <= 350_000) {
      try {
        localStorage.setItem(newKey, value);
        return;
      } catch {
        // fall through silently
      }
    }
    console.warn(`[RainMaker AI] Skipped localStorage write for ${newKey} (quota protection):`, e);
  }
}

export function getMigratedSessionItem(newKey: string, oldKey: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const newVal = sessionStorage.getItem(newKey);
    if (newVal !== null) return newVal;

    const oldVal = sessionStorage.getItem(oldKey);
    if (oldVal !== null) {
      try {
        sessionStorage.setItem(newKey, oldVal);
        if (oldKey !== newKey) sessionStorage.removeItem(oldKey);
      } catch {
        // ignore
      }
      return oldVal;
    }
  } catch (e) {
    console.warn(`[RainMaker AI] Error in getMigratedSessionItem for ${newKey}/${oldKey}:`, e);
  }
  return null;
}

export function setMigratedSessionItem(newKey: string, oldKey: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (oldKey && oldKey !== newKey) {
      sessionStorage.removeItem(oldKey);
    }
    sessionStorage.setItem(newKey, value);
  } catch (e) {
    console.warn(`[RainMaker AI] Error in setMigratedSessionItem for ${newKey}/${oldKey}:`, e);
  }
}
