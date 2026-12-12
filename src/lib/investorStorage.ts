import { Investor } from '../types';
import { DEMO_INVESTORS } from './demoData';
import { db, OperationType, buildFirestoreErrorInfo } from './firebase';
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { getMigratedStorageItem, setMigratedStorageItem } from './storageMigration';
import { normalizeStages } from './stageUtils';
import { isFabricatedOrRetiredInvestor, applyVerifiedWebsiteOverride } from './fabricatedInvestorFilter';

const STORAGE_KEY_NEW = 'cc_saved_investors';
const STORAGE_KEY_LEGACY = 'rm_saved_investors';

/**
 * Safely parses cached investors from local storage.
 */
export function getLocalCachedInvestors(): Investor[] {
  try {
    const raw = getMigratedStorageItem(STORAGE_KEY_NEW, STORAGE_KEY_LEGACY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((inv) => !isFabricatedOrRetiredInvestor(inv));
    }
  } catch (e) {
    console.warn('[investorStorage] Could not read local cached investors:', e);
  }
  return [];
}

/**
 * Persists custom-added or modified investor records to local storage as a compact delta.
 * Static DEMO_INVESTORS catalog entries are already compiled in memory and merged by
 * mergeInvestorCatalogs(), keeping localStorage well under browser quota limits even as
 * the institutional PE/VC catalog grows into thousands of firms.
 */
export function saveLocalCachedInvestors(investors: Investor[]): void {
  if (!Array.isArray(investors) || investors.length === 0) return;
  try {
    const baseById = new Map<string, Investor>();
    for (const base of DEMO_INVESTORS) {
      if (base?.id && !isFabricatedOrRetiredInvestor(base)) {
        baseById.set(base.id, base);
      }
    }

    const delta: Investor[] = [];
    for (const inv of investors) {
      if (!inv || !inv.id || isFabricatedOrRetiredInvestor(inv)) continue;
      const base = baseById.get(inv.id);
      if (!base) {
        // User-added / CSV-imported / Firestore-only investor
        delta.push(inv);
        continue;
      }
      // Keep if user or admin has enriched/modified any field on a base investor
      const hasEdits =
        inv.canonicalName !== base.canonicalName ||
        inv.name !== base.name ||
        inv.website !== base.website ||
        inv.headquarters !== base.headquarters ||
        inv.description !== base.description ||
        inv.pitchAngle !== base.pitchAngle ||
        inv.totalAUM !== base.totalAUM ||
        inv.foundedYear !== base.foundedYear ||
        inv.leadPreference !== base.leadPreference ||
        inv.emailPattern !== base.emailPattern ||
        inv.initialCheckMin !== base.initialCheckMin ||
        inv.initialCheckMax !== base.initialCheckMax ||
        inv.activeDeploymentClassification !== base.activeDeploymentClassification ||
        inv.activityScore !== base.activityScore ||
        inv.auditStatus !== base.auditStatus ||
        inv.lastAuditedAt !== base.lastAuditedAt ||
        inv.lastCleanedUp !== base.lastCleanedUp ||
        inv.notes !== base.notes ||
        inv.latestAnnouncement !== base.latestAnnouncement ||
        inv.aiResearchSummary !== base.aiResearchSummary ||
        inv.aiResearchDate !== base.aiResearchDate ||
        Boolean(inv.savedCampaign) ||
        (inv.partners?.length || 0) !== (base.partners?.length || 0) ||
        (inv.historicalInvestments?.length || 0) !== (base.historicalInvestments?.length || 0) ||
        Boolean(inv.historicalSummary && !base.historicalSummary) ||
        JSON.stringify(inv.investorTypes || []) !== JSON.stringify(base.investorTypes || []) ||
        JSON.stringify(inv.stages || []) !== JSON.stringify(base.stages || []) ||
        JSON.stringify(inv.sectors || []) !== JSON.stringify(base.sectors || []) ||
        JSON.stringify(inv.notablePortfolio || []) !== JSON.stringify(base.notablePortfolio || []) ||
        JSON.stringify(inv.notableExits || []) !== JSON.stringify(base.notableExits || []);
      if (hasEdits) {
        delta.push(inv);
      }
    }

    const serialized = JSON.stringify(delta);
    // Keep localStorage lean so Firebase Auth always has plenty of quota headroom;
    // full custom/edited investor records live durably in Firestore.
    if (serialized.length > 350_000) {
      try {
        localStorage.removeItem(STORAGE_KEY_NEW);
        localStorage.removeItem(STORAGE_KEY_LEGACY);
      } catch {
        // ignore
      }
      return;
    }

    setMigratedStorageItem(STORAGE_KEY_NEW, STORAGE_KEY_LEGACY, serialized);
  } catch (e) {
    console.warn('[investorStorage] Could not persist investors to local storage:', e);
  }
}

