import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Company } from '../types';
import { auth, db, OperationType, buildFirestoreErrorInfo } from './firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc, setDoc, addDoc } from 'firebase/firestore';
import { useAuth } from './auth';
import {
  getStoredDemoCompanies,
  saveStoredDemoCompany,
  deleteStoredDemoCompany,
  deleteMultipleStoredDemoCompanies,
  DEMO_USER_ID,
  EMPTY_ICP,
} from './demoData';

interface CompanyContextType {
  activeCompany: Company | null;
  setActiveCompanyId: (id: string | null) => void;
  updateDemoCompany?: (updated: Partial<Company>) => void;
  saveCompany: (data: Partial<Company>, forceNew?: boolean) => Promise<Company>;
  updateCompany: (id: string, data: Partial<Company>) => Promise<boolean>;
  deleteCompany: (id: string) => Promise<boolean>;
  deleteMultipleCompanies: (ids: string[]) => Promise<{ success: boolean; deletedCount: number }>;
  companies: Company[];
  loading: boolean;
}

const CompanyContext = createContext<CompanyContextType>({} as CompanyContextType);

const getUserCompaniesCacheKey = (uid: string) => `rm_companies_cache_${uid}`;

function readCachedUserCompanies(uid: string): Company[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = localStorage.getItem(getUserCompaniesCacheKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Company[]) : [];
  } catch {
    return [];
  }
}

