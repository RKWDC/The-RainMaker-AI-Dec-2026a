import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router';
import { useCompany } from '../lib/companyContext';
import { useAuth } from '../lib/auth';
import { Investor } from '../types';
import { db } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { DEMO_INVESTORS } from '../lib/demoData';
import VDRManagerDashboard from '../components/vdr/VDRManagerDashboard';

export default function DataRoom() {
  const { activeCompany } = useCompany();
  const { user, isDemoMode, isSuperAdmin } = useAuth();
  const [investors, setInvestors] = useState<Investor[]>([]);

  useEffect(() => {
    if (!isSuperAdmin) return;

    async function loadInvestors() {
      if (isDemoMode || user?.uid?.startsWith('demo-')) {
        setInvestors(DEMO_INVESTORS);
        return;
      }

      try {
        const querySnapshot = await getDocs(collection(db, 'investors'));
        const loaded: Investor[] = [];
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          loaded.push({ id: docSnap.id, ...data } as Investor);
        });

        if (loaded.length > 0) {
          // If activeCompany has shortlisted investors, prioritize those
          if (activeCompany?.shortlistedInvestors && activeCompany.shortlistedInvestors.length > 0) {
            const shortlisted = loaded.filter(inv => activeCompany.shortlistedInvestors?.includes(inv.id));
            setInvestors(shortlisted.length > 0 ? shortlisted : loaded);
          } else {
            setInvestors(loaded);
          }
        } else {
          setInvestors(DEMO_INVESTORS);
        }
      } catch (e) {
        console.warn("Failed to load investors for VDR:", e);
        setInvestors(DEMO_INVESTORS);
      }
    }
    loadInvestors();
  }, [activeCompany?.id, activeCompany?.shortlistedInvestors, isDemoMode, isSuperAdmin, user]);

  if (!isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <VDRManagerDashboard
        companyId={activeCompany?.id || 'company-apex-demo'}
        investors={investors}
      />
    </div>
  );
}
