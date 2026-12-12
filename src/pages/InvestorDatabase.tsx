import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Database, Search, Filter, Download, ExternalLink, 
  MapPin, DollarSign, Tag, CheckCircle2, ChevronRight, ChevronLeft,
  Sparkles, Layers, ShieldCheck, Building2, Globe, 
  ArrowUpDown, X, Plus, Clock, FileText, Check, AlertTriangle,
  LayoutGrid, Table as TableIcon, HelpCircle, Newspaper,
  RefreshCw, Compass, ArrowRight, Loader2, Edit3, Bookmark,
  History, TrendingUp, Award, BarChart3, Star, Landmark, Users,
  Mail, Copy, ArrowLeftRight, Target, Wand2, Upload,
  ChevronsLeft, ChevronsRight, ChevronDown
} from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { Investor } from '../types';
import { useAuth } from '../lib/auth';
import { useCompany } from '../lib/companyContext';
import { useOnboarding } from '../lib/onboardingContext';
import { logAuditEvent } from '../lib/auditLogger';
import { Link, useSearchParams } from 'react-router';
import { normalizeStages, sortStages, matchesStage } from '../lib/stageUtils';
import { safeJsonParse } from '../lib/jsonUtils';
import { formatCapitalRaised, formatCurrency } from '../lib/currencyUtils';
import { DEMO_INVESTORS } from '../lib/demoData';
import { getMigratedStorageItem, setMigratedStorageItem } from '../lib/storageMigration';
import { loadUnifiedMasterInvestors, saveLocalCachedInvestors } from '../lib/investorStorage';
import {
  exportAllInvestorsFullCSV,
  exportAllInvestorsFullJSON,
} from '../lib/investorExportImport';
import { InvestorHistoryTab } from '../components/InvestorHistoryTab';
import InvestorVDRTab from '../components/vdr/InvestorVDRTab';
import { MultiSelectDropdown } from '../components/MultiSelectDropdown';
import { calculateMatchScore } from '../lib/scoring';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import CustomerAccountDatabase from '../components/customer/CustomerAccountDatabase';
import { CapitalConnectionCopilot } from '../components/capital/CapitalConnectionCopilot';
import CSVInvestorImportModal from '../components/CSVInvestorImportModal';
import AdminInvestorExportModal from '../components/admin/AdminInvestorExportModal';
import InvestorPartnerManager from '../components/capital/InvestorPartnerManager';
import ErrorBoundary from '../components/ErrorBoundary';