/**
 * Merges the verified institutional investor catalog with any locally cached
 * user imports/additions and live Firestore documents.
 * Automatically filters out retired fabricated VC records and unverified PE entries.
 */
export function mergeInvestorCatalogs(
  firestoreInvestors: Investor[] = [],
  cachedInvestors: Investor[] = []
): Investor[] {
  const mapById = new Map<string, Investor>();
  const mapByName = new Map<string, string>(); // lowerName -> id

  // 1. Seed with verified master institutional catalog
  for (const inv of DEMO_INVESTORS) {
    if (!inv || !inv.id || isFabricatedOrRetiredInvestor(inv)) continue;
    const cleanInv: Investor = {
      ...inv,
      stages: normalizeStages(inv.stages || ['Seed', 'Series A'])
    };
    mapById.set(cleanInv.id, cleanInv);
    if (cleanInv.canonicalName) {
      mapByName.set(cleanInv.canonicalName.toLowerCase().trim(), cleanInv.id);
    }
  }

  // 2. Overlay any cached local investors (e.g. from user CSV imports or local additions)
  for (const inv of cachedInvestors) {
    if (!inv || !inv.id || isFabricatedOrRetiredInvestor(inv)) continue;
    const nameKey = (inv.canonicalName || '').toLowerCase().trim();
    const existingIdByName = nameKey ? mapByName.get(nameKey) : undefined;
    const cleanInv: Investor = {
      ...inv,
      stages: normalizeStages(inv.stages || ['Seed', 'Series A'])
    };

    if (existingIdByName && existingIdByName !== cleanInv.id) {
      const existing = mapById.get(existingIdByName);
      if (existing) {
        mapById.set(existingIdByName, { ...existing, ...cleanInv, id: existingIdByName });
      }
    } else {
      const existing = mapById.get(cleanInv.id);
      mapById.set(cleanInv.id, { ...(existing || {}), ...cleanInv });
      if (nameKey) mapByName.set(nameKey, cleanInv.id);
    }
  }

  // 3. Overlay live Firestore documents (highest priority: real-time edits, research, notes)
  for (const inv of firestoreInvestors) {
    if (!inv || !inv.id || isFabricatedOrRetiredInvestor(inv)) continue;
    const nameKey = (inv.canonicalName || '').toLowerCase().trim();
    const existingIdByName = nameKey ? mapByName.get(nameKey) : undefined;
    const cleanInv: Investor = {
      ...inv,
      stages: normalizeStages(inv.stages || ['Seed', 'Series A'])
    };

    if (existingIdByName && existingIdByName !== cleanInv.id) {
      const existing = mapById.get(existingIdByName);
      if (existing) {
        mapById.set(existingIdByName, { ...existing, ...cleanInv, id: existingIdByName });
      }
    } else {
      const existing = mapById.get(cleanInv.id);
      mapById.set(cleanInv.id, { ...(existing || {}), ...cleanInv });
      if (nameKey) mapByName.set(nameKey, cleanInv.id);
    }
  }

  return Array.from(mapById.values()).map((inv) => applyVerifiedWebsiteOverride(inv));
}