function writeCachedUserCompanies(uid: string, list: Company[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    localStorage.setItem(getUserCompaniesCacheKey(uid), JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function sanitizeForFirestore<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const { user, isDemoMode } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('activeCompanyId');
  });
  const [loading, setLoading] = useState(true);

  const syncActiveCompanySelection = useCallback((loaded: Company[]) => {
    if (loaded.length > 0) {
      const storedActiveId = typeof window !== 'undefined' ? localStorage.getItem('activeCompanyId') : null;
      setActiveCompanyId((prevId) => {
        const currentTargetId = storedActiveId || prevId;
        if (!currentTargetId || !loaded.find((c) => c.id === currentTargetId)) {
          localStorage.setItem('activeCompanyId', loaded[0].id);
          return loaded[0].id;
        }
        return currentTargetId;
      });
    } else {
      setActiveCompanyId(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('activeCompanyId');
      }
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setCompanies([]);
      setLoading(false);
      return;
    }

    // Demo / Evaluator Mode Handling
    if (isDemoMode || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-')) {
      const demoComps = getStoredDemoCompanies();
      setCompanies(demoComps);
      syncActiveCompanySelection(demoComps);
      setLoading(false);
      return;
    }

    // Hydrate immediately from local per-user cache so UI is never blank
    const cached = readCachedUserCompanies(user.uid);
    if (cached.length > 0) {
      setCompanies(cached);
      syncActiveCompanySelection(cached);
    }

    // Only attach live Firestore listener when an active Firebase Auth session exists
    // (Custom default-password fallback sessions have auth.currentUser === null)
    const firebaseUid = auth.currentUser?.uid;
    if (!firebaseUid) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'companies'), where('organizationId', '==', firebaseUid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: Company[] = [];
        snapshot.forEach((docSnap) => {
          const comp = { id: docSnap.id, ...docSnap.data() } as Company;
          if (comp.name && comp.name.toLowerCase().includes('foundrie')) {
            const hasCyber = (comp.sectors || []).some(
              (s) => s.toLowerCase().includes('cyber') || s.toLowerCase().includes('security')
            );
            if (hasCyber) {
              comp.sectors = (comp.sectors || []).filter(
                (s) => !s.toLowerCase().includes('cyber') && !s.toLowerCase().includes('security')
              );
              if (comp.sectors.length === 0) {
                comp.sectors = ['Generative AI', 'AI Venture Studio', 'Enterprise Software'];
              }
            }
          }
          loaded.push(comp);
        });

        // Merge any local-only fallback profiles (id starting with 'comp-') that have not synced yet
        const localOnly = readCachedUserCompanies(user.uid).filter(
          (c) => c.id.startsWith('comp-') && !loaded.some((remote) => remote.id === c.id)
        );
        const merged = [...loaded, ...localOnly];

        setCompanies(merged);
        writeCachedUserCompanies(user.uid, merged);
        syncActiveCompanySelection(merged);
        setLoading(false);
      },
      (err) => {
        const errInfo = buildFirestoreErrorInfo(err, OperationType.LIST, 'companies');
        console.warn('Firestore companies subscription fallback:', JSON.stringify(errInfo));
        const fallbackCached = readCachedUserCompanies(user.uid);
        setCompanies(fallbackCached);
        syncActiveCompanySelection(fallbackCached);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, isDemoMode, syncActiveCompanySelection]);

  const handleSetActiveCompanyId = useCallback(
    (id: string | null) => {
      setActiveCompanyId(id);
      if (id) {
        localStorage.setItem('activeCompanyId', id);
        const matched = companies.find((c) => c.id === id);
        if (matched) {
          try {
            localStorage.setItem('rm_active_company_v2', JSON.stringify({ id: matched.id, name: matched.name }));
          } catch {
            // ignore
          }
        }
      } else {
        localStorage.removeItem('activeCompanyId');
      }
    },
    [companies]
  );

  const updateDemoCompany = (updated: Partial<Company>) => {
    if (isDemoMode || !user || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-')) {
      const saved = saveStoredDemoCompany(updated);
      const allDemo = getStoredDemoCompanies();
      setCompanies(allDemo);
      setActiveCompanyId(saved.id);
      localStorage.setItem('activeCompanyId', saved.id);
    }
  };

  const saveCompany = useCallback(
    async (data: Partial<Company>, forceNew: boolean = false): Promise<Company> => {
      const isDemo = isDemoMode || !user || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-');

      if (isDemo) {
        const saved = saveStoredDemoCompany(data, forceNew || !activeCompanyId);
        const allDemo = getStoredDemoCompanies();
        setCompanies(allDemo);
        handleSetActiveCompanyId(saved.id);
        return saved;
      }

      const isCreating = forceNew || !activeCompanyId;
      const firebaseUid = auth.currentUser?.uid || null;
      const orgId = firebaseUid || user.uid;
      const cleanData = sanitizeForFirestore({
        ...data,
        organizationId: orgId,
        userId: orgId,
        createdBy: orgId,
        updatedAt: new Date().toISOString(),
      });

      if (isCreating) {
        let createdId = `comp-${Date.now()}`;
        if (firebaseUid) {
          try {
            const docRef = await addDoc(collection(db, 'companies'), cleanData);
            createdId = docRef.id;
          } catch (e) {
            const errInfo = buildFirestoreErrorInfo(e, OperationType.CREATE, 'companies');
            console.warn('Firestore addDoc fallback to local workspace cache:', JSON.stringify(errInfo));
          }
        }
        const newComp: Company = {
          id: createdId,
          name: data.name || 'Untitled Profile',
          entityType: data.entityType || 'company',
          organizationId: orgId,
          stage: data.stage || 'Seed',
          currentRoundTarget: Number(data.currentRoundTarget) || 0,
          capitalRaised: Number(data.capitalRaised) || 0,
          sectors: data.sectors || [],
          headquarters: data.headquarters || '',
          website: data.website || '',
          oneLineDescription: data.oneLineDescription || '',
          fullDescription: data.fullDescription || '',
          parentOrganization: data.parentOrganization || '',
          divisionLead: data.divisionLead || '',
          icp: data.icp || EMPTY_ICP,
          ...data,
        };
        setCompanies((prev) => {
          const next = [newComp, ...prev.filter((c) => c.id !== createdId)];
          writeCachedUserCompanies(user.uid, next);
          return next;
        });
        handleSetActiveCompanyId(createdId);
        return newComp;
      } else {
        if (firebaseUid) {
          try {
            await setDoc(doc(db, 'companies', activeCompanyId), cleanData, { merge: true });
          } catch (e) {
            const errInfo = buildFirestoreErrorInfo(e, OperationType.UPDATE, `companies/${activeCompanyId}`);
            console.warn('Firestore setDoc fallback to local workspace cache:', JSON.stringify(errInfo));
          }
        }
        const updated: Company = {
          ...(companies.find((c) => c.id === activeCompanyId) || ({} as Company)),
          ...data,
          organizationId: orgId,
          id: activeCompanyId,
        } as Company;
        setCompanies((prev) => {
          const next = prev.map((c) => (c.id === activeCompanyId ? updated : c));
          writeCachedUserCompanies(user.uid, next);
          return next;
        });
        return updated;
      }
    },
    [isDemoMode, user, activeCompanyId, companies, handleSetActiveCompanyId]
  );

  const updateCompany = useCallback(
    async (id: string, data: Partial<Company>): Promise<boolean> => {
      if (isDemoMode || !user || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-')) {
        const current = getStoredDemoCompanies().find((c) => c.id === id);
        if (current) {
          saveStoredDemoCompany({ ...current, ...data });
          setCompanies(getStoredDemoCompanies());
        }
        return true;
      }

      const firebaseUid = auth.currentUser?.uid || null;
      const orgId = firebaseUid || user.uid;
      const sanitizedPayload = sanitizeForFirestore({
        ...data,
        organizationId: orgId,
        userId: orgId,
        updatedAt: new Date().toISOString(),
      });

      // Always apply optimistic local state + per-user cache update first
      setCompanies((prev) => {
        const exists = prev.some((c) => c.id === id);
        const next = exists
          ? prev.map((c) => (c.id === id ? { ...c, ...data, organizationId: c.organizationId || orgId } : c))
          : prev;
        writeCachedUserCompanies(user.uid, next);
        return next;
      });

      // Persist to Firestore when an authenticated Firebase session is active
      if (firebaseUid) {
        try {
          await setDoc(doc(db, 'companies', id), sanitizedPayload, { merge: true });
        } catch (error) {
          const errInfo = buildFirestoreErrorInfo(error, OperationType.UPDATE, `companies/${id}`);
          console.warn('Firestore updateCompany synced locally (remote fallback):', JSON.stringify(errInfo));
        }
      }

      return true;
    },
    [isDemoMode, user]
  );

  const deleteCompany = useCallback(
    async (id: string): Promise<boolean> => {
      if (isDemoMode || !user || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-')) {
        const remaining = deleteStoredDemoCompany(id);
        setCompanies(remaining);
        if (activeCompanyId === id) {
          const nextId = remaining.length > 0 ? remaining[0].id : null;
          handleSetActiveCompanyId(nextId);
        }
        return true;
      }

      const firebaseUid = auth.currentUser?.uid || null;
      if (firebaseUid && !id.startsWith('comp-')) {
        try {
          await deleteDoc(doc(db, 'companies', id));
        } catch (error) {
          const errInfo = buildFirestoreErrorInfo(error, OperationType.DELETE, `companies/${id}`);
          console.warn('Firestore deleteCompany note:', JSON.stringify(errInfo));
        }
      }

      setCompanies((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        writeCachedUserCompanies(user.uid, remaining);
        if (activeCompanyId === id) {
          const nextId = remaining.length > 0 ? remaining[0].id : null;
          handleSetActiveCompanyId(nextId);
        }
        return remaining;
      });

      return true;
    },
    [isDemoMode, user, activeCompanyId, handleSetActiveCompanyId]
  );

  const deleteMultipleCompanies = useCallback(
    async (ids: string[]): Promise<{ success: boolean; deletedCount: number }> => {
      if (ids.length === 0) return { success: true, deletedCount: 0 };

      const idsSet = new Set(ids);
      if (isDemoMode || !user || user.uid === DEMO_USER_ID || user.uid.startsWith('demo-')) {
        const remaining = deleteMultipleStoredDemoCompanies(ids);
        setCompanies(remaining);
        if (activeCompanyId && idsSet.has(activeCompanyId)) {
          const nextId = remaining.length > 0 ? remaining[0].id : null;
          handleSetActiveCompanyId(nextId);
        }
        return { success: true, deletedCount: ids.length };
      }

      const firebaseUid = auth.currentUser?.uid || null;
      if (firebaseUid) {
        await Promise.allSettled(
          ids.filter((id) => !id.startsWith('comp-')).map((id) => deleteDoc(doc(db, 'companies', id)))
        );
      }

      setCompanies((prev) => {
        const remaining = prev.filter((c) => !idsSet.has(c.id));
        writeCachedUserCompanies(user.uid, remaining);
        if (activeCompanyId && idsSet.has(activeCompanyId)) {
          const nextId = remaining.length > 0 ? remaining[0].id : null;
          handleSetActiveCompanyId(nextId);
        }
        return remaining;
      });

      return { success: true, deletedCount: ids.length };
    },
    [isDemoMode, user, activeCompanyId, handleSetActiveCompanyId]
  );

  const activeCompany =
    companies.find((c) => c.id === activeCompanyId) || (companies.length > 0 ? companies[0] : null);

  return (
    <CompanyContext.Provider
      value={{
        activeCompany,
        setActiveCompanyId: handleSetActiveCompanyId,
        updateDemoCompany,
        saveCompany,
        updateCompany,
        deleteCompany,
        deleteMultipleCompanies,
        companies,
        loading,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}

export const useCompany = () => useContext(CompanyContext);
