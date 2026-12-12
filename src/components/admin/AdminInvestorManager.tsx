import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db } from '../../lib/firebase';
import { doc, setDoc, collection, getDocs, deleteDoc, writeBatch } from 'firebase/firestore';
import { useAuth } from '../../lib/auth';
import { useCompany } from '../../lib/companyContext';
import { Investor } from '../../types';
import { logAuditEvent } from '../../lib/auditLogger';
import { normalizeStages, sortStages, matchesStage } from '../../lib/stageUtils';
import { safeJsonParse } from '../../lib/jsonUtils';
import { DEMO_INVESTORS } from '../../lib/demoData';
import { getMigratedStorageItem, setMigratedStorageItem } from '../../lib/storageMigration';
import {
  loadUnifiedMasterInvestors,
  saveLocalCachedInvestors,
  scanFabricatedFirestoreInvestors,
  purgeFabricatedFirestoreInvestors,
} from '../../lib/investorStorage';
import { isFabricatedOrRetiredInvestor } from '../../lib/fabricatedInvestorFilter';
import {
  exportAllInvestorsFullCSV,
  exportAllInvestorsFullJSON,
} from '../../lib/investorExportImport';
import Papa from 'papaparse';
import InvestorDataGrid from './InvestorDataGrid';
import DeduplicationModal from './DeduplicationModal';
import BulkEditModal from './BulkEditModal';
import BulkEnrichModal from './BulkEnrichModal';
import AuditQueue from './AuditQueue';
import BatchCleanUpModal from './BatchCleanUpModal';
import { cleanInvestorRecord } from '../../lib/investorCleanUpUtils';
import CSVInvestorImportModal from '../CSVInvestorImportModal';
import AdminInvestorExportModal from './AdminInvestorExportModal';
import MultiVcAiIngestionModal from './MultiVcAiIngestionModal';
import LiveDirectoryAuditModal from './LiveDirectoryAuditModal';
import ErrorBoundary from '../ErrorBoundary';
import { 
  Database, Search, Sparkles, LayoutDashboard, Filter, Plus, Download, 
  Upload, RefreshCw, CheckCircle2, AlertTriangle, Globe, MapPin, Tag, FileText, Trash2, Wrench, ShieldCheck,
  ChevronDown, X
} from 'lucide-react';