/**
 * Scans the live Firestore `investors` collection and returns the document IDs
 * of any retired fabricated VC records or unverified PE records still stored there.
 */
export async function scanFabricatedFirestoreInvestors(): Promise<{
  totalFirestoreDocs: number;
  fabricatedIds: string[];
}> {
  try {
    const querySnapshot = await getDocs(collection(db, 'investors'));
    const fabricatedIds: string[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const candidate = { id: docSnap.id, ...data } as Partial<Investor>;
      if (isFabricatedOrRetiredInvestor(candidate)) {
        fabricatedIds.push(docSnap.id);
      }
    });
    return { totalFirestoreDocs: querySnapshot.size, fabricatedIds };
  } catch (error) {
    console.warn(
      '[investorStorage] Could not scan Firestore for fabricated investors:',
      buildFirestoreErrorInfo(error, OperationType.LIST, 'investors')
    );
    return { totalFirestoreDocs: 0, fabricatedIds: [] };
  }
}

/**
 * Deletes all retired fabricated VC and unverified PE records from live Firestore
 * in safe chunked writeBatch operations (< 400 operations per batch).
 */
export async function purgeFabricatedFirestoreInvestors(
  onProgress?: (deletedSoFar: number, totalToDelete: number) => void
): Promise<{ deletedCount: number; totalScanned: number }> {
  const { totalFirestoreDocs, fabricatedIds } = await scanFabricatedFirestoreInvestors();
  if (fabricatedIds.length === 0) {
    return { deletedCount: 0, totalScanned: totalFirestoreDocs };
  }

  const BATCH_SIZE = 350;
  let deletedCount = 0;

  try {
    for (let i = 0; i < fabricatedIds.length; i += BATCH_SIZE) {
      const chunk = fabricatedIds.slice(i, i + BATCH_SIZE);
      const batch = writeBatch(db);
      for (const docId of chunk) {
        batch.delete(doc(db, 'investors', docId));
      }
      await batch.commit();
      deletedCount += chunk.length;
      onProgress?.(deletedCount, fabricatedIds.length);
    }
  } catch (error) {
    const errInfo = buildFirestoreErrorInfo(error, OperationType.DELETE, 'investors');
    console.error('Firestore purge error:', JSON.stringify(errInfo));
    throw new Error(errInfo.error || 'Failed to purge fabricated records from Firestore.');
  }

  // Also strip any lingering fabricated entries from localStorage delta cache
  const cleanedLocal = getLocalCachedInvestors();
  saveLocalCachedInvestors(cleanedLocal);

  return { deletedCount, totalScanned: totalFirestoreDocs };
}

/**
 * Loads the complete unified investor master repository.
 * Guarantees that all verified institutional investors are present, merged with
 * any custom-added or imported funds and Firestore modifications.
 */
export async function loadUnifiedMasterInvestors(prefetchedFirestoreDocs?: Investor[]): Promise<Investor[]> {
  let firestoreList: Investor[] = prefetchedFirestoreDocs || [];

  if (!prefetchedFirestoreDocs) {
    try {
      const querySnapshot = await getDocs(collection(db, 'investors'));
      const loaded: Investor[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        let investorTypes = data.investorTypes || [];
        if (investorTypes.includes('VC') || investorTypes.includes('vc')) {
          investorTypes = Array.from(new Set(investorTypes.map((t: string) => (t === 'VC' || t === 'vc') ? 'Venture Capital' : t)));
        }
        loaded.push({ id: docSnap.id, ...data, investorTypes } as Investor);
      });
      firestoreList = loaded;
    } catch (err) {
      console.warn('[investorStorage] Firestore query error, proceeding with master catalog:', err);
    }
  }

  const cached = getLocalCachedInvestors();
  const unified = mergeInvestorCatalogs(firestoreList, cached);

  // Sync back to local cache so any previously cached fabricated entries are scrubbed
  saveLocalCachedInvestors(unified);

  return unified;
}