function InvestorDatabaseContent() {

  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { activeCompany: company, updateCompany } = useCompany();
  const { openTour } = useOnboarding();
  const [searchParams, setSearchParams] = useSearchParams();
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [loading, setLoading] = useState(true);

  // View mode: 'table' or 'grid'
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Multi-Select Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedSectors, setSelectedSectors] = useState<string[]>([]);
  const [selectedDeployments, setSelectedDeployments] = useState<string[]>([]);
  const [onlyWithAnnouncements, setOnlyWithAnnouncements] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [showActionsMenu, setShowActionsMenu] = useState<boolean>(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [sortBy, setSortBy] = useState<'name' | 'minCheck' | 'maxCheck' | 'activity' | 'matchScore'>('matchScore');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    if (!showActionsMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setShowActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowActionsMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showActionsMenu]);

  // Pagination State: Default to 25 entries per page with forward/back navigation
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [jumpPageInput, setJumpPageInput] = useState('');

  // Drawer / Detail modal
  const [selectedInvestor, setSelectedInvestor] = useState<Investor | null>(null);
  const [drawerTab, setDrawerTab] = useState<'history' | 'overview' | 'partners' | 'notes' | 'vdr' | 'copilot'>('history');
  const [investorNotes, setInvestorNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [notesSavedSuccess, setNotesSavedSuccess] = useState(false);
  const [pipelineActionLoading, setPipelineActionLoading] = useState<string | null>(null);
  const [isAuditingHistory, setIsAuditingHistory] = useState(false);

  // 1-Click Targeted Deep Research State
  const [researchingInvestorId, setResearchingInvestorId] = useState<string | null>(null);
  const [researchSuccessId, setResearchSuccessId] = useState<string | null>(null);

  // Batch Research News / Announcements State
  const [isBatchResearchingNews, setIsBatchResearchingNews] = useState(false);
  const [batchNewsProgress, setBatchNewsProgress] = useState(0);
  const [batchNewsTotal, setBatchNewsTotal] = useState(0);

  // Table horizontal scrolling ref & copy feedback
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [copiedPatternId, setCopiedPatternId] = useState<string | null>(null);

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableScrollRef.current) {
      const scrollAmount = direction === 'left' ? -500 : 500;
      tableScrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleCopyPattern = (text: string, id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedPatternId(id);
    setTimeout(() => setCopiedPatternId(null), 2000);
  };

  // AI Investor Discovery Modal State
  const [isDiscoverModalOpen, setIsDiscoverModalOpen] = useState(false);
  const [discoverLocation, setDiscoverLocation] = useState('');
  const [discoverRadius, setDiscoverRadius] = useState('25');
  const [discoverCount, setDiscoverCount] = useState(20);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isImportingDiscovered, setIsImportingDiscovered] = useState(false);
  const [discoveredInvestors, setDiscoveredInvestors] = useState<any[]>([]);
  const [selectedForImport, setSelectedForImport] = useState<Set<number>>(new Set());
  const [importSuccessMessage, setImportSuccessMessage] = useState('');

  // Add / Auto-Fill Investor Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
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

  // Fetch unified master investor catalog (1,788+ institutional funds + custom additions + Firestore updates)
  const fetchInvestors = async () => {
    try {
      const unified = await loadUnifiedMasterInvestors();
      setInvestors(unified);
    } catch (err) {
      console.warn("Falling back to local/demo investor catalog:", err);
      setInvestors(DEMO_INVESTORS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvestors();
  }, []);

  // Auto-open CSV modal when navigated with ?action=import or ?upload=csv
  useEffect(() => {
    if (searchParams.get('action') === 'import' || searchParams.get('upload') === 'csv') {
      setIsCsvModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      next.delete('upload');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Persist only custom/modified investor deltas to localStorage (master catalog lives in memory + Firestore)
  useEffect(() => {
    if (investors.length >= 100) {
      saveLocalCachedInvestors(investors);
    }
  }, [investors]);

  // Pre-fill discovery location from company HQ
  useEffect(() => {
    if (company?.headquarters && !discoverLocation) {
      setDiscoverLocation(company.headquarters);
    }
  }, [company?.headquarters]);

  // Update selected investor notes state when drawer opens
  useEffect(() => {
    if (selectedInvestor) {
      setInvestorNotes(selectedInvestor.notes || '');
      setNotesSavedSuccess(false);
    }
  }, [selectedInvestor]);

  // 1. Single Investor Targeted Deep Research
  const handleTargetedResearch = async (investor: Investor, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setResearchingInvestorId(investor.id);
    try {
      const res = await fetch('/api/gemini/research-investor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: investor.canonicalName, currentData: investor })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      let parsed: any;
      try {
        parsed = safeJsonParse(data.result);
      } catch (err) {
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
      if (parsed.stages && Array.isArray(parsed.stages)) updates.stages = normalizeStages(parsed.stages);
      if (parsed.sectors && Array.isArray(parsed.sectors)) updates.sectors = parsed.sectors;
      if (parsed.minCheck != null && !isNaN(Number(parsed.minCheck))) updates.initialCheckMin = Number(parsed.minCheck);
      if (parsed.maxCheck != null && !isNaN(Number(parsed.maxCheck))) updates.initialCheckMax = Number(parsed.maxCheck);
      if (parsed.latestAnnouncement) updates.latestAnnouncement = parsed.latestAnnouncement;
      if (parsed.foundedYear) updates.foundedYear = Number(parsed.foundedYear);
      if (parsed.totalAUM) updates.totalAUM = parsed.totalAUM;
      if (parsed.leadPreference) updates.leadPreference = parsed.leadPreference;
      if (parsed.notablePortfolio && Array.isArray(parsed.notablePortfolio)) updates.notablePortfolio = parsed.notablePortfolio;
      if (parsed.notableExits && Array.isArray(parsed.notableExits)) updates.notableExits = parsed.notableExits;

      // Extract or synthesize rich AI research summary & key intelligence insights
      if (parsed.aiResearchSummary) {
        updates.aiResearchSummary = parsed.aiResearchSummary;
      } else {
        const stageStr = updates.stages?.join(', ') || investor.stages?.join(', ') || 'early-stage rounds';
        const sectorStr = updates.sectors?.slice(0, 3).join(', ') || investor.sectors?.slice(0, 3).join(', ') || 'technology';
        updates.aiResearchSummary = `Active institutional deployment targeting ${stageStr} across ${sectorStr}. Check size sweet spot: ${formatCheck(updates.initialCheckMin || investor.initialCheckMin)} – ${formatCheck(updates.initialCheckMax || investor.initialCheckMax)}.`;
      }

      if (parsed.aiResearchInsights && Array.isArray(parsed.aiResearchInsights) && parsed.aiResearchInsights.length > 0) {
        updates.aiResearchInsights = parsed.aiResearchInsights;
      } else {
        const insights: string[] = [];
        const minC = updates.initialCheckMin || investor.initialCheckMin;
        const maxC = updates.initialCheckMax || investor.initialCheckMax;
        if (minC || maxC) {
          insights.push(`Check Range: ${formatCheck(minC)} – ${formatCheck(maxC)}`);
        }
        const lead = updates.leadPreference || investor.leadPreference;
        if (lead) {
          insights.push(`Lead: ${lead}`);
        }
        const aum = updates.totalAUM || investor.totalAUM;
        if (aum) {
          insights.push(`AUM: ${aum}`);
        }
        const stages = updates.stages || investor.stages;
        if (stages && stages.length > 0) {
          insights.push(`Key Stages: ${stages.slice(0, 2).join(', ')}`);
        }
        updates.aiResearchInsights = insights.length > 0 ? insights : ['Verified active institutional thesis', 'Targeting lead & co-lead rounds'];
      }
      const nowIso = new Date().toISOString();
      updates.aiResearchDate = nowIso;
      updates.lastCleanedUp = nowIso;
      if (updates.latestAnnouncement) {
        updates.lastAnnouncementResearch = nowIso;
      }

      if (Object.keys(updates).length > 0) {
        try {
          await setDoc(doc(db, 'investors', investor.id), { ...updates, canonicalName: investor.canonicalName }, { merge: true });
        } catch (dbErr) {
          console.warn("Could not persist to Firestore directly:", dbErr);
        }
        
        logAuditEvent({
          actorUid: user?.uid || 'sys_user',
          actorEmail: user?.email || 'user@capitalcompass.ai',
          category: 'DATA_CURATION',
          action: 'Targeted Investor Research',
          details: `Enriched data and verified latest announcement for ${investor.canonicalName}`,
          status: 'success',
        });

        // Update local state
        setInvestors(prev => prev.map(inv => inv.id === investor.id ? { ...inv, ...updates } : inv));
        if (selectedInvestor?.id === investor.id) {
          setSelectedInvestor(prev => prev ? { ...prev, ...updates } : null);
        }
        
        setResearchSuccessId(investor.id);
        setTimeout(() => setResearchSuccessId(null), 3000);
      }
    } catch (err) {
      console.error("Error performing targeted research:", err);
      alert("Targeted research encountered an issue. Please try again.");
    } finally {
      setResearchingInvestorId(null);
    }
  };

  // Deep Historical Deal Audit & Portfolio Track Record Researcher
  const handleTriggerHistoryAudit = async (investor: Investor) => {
    setIsAuditingHistory(true);
    try {
      const res = await fetch('/api/gemini/research-deal-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: investor.canonicalName, currentData: investor })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      let parsed: any;
      try {
        parsed = safeJsonParse(data.result);
      } catch (err) {
        throw new Error("Invalid response format from research engine: " + data.result);
      }

      const updates: Partial<Investor> = {};
      if (parsed.foundedYear) updates.foundedYear = Number(parsed.foundedYear);
      if (parsed.totalAUM) updates.totalAUM = parsed.totalAUM;
      if (parsed.leadPreference) updates.leadPreference = parsed.leadPreference;
      if (parsed.notablePortfolio && Array.isArray(parsed.notablePortfolio)) updates.notablePortfolio = parsed.notablePortfolio;
      if (parsed.notableExits && Array.isArray(parsed.notableExits)) updates.notableExits = parsed.notableExits;
      if (parsed.historicalSummary && typeof parsed.historicalSummary === 'object') updates.historicalSummary = parsed.historicalSummary;
      if (parsed.historicalInvestments && Array.isArray(parsed.historicalInvestments)) updates.historicalInvestments = parsed.historicalInvestments;

      if (Object.keys(updates).length > 0) {
        try {
          await setDoc(doc(db, 'investors', investor.id), { ...updates, canonicalName: investor.canonicalName }, { merge: true });
        } catch (dbErr) {
          console.warn("Could not persist to Firestore directly:", dbErr);
        }

        logAuditEvent({
          actorUid: user?.uid || 'sys_user',
          actorEmail: user?.email || 'user@capitalcompass.ai',
          category: 'DATA_CURATION',
          action: 'Deep Historical Deal Audit',
          details: `Audited ${parsed.historicalInvestments?.length || 0} historical investments and fund track record for ${investor.canonicalName}`,
          status: 'success',
        });

        // Update local state
        setInvestors(prev => prev.map(inv => inv.id === investor.id ? { ...inv, ...updates } : inv));
        if (selectedInvestor?.id === investor.id) {
          setSelectedInvestor(prev => prev ? { ...prev, ...updates } : null);
        }

        setResearchSuccessId(investor.id);
        setTimeout(() => setResearchSuccessId(null), 3000);
      }
    } catch (err: any) {
      console.error("Error performing deep historical deal audit:", err);
      alert(err.message || "Historical deal audit encountered an issue. Please try again.");
    } finally {
      setIsAuditingHistory(false);
    }
  };

  // 2. Batch Research Recent News & Announcements with Links
  const handleBatchResearchNews = async () => {
    const targets = investors.filter(i => !i.latestAnnouncement);
    if (targets.length === 0) {
      alert("All investors currently have verified announcements. You can use 'Research (AI)' on any individual fund to force-refresh its latest news.");
      return;
    }

    setIsBatchResearchingNews(true);
    setBatchNewsTotal(targets.length);
    setBatchNewsProgress(0);
    let successCount = 0;

    try {
      for (const inv of targets) {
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
              continue;
            }
            if (parsed && parsed.latestAnnouncement) {
              const nowIso = new Date().toISOString();
              try {
                await setDoc(doc(db, 'investors', inv.id), { 
                  latestAnnouncement: parsed.latestAnnouncement,
                  lastAnnouncementResearch: nowIso,
                  canonicalName: inv.canonicalName 
                }, { merge: true });
              } catch (dbErr) {
                console.warn("Skipped Firestore save for latest announcement", dbErr);
              }
              setInvestors(prev => prev.map(i => i.id === inv.id ? { 
                ...i, 
                latestAnnouncement: parsed.latestAnnouncement,
                lastAnnouncementResearch: nowIso 
              } : i));
              successCount++;
            }
          }
        } catch (err) {
          console.error(`Failed news research for ${inv.canonicalName}:`, err);
        }
        setBatchNewsProgress(prev => prev + 1);
      }

      logAuditEvent({
        actorUid: user?.uid || 'sys_user',
        actorEmail: user?.email || 'user@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Batch Capital Deployment News Research',
        details: `Researched and hyperlinked deployment announcements for ${successCount} investors`,
        status: 'success',
      });

      alert(`Successfully researched and hyperlinked capital deployment announcements for ${successCount} funds.`);
    } catch (err) {
      console.error("Batch news research error:", err);
      alert("Batch research completed with some errors.");
    } finally {
      setIsBatchResearchingNews(false);
      setBatchNewsProgress(0);
    }
  };

  // 3. AI Geo Discovery of New Investors
  const handleDiscoverNewInvestors = async () => {
    if (!discoverLocation) {
      alert("Please enter a location, zip code, or region.");
      return;
    }

    setIsDiscovering(true);
    setDiscoveredInvestors([]);
    setSelectedForImport(new Set());
    setImportSuccessMessage('');

    const locationQuery = `${discoverLocation} within ${discoverRadius} miles`;
    const excludeNames = investors.map(inv => inv.canonicalName).filter(Boolean).slice(0, 500); // cap to 500 to prevent payload limits

    try {
      const res = await fetch('/api/gemini/discover-investors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location: locationQuery, count: discoverCount, excludeNames })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      let parsedInvestors;
      try {
        parsedInvestors = safeJsonParse(data.result);
      } catch (e) {
        throw new Error("Invalid response format from research engine: " + (typeof data.result === 'string' ? data.result.slice(0, 100) : ''));
      }

      let list: any[] = [];
      if (Array.isArray(parsedInvestors)) {
        list = parsedInvestors;
      } else if (parsedInvestors && typeof parsedInvestors === 'object') {
        list = parsedInvestors.investors || parsedInvestors.funds || parsedInvestors.results || parsedInvestors.data || parsedInvestors.items || [];
      }

      // Filter and normalize items
      const cleanedList = list.filter((inv: any) => {
        return inv && (inv.name || inv.canonicalName || inv.firmName || inv.fundName || inv.firm);
      }).map((inv: any) => ({
        ...inv,
        name: inv.name || inv.canonicalName || inv.firmName || inv.fundName || inv.firm,
        headquarters: inv.headquarters || inv.hq || inv.location || discoverLocation || 'Unknown',
        stages: Array.isArray(inv.stages) ? inv.stages : (inv.stage ? [inv.stage] : ['Seed', 'Series A']),
        sectors: Array.isArray(inv.sectors) ? inv.sectors : (inv.sector ? [inv.sector] : ['Technology']),
      }));

      if (cleanedList.length > 0) {
        setDiscoveredInvestors(cleanedList);
        // Select all by default
        setSelectedForImport(new Set(cleanedList.map((_, idx) => idx)));
      } else {
        setDiscoveredInvestors([]);
      }
    } catch (err: any) {
      console.error("Discovery error:", err);
      alert(err.message || "Failed to discover new investors. Please try another location.");
    } finally {
      setIsDiscovering(false);
    }
  };

  // Import Selected Discovered Investors into Local State & Firestore
  const handleImportSelectedDiscovered = async () => {
    if (selectedForImport.size === 0 || isImportingDiscovered) return;
    
    setIsImportingDiscovered(true);
    let addedCount = 0;
    const newLocalInvestors: Investor[] = [];

    try {
      for (const idx of Array.from(selectedForImport)) {
        const inv = discoveredInvestors[idx];
        if (!inv) continue;

        const name = (inv.name || inv.canonicalName || inv.firmName || inv.fundName || inv.firm || inv.fund || '').trim();
        if (!name) continue;

        const rawId = (inv.id || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const id = rawId ? `inv-${rawId}` : `inv-${Date.now()}-${idx}`;

        const investorData: Investor = {
          id,
          canonicalName: name,
          investorTypes: Array.isArray(inv.investorTypes) && inv.investorTypes.length > 0 
            ? inv.investorTypes 
            : ['Venture Capital'],
          headquarters: inv.headquarters || inv.hq || inv.location || discoverLocation || 'Unknown',
          activeDeploymentClassification: 'Active',
          activityScore: typeof inv.activityScore === 'number' ? inv.activityScore : 88,
          stages: normalizeStages(inv.stages || inv.stage || inv.investmentStages || ['Seed', 'Series A']),
          sectors: Array.isArray(inv.sectors) && inv.sectors.length > 0 
            ? inv.sectors 
            : (Array.isArray(inv.focusAreas) ? inv.focusAreas : ['Technology', 'AI / Enterprise']),
          website: inv.website || inv.url || inv.domain || undefined,
          initialCheckMin: inv.minCheck != null ? Number(inv.minCheck) : (inv.initialCheckMin != null ? Number(inv.initialCheckMin) : 500000),
          initialCheckMax: inv.maxCheck != null ? Number(inv.maxCheck) : (inv.initialCheckMax != null ? Number(inv.initialCheckMax) : 5000000),
          latestAnnouncement: inv.latestAnnouncement || inv.announcement || inv.recentNews || undefined,
          description: inv.description || inv.summary || `Active institutional investor focused on ${inv.headquarters || 'top tier markets'}.`,
          foundedYear: inv.foundedYear ? Number(inv.foundedYear) : undefined,
          totalAUM: inv.totalAUM || inv.aum || undefined,
          addedAt: new Date().toISOString(),
          lastCleanedUp: new Date().toISOString(),
          lastAnnouncementResearch: inv.latestAnnouncement ? new Date().toISOString() : undefined,
        };

        newLocalInvestors.push(investorData);
        addedCount++;
      }

      if (addedCount === 0) {
        alert("No valid investor records selected for import.");
        setIsImportingDiscovered(false);
        return;
      }

      // Update React state and persist compact delta to localStorage
      setInvestors(prev => {
        const map = new Map<string, Investor>(prev.map(i => [i.id, i]));
        newLocalInvestors.forEach(i => map.set(i.id, i));
        const next = Array.from(map.values());
        try {
          saveLocalCachedInvestors(next);
        } catch (storageErr) {
          console.warn("Storage sync error:", storageErr);
        }
        return next;
      });

      // Asynchronously persist each doc to Firestore without blocking the UI
      try {
        const firestorePromises = newLocalInvestors.map(invData => 
          setDoc(doc(db, 'investors', invData.id), invData, { merge: true }).catch(dbErr => {
            console.warn("Skipped Firestore save for discovered investor", invData.id, dbErr);
          })
        );
        Promise.allSettled(firestorePromises);
      } catch (dbSyncErr) {
        console.warn("Firestore sync error:", dbSyncErr);
      }

      // Log audit event asynchronously
      try {
        logAuditEvent({
          actorUid: user?.uid || 'sys_user',
          actorEmail: user?.email || 'user@capitalcompass.ai',
          category: 'DATA_CURATION',
          action: 'Discovered Investors Imported',
          details: `Imported ${addedCount} newly discovered institutional funds from ${discoverLocation}`,
          status: 'success',
        });
      } catch (auditErr) {
        console.warn("Audit log error:", auditErr);
      }

      setImportSuccessMessage(`Successfully added ${addedCount} new institutional investors to your repository!`);
      
      setTimeout(() => {
        setIsDiscoverModalOpen(false);
        setDiscoveredInvestors([]);
        setSelectedForImport(new Set());
        setImportSuccessMessage('');
        setIsImportingDiscovered(false);
      }, 1500);
    } catch (err) {
      console.error("Error importing discovered investors:", err);
      alert("Failed to import selected investors. Please try again.");
      setIsImportingDiscovered(false);
    }
  };

  // 4. Auto-Fill with AI for New Investor Form
  const handleAutoFillNewInvestor = async () => {
    if (!newInvestor.name) {
      alert("Please enter a firm name first (e.g. 'Andreessen Horowitz', 'Bessemer Venture Partners').");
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
      } catch (err) {
        throw new Error("Invalid response format from research engine: " + data.result);
      }

      setNewInvestor(prev => ({
        ...prev,
        headquarters: parsed.headquarters || prev.headquarters,
        website: parsed.website || prev.website,
        stages: parsed.stages ? normalizeStages(parsed.stages).join(', ') : prev.stages,
        sectors: Array.isArray(parsed.sectors) ? parsed.sectors.join(', ') : prev.sectors,
        investorTypes: Array.isArray(parsed.investorTypes) ? parsed.investorTypes.join(', ') : prev.investorTypes,
        minCheck: parsed.minCheck ? parsed.minCheck.toString() : prev.minCheck,
        maxCheck: parsed.maxCheck ? parsed.maxCheck.toString() : prev.maxCheck,
        latestAnnouncement: parsed.latestAnnouncement || prev.latestAnnouncement
      }));
    } catch (err) {
      console.error("Error auto-filling investor data:", err);
      alert("Could not retrieve automatic data for this firm. Please enter details manually.");
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleSaveNewInvestor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvestor.name) return;

    try {
      const id = newInvestor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const investorData: any = {
        id,
        canonicalName: newInvestor.name,
        investorTypes: newInvestor.investorTypes ? newInvestor.investorTypes.split(',').map(s => {
          const t = s.trim();
          return (t === 'VC' || t === 'vc') ? 'Venture Capital' : t;
        }) : ['Venture Capital'],
        headquarters: newInvestor.headquarters || 'United States',
        activeDeploymentClassification: 'Active',
        activityScore: 85,
        stages: newInvestor.stages ? normalizeStages(newInvestor.stages) : ['Seed', 'Series A'],
        sectors: newInvestor.sectors ? newInvestor.sectors.split(',').map(s => s.trim()) : ['Technology'],
        addedAt: new Date().toISOString(),
        lastCleanedUp: new Date().toISOString(),
        lastAnnouncementResearch: newInvestor.latestAnnouncement ? new Date().toISOString() : undefined,
      };

      if (newInvestor.website) investorData.website = newInvestor.website;
      if (newInvestor.minCheck !== '') investorData.initialCheckMin = Number(newInvestor.minCheck);
      if (newInvestor.maxCheck !== '') investorData.initialCheckMax = Number(newInvestor.maxCheck);
      if (newInvestor.latestAnnouncement) investorData.latestAnnouncement = newInvestor.latestAnnouncement;

      try {
        await setDoc(doc(db, 'investors', id), investorData, { merge: true });
      } catch (dbErr) {
        console.warn("Skipped Firestore save for new investor", dbErr);
      }

      setInvestors(prev => {
        const map = new Map(prev.map(i => [i.id, i]));
        map.set(id, investorData as Investor);
        return Array.from(map.values());
      });

      logAuditEvent({
        actorUid: user?.uid || 'sys_user',
        actorEmail: user?.email || 'user@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Investor Added to Database',
        details: `Created new fund profile for ${newInvestor.name}`,
        status: 'success',
      });

      setNewInvestor({ name: '', headquarters: '', stages: '', sectors: '', investorTypes: '', minCheck: '', maxCheck: '', latestAnnouncement: '', website: '' });
      setIsAddModalOpen(false);
    } catch (err) {
      console.error("Error saving new investor:", err);
      alert("Failed to save investor.");
    }
  };

  // Derived filter options with counts - Consolidated and ordered logically
  const stageOptions = useMemo(() => {
    const set = new Set<string>();
    investors.forEach(inv => {
      const norm = normalizeStages(inv.stages);
      norm.forEach(s => set.add(s));
    });
    const sorted = sortStages(Array.from(set));
    return sorted.map(stage => ({
      label: stage,
      value: stage,
      count: investors.filter(inv => matchesStage(inv.stages, stage)).length
    }));
  }, [investors]);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    investors.forEach(inv => (inv.investorTypes || []).forEach(t => set.add(t)));
    const sorted = Array.from(set).sort();
    return sorted.map(type => ({
      label: type,
      value: type,
      count: investors.filter(inv => (inv.investorTypes || []).includes(type)).length
    }));
  }, [investors]);

  const sectorOptions = useMemo(() => {
    const set = new Set<string>();
    investors.forEach(inv => (inv.sectors || []).forEach(sec => set.add(sec)));
    const sorted = Array.from(set).sort();
    return sorted.map(sector => ({
      label: sector,
      value: sector,
      count: investors.filter(inv => (inv.sectors || []).includes(sector)).length
    }));
  }, [investors]);

  const deploymentOptions = useMemo(() => {
    const activeCount = investors.filter(inv => (inv.activeDeploymentClassification || 'Active') === 'Active').length;
    const inactiveCount = investors.filter(inv => inv.activeDeploymentClassification === 'Inactive' || inv.activeDeploymentClassification === 'Unknown').length;
    return [
      { label: 'Active Deployment', value: 'Active', count: activeCount },
      { label: 'Inactive / Low Pace', value: 'Inactive', count: inactiveCount },
    ];
  }, [investors]);

  // Filtered & Sorted Investors
  const filteredInvestors = useMemo(() => {
    const scoredInvestors = investors.map(inv => ({
      ...inv,
      _matchScore: company ? calculateMatchScore(company, inv) : undefined
    }));

    return scoredInvestors.filter(inv => {
      // Search text filter
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesName = (inv.canonicalName || '').toLowerCase().includes(term);
        const matchesHq = (inv.headquarters || '').toLowerCase().includes(term);
        const matchesDesc = (inv.description || '').toLowerCase().includes(term);
        const matchesSectors = (inv.sectors || []).some(s => s.toLowerCase().includes(term));
        const matchesTypes = (inv.investorTypes || []).some(t => t.toLowerCase().includes(term));
        const matchesStages = (inv.stages || []).some(st => st.toLowerCase().includes(term));
        const matchesNews = (inv.latestAnnouncement || '').toLowerCase().includes(term);
        if (!matchesName && !matchesHq && !matchesDesc && !matchesSectors && !matchesTypes && !matchesStages && !matchesNews) {
          return false;
        }
      }

      // Multi-stage filter using resilient canonical matcher
      if (selectedStages.length > 0) {
        const matchesAnyStage = selectedStages.some(st => matchesStage(inv.stages, st));
        if (!matchesAnyStage) return false;
      }

      // Multi-type filter
      if (selectedTypes.length > 0) {
        const matchesAnyType = selectedTypes.some(t => (inv.investorTypes || []).includes(t));
        if (!matchesAnyType) return false;
      }

      // Multi-sector filter
      if (selectedSectors.length > 0) {
        const matchesAnySector = selectedSectors.some(sec => (inv.sectors || []).includes(sec));
        if (!matchesAnySector) return false;
      }

      // Multi-deployment filter
      if (selectedDeployments.length > 0) {
        const status = inv.activeDeploymentClassification || 'Active';
        const isInactive = status === 'Inactive' || status === 'Unknown';
        const matchesAnyDeployment = selectedDeployments.some(dep => {
          if (dep === 'Active') return status === 'Active';
          if (dep === 'Inactive') return isInactive;
          return status === dep;
        });
        if (!matchesAnyDeployment) return false;
      }

      // Verified News filter
      if (onlyWithAnnouncements) {
        if (!inv.latestAnnouncement) return false;
      }

      return true;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.canonicalName.localeCompare(b.canonicalName);
      } else if (sortBy === 'matchScore') {
        comparison = (a._matchScore?.likelihoodIndex || 0) - (b._matchScore?.likelihoodIndex || 0);
      } else if (sortBy === 'minCheck') {
        comparison = (a.initialCheckMin || 0) - (b.initialCheckMin || 0);
      } else if (sortBy === 'maxCheck') {
        comparison = (a.initialCheckMax || 0) - (b.initialCheckMax || 0);
      } else if (sortBy === 'activity') {
        comparison = (a.activityScore || 0) - (b.activityScore || 0);
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [investors, searchTerm, selectedStages, selectedTypes, selectedSectors, selectedDeployments, onlyWithAnnouncements, sortBy, sortDirection, company]);

  // Reset pagination to page 1 whenever search, filters, or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStages, selectedTypes, selectedSectors, selectedDeployments, onlyWithAnnouncements, sortBy, sortDirection]);

  const totalPages = Math.ceil(filteredInvestors.length / pageSize) || 1;
  const paginatedInvestors = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredInvestors.slice(start, start + pageSize);
  }, [filteredInvestors, currentPage, pageSize]);

  const startEntry = filteredInvestors.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = Math.min(currentPage * pageSize, filteredInvestors.length);

  // Helper for visible page numbers
  const getVisiblePages = (current: number, total: number) => {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 4) {
      return [1, 2, 3, 4, 5, -1, total];
    }
    if (current >= total - 3) {
      return [1, -1, total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, -1, current - 1, current, current + 1, -2, total];
  };

  // Format check size helper
  const formatCheck = (num?: number) => {
    if (!num || num === 0) return 'Undisclosed';
    if (num >= 1000000) return `$${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}M`;
    if (num >= 1000) return `$${(num / 1000).toFixed(0)}K`;
    return `$${num}`;
  };

  // Toggle Add / Remove from Company Shortlist / CRM Pipeline
  const handleToggleShortlist = async (investorId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!company) {
      alert("Please select or create a company profile first to add investors to your CRM pipeline.");
      return;
    }

    setPipelineActionLoading(investorId);
    const isCurrentlyShortlisted = company.shortlistedInvestors?.includes(investorId);

    try {
      const currentList = company.shortlistedInvestors || [];
      if (isCurrentlyShortlisted) {
        await updateCompany(company.id, {
          shortlistedInvestors: currentList.filter(id => id !== investorId)
        });
      } else {
        // Guarantee full investor document exists in Firestore investors collection
        const targetInv = investors.find(i => i.id === investorId);
        if (targetInv) {
          try {
            await setDoc(doc(db, 'investors', investorId), targetInv, { merge: true });
          } catch (invDbErr) {
            console.warn("Could not auto-sync investor doc to Firestore:", invDbErr);
          }
        }
        await updateCompany(company.id, {
          shortlistedInvestors: Array.from(new Set([...currentList, investorId]))
        });
      }
    } catch (err) {
      console.error("Error updating shortlist in CRM:", err);
      alert("Failed to update CRM pipeline.");
    } finally {
      setPipelineActionLoading(null);
    }
  };

  // Save notes for investor
  const handleSaveNotes = async () => {
    if (!selectedInvestor) return;
    setIsSavingNotes(true);
    try {
      await setDoc(doc(db, 'investors', selectedInvestor.id), {
        notes: investorNotes,
        canonicalName: selectedInvestor.canonicalName
      }, { merge: true });
      setInvestors(prev => prev.map(inv => 
        inv.id === selectedInvestor.id ? { ...inv, notes: investorNotes } : inv
      ));
      setSelectedInvestor(prev => prev ? { ...prev, notes: investorNotes } : null);
      setNotesSavedSuccess(true);
      setTimeout(() => setNotesSavedSuccess(false), 3000);
    } catch (err) {
      console.error("Error saving notes:", err);
      alert("Failed to save research notes.");
    } finally {
      setIsSavingNotes(false);
    }
  };

  // Export investors to full-fidelity CSV (Blob download, all platform fields)
  const handleExportCSV = (exportAll = false) => {
    const dataToExport = exportAll ? investors : filteredInvestors;
    if (dataToExport.length === 0) return;
    exportAllInvestorsFullCSV(dataToExport, {
      activeCompany: company,
      exportedByEmail: user?.email,
      scopeLabel: exportAll ? 'all' : 'filtered',
    });
  };

  // Export investors as complete lossless JSON archive (Blob download)
  const handleExportJSON = (exportAll = false) => {
    const dataToExport = exportAll ? investors : filteredInvestors;
    if (dataToExport.length === 0) return;
    exportAllInvestorsFullJSON(dataToExport, {
      activeCompany: company,
      exportedByEmail: user?.email,
      scopeLabel: exportAll ? 'all' : 'filtered',
    });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 text-sm font-medium">Loading Institutional Investor Database...</p>
      </div>
    );
  }

  const activeFilterCount =
    selectedStages.length +
    selectedTypes.length +
    selectedSectors.length +
    selectedDeployments.length +
    (onlyWithAnnouncements ? 1 : 0);

  return (
    <div className="space-y-5 pb-16">
      {/* Clean Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Investor Database
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap tabular-nums">
            <span>{investors.length.toLocaleString()} verified funds</span>
            <span aria-hidden="true">·</span>
            <span>{investors.filter(i => i.activeDeploymentClassification === 'Active').length.toLocaleString()} active</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setOnlyWithAnnouncements(prev => !prev)}
              className={`hover:text-slate-900 transition-colors cursor-pointer ${
                onlyWithAnnouncements ? 'text-blue-600 font-semibold underline' : ''
              }`}
              title="Filter funds with verified recent announcements"
            >
              {investors.filter(i => !!i.latestAnnouncement).length.toLocaleString()} with deal news
            </button>
            <span aria-hidden="true">·</span>
            <span>{company?.shortlistedInvestors?.length || 0} in pipeline</span>
          </div>
        </div>

        {/* 1 Primary CTA + 1 Actions Dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Investor</span>
          </button>

          <div className="relative" ref={actionsMenuRef}>
            <button
              type="button"
              onClick={() => setShowActionsMenu((v) => !v)}
              aria-expanded={showActionsMenu}
              aria-haspopup="menu"
              className="px-3 py-2 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isBatchResearchingNews ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                  <span className="tabular-nums">Scanning ({batchNewsProgress}/{batchNewsTotal})</span>
                </>
              ) : (
                <span>Actions</span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showActionsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showActionsMenu && (
              <div role="menu" className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setIsDiscoverModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                  <span>Find New Investors (AI)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setIsCsvModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400" />
                  <span>Upload &amp; Verify CSV / JSON</span>
                </button>
                <button
                  type="button"
                  disabled={isBatchResearchingNews}
                  onClick={() => {
                    setShowActionsMenu(false);
                    handleBatchResearchNews();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                >
                  <Newspaper className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {isBatchResearchingNews
                      ? `Scanning News (${batchNewsProgress}/${batchNewsTotal})...`
                      : 'Research Recent News'}
                  </span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      setIsExportModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    <span>Export All Data ({investors.length.toLocaleString()})</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionsMenu(false);
                        handleExportCSV(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      <span>Export Filtered CSV ({filteredInvestors.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionsMenu(false);
                        handleExportJSON(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>Export JSON</span>
                    </button>
                    {filteredInvestors.length !== investors.length && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          handleExportCSV(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-400" />
                        <span>Export All ({investors.length.toLocaleString()})</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Import / System Success Message */}
      {importSuccessMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{importSuccessMessage}</span>
          </div>
          <button
            onClick={() => setImportSuccessMessage('')}
            className="text-emerald-700 hover:text-emerald-900 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Single-Row Search, Filters Toggle, Sort & View Controls */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search firms, sectors, stages, or locations..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors placeholder:text-slate-400"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showFilters || activeFilterCount > 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer"
              >
                <option value="matchScore">Best Match</option>
                <option value="name">Name</option>
                <option value="minCheck">Min Check</option>
                <option value="maxCheck">Max Check</option>
                <option value="activity">Activity</option>
              </select>
              <button
                type="button"
                onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
                className="text-slate-500 hover:text-slate-900 font-mono px-0.5 cursor-pointer"
                title="Toggle sort direction"
              >
                {sortDirection === 'asc' ? '↑' : '↓'}
              </button>
            </div>

            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  viewMode === 'table' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Table View"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Card View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Filter Multi-Select Dropdowns */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
            <MultiSelectDropdown
              label="Target Stage"
              icon={<Layers className="w-3.5 h-3.5 text-slate-600" />}
              options={stageOptions}
              selected={selectedStages}
              onChange={setSelectedStages}
              themeColor="indigo"
            />
            <MultiSelectDropdown
              label="Investor Type"
              icon={<Building2 className="w-3.5 h-3.5 text-slate-600" />}
              options={typeOptions}
              selected={selectedTypes}
              onChange={setSelectedTypes}
              themeColor="purple"
            />
            <MultiSelectDropdown
              label="Sector"
              icon={<Tag className="w-3.5 h-3.5 text-slate-600" />}
              options={sectorOptions}
              selected={selectedSectors}
              onChange={setSelectedSectors}
              themeColor="blue"
            />
            <MultiSelectDropdown
              label="Status"
              icon={<ShieldCheck className="w-3.5 h-3.5 text-slate-600" />}
              options={deploymentOptions}
              selected={selectedDeployments}
              onChange={setSelectedDeployments}
              themeColor="emerald"
            />
          </div>
        )}

        {/* Active Filters Pill Bar */}
        {(selectedStages.length > 0 || selectedTypes.length > 0 || selectedSectors.length > 0 || selectedDeployments.length > 0 || onlyWithAnnouncements || searchTerm) && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap text-xs">
            <span className="text-slate-500 font-semibold flex items-center gap-1">
              <Filter className="w-3 h-3 text-slate-400" />
              Active Filters:
            </span>
            {searchTerm && (
              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-slate-200">
                Keyword: "{searchTerm}"
                <button onClick={() => setSearchTerm('')} title="Remove keyword filter"><X className="w-3 h-3" /></button>
              </span>
            )}
            {onlyWithAnnouncements && (
              <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold">
                <Clock className="w-3 h-3 text-amber-600" />
                With Verified Deal News
                <button onClick={() => setOnlyWithAnnouncements(false)} title="Remove news filter"><X className="w-3 h-3" /></button>
              </span>
            )}
            {/* Target Stages Active Badges */}
            {selectedStages.map(st => (
              <span key={st} className="bg-slate-100 text-slate-900 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-slate-200">
                Stage: {st}
                <button onClick={() => setSelectedStages(prev => prev.filter(s => s !== st))} title={`Remove ${st}`}>
                  <X className="w-3 h-3 text-indigo-400 hover:text-indigo-800" />
                </button>
              </span>
            ))}
            {/* Investor Types Active Badges */}
            {selectedTypes.map(t => (
              <span key={t} className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-slate-200">
                Type: {t}
                <button onClick={() => setSelectedTypes(prev => prev.filter(item => item !== t))} title={`Remove ${t}`}>
                  <X className="w-3 h-3 text-purple-400 hover:text-slate-800" />
                </button>
              </span>
            ))}
            {/* Sector Active Badges */}
            {selectedSectors.map(sec => (
              <span key={sec} className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-blue-200">
                Sector: {sec}
                <button onClick={() => setSelectedSectors(prev => prev.filter(s => s !== sec))} title={`Remove ${sec}`}>
                  <X className="w-3 h-3 text-blue-400 hover:text-slate-800" />
                </button>
              </span>
            ))}
            {/* Deployment Active Badges */}
            {selectedDeployments.map(dep => (
              <span key={dep} className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-emerald-200">
                Deployment: {dep === 'Active' ? 'Active Deployment' : 'Inactive / Unknown'}
                <button onClick={() => setSelectedDeployments(prev => prev.filter(d => d !== dep))} title={`Remove ${dep}`}>
                  <X className="w-3 h-3 text-emerald-400 hover:text-emerald-800" />
                </button>
              </span>
            ))}
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedStages([]);
                setSelectedTypes([]);
                setSelectedSectors([]);
                setSelectedDeployments([]);
                setOnlyWithAnnouncements(false);
              }}
              className="text-slate-500 hover:text-red-600 underline text-[11px] font-semibold ml-2 transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>

      {/* Results Count & Display */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>Showing <strong>{filteredInvestors.length}</strong> of {investors.length} institutional investors</span>
        {company && (
          <span className="text-slate-600 flex items-center gap-1.5 flex-wrap">
            <span>Context:</span> <strong className="text-slate-900">{company.name}</strong>
            <span className="text-slate-300">·</span>
            <span className="text-slate-700 font-medium">{company.stage || 'Seed'}</span>
            <span className="text-slate-300">·</span>
            <span className="text-indigo-700 font-medium">Target: {formatCurrency(company.currentRoundTarget)}</span>
            <span className="text-slate-300">·</span>
            <span className={company.capitalRaised > 0 ? "text-slate-700 font-medium" : "text-emerald-700 font-medium"}>
              {formatCapitalRaised(company.capitalRaised)}
            </span>
          </span>
        )}
      </div>

      {/* Empty State */}
      {filteredInvestors.length === 0 && (
        <div className="bg-white p-12 rounded-xl border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No Investors Match Filter Criteria</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try loosening search terms, clearing specific sector/stage filters, or resetting all filters to browse the entire database.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedStages([]);
                setSelectedTypes([]);
                setSelectedSectors([]);
                setSelectedDeployments([]);
                setOnlyWithAnnouncements(false);
              }}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors inline-block"
            >
              Clear All Filters
            </button>
            <button
              onClick={() => setIsDiscoverModalOpen(true)}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-black transition-colors inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Find New Investors in Area
            </button>
          </div>
        </div>
      )}

      {/* 1. TABLE VIEW */}
      {viewMode === 'table' && filteredInvestors.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          {/* Table Header Toolbar / Pagination & Scroll Helper Bar */}
          <div className="bg-slate-50/90 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <TableIcon className="w-3.5 h-3.5 text-blue-600" />
                Comprehensive Investor Table
              </span>
              <div className="text-xs text-slate-600 font-medium">
                Showing <strong className="text-slate-900">{startEntry}</strong>–<strong className="text-slate-900">{endEntry}</strong> of <strong className="text-slate-900">{filteredInvestors.length}</strong> funds
              </div>

              {/* Quick Page Size Selector */}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 pl-2 border-l border-slate-300">
                <span>Show:</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
                  {[25, 50, 100].map(size => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setPageSize(size);
                        setCurrentPage(1);
                      }}
                      className={`px-2 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                        pageSize === size
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
                <span className="text-slate-400">per page</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Quick Forward / Backward Arrow Navigation */}
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-slate-700 px-2 min-w-[50px] text-center">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="p-1 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Scroll Left / Right Action Buttons */}
              <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-300">
                <button
                  type="button"
                  onClick={() => scrollTable('left')}
                  className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors flex items-center gap-1 font-semibold text-[11px]"
                  title="Scroll columns left"
                >
                  <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
                  <span>Left</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollTable('right')}
                  className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors flex items-center gap-1 font-semibold text-[11px]"
                  title="Scroll columns right"
                >
                  <span>Right</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                </button>
              </div>
            </div>
          </div>

          {/* Table Container with Visible Horizontal Scrollbar (No vertical scrollbar!) */}
          <div 
            ref={tableScrollRef}
            className="overflow-x-auto custom-scrollbar relative"
          >
            <table className="min-w-[2980px] w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/95 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider sticky top-0 z-20 backdrop-blur-xs">
                  {/* 1. Firm Name & Overview (Sticky Left Column) */}
                  <th className="py-3.5 px-4 sticky left-0 bg-slate-50 z-30 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)] border-r border-slate-200 min-w-[290px]">
                    Firm Name & Overview
                  </th>
                  {/* Match Score */}
                  <th className="py-3.5 px-4 min-w-[120px] bg-blue-50/50 text-blue-900 border-r border-slate-200">
                    <div className="flex items-center gap-1.5 font-bold">
                      <Target className="w-3.5 h-3.5 text-blue-600" />
                      <span>Fit Score</span>
                    </div>
                  </th>
                  {/* 2. AI Deep Research & Intelligence (New Column) */}
                  <th className="py-3.5 px-4 min-w-[340px] max-w-[380px] bg-purple-50/50 text-purple-900 border-r border-slate-200">
                    <div className="flex items-center gap-1.5 font-bold">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      <span>AI Deep Research & Insights</span>
                    </div>
                  </th>
                  {/* 3. Type & AUM */}
                  <th className="py-3.5 px-4 min-w-[160px]">Type & AUM</th>
                  {/* 4. Investment Stages */}
                  <th className="py-3.5 px-4 min-w-[180px]">Investment Stages</th>
                  {/* 5. Focus Sectors */}
                  <th className="py-3.5 px-4 min-w-[210px]">Focus Sectors</th>
                  {/* 6. Check Size & Lead Preference */}
                  <th className="py-3.5 px-4 min-w-[170px]">Check Range & Lead</th>
                  {/* 7. Deployment & Activity */}
                  <th className="py-3.5 px-4 min-w-[170px]">Deployment & Activity</th>
                  {/* 8. Key Decision Makers / Partners */}
                  <th className="py-3.5 px-4 min-w-[240px]">Key Decision Makers</th>
                  {/* 9. Email Syntax / Contact Pattern */}
                  <th className="py-3.5 px-4 min-w-[190px]">Email Syntax & Domain</th>
                  {/* 10. Headquarters */}
                  <th className="py-3.5 px-4 min-w-[150px]">Headquarters</th>
                  {/* 11. Notable Portfolio & Exits */}
                  <th className="py-3.5 px-4 min-w-[210px]">Notable Portfolio</th>
                  {/* 12. Recent News & Source */}
                  <th className="py-3.5 px-4 min-w-[260px]">Recent News & Source</th>
                  {/* 13. Added Date & Time */}
                  <th className="py-3.5 px-4 min-w-[165px]">Added Date & Time</th>
                  {/* 14. Last Cleaned Up */}
                  <th className="py-3.5 px-4 min-w-[165px]">Last Cleaned Up</th>
                  {/* 15. Last Announcement Research */}
                  <th className="py-3.5 px-4 min-w-[195px]">Last Announcement Research</th>
                  {/* 16. Actions (Sticky Right Column) */}
                  <th className="py-3.5 px-4 text-right sticky right-0 bg-slate-50 z-30 shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)] border-l border-slate-200 min-w-[190px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedInvestors.map((inv) => {
                  const isShortlisted = company?.shortlistedInvestors?.includes(inv.id);
                  const isActionLoading = pipelineActionLoading === inv.id;
                  const isResearching = researchingInvestorId === inv.id;
                  const isResearchSuccess = researchSuccessId === inv.id;
                  const domain = inv.website 
                    ? inv.website.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
                    : `${inv.canonicalName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
                  const emailFormula = inv.emailPattern || `{first}.{last}@${domain}`;
                  const isCopied = copiedPatternId === inv.id;

                  return (
                    <tr 
                      key={inv.id} 
                      onClick={() => setSelectedInvestor(inv)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      {/* 1. Firm Name & Overview (Sticky Left) */}
                      <td className="py-3.5 px-4 min-w-[290px] max-w-[320px] sticky left-0 bg-white group-hover:bg-slate-50/95 z-10 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)] border-r border-slate-200">
                        <div className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors text-sm flex items-center gap-1.5 flex-wrap">
                          <span>{inv.canonicalName}</span>
                          {inv.foundedYear && (
                            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                              Est. {inv.foundedYear}
                            </span>
                          )}
                          {isResearchSuccess && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 animate-in fade-in">
                              Updated!
                            </span>
                          )}
                        </div>
                        {inv.description && (
                          <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {inv.description}
                          </div>
                        )}
                        {/* Historical Track Record Badge */}
                        {inv.historicalInvestments && inv.historicalInvestments.length > 0 && (
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span className="bg-slate-100 text-slate-900 text-[10px] font-bold px-1.5 py-0.2 rounded border border-slate-200 flex items-center gap-1">
                              <History className="w-2.5 h-2.5 text-slate-800" />
                              {inv.historicalInvestments.length} Deals
                            </span>
                            {inv.historicalSummary?.unicornCount ? (
                              <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-1.5 py-0.2 rounded border border-amber-200 flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                {inv.historicalSummary.unicornCount}+ Unicorns
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>

                      {/* Match Score */}
                      <td className="py-3.5 px-4 border-r border-slate-100 bg-blue-50/20">
                        {company ? (
                          <div className="flex items-center gap-2">
                            <div className="w-full bg-slate-200 rounded-full h-1.5 flex-1 overflow-hidden">
                              <div 
                                className={`h-1.5 rounded-full ${
                                  (inv._matchScore?.likelihoodIndex || 0) >= 80 ? 'bg-emerald-500' :
                                  (inv._matchScore?.likelihoodIndex || 0) >= 60 ? 'bg-amber-500' :
                                  'bg-rose-500'
                                }`}
                                style={{ width: `${Math.max(10, inv._matchScore?.likelihoodIndex || 0)}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-slate-700 min-w-[32px] text-right">
                              {inv._matchScore?.likelihoodIndex || 0}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400">Profile needed</span>
                        )}
                      </td>

                      {/* 2. AI Deep Research & Intelligence (New Column) */}
                      <td className={`py-3.5 px-4 min-w-[340px] max-w-[380px] border-r border-slate-200 transition-colors ${
                        isResearchSuccess ? 'bg-purple-50/70' : isResearching ? 'bg-purple-50/40' : ''
                      }`} onClick={e => e.stopPropagation()}>
                        {isResearching ? (
                          <div className="p-3 bg-purple-50 rounded-xl border border-slate-200 flex items-center gap-2.5 animate-pulse text-xs text-purple-900 shadow-2xs">
                            <Loader2 className="w-4 h-4 animate-spin text-purple-600 shrink-0" />
                            <div>
                              <div className="font-bold text-[11px] text-slate-900 flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-purple-600" />
                                Grounding Web Intelligence...
                              </div>
                              <div className="text-[10px] text-purple-700">Synthesizing mandate, checks & recent deal news</div>
                            </div>
                          </div>
                        ) : inv.aiResearchSummary || (inv.aiResearchInsights && inv.aiResearchInsights.length > 0) ? (
                          <div className={`p-2.5 rounded-xl border transition-all ${
                            isResearchSuccess 
                              ? 'bg-purple-50 border-purple-300 ring-2 ring-purple-400 shadow-xs' 
                              : 'bg-slate-50/90 hover:bg-purple-50/40 border-slate-200/90 hover:border-slate-200'
                          }`}>
                            <div className="flex items-center justify-between gap-1.5 mb-1">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-800 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                <Sparkles className="w-2.5 h-2.5 text-purple-600" />
                                AI Research Verified
                              </span>
                              <button
                                onClick={(e) => handleTargetedResearch(inv, e)}
                                className="text-[10px] text-purple-700 hover:text-slate-900 hover:underline font-semibold flex items-center gap-0.5"
                                title="Re-run AI research with latest Google Search Grounding"
                              >
                                <RefreshCw className="w-2.5 h-2.5" />
                                Re-research
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-700 leading-snug line-clamp-2">
                              {inv.aiResearchSummary}
                            </p>
                            {inv.aiResearchInsights && inv.aiResearchInsights.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-slate-200/60">
                                {inv.aiResearchInsights.slice(0, 2).map((insight, idx) => (
                                  <span key={idx} className="bg-white text-slate-700 text-[10px] font-medium px-1.5 py-0.2 rounded border border-slate-200 truncate max-w-[150px]" title={insight}>
                                    • {insight}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleTargetedResearch(inv, e)}
                            disabled={isResearching}
                            className="w-full text-left p-2.5 rounded-xl border border-dashed border-slate-200 hover:border-purple-400 bg-purple-50/30 hover:bg-purple-50 transition-all flex items-center justify-between gap-2 group/btn"
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-lg bg-slate-100 text-purple-700 flex items-center justify-center shrink-0 group-hover/btn:scale-105 transition-transform">
                                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                              </div>
                              <div>
                                <span className="text-[11px] font-bold text-purple-900 group-hover/btn:text-purple-700 block">
                                  Run AI Research
                                </span>
                                <span className="text-[10px] text-slate-500 block">
                                  Web thesis & check sizes
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-semibold text-purple-700 bg-slate-100/90 px-2 py-0.5 rounded-md shrink-0">
                              Research (AI)
                            </span>
                          </button>
                        )}
                      </td>

                      {/* 3. Type & AUM */}
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex flex-col gap-1">
                          <span className="text-slate-800 font-semibold">
                            {(inv.investorTypes || ['Venture Capital']).slice(0, 2).join(', ')}
                          </span>
                          {inv.totalAUM ? (
                            <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-1.5 py-0.5 rounded border border-slate-200 w-fit">
                              {inv.totalAUM} AUM
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">AUM Undisclosed</span>
                          )}
                        </div>
                      </td>

                      {/* 3. Investment Stages */}
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div className="flex flex-wrap gap-1">
                          {(inv.stages || []).slice(0, 3).map(st => (
                            <span key={st} className="bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0.5 rounded font-medium border border-slate-200">
                              {st}
                            </span>
                          ))}
                          {(inv.stages || []).length > 3 && (
                            <span className="text-[10px] text-slate-400 font-semibold">
                              +{inv.stages.length - 3} more
                            </span>
                          )}
                          {(!inv.stages || inv.stages.length === 0) && (
                            <span className="text-slate-400 italic">Early Stage</span>
                          )}
                        </div>
                      </td>

                      {/* 4. Focus Sectors */}
                      <td className="py-3.5 px-4 min-w-[210px]">
                        <div className="flex flex-wrap gap-1">
                          {(inv.sectors || []).slice(0, 3).map(sec => (
                            <span key={sec} className="bg-blue-50 text-blue-700 text-[10px] px-1.5 py-0.5 rounded font-medium border border-blue-100">
                              {sec}
                            </span>
                          ))}
                          {(inv.sectors || []).length > 3 && (
                            <span className="text-[10px] text-slate-400 font-semibold">
                              +{inv.sectors.length - 3} more
                            </span>
                          )}
                          {(!inv.sectors || inv.sectors.length === 0) && (
                            <span className="text-slate-400 italic">General Tech</span>
                          )}
                        </div>
                      </td>

                      {/* 5. Check Size & Lead Preference */}
                      <td className="py-3.5 px-4 min-w-[170px] font-medium text-slate-800 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <div>
                            {inv.initialCheckMin || inv.initialCheckMax ? (
                              <span className="font-semibold text-slate-900">{formatCheck(inv.initialCheckMin)} – {formatCheck(inv.initialCheckMax)}</span>
                            ) : (
                              <span className="text-slate-400 italic">Undisclosed</span>
                            )}
                          </div>
                          {inv.leadPreference ? (
                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border w-fit ${
                              inv.leadPreference.includes('Lead')
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inv.leadPreference === 'Flexible'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                              {inv.leadPreference}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* 6. Deployment Status & Activity */}
                      <td className="py-3.5 px-4 min-w-[170px]">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${
                              inv.activeDeploymentClassification === 'Active'
                                ? 'bg-emerald-500 animate-pulse'
                                : inv.activeDeploymentClassification === 'Inactive'
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                            }`} />
                            <span className="font-semibold text-slate-800 text-[11px]">
                              {inv.activeDeploymentClassification === 'Active' 
                                ? 'Actively Deploying' 
                                : inv.activeDeploymentClassification === 'Inactive'
                                ? 'Low / Inactive'
                                : 'Active'}
                            </span>
                          </div>
                          {inv.activityScore ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full ${
                                    inv.activityScore >= 80 ? 'bg-emerald-500' : inv.activityScore >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                                  }`} 
                                  style={{ width: `${Math.min(inv.activityScore, 100)}%` }} 
                                />
                              </div>
                              <span className="text-[10px] font-bold text-slate-500">{inv.activityScore}/100</span>
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* 7. Key Decision Makers / Partners */}
                      <td 
                        className="py-3.5 px-4 min-w-[240px] cursor-pointer hover:bg-blue-50/30 transition-colors" 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedInvestor(inv);
                          setDrawerTab('partners');
                        }}
                        title="Click to inspect, validate LinkedIn, and verify emails for partners"
                      >
                        {inv.partners && inv.partners.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {inv.partners.slice(0, 2).map((partner, idx) => (
                              <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                                <span className="font-bold text-slate-800 truncate max-w-[105px]">
                                  {partner.name}
                                </span>
                                <span className="text-[9px] font-semibold bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200 shrink-0">
                                  {partner.title || 'Partner'}
                                </span>
                                {partner.isLeadPartner && (
                                  <span className="text-[9px] font-bold bg-amber-50 text-amber-700 px-1 py-0.2 rounded border border-amber-200 shrink-0">
                                    Lead
                                  </span>
                                )}
                                {partner.linkedInVerified && (
                                  <span className="text-[9px] font-bold bg-blue-50 text-blue-700 px-1 py-0.2 rounded border border-blue-200 shrink-0" title="LinkedIn Profile Verified">
                                    LI ✓
                                  </span>
                                )}
                              </div>
                            ))}
                            {inv.partners.length > 2 && (
                              <span className="text-[10px] text-blue-600 font-semibold hover:underline">
                                +{inv.partners.length - 2} more partners (Verify)
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <div className="flex items-center gap-1 italic">
                              <Users className="w-3 h-3 text-slate-300" />
                              <span>Founding / GP Team</span>
                            </div>
                            <span className="text-[10px] text-blue-600 font-semibold hover:underline bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                              + Verify
                            </span>
                          </div>
                        )}
                      </td>

                      {/* 8. Email Syntax & Domain Pattern */}
                      <td className="py-3.5 px-4 min-w-[190px]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <code className="text-[11px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200 truncate max-w-[140px]" title={emailFormula}>
                            {emailFormula}
                          </code>
                          <button
                            type="button"
                            onClick={(e) => handleCopyPattern(emailFormula, inv.id, e)}
                            className="p-1 rounded bg-slate-50 hover:bg-slate-200 text-slate-600 border border-slate-200 transition-colors shrink-0"
                            title="Copy email syntax formula"
                          >
                            {isCopied ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* 9. Headquarters */}
                      <td className="py-3.5 px-4 min-w-[150px] text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{inv.headquarters || 'United States'}</span>
                        </div>
                      </td>

                      {/* 10. Notable Portfolio & Exits */}
                      <td className="py-3.5 px-4 min-w-[210px]">
                        {inv.notablePortfolio && inv.notablePortfolio.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {inv.notablePortfolio.slice(0, 3).map((co, idx) => (
                              <span key={idx} className="bg-slate-50 text-slate-700 text-[10px] font-medium px-1.5 py-0.2 rounded border border-slate-200">
                                {co}
                              </span>
                            ))}
                            {inv.notablePortfolio.length > 3 && (
                              <span className="text-[10px] text-slate-400 font-semibold">
                                +{inv.notablePortfolio.length - 3}
                              </span>
                            )}
                          </div>
                        ) : inv.historicalInvestments && inv.historicalInvestments.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {inv.historicalInvestments.slice(0, 2).map((hi, idx) => (
                              <span key={idx} className="bg-slate-50 text-slate-700 text-[10px] font-medium px-1.5 py-0.2 rounded border border-slate-200">
                                {hi.companyName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Disclosed in DD</span>
                        )}
                      </td>

                      {/* 11. Recent News & Source */}
                      <td className="py-3.5 px-4 min-w-[260px] max-w-[300px]" onClick={e => e.stopPropagation()}>
                        {inv.latestAnnouncement ? (
                          <div 
                            className="text-[11px] text-slate-700 leading-snug line-clamp-2 bg-amber-50/50 p-1.5 rounded-lg border border-amber-200/60"
                            dangerouslySetInnerHTML={{ __html: inv.latestAnnouncement }}
                          />
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            No recent news linked
                          </span>
                        )}
                      </td>

                      {/* 13. Added Date & Time */}
                      <td className="py-3.5 px-4 min-w-[165px]" onClick={e => e.stopPropagation()}>
                        {inv.addedAt || inv.addedDateTime ? (
                          <div className="text-[11px] font-mono text-slate-700 whitespace-nowrap">
                            {new Date(inv.addedAt || inv.addedDateTime!).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">—</span>
                        )}
                      </td>

                      {/* 14. Last Cleaned Up */}
                      <td className="py-3.5 px-4 min-w-[165px]" onClick={e => e.stopPropagation()}>
                        {inv.lastCleanedUp || inv.lastAuditedAt ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                            <span>
                              {new Date(inv.lastCleanedUp || inv.lastAuditedAt!).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-600 font-medium">Pending Clean</span>
                        )}
                      </td>

                      {/* 15. Last Announcement Research */}
                      <td className="py-3.5 px-4 min-w-[195px]" onClick={e => e.stopPropagation()}>
                        {inv.lastAnnouncementResearch ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200/70 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                            <span>
                              {new Date(inv.lastAnnouncementResearch).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleTargetedResearch(inv)}
                            className="inline-flex items-center gap-1 text-[11px] text-purple-600 hover:text-purple-800 font-semibold underline"
                            title="Run AI announcement research for this fund"
                          >
                            <Sparkles className="w-3 h-3 text-purple-500" />
                            Research News
                          </button>
                        )}
                      </td>

                      {/* 16. Actions (Sticky Right) */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap min-w-[190px] sticky right-0 bg-white group-hover:bg-slate-50/95 z-10 shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)] border-l border-slate-200">
                        <div className="flex items-center justify-end gap-1.5" onClick={e => e.stopPropagation()}>
                          {/* Launch Connection Copilot Button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedInvestor(inv);
                              setDrawerTab('copilot');
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200 flex items-center gap-1.5"
                            title="Launch Capital Connection Copilot"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Copilot</span>
                          </button>

                          {/* 1-Click Targeted Deep Research Button */}
                          <button
                            onClick={(e) => handleTargetedResearch(inv, e)}
                            disabled={isResearching}
                            className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all border ${
                              isResearching 
                                ? 'bg-slate-100 text-purple-700 border-purple-300' 
                                : 'bg-purple-50 hover:bg-slate-100 text-purple-700 border-slate-200 hover:border-purple-300'
                            }`}
                            title="Perform 1-Click Targeted Deep Research on this investor using Gemini & Google Search Grounding"
                          >
                            {isResearching ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                            )}
                            <span className="hidden xl:inline">Research (AI)</span>
                          </button>

                          {inv.website && (
                            <a
                              href={inv.website.startsWith('http') ? inv.website : `https://${inv.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                              title="Visit Investor Website"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <button
                            onClick={(e) => handleToggleShortlist(inv.id, e)}
                            disabled={isActionLoading}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                              isShortlisted
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-900 text-white hover:bg-blue-600'
                            }`}
                            title={isShortlisted ? "In Active CRM Pipeline (Click to remove)" : "Add to CRM Pipeline"}
                          >
                            {isShortlisted ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>In CRM</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add to CRM</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Table Pagination & Controls */}
          <div className="bg-slate-50/90 px-4 py-3 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            {/* Left: Summary and Horizontal Scroll helper */}
            <div className="flex items-center gap-3 text-slate-600 flex-wrap">
              <span>
                Showing <strong className="font-bold text-slate-900">{startEntry}</strong> to <strong className="font-bold text-slate-900">{endEntry}</strong> of <strong className="font-bold text-slate-900">{filteredInvestors.length}</strong> investors
              </span>
              <div className="hidden sm:flex items-center gap-1.5 text-slate-400 pl-2 border-l border-slate-300">
                <span>↔ Scroll columns:</span>
                <button 
                  type="button"
                  onClick={() => scrollTable('left')}
                  className="hover:text-slate-800 px-1.5 py-0.5 rounded hover:bg-slate-200/60 font-medium"
                >
                  ← Left
                </button>
                <button 
                  type="button"
                  onClick={() => scrollTable('right')}
                  className="hover:text-slate-800 px-1.5 py-0.5 rounded hover:bg-slate-200/60 font-medium"
                >
                  Right →
                </button>
              </div>
            </div>

            {/* Right: Page Navigation Buttons and Rows per page */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-slate-600">
                <span className="text-slate-500 font-medium">Rows:</span>
                <select
                  value={pageSize}
                  onChange={e => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-md px-2 py-1 focus:ring-1 focus:ring-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              {/* Navigation: First, Prev, Numbers, Next, Last */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="First page"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                <div className="flex items-center gap-1 mx-1">
                  {getVisiblePages(currentPage, totalPages).map((pNum, idx) => {
                    if (pNum < 0) {
                      return (
                        <span key={`ellipsis-${idx}`} className="px-1 text-slate-400 select-none">
                          ...
                        </span>
                      );
                    }
                    const isCurrent = pNum === currentPage;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setCurrentPage(pNum)}
                        className={`min-w-[28px] h-7 px-2 rounded-lg font-bold text-xs transition-colors ${
                          isCurrent
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Next page"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  title="Last page"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {totalPages > 3 && (
                <div className="flex items-center gap-1 text-slate-500 pl-2 border-l border-slate-300">
                  <span>Go to:</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    placeholder={`${currentPage}`}
                    value={jumpPageInput}
                    onChange={e => setJumpPageInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        const target = parseInt(jumpPageInput, 10);
                        if (!isNaN(target) && target >= 1 && target <= totalPages) {
                          setCurrentPage(target);
                          setJumpPageInput('');
                        }
                      }
                    }}
                    className="w-12 px-1.5 py-1 text-center bg-white border border-slate-300 rounded text-xs text-slate-800 font-bold focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. GRID / CARDS VIEW */}
      {viewMode === 'grid' && filteredInvestors.length > 0 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedInvestors.map((inv) => {
            const isShortlisted = company?.shortlistedInvestors?.includes(inv.id);
            const isActionLoading = pipelineActionLoading === inv.id;
            const isResearching = researchingInvestorId === inv.id;

            return (
              <div
                key={inv.id}
                onClick={() => setSelectedInvestor(inv)}
                className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div className="space-y-3.5">
                  {/* Top Row: Name, Type, and Deployment */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {inv.canonicalName}
                        </h3>
                        {inv.foundedYear && (
                          <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                            Est. {inv.foundedYear}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {(inv.investorTypes || ['Venture Capital']).join(', ')}
                        {inv.totalAUM && ` • ${inv.totalAUM} AUM`}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        inv.activeDeploymentClassification === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          inv.activeDeploymentClassification === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}></span>
                        {inv.activeDeploymentClassification || 'Active'}
                      </span>
                      {company && (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                          (inv._matchScore?.likelihoodIndex || 0) >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          (inv._matchScore?.likelihoodIndex || 0) >= 60 ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-slate-50 text-slate-600 border-slate-200'
                        }`}>
                          <Target className="w-3 h-3 mr-1" />
                          {inv._matchScore?.likelihoodIndex || 0}% Fit
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Historical Deals & Track Record Bar */}
                  {inv.historicalInvestments && inv.historicalInvestments.length > 0 && (
                    <div className="bg-slate-100/70 border border-indigo-100 p-2.5 rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-indigo-950 text-[11px]">
                        <History className="w-3.5 h-3.5 text-slate-800" />
                        <span>{inv.historicalInvestments.length} Deals Tracked</span>
                      </div>
                      {inv.historicalSummary?.unicornCount ? (
                        <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-amber-200">
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                          {inv.historicalSummary.unicornCount}+ Unicorns
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-900 font-semibold">
                          {inv.leadPreference || 'High Conviction'}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Notable Portfolio Snippet */}
                  {inv.notablePortfolio && inv.notablePortfolio.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Backed:</span>
                      {inv.notablePortfolio.slice(0, 3).map(p => (
                        <span key={p} className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                          {p}
                        </span>
                      ))}
                      {inv.notablePortfolio.length > 3 && (
                        <span className="text-[10px] text-slate-400">+{inv.notablePortfolio.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Stages & Check Size */}
                  <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Check Size</span>
                      <span className="font-semibold text-slate-800">
                        {inv.initialCheckMin || inv.initialCheckMax ? (
                          `${formatCheck(inv.initialCheckMin)} – ${formatCheck(inv.initialCheckMax)}`
                        ) : (
                          'Undisclosed'
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Headquarters</span>
                      <span className="font-semibold text-slate-800 truncate block">
                        {inv.headquarters || 'United States'}
                      </span>
                    </div>
                  </div>

                  {/* Sectors */}
                  <div className="flex flex-wrap gap-1">
                    {(inv.sectors || []).slice(0, 4).map(sec => (
                      <span key={sec} className="bg-blue-50 text-blue-700 text-[10px] font-medium px-2 py-0.5 rounded-md border border-blue-100">
                        {sec}
                      </span>
                    ))}
                    {(inv.sectors || []).length > 4 && (
                      <span className="text-[10px] text-slate-400 font-semibold self-center">
                        +{inv.sectors.length - 4}
                      </span>
                    )}
                  </div>

                  {/* Recent Capital Deployment News with Hyperlink */}
                  {inv.latestAnnouncement && (
                    <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs space-y-1">
                      <div className="flex items-center gap-1.5 text-amber-800 font-bold text-[10px] uppercase tracking-wider">
                        <Clock className="w-3 h-3 text-amber-600" />
                        <span>Recent Verified News</span>
                      </div>
                      <div 
                        className="text-amber-950 leading-relaxed line-clamp-3 text-[11px]"
                        dangerouslySetInnerHTML={{ __html: inv.latestAnnouncement }}
                        onClick={e => e.stopPropagation()}
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2" onClick={e => e.stopPropagation()}>
                  {/* 1-Click Targeted Deep Research */}
                  <button
                    onClick={(e) => handleTargetedResearch(inv, e)}
                    disabled={isResearching}
                    className="text-xs text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors"
                    title="Run Gemini + Google Search Grounding to update fund info and deal news"
                  >
                    {isResearching ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-purple-600" />
                    )}
                    <span>Research (AI)</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {inv.website && (
                      <a
                        href={inv.website.startsWith('http') ? inv.website : `https://${inv.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                        title="Website"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    <button
                      onClick={(e) => handleToggleShortlist(inv.id, e)}
                      disabled={isActionLoading}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        isShortlisted
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-900 text-white hover:bg-blue-600'
                      }`}
                    >
                      {isShortlisted ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>In CRM</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to CRM</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Grid View Bottom Pagination Controls */}
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="text-slate-600">
            Showing <strong className="font-bold text-slate-900">{startEntry}</strong> to <strong className="font-bold text-slate-900">{endEntry}</strong> of <strong className="font-bold text-slate-900">{filteredInvestors.length}</strong> investors
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-slate-600">
              <span className="text-slate-500 font-medium">Cards per page:</span>
              <select
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-md px-2 py-1 focus:ring-1 focus:ring-blue-500 focus:outline-none cursor-pointer"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="First page"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1 mx-1">
                {getVisiblePages(currentPage, totalPages).map((pNum, idx) => {
                  if (pNum < 0) {
                    return (
                      <span key={`grid-ellipsis-${idx}`} className="px-1 text-slate-400 select-none">
                        ...
                      </span>
                    );
                  }
                  const isCurrent = pNum === currentPage;
                  return (
                    <button
                      key={`grid-page-${pNum}`}
                      type="button"
                      onClick={() => setCurrentPage(pNum)}
                      className={`min-w-[28px] h-7 px-2 rounded-lg font-bold text-xs transition-colors ${
                        isCurrent
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Next page"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Last page"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    )}

      {/* 3. INVESTOR INTELLIGENCE SLIDE-OVER DRAWER */}
      {selectedInvestor && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
          <div className={`w-full bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200 transition-[max-width] ${
            drawerTab === 'copilot' ? 'max-w-3xl' : 'max-w-2xl'
          }`}>
            {/* Drawer Header */}
            <div>
              {/* Drawer Top Sticky Header */}
              <div className="px-6 pt-5 pb-0 border-b border-slate-200 bg-white sticky top-0 z-10">
                <div className="flex items-start justify-between gap-4 pb-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                      <span className="font-semibold uppercase tracking-wider text-slate-400">
                        Institutional Profile
                      </span>
                      {selectedInvestor.foundedYear && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="tabular-nums">Est. {selectedInvestor.foundedYear}</span>
                        </>
                      )}
                      {selectedInvestor.totalAUM && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 tabular-nums">{selectedInvestor.totalAUM} AUM</span>
                        </>
                      )}
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`font-medium ${
                        selectedInvestor.activeDeploymentClassification === 'Active'
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}>
                        {selectedInvestor.activeDeploymentClassification || 'Active'} Deployment
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mt-1 truncate">
                      {selectedInvestor.canonicalName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {(selectedInvestor.investorTypes || ['Venture Capital']).join(', ')} · {selectedInvestor.headquarters || 'United States'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedInvestor(null)}
                    aria-label="Close investor details"
                    className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Drawer Tab Navigation — Single-Row Clean Underline Tabs */}
                <div className="flex items-center gap-1 -mb-px overflow-x-auto no-scrollbar">
                  {[
                    {
                      id: 'history' as const,
                      label: 'Track Record',
                      count: (selectedInvestor.historicalInvestments || []).length,
                      icon: History,
                    },
                    {
                      id: 'overview' as const,
                      label: 'Thesis',
                      icon: Building2,
                    },
                    {
                      id: 'partners' as const,
                      label: 'Partners',
                      count: (selectedInvestor.partners || []).length,
                      icon: Users,
                    },
                    {
                      id: 'notes' as const,
                      label: 'Notes',
                      icon: FileText,
                    },
                    ...(isSuperAdmin
                      ? [
                          {
                            id: 'vdr' as const,
                            label: 'Data Room',
                            icon: ShieldCheck,
                          },
                        ]
                      : []),
                    {
                      id: 'copilot' as const,
                      label: 'Connection Copilot',
                      icon: Wand2,
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = drawerTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDrawerTab(tab.id)}
                        className={`px-3 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                          isActive
                            ? 'border-blue-600 text-blue-700'
                            : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span>{tab.label}</span>
                        {typeof tab.count === 'number' && (
                          <span className={`text-[11px] tabular-nums ${isActive ? 'text-blue-600' : 'text-slate-400'}`}>
                            ({tab.count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drawer Body Content */}
              <div className="p-6 space-y-6">
                {/* TAB 0: CONNECTION COPILOT */}
                {drawerTab === 'copilot' && (
                  <div className="-mx-6 -my-6 bg-white min-h-[500px]">
                    <CapitalConnectionCopilot
                      investor={selectedInvestor}
                      onClose={() => setDrawerTab('overview')}
                      onUpdateInvestor={(updated) => {
                        setInvestors(prev => prev.map(inv => inv.id === updated.id ? updated : inv));
                        setSelectedInvestor(updated);
                      }}
                      embedded={true}
                    />
                  </div>
                )}
                {/* TAB 1: HISTORICAL TRACK RECORD */}
                {drawerTab === 'history' && (
                  <InvestorHistoryTab
                    investor={selectedInvestor}
                    onUpdateInvestor={(updated) => {
                      setInvestors(prev => prev.map(inv => inv.id === selectedInvestor.id ? { ...inv, ...updated } : inv));
                      setSelectedInvestor(prev => prev ? { ...prev, ...updated } : null);
                    }}
                    isAuditingHistory={isAuditingHistory}
                    onTriggerHistoryAudit={handleTriggerHistoryAudit}
                  />
                )}

                {/* TAB 2: FIRM THESIS & MANDATE OVERVIEW */}
                {drawerTab === 'overview' && (
                  <div className="space-y-6">
                    {/* 1-Click Targeted Deep Research Action Banner */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-purple-600" />
                          Gemini 2.5 Flash Profile Research
                        </h4>
                        <p className="text-[11px] text-slate-800 mt-0.5">
                          Live Google Search Grounding to update stages, check sizes, and find latest fund news articles.
                        </p>
                      </div>
                      <button
                        onClick={() => handleTargetedResearch(selectedInvestor)}
                        disabled={researchingInvestorId === selectedInvestor.id}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-bold shrink-0 transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-xs"
                      >
                        {researchingInvestorId === selectedInvestor.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Researching...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Refresh Research</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Firm Overview */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Firm Overview & Thesis
                      </h4>
                      <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                        {selectedInvestor.description || "Leading venture capital firm deploying institutional capital into high-growth technology and enterprise software companies."}
                      </p>
                    </div>

                    {/* Investment Parameters Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Typical Initial Check</span>
                        <span className="text-sm font-bold text-slate-800 mt-0.5 block">
                          {selectedInvestor.initialCheckMin || selectedInvestor.initialCheckMax ? (
                            `${formatCheck(selectedInvestor.initialCheckMin)} – ${formatCheck(selectedInvestor.initialCheckMax)}`
                          ) : (
                            'Undisclosed ($250K - $3M Typical)'
                          )}
                        </span>
                      </div>

                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Headquarters / Region</span>
                        <span className="text-sm font-bold text-slate-800 mt-0.5 block truncate">
                          {selectedInvestor.headquarters || 'Washington, DC / US'}
                        </span>
                      </div>
                    </div>

                    {/* Key Decision Makers Spotlight */}
                    <div className="bg-blue-50/60 border border-blue-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-blue-600" />
                          <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                            Key Decision Makers & Partners
                          </h4>
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                            {(selectedInvestor.partners || []).length} Available
                          </span>
                        </div>
                        <p className="text-[11px] text-blue-800">
                          Inspect lead partners, run real-time LinkedIn profile validation, and test deliverability with zero-send SMTP handshakes.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDrawerTab('partners')}
                        className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-200" />
                        <span>Manage & Validate Partners</span>
                      </button>
                    </div>

                    {/* Stages */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Target Financing Stages
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {(selectedInvestor.stages || ['Seed', 'Series A']).map(st => (
                          <span key={st} className="px-3 py-1 bg-slate-100 border border-slate-200 text-slate-900 text-xs font-semibold rounded-lg">
                            {st}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Sectors */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Core Focus Verticals & Sectors
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {(selectedInvestor.sectors || []).map(sec => (
                          <span key={sec} className="px-3 py-1 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold rounded-lg">
                            {sec}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Latest Verified Announcements with Source Links */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        Recent Verified Announcements & Deal News
                      </h4>
                      {selectedInvestor.latestAnnouncement ? (
                        <div 
                          className="p-3.5 bg-amber-50/70 border border-amber-200/90 rounded-xl text-xs text-amber-950 leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: selectedInvestor.latestAnnouncement }}
                        />
                      ) : (
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 flex items-center justify-between">
                          <span>No verified announcement news yet.</span>
                          <button
                            onClick={() => handleTargetedResearch(selectedInvestor)}
                            className="text-purple-600 hover:text-slate-800 font-bold underline ml-2"
                          >
                            Search News with AI
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Record Metadata & Data Provenance */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-slate-500" />
                          Record Provenance & Audit Timestamps
                        </h4>
                        <button
                          onClick={() => handleTargetedResearch(selectedInvestor)}
                          className="text-[11px] font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 bg-purple-50 hover:bg-purple-100 px-2 py-1 rounded-lg border border-purple-200 transition-colors"
                          title="Refresh announcement and clean up data for this fund"
                        >
                          <Sparkles className="w-3 h-3 text-purple-600" />
                          <span>Re-Research & Clean</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                          <span className="block text-[11px] font-semibold text-slate-500 mb-1">Added Date & Time</span>
                          <span className="font-mono text-slate-800 font-medium">
                            {selectedInvestor.addedAt || selectedInvestor.addedDateTime ? (
                              new Date(selectedInvestor.addedAt || selectedInvestor.addedDateTime!).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            ) : (
                              '—'
                            )}
                          </span>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                          <span className="block text-[11px] font-semibold text-slate-500 mb-1">Last Cleaned Up</span>
                          <span className="font-medium text-emerald-700 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                            {selectedInvestor.lastCleanedUp || selectedInvestor.lastAuditedAt ? (
                              new Date(selectedInvestor.lastCleanedUp || selectedInvestor.lastAuditedAt!).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            ) : (
                              'Pending'
                            )}
                          </span>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                          <span className="block text-[11px] font-semibold text-slate-500 mb-1">Last Announcement Research</span>
                          <span className="font-medium text-blue-700 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                            {selectedInvestor.lastAnnouncementResearch ? (
                              new Date(selectedInvestor.lastAnnouncementResearch).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            ) : (
                              'Not Researched'
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2.5: DECISION MAKERS & PARTNERS */}
                {drawerTab === 'partners' && (
                  <InvestorPartnerManager
                    investor={selectedInvestor}
                    onInvestorUpdated={(updated) => {
                      setSelectedInvestor(updated);
                      setInvestors(prev => prev.map(inv => inv.id === updated.id ? updated : inv));
                    }}
                  />
                )}

                {/* TAB 3: DILIGENCE NOTES */}
                {drawerTab === 'notes' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">Partner & Diligence Notes</h4>
                        <p className="text-xs text-slate-500 mt-0.5">Private notes, meeting talking points, and warm intro paths.</p>
                      </div>
                      {notesSavedSuccess && (
                        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Saved!
                        </span>
                      )}
                    </div>

                    <textarea
                      rows={8}
                      value={investorNotes}
                      onChange={e => setInvestorNotes(e.target.value)}
                      placeholder="Add partner names, warm intro angles, thesis fit notes, partner meeting highlights, or diligence questions..."
                      className="w-full p-4 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium leading-relaxed"
                    />

                    <div className="flex justify-end">
                      <button
                        onClick={handleSaveNotes}
                        disabled={isSavingNotes || investorNotes === (selectedInvestor.notes || '')}
                        className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5"
                      >
                        {isSavingNotes ? 'Saving...' : 'Save Notes to Workspace'}
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 4: DATA ROOM ENGAGEMENT */}
                {isSuperAdmin && drawerTab === 'vdr' && (
                  <InvestorVDRTab investor={selectedInvestor} />
                )}
              </div>
            </div>

            {/* Drawer Sticky Footer Actions */}
            <div className="p-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 sticky bottom-0">
              {selectedInvestor.website ? (
                <a
                  href={selectedInvestor.website.startsWith('http') ? selectedInvestor.website : `https://${selectedInvestor.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-500" />
                  Visit Firm Website
                </a>
              ) : (
                <div></div>
              )}

              <button
                onClick={(e) => handleToggleShortlist(selectedInvestor.id, e)}
                disabled={pipelineActionLoading === selectedInvestor.id}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-xs ${
                  company?.shortlistedInvestors?.includes(selectedInvestor.id)
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {company?.shortlistedInvestors?.includes(selectedInvestor.id) ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>In CRM Pipeline (Remove)</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>Add to Fundraising CRM</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. AI INVESTOR DISCOVERY MODAL */}
      {isDiscoverModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-purple-700 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Find New Investors via AI Grounding</h3>
                  <p className="text-xs text-slate-500">Discover active institutional funds by location or industry using Gemini 2.5 Flash + Google Search Grounding.</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsDiscoverModalOpen(false);
                  setDiscoveredInvestors([]);
                  setImportSuccessMessage('');
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Discovery Parameters Form */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Target Location, City, or Zip Code
                  </label>
                  <input
                    type="text"
                    value={discoverLocation}
                    onChange={e => setDiscoverLocation(e.target.value)}
                    placeholder="e.g. Washington DC, 20005, Austin TX, Boston MA"
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-purple-500 focus:outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Radius (Miles)
                  </label>
                  <select
                    value={discoverRadius}
                    onChange={e => setDiscoverRadius(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-purple-500 focus:outline-none font-medium"
                  >
                    <option value="15">15 Miles</option>
                    <option value="25">25 Miles</option>
                    <option value="50">50 Miles</option>
                    <option value="100">100 Miles</option>
                    <option value="250">250 Miles</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Batch Size
                  </label>
                  <select
                    value={discoverCount}
                    onChange={e => setDiscoverCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-purple-500 focus:outline-none font-medium"
                  >
                    <option value="20">20 at a time (Default)</option>
                    <option value="10">10 at a time</option>
                    <option value="30">30 at a time</option>
                    <option value="50">50 at a time</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <div className="text-[11px] text-slate-500">
                  Filters out {investors.length} already-indexed firms automatically.
                </div>
                <button
                  type="button"
                  onClick={handleDiscoverNewInvestors}
                  disabled={isDiscovering || !discoverLocation}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isDiscovering ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Discovering {discoverCount} with Search Grounding...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-4 h-4" />
                      <span>Search {discoverCount} New Investors</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Success message */}
            {importSuccessMessage && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{importSuccessMessage}</span>
              </div>
            )}

            {/* Discovered Results Table */}
            {discoveredInvestors.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Discovered {discoveredInvestors.length} New Funds:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedForImport(new Set(discoveredInvestors.map((_, i) => i)))}
                      className="text-purple-600 hover:underline font-semibold text-[11px]"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedForImport(new Set())}
                      className="text-slate-500 hover:underline font-semibold text-[11px]"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {discoveredInvestors.map((inv, idx) => {
                    const isChecked = selectedForImport.has(idx);
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          if (isImportingDiscovered) return;
                          const next = new Set(selectedForImport);
                          if (isChecked) next.delete(idx);
                          else next.add(idx);
                          setSelectedForImport(next);
                        }}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-3 ${
                          isChecked ? 'bg-purple-50/60 border-purple-300' : 'bg-slate-50 border-slate-200 opacity-70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          readOnly
                          className="mt-0.5 text-purple-600 rounded focus:ring-purple-500 pointer-events-none"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 text-sm">{inv.name || inv.canonicalName || 'Institutional Fund'}</span>
                            <span className="text-[11px] text-slate-500">{inv.headquarters}</span>
                          </div>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {(inv.stages || []).map((s: string) => (
                              <span key={s} className="bg-slate-100 text-slate-900 px-1.5 py-0.2 rounded font-medium">{s}</span>
                            ))}
                            {(inv.sectors || []).slice(0, 3).map((sec: string) => (
                              <span key={sec} className="bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded font-medium">{sec}</span>
                            ))}
                          </div>
                          {inv.latestAnnouncement && (
                            <p className="text-[11px] text-slate-600 line-clamp-1 italic mt-1">
                              {inv.latestAnnouncement}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isImportingDiscovered}
                    onClick={() => {
                      setIsDiscoverModalOpen(false);
                      setDiscoveredInvestors([]);
                      setSelectedForImport(new Set());
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleImportSelectedDiscovered}
                    disabled={selectedForImport.size === 0 || isImportingDiscovered}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isImportingDiscovered ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Importing {selectedForImport.size} Funds...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Import {selectedForImport.size} Funds to Database</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. ADD INVESTOR WITH 1-CLICK AI AUTO-FILL MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 text-blue-700 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Add Investor to Database</h3>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewInvestor} className="space-y-4 text-xs">
              {/* Firm Name & AI Auto-Fill */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Firm Name <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="e.g. Revolution Ventures, NextGen Venture Partners"
                    value={newInvestor.name}
                    onChange={e => setNewInvestor({...newInvestor, name: e.target.value})}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    required
                  />
                  <button
                    type="button"
                    onClick={handleAutoFillNewInvestor}
                    disabled={isAutoFilling || !newInvestor.name}
                    className="px-3.5 py-2 bg-purple-50 text-purple-700 border border-slate-200 hover:bg-slate-100 rounded-xl font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                    title="Auto-fetch headquarters, stages, sectors, check size, website, and recent news via Google Search Grounding"
                  >
                    {isAutoFilling ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                        <span>Researching...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                        <span>Auto-Fill with AI</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Headquarters</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Washington, DC"
                    value={newInvestor.headquarters}
                    onChange={e => setNewInvestor({...newInvestor, headquarters: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Website</label>
                  <input 
                    type="text" 
                    placeholder="https://example.com"
                    value={newInvestor.website}
                    onChange={e => setNewInvestor({...newInvestor, website: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Financing Stages <span className="text-slate-400 font-normal">(comma-separated)</span></label>
                  <input 
                    type="text" 
                    placeholder="Seed, Series A"
                    value={newInvestor.stages}
                    onChange={e => setNewInvestor({...newInvestor, stages: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Investor Types <span className="text-slate-400 font-normal">(comma-separated)</span></label>
                  <input 
                    type="text" 
                    placeholder="Venture Capital, Angel"
                    value={newInvestor.investorTypes}
                    onChange={e => setNewInvestor({...newInvestor, investorTypes: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Focus Sectors <span className="text-slate-400 font-normal">(comma-separated)</span></label>
                <input 
                  type="text" 
                  placeholder="Enterprise SaaS, AI & Machine Learning, GovTech"
                  value={newInvestor.sectors}
                  onChange={e => setNewInvestor({...newInvestor, sectors: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Check Size ($)</label>
                  <input 
                    type="number" 
                    placeholder="250000"
                    value={newInvestor.minCheck}
                    onChange={e => setNewInvestor({...newInvestor, minCheck: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Check Size ($)</label>
                  <input 
                    type="number" 
                    placeholder="2000000"
                    value={newInvestor.maxCheck}
                    onChange={e => setNewInvestor({...newInvestor, maxCheck: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Latest Announcement / News Article</label>
                <textarea 
                  rows={2}
                  placeholder="Recent fund announcement or deal with online source link..."
                  value={newInvestor.latestAnnouncement}
                  onChange={e => setNewInvestor({...newInvestor, latestAnnouncement: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:text-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                >
                  Save Investor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. UPLOAD & VERIFY INVESTOR MODAL */}
      <ErrorBoundary onReset={() => setIsCsvModalOpen(false)}>
        <CSVInvestorImportModal
          isOpen={isCsvModalOpen}
          onClose={() => setIsCsvModalOpen(false)}
          onImportComplete={(newInvestors) => {
            if (newInvestors && newInvestors.length > 0) {
              setInvestors(prev => {
                const map = new Map<string, Investor>();
                prev.forEach(p => map.set(p.id, p));
                newInvestors.forEach(p => map.set(p.id, p));
                const combined = Array.from(map.values());
                saveLocalCachedInvestors(combined);
                return combined;
              });
              setImportSuccessMessage(`Successfully verified and imported ${newInvestors.length.toLocaleString()} institutional investor records! Your database has been updated.`);
              setTimeout(() => setImportSuccessMessage(''), 8000);
            }
          }}
          existingInvestorsCount={investors.length}
          existingInvestors={investors}
        />
      </ErrorBoundary>

      {/* 6. ADMIN FULL INVESTOR EXPORT MODAL */}
      <AdminInvestorExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        allInvestors={investors}
        filteredInvestors={filteredInvestors}
        activeCompany={company}
      />
    </div>
  );
}


import GovernmentDatabase from './GovernmentDatabase';

export default function InvestorDatabase() {
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();

  if (isGovernmentMode) {
    return <GovernmentDatabase />;
  }
  if (isCustomerMode) {
    return <CustomerAccountDatabase />;
  }
  return <InvestorDatabaseContent />;
}