export default function AdminInvestorManager() {
  const { user } = useAuth();
  const { activeCompany } = useCompany();
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [loading, setLoading] = useState(true);
  const [firestoreFabricatedCount, setFirestoreFabricatedCount] = useState<number>(0);
  const [isPurgingFabricated, setIsPurgingFabricated] = useState(false);
  const [purgeProgress, setPurgeProgress] = useState<{ done: number; total: number } | null>(null);
  const [purgeFeedback, setPurgeFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New Investor Form State
  const [newInvestor, setNewInvestor] = useState({
    name: '',
    headquarters: '',
    stages: '',
    sectors: '',
    investorTypes: '',
    minCheck: '',
    maxCheck: '',
    latestAnnouncement: '',
    website: ''
  });
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isMultiVcModalOpen, setIsMultiVcModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [showLiveWebsiteAudit, setShowLiveWebsiteAudit] = useState(false);

  const [isDiscovering, setIsDiscovering] = useState(false);
  const [editingInvestorId, setEditingInvestorId] = useState<string | null>(null);
  const [discoverResult, setDiscoverResult] = useState('');
  const [discoverZip, setDiscoverZip] = useState('');
  const [discoverRadius, setDiscoverRadius] = useState('25');
  const [discoverCount, setDiscoverCount] = useState<number>(20);
  const [showKeepSearching, setShowKeepSearching] = useState(false);
  const [showGeoDiscovery, setShowGeoDiscovery] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const toolsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false);
      }
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setShowToolsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddMenu(false);
        setShowToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Sorting and Filtering State
  const [searchTerm, setSearchTerm] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [selectedSectors, setSelectedSectors] = useState<string[]>([]);
  const [sortField, setSortField] = useState<keyof Investor | 'checkSize'>('canonicalName');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Data Quality Auditor filter
  const [qualityFilter, setQualityFilter] = useState<'all' | 'missingChecks' | 'missingAnnouncements' | 'missingWebsites'>('all');

  const uniqueTypes = useMemo(() => Array.from(new Set(investors.flatMap(i => i.investorTypes || []))).filter(Boolean).sort(), [investors]);
  const uniqueStages = useMemo(() => {
    const set = new Set<string>();
    investors.forEach(i => normalizeStages(i.stages).forEach(s => set.add(s)));
    return sortStages(Array.from(set));
  }, [investors]);
  const uniqueSectors = useMemo(() => Array.from(new Set(investors.flatMap(i => i.sectors || []))).filter(Boolean).sort(), [investors]);

  const loadInvestors = async () => {
    try {
      const [unified, scanResult] = await Promise.all([
        loadUnifiedMasterInvestors(),
        scanFabricatedFirestoreInvestors(),
      ]);
      const cleanedUnified = unified.map(inv => cleanInvestorRecord(inv).cleaned);
      setInvestors(cleanedUnified);
      setFirestoreFabricatedCount(scanResult.fabricatedIds.length);
    } catch (error) {
      console.warn("Failed to load investors, falling back to permanent master catalog:", error);
      const cleanedDemo = DEMO_INVESTORS
        .filter((inv) => !isFabricatedOrRetiredInvestor(inv))
        .map(inv => cleanInvestorRecord(inv).cleaned);
      setInvestors(cleanedDemo);
    } finally {
      setLoading(false);
    }
  };

  const handlePurgeFabricatedFromFirestore = async () => {
    if (isPurgingFabricated) return;
    setIsPurgingFabricated(true);
    setPurgeFeedback(null);
    setPurgeProgress({ done: 0, total: firestoreFabricatedCount });
    try {
      const { deletedCount } = await purgeFabricatedFirestoreInvestors((done, total) => {
        setPurgeProgress({ done, total });
      });
      setFirestoreFabricatedCount(0);
      setPurgeFeedback({
        type: 'success',
        message: deletedCount > 0
          ? `Permanently purged ${deletedCount.toLocaleString()} fabricated/unverified investor records from live Firestore.`
          : 'Live Firestore is already clean — zero fabricated records found.',
      });
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Purged Fabricated Investors from Firestore',
        details: `Deleted ${deletedCount} retired fabricated VC and unverified PE documents from Firestore.`,
        status: 'success',
      });
      await loadInvestors();
    } catch (err: any) {
      setPurgeFeedback({
        type: 'error',
        message: err?.message || 'Failed to purge fabricated records from Firestore.',
      });
    } finally {
      setIsPurgingFabricated(false);
      setPurgeProgress(null);
    }
  };

  const [isResearchingAnnouncements, setIsResearchingAnnouncements] = useState(false);
  const [researchProgress, setResearchProgress] = useState(0);

  const handleResearchAllAnnouncements = async () => {
    if (investors.length === 0) return;
    setIsResearchingAnnouncements(true);
    setResearchProgress(0);
    let successCount = 0;
    try {
      for (const inv of investors) {
        if (!inv.latestAnnouncement) {
          try {
            const res = await fetch('/api/gemini/research-announcement', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: inv.canonicalName })
            });
            const data = await res.json();
            if (data.result) {
              let parsed;
              try {
                parsed = safeJsonParse(data.result);
              } catch (e) {
                console.error("Invalid response format from research engine: " + data.result);
                continue;
              }
              if (parsed && parsed.latestAnnouncement) {
                const nowIso = new Date().toISOString();
                await setDoc(doc(db, 'investors', inv.id), { 
                  latestAnnouncement: parsed.latestAnnouncement,
                  lastAnnouncementResearch: nowIso,
                  canonicalName: inv.canonicalName
                }, { merge: true });
                setInvestors(prev => prev.map(i => i.id === inv.id ? { 
                  ...i, 
                  latestAnnouncement: parsed.latestAnnouncement,
                  lastAnnouncementResearch: nowIso 
                } : i));
                successCount++;
              }
            }
          } catch (e) {
            console.error(`Failed to research announcement for ${inv.canonicalName}:`, e);
          }
        }
        setResearchProgress(prev => prev + 1);
      }

      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Batch Announcement Research',
        details: `Researched and updated announcements for ${successCount} investors`,
        status: 'success',
      });

      alert(`Successfully found and updated announcements for ${successCount} investors.`);
    } catch (error) {
      console.error("Error in batch research:", error);
      alert("An error occurred during batch research.");
    } finally {
      setIsResearchingAnnouncements(false);
      setResearchProgress(0);
    }
  };

  const handleDiscover = async () => {
    if (!discoverZip) {
      alert("Please enter a zip code.");
      return;
    }
    const location = `${discoverZip} within ${discoverRadius} miles`;
    setIsDiscovering(true);
    setDiscoverResult('');
    setShowKeepSearching(false);
    
    const excludeNames = investors.map(inv => inv.canonicalName).slice(0, 500); // cap to 500 to prevent payload limits

    try {
      const res = await fetch('/api/gemini/discover-investors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location, count: discoverCount, excludeNames })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      let parsedInvestors;
      try {
        parsedInvestors = safeJsonParse(data.result);
      } catch (e) {
        throw new Error("Invalid response format from research engine: " + data.result);
      }

      if (!Array.isArray(parsedInvestors) && parsedInvestors && typeof parsedInvestors === 'object') {
        parsedInvestors = (parsedInvestors as any).investors || (parsedInvestors as any).results || (parsedInvestors as any).funds || [];
      }
      
      let added = 0;
      const batch = writeBatch(db);
      for (const inv of parsedInvestors) {
        if (!inv || !inv.name) continue;
        const id = inv.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        
        let website = inv.website ? String(inv.website).trim() : '';
        if (website && !website.startsWith('http://') && !website.startsWith('https://')) {
          website = `https://${website}`;
        }
        if (website && website.endsWith('/')) {
          website = website.slice(0, -1);
        }

        const nowIso = new Date().toISOString();
        const investorData: any = {
          id,
          canonicalName: inv.name,
          investorTypes: Array.isArray(inv.investorTypes) ? inv.investorTypes : ['Venture Capital'],
          headquarters: inv.headquarters || 'Unknown',
          activeDeploymentClassification: 'Active',
          activityScore: 85,
          stages: Array.isArray(inv.stages) ? inv.stages : ['Seed', 'Series A'],
          sectors: Array.isArray(inv.sectors) ? inv.sectors : ['Technology'],
          addedAt: nowIso,
          lastCleanedUp: nowIso,
          lastAnnouncementResearch: inv.latestAnnouncement ? nowIso : undefined,
        };

        if (website) investorData.website = website;
        if (inv.minCheck != null) investorData.initialCheckMin = Number(inv.minCheck);
        if (inv.maxCheck != null) investorData.initialCheckMax = Number(inv.maxCheck);
        if (inv.latestAnnouncement) investorData.latestAnnouncement = inv.latestAnnouncement;

        batch.set(doc(db, 'investors', id), investorData as Investor, { merge: true });
        added++;
      }

      if (added > 0) {
        await batch.commit();
      }
      
      setDiscoverResult(`Successfully discovered and indexed ${added} investors near ${discoverZip}.`);
      setShowKeepSearching(true);
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'AI Geo Investor Discovery',
        details: `Discovered and indexed ${added} new investors in ${location}`,
        status: 'success',
      });

      await loadInvestors();
    } catch (error) {
      console.error("Error discovering:", error);
      alert("Failed to discover investors. Please try again.");
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleAutoFill = async () => {
    if (!newInvestor.name) {
      alert("Please enter an investor name first.");
      return;
    }
    setIsAutoFilling(true);
    try {
      const res = await fetch('/api/gemini/enrich-investor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newInvestor.name })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      let parsed;
      try {
        parsed = safeJsonParse(data.result);
      } catch (e) {
        throw new Error("Invalid response format from research engine: " + data.result);
      }
      
      setNewInvestor(prev => ({
        ...prev,
        headquarters: parsed.headquarters || '',
        website: parsed.website || '',
        stages: Array.isArray(parsed.stages) ? parsed.stages.join(', ') : '',
        sectors: Array.isArray(parsed.sectors) ? parsed.sectors.join(', ') : '',
        investorTypes: Array.isArray(parsed.investorTypes) ? parsed.investorTypes.join(', ') : '',
        minCheck: parsed.minCheck ? parsed.minCheck.toString() : '',
        maxCheck: parsed.maxCheck ? parsed.maxCheck.toString() : '',
        latestAnnouncement: parsed.latestAnnouncement || ''
      }));
    } catch (error) {
      console.error("Error auto-filling:", error);
      alert("Failed to auto-fill. Please try again.");
    } finally {
      setIsAutoFilling(false);
    }
  };

  useEffect(() => {
    loadInvestors();
  }, [user]);

  // Persist modified/custom investors via compact delta cache so localStorage stays well under quota
  useEffect(() => {
    if (investors.length >= 100) {
      saveLocalCachedInvestors(investors);
    }
  }, [investors]);

  useEffect(() => {
    async function fetchZip() {
      if (activeCompany?.headquarters && !discoverZip) {
        try {
          const res = await fetch('/api/gemini/get-zip-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ location: activeCompany.headquarters })
          });
          const data = await res.json();
          if (data.result) {
            setDiscoverZip(data.result);
          }
        } catch (e) {
          console.error("Failed to fetch zip code automatically", e);
        }
      }
    }
    fetchZip();
  }, [activeCompany?.headquarters]);

  const handleAddInvestor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvestor.name) return;
    
    try {
      const id = editingInvestorId || newInvestor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const nowIso = new Date().toISOString();
      const existingInv = editingInvestorId ? investors.find(i => i.id === editingInvestorId) : null;
      const investorData: any = {
        id,
        canonicalName: newInvestor.name,
        investorTypes: newInvestor.investorTypes ? newInvestor.investorTypes.split(',').map(s => {
          const t = s.trim();
          return (t === 'VC' || t === 'vc') ? 'Venture Capital' : t;
        }) : ['Venture Capital'],
        headquarters: newInvestor.headquarters || 'Unknown',
        activeDeploymentClassification: 'Active',
        activityScore: 80,
        stages: newInvestor.stages ? normalizeStages(newInvestor.stages) : ['Seed', 'Series A'],
        sectors: newInvestor.sectors ? newInvestor.sectors.split(',').map(s => s.trim()) : ['Technology'],
        addedAt: existingInv?.addedAt || existingInv?.addedDateTime || nowIso,
        lastCleanedUp: nowIso,
        lastAnnouncementResearch: newInvestor.latestAnnouncement ? (existingInv?.lastAnnouncementResearch || nowIso) : null,
      };

      if (newInvestor.website) investorData.website = newInvestor.website;
      if (newInvestor.minCheck !== '') investorData.initialCheckMin = Number(newInvestor.minCheck);
      if (newInvestor.maxCheck !== '') investorData.initialCheckMax = Number(newInvestor.maxCheck);
      if (newInvestor.latestAnnouncement) investorData.latestAnnouncement = newInvestor.latestAnnouncement;

      await setDoc(doc(db, 'investors', id), investorData, { merge: true });
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: editingInvestorId ? 'Investor Updated' : 'Investor Created',
        details: `Saved record for ${newInvestor.name} (${id})`,
        status: 'success',
      });

      setNewInvestor({ name: '', headquarters: '', stages: '', sectors: '', investorTypes: '', minCheck: '', maxCheck: '', latestAnnouncement: '', website: '' });
      setIsAddModalOpen(false);
      setEditingInvestorId(null);
      await loadInvestors();
    } catch (error) {
      console.error("Error adding/editing investor:", error);
      alert("Failed to save investor.");
    }
  };

  const handleCommitMultiVcs = async (newVcs: Investor[]) => {
    try {
      // 1. Batch persist to Firestore
      try {
        const batch = writeBatch(db);
        newVcs.forEach(vc => {
          const ref = doc(db, 'investors', vc.id);
          batch.set(ref, vc, { merge: true });
        });
        await batch.commit();
      } catch (fbErr) {
        console.warn("Firestore batch write skipped/offline (saving locally):", fbErr);
      }

      // 2. Merge into active state and localStorage cache
      const currentIds = new Set(investors.map(i => i.id));
      const currentNames = new Set(investors.map(i => (i.canonicalName || '').toLowerCase().trim()));

      const toAdd = newVcs.filter(
        v => !currentIds.has(v.id) && !currentNames.has((v.canonicalName || '').toLowerCase().trim())
      );
      const updated = [...toAdd, ...investors];

      setInvestors(updated);
      saveLocalCachedInvestors(updated);

      // 3. Log System Audit Event
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Multi-VC AI Ingestion Committed',
        details: `Fleshed out and committed ${newVcs.length} verified VC firm(s): ${newVcs.map(v => v.canonicalName).join(', ')}`,
        status: 'success'
      });
    } catch (err) {
      console.error("Failed to commit multiple VCs:", err);
      throw err;
    }
  };

  const handleEditInvestor = (inv: Investor) => {
    setEditingInvestorId(inv.id);
    setNewInvestor({
      name: inv.canonicalName || '',
      headquarters: inv.headquarters || '',
      website: inv.website || '',
      stages: inv.stages ? inv.stages.join(', ') : '',
      sectors: inv.sectors ? inv.sectors.join(', ') : '',
      investorTypes: inv.investorTypes ? inv.investorTypes.join(', ') : '',
      minCheck: inv.initialCheckMin ? inv.initialCheckMin.toString() : '',
      maxCheck: inv.initialCheckMax ? inv.initialCheckMax.toString() : '',
      latestAnnouncement: inv.latestAnnouncement || ''
    });
    setIsAddModalOpen(true);
  };

  const [learningMoreId, setLearningMoreId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  const handleLearnMore = async (investor: Investor) => {
    setLearningMoreId(investor.id);
    try {
      const res = await fetch('/api/gemini/research-investor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: investor.canonicalName, currentData: investor })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      let parsed;
      try {
        parsed = safeJsonParse(data.result);
      } catch (e) {
        throw new Error("Invalid response format from research engine: " + data.result);
      }
      
      const updates: any = {};
      if (parsed.headquarters) updates.headquarters = parsed.headquarters;
      if (parsed.website) updates.website = parsed.website;
      if (parsed.investorTypes && Array.isArray(parsed.investorTypes)) {
        updates.investorTypes = Array.from(new Set(parsed.investorTypes.map((t: string) => {
          const s = t.trim();
          return (s === 'VC' || s === 'vc') ? 'Venture Capital' : s;
        })));
      }
      if (parsed.stages && Array.isArray(parsed.stages)) updates.stages = parsed.stages;
      if (parsed.sectors && Array.isArray(parsed.sectors)) updates.sectors = parsed.sectors;
      if (parsed.minCheck != null) updates.initialCheckMin = Number(parsed.minCheck);
      if (parsed.maxCheck != null) updates.initialCheckMax = Number(parsed.maxCheck);
      if (parsed.latestAnnouncement) {
        updates.latestAnnouncement = parsed.latestAnnouncement;
        updates.lastAnnouncementResearch = new Date().toISOString();
      }
      updates.lastCleanedUp = new Date().toISOString();
      
      if (Object.keys(updates).length > 0) {
        await setDoc(doc(db, 'investors', investor.id), { ...updates, canonicalName: investor.canonicalName }, { merge: true });
        await loadInvestors();
      }
    } catch (error) {
      console.error("Error learning more:", error);
      alert("Failed to research investor.");
    } finally {
      setLearningMoreId(null);
    }
  };

  const handleDeleteInvestor = async (id: string, name: string) => {
    try {
      await deleteDoc(doc(db, 'investors', id));
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Investor Record Deleted',
        details: `Deleted investor: ${name} (${id})`,
        status: 'warning',
      });

      await loadInvestors();
    } catch (error) {
      console.error("Error deleting investor:", error);
    }
  };
  

  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);
  const [isRestoreSuccessOpen, setIsRestoreSuccessOpen] = useState(false);
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<{success: number, total: number} | null>(null);
  const [currentNoteInvestor, setCurrentNoteInvestor] = useState<Investor | null>(null);
  const [currentNoteText, setCurrentNoteText] = useState("");
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  
  // Smart Upload states
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvData, setCsvData] = useState<any[]>([]);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [showDeduplication, setShowDeduplication] = useState(false);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [showBulkEnrich, setShowBulkEnrich] = useState(false);
  const [showAuditQueue, setShowAuditQueue] = useState(false);
  const [showBatchCleanUp, setShowBatchCleanUp] = useState(false);
  
  // Bulk Selection states
  const [selectedInvestorIds, setSelectedInvestorIds] = useState<string[]>([]);

  // Controlled pagination state (preserves active page and page size across cleanup/enrichment)
  const [gridPagination, setGridPagination] = useState<{ pageIndex: number; pageSize: number }>({
    pageIndex: 0,
    pageSize: 25,
  });

  // Helper to ensure user stays on / navigates to the page containing their selected entries
  const navigateToSelectedPage = (targetIds: string[] = selectedInvestorIds, currentList: Investor[] = filteredAndSortedInvestors) => {
    if (targetIds.length === 0) return;
    const targetIdx = currentList.findIndex(i => targetIds.includes(i.id));
    if (targetIdx !== -1) {
      const targetPage = Math.floor(targetIdx / gridPagination.pageSize);
      setGridPagination(prev => ({ ...prev, pageIndex: targetPage }));
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedInvestorIds(filteredAndSortedInvestors.map(i => i.id));
    } else {
      setSelectedInvestorIds([]);
    }
  };

  const handleSelectInvestor = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedInvestorIds(prev => [...prev, id]);
    } else {
      setSelectedInvestorIds(prev => prev.filter(i => i !== id));
    }
  };

  
  const handleUpdateInvestor = async (id: string, field: string, value: any) => {
    try {
      await setDoc(doc(db, 'investors', id), { [field]: value }, { merge: true });
      setInvestors(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
    } catch (e) {
      console.error(e);
      alert('Update failed');
    }
  };

  const handleMerge = async (primaryId: string, duplicateId: string, mergedData: Partial<Investor>) => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'investors', primaryId), mergedData, { merge: true });
      batch.delete(doc(db, 'investors', duplicateId));
      await batch.commit();
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Investors Merged',
        details: `Merged ${duplicateId} into ${primaryId}`,
        status: 'success',
      });
      await loadInvestors();
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const handleBulkDelete = async () => {
    if (selectedInvestorIds.length === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedInvestorIds.length} investors?`)) return;
    
    setLoading(true);
    try {
      const batch = writeBatch(db);
      let count = 0;
      
      for (const id of selectedInvestorIds) {
         batch.delete(doc(db, 'investors', id));
         count++;
         if (count % 400 === 0) {
           await batch.commit();
         }
      }
      if (count % 400 !== 0) {
        await batch.commit();
      }
      
      setSelectedInvestorIds([]);
      await loadInvestors();
      
      logAuditEvent({
          actorUid: user?.uid || 'sys_admin',
          actorEmail: user?.email || 'admin@capitalcompass.ai',
          category: 'DATA_CURATION',
          action: 'Bulk Investors Deleted',
          details: `Deleted ${count} investors`,
          status: 'warning',
      });
    } catch(e) {
      console.error("Bulk delete failed", e);
      alert("Bulk delete failed.");
    } finally {
      setLoading(false);
    }
  };


  const openNotesModal = (investor: Investor) => {
    setCurrentNoteInvestor(investor);
    setCurrentNoteText(investor.notes || "");
    setNotesModalOpen(true);
  };
  
  const handleSaveNotes = async () => {
    if (!currentNoteInvestor) return;
    try {
      await setDoc(doc(db, 'investors', currentNoteInvestor.id), { 
        notes: currentNoteText,
        canonicalName: currentNoteInvestor.canonicalName 
      }, { merge: true });
      setNotesModalOpen(false);
      await loadInvestors();
    } catch (error) {
      console.error("Error saving notes:", error);
      alert("Failed to save notes.");
    }
  };

  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (!results.meta.fields || results.meta.fields.length === 0) {
          alert("Could not parse CSV headers.");
          return;
        }
        const headers = results.meta.fields;
        setCsvHeaders(headers);
        setCsvData(results.data);

        const guess = (possibleNames: string[]) => {
          for (const name of possibleNames) {
            const match = headers.find(h => h.toLowerCase().includes(name.toLowerCase()));
            if (match) return match;
          }
          return '';
        };

        setFieldMapping({
          canonicalName: guess(['name', 'firm', 'investor', 'canonicalname']),
          headquarters: guess(['headquarters', 'hq', 'location']),
          stages: guess(['stages', 'stage']),
          sectors: guess(['sectors', 'sector', 'focus']),
          website: guess(['website', 'url', 'domain']),
          minCheck: guess(['mincheck', 'initialcheckmin', 'min']),
          maxCheck: guess(['maxcheck', 'initialcheckmax', 'max']),
        });

        setShowMappingModal(true);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    });
  };

  const handleConfirmUpload = async () => {
    setIsUploading(true);
    setShowMappingModal(false);
    
    try {
      const parsedInvestors: any[] = [];
      
      for (const row of csvData) {
        const name = row[fieldMapping.canonicalName];
        if (!name) continue;
        
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const inv: any = {
          id,
          canonicalName: name,
          activeDeploymentClassification: 'Active',
          activityScore: 75,
          investorTypes: ['Venture Capital']
        };

        if (fieldMapping.headquarters && row[fieldMapping.headquarters]) inv.headquarters = row[fieldMapping.headquarters];
        if (fieldMapping.website && row[fieldMapping.website]) inv.website = row[fieldMapping.website];
        
        if (fieldMapping.stages && row[fieldMapping.stages]) {
          inv.stages = normalizeStages(row[fieldMapping.stages].split(/;|,/).map((s: string) => s.trim()));
        } else {
          inv.stages = ['Seed', 'Series A'];
        }
        
        if (fieldMapping.sectors && row[fieldMapping.sectors]) {
          inv.sectors = row[fieldMapping.sectors].split(/;|,/).map((s: string) => s.trim());
        } else {
          inv.sectors = ['Technology'];
        }
        
        if (fieldMapping.minCheck && row[fieldMapping.minCheck]) {
          const minStr = row[fieldMapping.minCheck].toString();
          const min = Number(minStr.replace(/[^0-9]/g, ''));
          if (!isNaN(min) && min > 0) inv.initialCheckMin = min;
        }
        
        if (fieldMapping.maxCheck && row[fieldMapping.maxCheck]) {
          const maxStr = row[fieldMapping.maxCheck].toString();
          const max = Number(maxStr.replace(/[^0-9]/g, ''));
          if (!isNaN(max) && max > 0) inv.initialCheckMax = max;
        }
        
        parsedInvestors.push(inv);
      }

      const BATCH_SIZE = 450;
      let successCount = 0;
      for (let i = 0; i < parsedInvestors.length; i += BATCH_SIZE) {
        const chunk = parsedInvestors.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        
        for (const inv of chunk) {
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
          successCount++;
        }
        
        await batch.commit();
      }
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'CSV Smart Upload',
        details: `Imported ${successCount} investors via CSV`,
        status: 'success',
      });
      
      alert(`Successfully uploaded ${successCount} investors!`);
      await loadInvestors();
    } catch (e) {
      console.error("Upload error:", e);
      alert("Failed to upload investors.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleExportCSV = () => {
    if (investors.length === 0) return;
    const result = exportAllInvestorsFullCSV(investors, {
      activeCompany,
      exportedByEmail: user?.email,
      scopeLabel: 'all',
    });
    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Admin Full Investor Export (CSV)',
      details: `Exported ${result.recordCount} investors with all platform fields to ${result.filename}`,
      status: 'success',
    });
  };

  const handleExportJSON = () => {
    if (investors.length === 0) return;
    const result = exportAllInvestorsFullJSON(investors, {
      activeCompany,
      exportedByEmail: user?.email,
      scopeLabel: 'all',
    });
    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Admin Full Investor Export (JSON)',
      details: `Exported ${result.recordCount} complete lossless investor records to ${result.filename}`,
      status: 'success',
    });
  };

  const handleRestoreDefaultDatabase = async () => {
    setIsRestoreConfirmOpen(false);
    setLoading(true);
    try {
      // First purge any retired fabricated VC or unverified PE records in Firestore
      const { deletedCount } = await purgeFabricatedFirestoreInvestors();

      const verifiedCatalog = DEMO_INVESTORS.filter((inv) => !isFabricatedOrRetiredInvestor(inv));
      const BATCH_SIZE = 350;
      for (let i = 0; i < verifiedCatalog.length; i += BATCH_SIZE) {
        const chunk = verifiedCatalog.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        
        for (const inv of chunk) {
          if (!inv.id) continue;
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
        }
        
        await batch.commit();
      }
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Database Restored & Purged',
        status: 'success',
        details: `Purged ${deletedCount} fabricated/unverified records and synced ${verifiedCatalog.length} verified investors to live Firestore`
      });

      setFirestoreFabricatedCount(0);
      setIsRestoreSuccessOpen(true);
      await loadInvestors();
    } catch (err: any) {
      console.error("Error restoring database:", err);
      setPurgeFeedback({
        type: 'error',
        message: err?.message || 'Failed to sync verified investors to Firestore.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (field: keyof Investor | 'checkSize') => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Data Quality Metrics
  const missingChecksCount = useMemo(() => investors.filter(i => !i.initialCheckMin && !i.initialCheckMax).length, [investors]);
  const missingAnnouncementsCount = useMemo(() => investors.filter(i => !i.latestAnnouncement).length, [investors]);
  const missingWebsitesCount = useMemo(() => investors.filter(i => !i.website).length, [investors]);

  const filteredAndSortedInvestors = investors
    .filter(inv => {
      // Quality Filter
      if (qualityFilter === 'missingChecks' && (inv.initialCheckMin || inv.initialCheckMax)) return false;
      if (qualityFilter === 'missingAnnouncements' && inv.latestAnnouncement) return false;
      if (qualityFilter === 'missingWebsites' && inv.website) return false;

      // Keyword Filter
      if (searchTerm) {
        const lowerTerm = searchTerm.toLowerCase();
        const matchesKeyword = (
          inv.canonicalName.toLowerCase().includes(lowerTerm) ||
          inv.headquarters.toLowerCase().includes(lowerTerm) ||
          (inv.stages && inv.stages.join(' ').toLowerCase().includes(lowerTerm)) ||
          (inv.sectors && inv.sectors.join(' ').toLowerCase().includes(lowerTerm)) ||
          (inv.investorTypes && inv.investorTypes.join(' ').toLowerCase().includes(lowerTerm))
        );
        if (!matchesKeyword) return false;
      }
      
      // Advanced Filters
      if (selectedTypes.length > 0) {
        if (!inv.investorTypes || !selectedTypes.some(t => inv.investorTypes.includes(t))) return false;
      }
      if (selectedStages.length > 0) {
        if (!inv.stages || !selectedStages.some(s => matchesStage(inv.stages, s))) return false;
      }
      if (selectedSectors.length > 0) {
        if (!inv.sectors || !selectedSectors.some(s => inv.sectors.includes(s))) return false;
      }

      return true;
    })
    .sort((a, b) => {
      let aValue: any = a[sortField as keyof Investor];
      let bValue: any = b[sortField as keyof Investor];

      if (sortField === 'checkSize') {
        aValue = a.initialCheckMin || a.initialCheckMax || 0;
        bValue = b.initialCheckMin || b.initialCheckMax || 0;
      } else if (sortField === 'stages' || sortField === 'sectors' || sortField === 'investorTypes') {
        aValue = (a[sortField as keyof Investor] as string[] || []).join(', ');
        bValue = (b[sortField as keyof Investor] as string[] || []).join(', ');
      } else if (sortField === 'canonicalName' || sortField === 'headquarters') {
        aValue = aValue || '';
        bValue = bValue || '';
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

  return (
    <div className="space-y-6">
      {/* Live Firestore Fabricated Records Purge Alert */}
      {firestoreFabricatedCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-950">
                {firestoreFabricatedCount.toLocaleString()} retired fabricated / unverified investor records detected in live Firestore
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                These records are already hidden from the app UI. Click Purge to permanently delete them from your live Firestore database in safe chunked batches.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePurgeFabricatedFromFirestore}
            disabled={isPurgingFabricated}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
          >
            {isPurgingFabricated ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  Purging {purgeProgress ? `${purgeProgress.done.toLocaleString()} / ${purgeProgress.total.toLocaleString()}` : '...'}
                </span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Purge {firestoreFabricatedCount.toLocaleString()} from Firestore</span>
              </>
            )}
          </button>
        </div>
      )}

      {purgeFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between border ${
            purgeFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {purgeFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            {purgeFeedback.message}
          </span>
          <button
            type="button"
            onClick={() => setPurgeFeedback(null)}
            className="text-xs underline opacity-75 hover:opacity-100 cursor-pointer ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Streamlined Catalog Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">Investor Catalog Manager</h2>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <span>{investors.length.toLocaleString()} verified funds</span>
            <span aria-hidden="true">·</span>
            <span>{missingChecksCount.toLocaleString()} missing checks</span>
            <span aria-hidden="true">·</span>
            <span>{missingAnnouncementsCount.toLocaleString()} no announcement</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowLiveWebsiteAudit(true)}
            disabled={loading || investors.length === 0}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            title="Run live DNS, HTTP, parked-domain, and authenticity audit across every investor"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Audit Websites</span>
          </button>

          {/* Add / Import Menu */}
          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              aria-expanded={showAddMenu}
              aria-haspopup="menu"
              onClick={() => {
                setShowToolsMenu(false);
                setShowAddMenu(prev => !prev);
              }}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>Add / Import</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showAddMenu ? 'rotate-180' : ''}`} />
            </button>

            {showAddMenu && (
              <div role="menu" className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false);
                    setEditingInvestorId(null);
                    setNewInvestor({ name: '', headquarters: '', stages: '', sectors: '', investorTypes: '', minCheck: '', maxCheck: '', latestAnnouncement: '', website: '' });
                    setIsAddModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-400" />
                  <span>Add Single Investor</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false);
                    setIsCsvModalOpen(true);
                  }}
                  disabled={loading}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400" />
                  <span>Upload &amp; Verify CSV / JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false);
                    setIsMultiVcModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                  <span>Add Missing VCs (AI)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false);
                    setShowGeoDiscovery(prev => !prev);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{showGeoDiscovery ? 'Hide Geo Discovery' : 'Geo-Targeted Discovery'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Maintenance Tools Menu */}
          <div className="relative" ref={toolsMenuRef}>
            <button
              type="button"
              aria-expanded={showToolsMenu}
              aria-haspopup="menu"
              onClick={() => {
                setShowAddMenu(false);
                setShowToolsMenu(prev => !prev);
              }}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-slate-500" />
              <span>Tools</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showToolsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showToolsMenu && (
              <div role="menu" className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowBatchCleanUp(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                  <span>Batch Clean Up &amp; Dedupe</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowAuditQueue(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                  <span>Data Audit Queue</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowDeduplication(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5 text-slate-400" />
                  <span>Run Deduplication</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    handleResearchAllAnnouncements();
                  }}
                  disabled={isResearchingAnnouncements || investors.length === 0}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isResearchingAnnouncements ? 'animate-spin' : ''}`} />
                  <span>
                    {isResearchingAnnouncements
                      ? `Researching (${researchProgress}/${investors.length})`
                      : 'Batch Research Announcements'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setIsExportModalOpen(true);
                  }}
                  disabled={loading || investors.length === 0}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Export All Data ({investors.length.toLocaleString()})</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setIsRestoreConfirmOpen(true);
                  }}
                  disabled={loading}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-slate-400" />
                  <span>Restore Real Investors</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Geo-Targeted Discovery Panel */}
      {(showGeoDiscovery || isDiscovering || Boolean(discoverResult)) && (
        <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Geo-Targeted Investor Discovery</h3>
              <p className="text-xs text-slate-500">Find venture funds near any US zip code and index stages, checks, and partners.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowGeoDiscovery(false);
                setDiscoverResult('');
              }}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Close Geo Discovery"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Zip Code</label>
              <input
                type="text"
                placeholder="e.g. 20001"
                value={discoverZip}
                onChange={e => setDiscoverZip(e.target.value)}
                className="w-32 px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Radius</label>
              <select
                value={discoverRadius}
                onChange={e => setDiscoverRadius(e.target.value)}
                className="w-32 px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value="10">10 miles</option>
                <option value="25">25 miles</option>
                <option value="50">50 miles</option>
                <option value="100">100 miles</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Batch Size</label>
              <select
                value={discoverCount}
                onChange={e => setDiscoverCount(Number(e.target.value))}
                className="w-36 px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value="20">20 at a time</option>
                <option value="10">10 at a time</option>
                <option value="30">30 at a time</option>
                <option value="50">50 at a time</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleDiscover}
              disabled={isDiscovering || !discoverZip}
              className="bg-slate-900 text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isDiscovering ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Discovering...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Run Discovery</span>
                </>
              )}
            </button>

            {showKeepSearching && !isDiscovering && (
              <button
                type="button"
                onClick={handleDiscover}
                className="bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Find {discoverCount} More
              </button>
            )}
          </div>

          {discoverResult && (
            <div className="bg-emerald-50 text-emerald-800 text-xs px-3 py-2 rounded-lg border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{discoverResult}</span>
            </div>
          )}
        </div>
      )}

      {/* Slim Quality Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200/80">
          <button
            type="button"
            onClick={() => setQualityFilter('all')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              qualityFilter === 'all' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({investors.length.toLocaleString()})
          </button>
          <button
            type="button"
            onClick={() => setQualityFilter('missingChecks')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              qualityFilter === 'missingChecks' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Missing Checks ({missingChecksCount.toLocaleString()})
          </button>
          <button
            type="button"
            onClick={() => setQualityFilter('missingAnnouncements')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${
              qualityFilter === 'missingAnnouncements' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            No Announcement ({missingAnnouncementsCount.toLocaleString()})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isResearchingAnnouncements && (
            <span className="text-xs text-slate-600 flex items-center gap-1.5 tabular-nums">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-500" />
              Researching announcements ({researchProgress}/{investors.length})...
            </span>
          )}
          {selectedInvestorIds.length > 0 && (
            <button
              type="button"
              onClick={handleBulkDelete}
              className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected ({selectedInvestorIds.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Search & Filter Bar */}
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input 
                type="text" 
                placeholder="Search by firm name, sector, stage, HQ..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>
            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-3 py-1.5 border rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${showAdvancedFilters ? 'bg-slate-200 border-slate-300 text-slate-900' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'}`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filters {showAdvancedFilters ? '▲' : '▼'}
            </button>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-900">{filteredAndSortedInvestors.length}</strong> of {investors.length} curated funds
          </div>
        </div>

        {/* Filter Drawer */}
        {showAdvancedFilters && (
          <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in text-xs">
            <div>
              <h4 className="font-bold text-slate-800 mb-2">Investor Type</h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {uniqueTypes.map(type => (
                  <label key={type} className="flex items-center gap-2 text-slate-600">
                    <input 
                      type="checkbox" 
                      checked={selectedTypes.includes(type)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedTypes([...selectedTypes, type]);
                        else setSelectedTypes(selectedTypes.filter(t => t !== type));
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    {type}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-bold text-slate-800 mb-2">Stages</h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {uniqueStages.map(stage => (
                  <label key={stage} className="flex items-center gap-2 text-slate-600">
                    <input 
                      type="checkbox" 
                      checked={selectedStages.includes(stage)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedStages([...selectedStages, stage]);
                        else setSelectedStages(selectedStages.filter(s => s !== stage));
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    {stage}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-bold text-slate-800 mb-2">Sectors</h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {uniqueSectors.map(sector => (
                  <label key={sector} className="flex items-center gap-2 text-slate-600">
                    <input 
                      type="checkbox" 
                      checked={selectedSectors.includes(sector)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedSectors([...selectedSectors, sector]);
                        else setSelectedSectors(selectedSectors.filter(s => s !== sector));
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    {sector}
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {/* Table Body */}
        {loading ? (
          <div className="text-center text-slate-500 py-16 text-xs">Loading curated investor directory...</div>
        ) : investors.length === 0 ? (
          <div className="text-center text-slate-500 py-16 text-xs">
            No investors in database. Use the discovery tool above to add some.
          </div>
        ) : (
          <InvestorDataGrid 
            data={filteredAndSortedInvestors}
            selectedIds={selectedInvestorIds}
            onSelectToggle={handleSelectInvestor}
            onSelectAllToggle={(checked) => handleSelectAll({ target: { checked } } as any)}
            onUpdateInvestor={handleUpdateInvestor}
            pagination={gridPagination}
            onPaginationChange={setGridPagination}
          />
        )}
      </div>

      {/* Notes Modal */}
      {notesModalOpen && currentNoteInvestor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200">
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Notes on {currentNoteInvestor.canonicalName}</h3>
              <button 
                onClick={() => setNotesModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-50"
              >
                ✕
              </button>
            </div>
            
            <div className="p-5 space-y-4">
              <textarea 
                value={currentNoteText}
                onChange={e => setCurrentNoteText(e.target.value)}
                className="w-full h-44 px-3 py-2.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none font-sans"
                placeholder="Add your thoughts and research notes here..."
              />
              
              <div className="flex justify-end gap-2 pt-2">
                <button 
                  onClick={() => setNotesModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold hover:bg-slate-50 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveNotes}
                  className="bg-blue-600 text-white px-5 py-2 rounded-lg font-semibold hover:bg-blue-700 text-xs shadow-xs"
                >
                  Save Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New Investor Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">{editingInvestorId ? 'Edit Investor Profile' : 'Add New Investor'}</h3>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-50"
              >
                ✕
              </button>
            </div>
            
            <form onSubmit={handleAddInvestor} className="p-5 space-y-4 text-xs">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block font-semibold text-slate-700">Firm Name</label>
                  <button 
                    type="button" 
                    onClick={handleAutoFill}
                    disabled={isAutoFilling || !newInvestor.name}
                    className="text-[11px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded font-semibold hover:bg-purple-100 transition-colors disabled:opacity-50 flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    {isAutoFilling ? 'Auto-enriching...' : 'Auto-fill with AI'}
                  </button>
                </div>
                <input 
                  type="text" 
                  value={newInvestor.name}
                  onChange={e => setNewInvestor({...newInvestor, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Website</label>
                <input 
                  type="text" 
                  placeholder="e.g. https://www.a16z.com"
                  value={newInvestor.website}
                  onChange={e => setNewInvestor({...newInvestor, website: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Headquarters</label>
                <input 
                  type="text" 
                  placeholder="e.g. Washington, DC"
                  value={newInvestor.headquarters}
                  onChange={e => setNewInvestor({...newInvestor, headquarters: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Investor Type <span className="text-slate-400 font-normal">(comma separated)</span></label>
                <input 
                  type="text" 
                  placeholder="e.g. Venture Capital, Growth, Angel"
                  value={newInvestor.investorTypes}
                  onChange={e => setNewInvestor({...newInvestor, investorTypes: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stages <span className="text-slate-400 font-normal">(comma separated)</span></label>
                <input 
                  type="text" 
                  placeholder="e.g. Seed, Series A"
                  value={newInvestor.stages}
                  onChange={e => setNewInvestor({...newInvestor, stages: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sectors <span className="text-slate-400 font-normal">(comma separated)</span></label>
                <input 
                  type="text" 
                  placeholder="e.g. Enterprise SaaS, AI & Machine Learning, GovTech, FinTech"
                  value={newInvestor.sectors}
                  onChange={e => setNewInvestor({...newInvestor, sectors: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {['Enterprise SaaS', 'AI & Machine Learning', 'GovTech', 'Cybersecurity', 'DefenseTech', 'FinTech', 'HealthTech', 'DeepTech', 'ClimateTech'].map(sec => {
                    const current = newInvestor.sectors.split(',').map(s => s.trim()).filter(Boolean);
                    const isAdded = current.some(s => s.toLowerCase() === sec.toLowerCase());
                    return (
                      <button
                        type="button"
                        key={sec}
                        onClick={() => {
                          let next;
                          if (isAdded) {
                            next = current.filter(s => s.toLowerCase() !== sec.toLowerCase());
                          } else {
                            next = [...current, sec];
                          }
                          setNewInvestor({...newInvestor, sectors: next.join(', ')});
                        }}
                        className={`text-[10px] px-2 py-0.5 rounded border font-medium transition-colors ${
                          isAdded ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isAdded ? '✓ ' : '+ '}{sec}
                      </button>
                    );
                  })}
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Check ($)</label>
                  <input 
                    type="number" 
                    value={newInvestor.minCheck}
                    onChange={e => setNewInvestor({...newInvestor, minCheck: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Check ($)</label>
                  <input 
                    type="number" 
                    value={newInvestor.maxCheck}
                    onChange={e => setNewInvestor({...newInvestor, maxCheck: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Latest Announcement</label>
                <input 
                  type="text" 
                  placeholder="e.g. 2026-02-15: Raised $250M Fund III"
                  value={newInvestor.latestAnnouncement}
                  onChange={e => setNewInvestor({...newInvestor, latestAnnouncement: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {editingInvestorId && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] space-y-1.5">
                  <div className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">Record Audit & Provenance</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-600">
                    <div>
                      <span className="block text-slate-400">Added Date & Time</span>
                      <span className="font-medium text-slate-800 font-mono">
                        {investors.find(i => i.id === editingInvestorId)?.addedAt ? new Date(investors.find(i => i.id === editingInvestorId)!.addedAt!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Last Cleaned Up</span>
                      <span className="font-medium text-emerald-700 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        {investors.find(i => i.id === editingInvestorId)?.lastCleanedUp ? new Date(investors.find(i => i.id === editingInvestorId)!.lastCleanedUp!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Pending'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Announcement Researched</span>
                      <span className="font-medium text-blue-700 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                        {investors.find(i => i.id === editingInvestorId)?.lastAnnouncementResearch ? new Date(investors.find(i => i.id === editingInvestorId)!.lastAnnouncementResearch!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not Researched'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="pt-3 border-t border-slate-100 flex gap-2 justify-end">
                <button 
                  type="button" 
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold hover:bg-slate-50 rounded-lg"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="bg-blue-600 text-white px-5 py-2 rounded-lg font-semibold hover:bg-blue-700 shadow-xs"
                >
                  {editingInvestorId ? 'Save Changes' : 'Save Investor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restore Confirm Modal */}
      {isRestoreConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Restore Verified Investors</h3>
            <p className="text-sm text-slate-600 mb-6">
              Are you sure you want to restore the verified global investor database? This will merge {DEMO_INVESTORS.length} verified real investors into the global registry.
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setIsRestoreConfirmOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleRestoreDefaultDatabase}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
              >
                Yes, Restore
              </button>
            </div>
          </div>
        </div>
      )}

            {/* Upload Progress/Success Modal */}
      {(isUploading || uploadResult) && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-4">
            {isUploading ? (
              <>
                <div className="mx-auto w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                <h3 className="text-lg font-bold text-slate-900">Uploading Investors...</h3>
                <div className="w-full bg-slate-100 rounded-full h-2 mb-1 overflow-hidden">
                  <div className="bg-indigo-600 h-2 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                </div>
                <p className="text-xs text-slate-500">{uploadProgress}% complete</p>
              </>
            ) : uploadResult ? (
              <>
                <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Upload Complete</h3>
                <p className="text-sm text-slate-600">
                  Successfully imported {uploadResult.success} out of {uploadResult.total} investors from the CSV file.
                </p>
                <button 
                  onClick={() => setUploadResult(null)}
                  className="mt-2 w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  Continue
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Restore Success Modal */}
      {isRestoreSuccessOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Restore Successful</h3>
            <p className="text-sm text-slate-600">
              Successfully restored {DEMO_INVESTORS.length} verified real investors to the global database.
            </p>
            <button 
              onClick={() => setIsRestoreSuccessOpen(false)}
              className="mt-2 w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      )}


      {showDeduplication && (
        <DeduplicationModal 
          investors={investors}
          onClose={() => setShowDeduplication(false)}
          onMerge={handleMerge}
        />
      )}
      
      {showBulkEdit && (
        <BulkEditModal 
          selectedIds={selectedInvestorIds}
          investors={investors}
          onClose={() => {
            setShowBulkEdit(false);
            navigateToSelectedPage();
          }}
          onUpdate={async (ids, updates) => {
            const batch = writeBatch(db);
            for (const id of ids) {
              batch.set(doc(db, 'investors', id), updates, { merge: true });
            }
            await batch.commit();
            await loadInvestors();
            setShowBulkEdit(false);
            navigateToSelectedPage(ids);
          }}
        />
      )}
      {showBulkEnrich && (
        <BulkEnrichModal 
          selectedIds={selectedInvestorIds}
          investors={investors}
          onClose={() => {
            setShowBulkEnrich(false);
            navigateToSelectedPage();
          }}
          onBatchUpdate={async (updatesList) => {
            const batch = writeBatch(db);
            for (const item of updatesList) {
              batch.set(doc(db, 'investors', item.id), item.updates, { merge: true });
            }
            await batch.commit();
            setInvestors(prev => {
              const map = new Map(updatesList.map(u => [u.id, u.updates]));
              return prev.map(inv => map.has(inv.id) ? { ...inv, ...map.get(inv.id)! } : inv);
            });
            const updatedIds = updatesList.map(u => u.id);
            navigateToSelectedPage(updatedIds);
          }}
          onUpdate={async (ids, updates) => {
            const batch = writeBatch(db);
            for (const id of ids) {
              batch.set(doc(db, 'investors', id), updates, { merge: true });
            }
            await batch.commit();
            setInvestors(prev => prev.map(inv => ids.includes(inv.id) ? { ...inv, ...updates } : inv));
            navigateToSelectedPage(ids);
          }}
        />
      )}

      {selectedInvestorIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 shadow-2xl rounded-2xl p-3 flex items-center gap-4 z-[40] animate-in slide-in-from-bottom-10">
          <div className="text-white text-sm font-semibold px-2">
            <span className="text-indigo-400">{selectedInvestorIds.length}</span> rows selected
          </div>
          <div className="w-px h-6 bg-slate-700"></div>
          <button onClick={() => setShowBulkEdit(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-white transition-colors border border-slate-600">
            Edit Fields
          </button>
          <button onClick={() => setShowBulkEnrich(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white transition-colors border border-indigo-500">
            <Sparkles className="w-3.5 h-3.5" /> AI Enrich
          </button>
          <button onClick={() => setShowBatchCleanUp(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 rounded-lg text-xs font-semibold text-white transition-colors border border-purple-500 shadow-sm">
            <Wrench className="w-3.5 h-3.5" /> Auto Clean & Fix
          </button>
          <div className="w-px h-6 bg-slate-700"></div>
          <button 
            onClick={handleBulkDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-900/50 hover:bg-red-900/80 rounded-lg text-xs font-semibold text-red-200 transition-colors border border-red-800"
          >
            Delete
          </button>
        </div>
      )}

      {showAuditQueue && (
        <AuditQueue 
          investors={investors}
          onClose={() => {
            setShowAuditQueue(false);
            navigateToSelectedPage();
          }}
          onComplete={async () => {
            setShowAuditQueue(false);
            await loadInvestors();
            navigateToSelectedPage();
          }}
        />
      )}

      <BatchCleanUpModal
        investors={selectedInvestorIds.length > 0 ? investors.filter(i => selectedInvestorIds.includes(i.id)) : investors}
        isOpen={showBatchCleanUp}
        onClose={() => {
          setShowBatchCleanUp(false);
          navigateToSelectedPage();
        }}
        onComplete={async (cleaned) => {
          let targetIdsToFocus = [...selectedInvestorIds];
          if (selectedInvestorIds.length > 0) {
            const cleanedMap = new Map(cleaned.map(c => [c.id, c]));
            const delSet = new Set(selectedInvestorIds.filter(id => !cleanedMap.has(id)));
            const survivingSelected = selectedInvestorIds.filter(id => !delSet.has(id));
            // Keep the user's selected entries selected! Do NOT wipe them out!
            setSelectedInvestorIds(survivingSelected);
            targetIdsToFocus = survivingSelected;

            setInvestors(prev => {
              return prev.filter(p => !delSet.has(p.id)).map(p => cleanedMap.get(p.id) || p);
            });
          } else {
            setInvestors(cleaned);
          }
          await loadInvestors();

          // Navigate back to the page containing the entries the user selected!
          navigateToSelectedPage(targetIdsToFocus);
        }}
      />

      <ErrorBoundary onReset={() => setIsCsvModalOpen(false)}>
        <CSVInvestorImportModal
          isOpen={isCsvModalOpen}
          onClose={() => setIsCsvModalOpen(false)}
          onImportComplete={async (importedRecords) => {
            if (importedRecords && importedRecords.length > 0) {
              setInvestors((prev) => {
                const map = new Map<string, Investor>();
                prev.forEach((p) => map.set(p.id, p));
                importedRecords.forEach((p) => map.set(p.id, p));
                return Array.from(map.values());
              });
            }
            await loadInvestors();
          }}
          existingInvestorsCount={investors.length}
          existingInvestors={investors}
        />
      </ErrorBoundary>

      <AdminInvestorExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allInvestors={investors}
        filteredInvestors={filteredAndSortedInvestors}
        selectedInvestors={
          selectedInvestorIds.length > 0
            ? investors.filter((i) => selectedInvestorIds.includes(i.id))
            : []
        }
        activeCompany={activeCompany}
      />

      <ErrorBoundary onReset={() => setIsMultiVcModalOpen(false)}>
        <MultiVcAiIngestionModal
          isOpen={isMultiVcModalOpen}
          onClose={() => setIsMultiVcModalOpen(false)}
          existingInvestors={investors}
          onCommitInvestors={handleCommitMultiVcs}
        />
      </ErrorBoundary>

      <ErrorBoundary onReset={() => setShowLiveWebsiteAudit(false)}>
        <LiveDirectoryAuditModal
          isOpen={showLiveWebsiteAudit}
          investors={investors}
          onClose={() => setShowLiveWebsiteAudit(false)}
          onSyncComplete={async (deletedIds, updatedMap) => {
            const deletedSet = new Set(deletedIds);
            setInvestors((prev) => {
              const next = prev
                .filter((inv) => !deletedSet.has(inv.id))
                .map((inv) => {
                  const patch = updatedMap.get(inv.id);
                  return patch ? { ...inv, ...patch } : inv;
                });
              saveLocalCachedInvestors(next);
              return next;
            });
            await loadInvestors();
          }}
        />
      </ErrorBoundary>
    </div>
  );
}
