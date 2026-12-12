import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Building2, Search, Filter, ShieldCheck, DollarSign, 
  Calendar, ExternalLink, ArrowRight, Award, FileText,
  Users, Sparkles, FolderLock, Plus, Settings, CheckCircle2,
  Clock, MapPin, Tag, Briefcase, RefreshCw, Layers, RotateCcw,
  BellRing, ChevronDown
} from 'lucide-react';
import { useCompany } from '../lib/companyContext';
import { useAuth } from '../lib/auth';
import { 
  GovernmentOpportunity, 
  PrimeContractor, 
  GovernmentAgency, 
  GovernmentProfile,
  GovernmentTier,
  SocioeconomicSetAside,
  CapabilityStatementData,
  QuadChartData,
  SamGovSavedSearch
} from '../types/government';
import { 
  SAMPLE_GOVERNMENT_OPPORTUNITIES, 
  PRIME_CONTRACTORS, 
  GOVERNMENT_AGENCIES,
  loadGovernmentProfile,
  saveGovernmentProfile,
  loadGovernmentPipeline,
  saveGovernmentPipeline,
  loadStoredGovernmentOpportunities,
  saveStoredGovernmentOpportunities,
  loadStoredPrimeContractors,
  saveStoredPrimeContractors,
  loadStoredGovernmentAgencies,
  saveStoredGovernmentAgencies,
  resetStoredGovernmentCatalog,
  loadSavedSearches
} from '../lib/governmentData';
import { 
  generateCapabilityStatement, 
  generateDefenseQuadChart 
} from '../lib/capabilityStatementGenerator';
import CapabilityStatementModal from '../components/government/CapabilityStatementModal';
import PrimeTeamingModal from '../components/government/PrimeTeamingModal';
import OpportunityDetailModal from '../components/government/OpportunityDetailModal';
import GovernmentProfileModal from '../components/government/GovernmentProfileModal';
import AIGovProspectorModal, { DiscoveryCategory } from '../components/government/AIGovProspectorModal';
import LiveSamGovFeedModal from '../components/government/LiveSamGovFeedModal';
import FederalCaptureCalendarModal from '../components/government/FederalCaptureCalendarModal';
import SavedSearchAlertsModal from '../components/government/SavedSearchAlertsModal';

export default function GovernmentDatabase() {
  const { activeCompany } = useCompany();
  const { user } = useAuth();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'opportunities' | 'primes' | 'agencies'>('opportunities');
  const [showHeaderActionsMenu, setShowHeaderActionsMenu] = useState(false);
  const headerActionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showHeaderActionsMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (headerActionsMenuRef.current && !headerActionsMenuRef.current.contains(e.target as Node)) {
        setShowHeaderActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHeaderActionsMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showHeaderActionsMenu]);

  // Stored Data Collections
  const [opportunities, setOpportunities] = useState<GovernmentOpportunity[]>(() =>
    loadStoredGovernmentOpportunities(activeCompany?.id)
  );
  const [primes, setPrimes] = useState<PrimeContractor[]>(() =>
    loadStoredPrimeContractors(activeCompany?.id)
  );
  const [agencies, setAgencies] = useState<GovernmentAgency[]>(() =>
    loadStoredGovernmentAgencies(activeCompany?.id)
  );

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | GovernmentTier>('all');
  const [setAsideFilter, setSetAsideFilter] = useState<string>('all');
  const [clearanceFilter, setClearanceFilter] = useState<string>('all');

  // Modal State
  const [selectedOpportunity, setSelectedOpportunity] = useState<GovernmentOpportunity | null>(null);
  const [selectedPrime, setSelectedPrime] = useState<PrimeContractor | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCapabilityModal, setShowCapabilityModal] = useState(false);
  const [isProspectorOpen, setIsProspectorOpen] = useState(false);
  const [prospectorCategory, setProspectorCategory] = useState<DiscoveryCategory>('all');
  const [showLiveSamGovModal, setShowLiveSamGovModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showSavedSearchModal, setShowSavedSearchModal] = useState(false);

  // Government Profile
  const [govProfile, setGovProfile] = useState<GovernmentProfile>(() => 
    loadGovernmentProfile(activeCompany?.id, activeCompany)
  );

  // Saved Search Monitors & Daily Alerts
  const [savedSearches, setSavedSearches] = useState<SamGovSavedSearch[]>(() =>
    loadSavedSearches(activeCompany?.id, activeCompany, govProfile)
  );

  const totalUnreadAlerts = useMemo(() => {
    return savedSearches.reduce((acc, s) => acc + (s.unseenCount || 0), 0);
  }, [savedSearches]);

  // Pipeline tracking notification
  const [pipelineNotice, setPipelineNotice] = useState<string | null>(null);

  // Re-synchronize when active company changes
  useEffect(() => {
    setOpportunities(loadStoredGovernmentOpportunities(activeCompany?.id));
    setPrimes(loadStoredPrimeContractors(activeCompany?.id));
    setAgencies(loadStoredGovernmentAgencies(activeCompany?.id));
    setGovProfile(loadGovernmentProfile(activeCompany?.id, activeCompany));
    setSavedSearches(loadSavedSearches(activeCompany?.id, activeCompany, govProfile));
  }, [activeCompany]);

  // Listen for saved searches updates
  useEffect(() => {
    const handleUpdate = () => {
      setSavedSearches(loadSavedSearches(activeCompany?.id, activeCompany, govProfile));
    };
    window.addEventListener('rm_gov_saved_searches_updated', handleUpdate);
    return () => window.removeEventListener('rm_gov_saved_searches_updated', handleUpdate);
  }, [activeCompany, govProfile]);

  // AI Discovered counts
  const aiOppsCount = useMemo(() => opportunities.filter(o => (o as any).isAiDiscovered).length, [opportunities]);
  const aiPrimesCount = useMemo(() => primes.filter(p => (p as any).isAiDiscovered).length, [primes]);
  const aiAgenciesCount = useMemo(() => agencies.filter(a => (a as any).isAiDiscovered).length, [agencies]);

  // Filtered Opportunities
  const filteredOpportunities = useMemo(() => {
    return opportunities.filter(opp => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        opp.title.toLowerCase().includes(q) ||
        opp.solicitationNumber.toLowerCase().includes(q) ||
        opp.agency.toLowerCase().includes(q) ||
        opp.description.toLowerCase().includes(q) ||
        opp.naicsCode.includes(q) ||
        opp.setAside.toLowerCase().includes(q);

      const matchesTier = tierFilter === 'all' || opp.tier === tierFilter;
      const matchesSetAside = setAsideFilter === 'all' || opp.setAside === setAsideFilter;
      const matchesClearance = clearanceFilter === 'all' || opp.clearanceRequired === clearanceFilter;

      return matchesSearch && matchesTier && matchesSetAside && matchesClearance;
    });
  }, [opportunities, searchQuery, tierFilter, setAsideFilter, clearanceFilter]);

  // Filtered Primes
  const filteredPrimes = useMemo(() => {
    if (!searchQuery.trim()) return primes;
    const q = searchQuery.toLowerCase().trim();
    return primes.filter(p => 
      p.name.toLowerCase().includes(q) ||
      p.focusAgencies.some(a => a.toLowerCase().includes(q)) ||
      p.preferredStartupTechnologies.some(t => t.toLowerCase().includes(q))
    );
  }, [primes, searchQuery]);

  // Filtered Agencies
  const filteredAgencies = useMemo(() => {
    if (!searchQuery.trim()) return agencies;
    const q = searchQuery.toLowerCase().trim();
    return agencies.filter(a => 
      a.name.toLowerCase().includes(q) ||
      a.acronym.toLowerCase().includes(q) ||
      a.primaryMission.toLowerCase().includes(q)
    );
  }, [agencies, searchQuery]);

  // Save profile update
  const handleSaveProfile = (updated: GovernmentProfile) => {
    setGovProfile(updated);
    saveGovernmentProfile(activeCompany?.id, updated);
  };

  // Import Handlers for AI Federal Prospector
  const handleImportOpportunities = (newOpps: GovernmentOpportunity[]) => {
    const existingIds = new Set(opportunities.map(o => o.id));
    const existingNums = new Set(opportunities.map(o => o.solicitationNumber.toLowerCase().trim()));
    const deduped = newOpps.filter(o => !existingIds.has(o.id) && !existingNums.has(o.solicitationNumber.toLowerCase().trim()));
    const updated = [...deduped, ...opportunities];
    setOpportunities(updated);
    saveStoredGovernmentOpportunities(activeCompany?.id, updated);
    setPipelineNotice(`Successfully imported ${deduped.length} new government solicitations & grants!`);
    setTimeout(() => setPipelineNotice(null), 4000);
  };

  const handleImportPrimes = (newPrimes: PrimeContractor[]) => {
    const existingNames = new Set(primes.map(p => p.name.toLowerCase().trim()));
    const deduped = newPrimes.filter(p => !existingNames.has(p.name.toLowerCase().trim()));
    const updated = [...deduped, ...primes];
    setPrimes(updated);
    saveStoredPrimeContractors(activeCompany?.id, updated);
    setPipelineNotice(`Successfully imported ${deduped.length} new Tier-1 prime contractors!`);
    setTimeout(() => setPipelineNotice(null), 4000);
  };

  const handleImportAgencies = (newAgencies: GovernmentAgency[]) => {
    const existingNames = new Set(agencies.map(a => a.name.toLowerCase().trim()));
    const deduped = newAgencies.filter(a => !existingNames.has(a.name.toLowerCase().trim()));
    const updated = [...deduped, ...agencies];
    setAgencies(updated);
    saveStoredGovernmentAgencies(activeCompany?.id, updated);
    setPipelineNotice(`Successfully imported ${deduped.length} new government agencies & innovation units!`);
    setTimeout(() => setPipelineNotice(null), 4000);
  };

  const handleResetCatalog = () => {
    if (window.confirm("Reset all solicitations, primes, and agencies back to the standard federal baseline?")) {
      resetStoredGovernmentCatalog(activeCompany?.id);
      setOpportunities(loadStoredGovernmentOpportunities(activeCompany?.id));
      setPrimes(loadStoredPrimeContractors(activeCompany?.id));
      setAgencies(loadStoredGovernmentAgencies(activeCompany?.id));
      setPipelineNotice("Reset catalog back to standard federal baseline.");
      setTimeout(() => setPipelineNotice(null), 3000);
    }
  };

  // Add opportunity to Capture Pipeline
  const handleAddToPipeline = (opp: GovernmentOpportunity) => {
    const existing = loadGovernmentPipeline(activeCompany?.id);
    const alreadyExists = existing.some(d => d.opportunityId === opp.id);
    if (!alreadyExists) {
      const newDeal = {
        id: `deal-${Date.now()}`,
        opportunityId: opp.id,
        solicitationTitle: opp.title,
        solicitationNumber: opp.solicitationNumber,
        agency: opp.agency,
        stage: 'rfi_sources_sought' as const,
        contractValueUsd: opp.estimatedValueUsd,
        winProbabilityPercent: 40,
        submissionDeadline: opp.responseDeadline,
        primePartner: opp.teamingOpportunity ? 'Teaming Evaluation' : 'Small Business Prime',
        lastUpdated: new Date().toISOString()
      };
      const updated = [newDeal, ...existing];
      saveGovernmentPipeline(activeCompany?.id, updated);
      setPipelineNotice(`Added "${opp.solicitationNumber}" to Government Capture Pipeline!`);
      setTimeout(() => setPipelineNotice(null), 4000);
    } else {
      setPipelineNotice(`"${opp.solicitationNumber}" is already in your Capture Pipeline.`);
      setTimeout(() => setPipelineNotice(null), 3000);
    }
  };

  // Add prime teaming target to Capture Pipeline
  const handleAddPrimeToPipeline = (primeName: string, vehicle: string) => {
    const existing = loadGovernmentPipeline(activeCompany?.id);
    const newDeal = {
      id: `teaming-${Date.now()}`,
      opportunityId: `prime-${primeName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      solicitationTitle: `Subcontract Teaming: ${primeName} (${vehicle})`,
      solicitationNumber: `GWAC-${vehicle.split(' ')[0]}`,
      agency: 'Tier-1 Prime Partner',
      stage: 'teaming_agreement' as const,
      contractValueUsd: 2500000,
      winProbabilityPercent: 55,
      submissionDeadline: 'Rolling Annual Forecast',
      primePartner: primeName,
      lastUpdated: new Date().toISOString()
    };
    saveGovernmentPipeline(activeCompany?.id, [newDeal, ...existing]);
    setPipelineNotice(`Added ${primeName} teaming partner track to Capture Pipeline!`);
    setTimeout(() => setPipelineNotice(null), 4000);
  };

  // Open tailored capability statement
  const handleOpenTailoredCapability = (opp?: GovernmentOpportunity) => {
    setSelectedOpportunity(opp || null);
    setShowCapabilityModal(true);
  };

  // Computed Capability Statement & Quad Chart
  const capabilityData: CapabilityStatementData = useMemo(() => {
    return generateCapabilityStatement(activeCompany, govProfile, selectedOpportunity || undefined);
  }, [activeCompany, govProfile, selectedOpportunity]);

  const quadData: QuadChartData = useMemo(() => {
    return generateDefenseQuadChart(activeCompany, govProfile, selectedOpportunity || undefined);
  }, [activeCompany, govProfile, selectedOpportunity]);

  const totalOppValue = useMemo(() => {
    return opportunities.reduce((sum, opp) => sum + (opp.estimatedValueUsd || 0), 0);
  }, [opportunities]);

  const totalSbirValue = useMemo(() => {
    return opportunities.filter(o => o.tier === 'sbir_sttr').reduce((sum, opp) => sum + (opp.estimatedValueUsd || 0), 0);
  }, [opportunities]);

  const companyName = activeCompany?.name || 'RainMaker Workspace';

  return (
    <div className="max-w-6xl mx-auto pb-16 animate-in fade-in duration-300">
      {/* Top Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 mb-5 border-b border-slate-200">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
            B2G Mode · Federal &amp; Defense Capture
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
            Government Contracting &amp; Grants
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Federal, defense, and state procurement discovery, prime teaming, and proposal workflows for <span className="font-semibold text-slate-700">{companyName}</span>.
          </p>
        </div>

        {/* Action Controls — Secondary + Actions Dropdown + 1 Primary CTA */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setShowLiveSamGovModal(true)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            title="Search live active federal contract notices and BAA opportunities directly from SAM.gov"
          >
            <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Live SAM.gov Feed</span>
          </button>

          <div className="relative" ref={headerActionsMenuRef}>
            <button
              type="button"
              onClick={() => setShowHeaderActionsMenu((prev) => !prev)}
              aria-expanded={showHeaderActionsMenu}
              aria-haspopup="menu"
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <span>Actions</span>
              {totalUnreadAlerts > 0 && (
                <span className="text-[11px] font-semibold text-amber-700 tabular-nums">({totalUnreadAlerts})</span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showHeaderActionsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showHeaderActionsMenu && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderActionsMenu(false);
                    handleOpenTailoredCapability();
                  }}
                  className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Capability Statement Studio</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderActionsMenu(false);
                    setShowCalendarModal(true);
                  }}
                  className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Capture Calendar</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderActionsMenu(false);
                    setShowSavedSearchModal(true);
                  }}
                  className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <BellRing className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Saved Searches</span>
                  </span>
                  {totalUnreadAlerts > 0 && (
                    <span className="text-[11px] font-semibold text-amber-700 tabular-nums">
                      {totalUnreadAlerts} new
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderActionsMenu(false);
                    setShowProfileModal(true);
                  }}
                  className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Gov Profile &amp; Certs</span>
                </button>

                {(aiOppsCount + aiPrimesCount + aiAgenciesCount) > 0 && (
                  <>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowHeaderActionsMenu(false);
                        handleResetCatalog();
                      }}
                      className="w-full px-3.5 py-2 text-left font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Reset Baseline Catalog</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            id="launch-ai-gov-prospector-btn"
            onClick={() => {
              setProspectorCategory(activeTab === 'opportunities' ? 'opportunities' : activeTab === 'primes' ? 'primes' : 'agencies');
              setIsProspectorOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            title="Prospect live SAM.gov solicitations, SBIR grants, prime contractors, and federal agencies"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>AI Federal Prospector</span>
          </button>
        </div>
      </header>

      {/* Contractor Registration Summary Bar */}
      <div className="mb-6 px-4 py-2.5 bg-slate-50 text-slate-600 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-slate-800">Contractor IDs</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          {govProfile.cageCode ? (
            <span className="font-mono text-slate-800">CAGE {govProfile.cageCode}</span>
          ) : (
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="text-amber-700 hover:text-amber-800 font-medium underline cursor-pointer"
              title="Click to register your official SAM.gov CAGE code"
            >
              Add CAGE code
            </button>
          )}
          <span className="text-slate-300" aria-hidden="true">·</span>
          {govProfile.ueiNumber ? (
            <span className="font-mono text-slate-800">UEI {govProfile.ueiNumber}</span>
          ) : (
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
              title="Click to configure your 12-character SAM.gov Unique Entity Identifier (UEI)"
            >
              Add UEI
            </button>
          )}
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-medium text-emerald-700">
            {govProfile.socioeconomicStatus[0] || 'Total Small Business'}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-slate-500 tabular-nums">
            NAICS {govProfile.primaryNaics.join(', ')}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowProfileModal(true)}
          className="text-xs text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer shrink-0"
        >
          <Settings className="w-3.5 h-3.5 text-slate-400" />
          <span>Edit Codes &amp; Set-Asides</span>
        </button>
      </div>

      {pipelineNotice && (
        <div className="mb-5 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{pipelineNotice}</span>
        </div>
      )}

      {/* 4-Column Procurement KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-semibold uppercase tracking-wider">Active Federal Solicitations</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            ${(totalOppValue / 1000000).toFixed(1)}M
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Across {opportunities.length} opportunities {aiOppsCount > 0 ? `(${aiOppsCount} AI scouted)` : 'in catalog'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-semibold uppercase tracking-wider">Top Primes Seeking Startups</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            {primes.length} Primes
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Defense & civilian primes {aiPrimesCount > 0 ? `(${aiPrimesCount} AI)` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-semibold uppercase tracking-wider">Non-Dilutive SBIR Open</span>
            <Award className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
            ${(totalSbirValue / 1000000).toFixed(2)}M
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Fast-Track Phase I & II grants
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-semibold uppercase tracking-wider">Compliance Readiness</span>
            <ShieldCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1.5">
            FedRAMP Ready
          </div>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            CMMC Level 1 · NIST 800-171
          </p>
        </div>
      </div>

      {/* Segmented Tab Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 mb-6 gap-3">
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('opportunities')}
            className={`py-3 px-3 sm:px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'opportunities'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Active Solicitations & Grants ({filteredOpportunities.length})</span>
            {aiOppsCount > 0 && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                +{aiOppsCount} AI
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('primes')}
            className={`py-3 px-3 sm:px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'primes'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Prime Contractor Teaming ({filteredPrimes.length})</span>
            {aiPrimesCount > 0 && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                +{aiPrimesCount} AI
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('agencies')}
            className={`py-3 px-3 sm:px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'agencies'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Agencies & Innovation Units ({filteredAgencies.length})</span>
            {aiAgenciesCount > 0 && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                +{aiAgenciesCount} AI
              </span>
            )}
          </button>
        </div>

        {/* Tab Quick Supplement Button */}
        <div className="pb-2 sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setProspectorCategory(activeTab === 'opportunities' ? 'opportunities' : activeTab === 'primes' ? 'primes' : 'agencies');
              setIsProspectorOpen(true);
            }}
            className="text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>
              {activeTab === 'opportunities' 
                ? 'Supplement Solicitations with AI' 
                : activeTab === 'primes' 
                ? 'Scout Prime Teaming with AI' 
                : 'Discover Agencies with AI'}
            </span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 mb-6 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by keywords, NAICS, agency, solicitation number, or prime name..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
            />
          </div>

          {activeTab === 'opportunities' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={tierFilter}
                onChange={e => setTierFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-none"
              >
                <option value="all">All Procurement Tiers</option>
                <option value="sbir_sttr">SBIR / STTR Grants</option>
                <option value="federal_defense">Federal Defense (DoD)</option>
                <option value="federal_civilian">Federal Civilian</option>
                <option value="state_local">State & Local (SLED)</option>
              </select>

              <select
                value={setAsideFilter}
                onChange={e => setSetAsideFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-none"
              >
                <option value="all">All Set-Asides</option>
                <option value="Total Small Business">Total Small Business</option>
                <option value="Service-Disabled Veteran-Owned (SDVOSB)">SDVOSB</option>
                <option value="8(a) Small Disadvantaged">8(a) Disadvantaged</option>
                <option value="Unrestricted / Full & Open">Full & Open</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Tab 1: Solicitations & Grants List */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          {filteredOpportunities.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-800 text-sm">No solicitations match your search filter</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Expand your federal pipeline with live solicitations & grants discovered and matched to {companyName} using Gemini 3.8 Flash and live Google Search grounding.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProspectorCategory('opportunities');
                  setIsProspectorOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Supplement Solicitations with AI Prospector</span>
              </button>
            </div>
          ) : (
            filteredOpportunities.map(opp => (
              <div 
                key={opp.id}
                className="bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-5 shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-5 group"
              >
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                      {opp.solicitationNumber}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      {opp.contractVehicle.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs text-slate-600 font-medium">{opp.agency}</span>
                    {opp.sbirPhase && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                        {opp.sbirPhase}
                      </span>
                    )}
                    {(opp as any).isAiDiscovered && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-900 border border-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-600" />
                        <span>AI Discovered</span>
                      </span>
                    )}
                  </div>

                  <h3 
                    onClick={() => setSelectedOpportunity(opp)}
                    className="text-base font-bold text-slate-900 group-hover:text-amber-700 transition-colors cursor-pointer"
                  >
                    {opp.title}
                  </h3>

                  <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                    {opp.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Set-Aside: {opp.setAside}</span>
                    <span aria-hidden="true">·</span>
                    <span>NAICS: <strong className="font-mono text-slate-800">{opp.naicsCode}</strong></span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-semibold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {opp.daysRemaining} days left ({opp.responseDeadline})
                    </span>
                  </div>
                </div>

                {/* Right Value & CTA */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-3 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-5 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                      ${(opp.estimatedValueUsd / 1000000).toFixed(2)}M
                    </div>
                    <div className="text-[10px] text-slate-400">Est. Program Value</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddToPipeline(opp)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Track
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedOpportunity(opp)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Review Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Prime Contractor Teaming Directory */}
      {activeTab === 'primes' && (
        <div className="space-y-4">
          {filteredPrimes.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-800 text-sm">No prime contractors match your search filter</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Discover defense and civilian Tier-1 primes seeking small business subcontractors aligned with {companyName}'s capabilities.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProspectorCategory('primes');
                  setIsProspectorOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Scout Prime Contractors with AI</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPrimes.map(prime => (
                <div 
                  key={prime.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs hover:border-blue-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                          #{prime.tierRank}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">{prime.name}</h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(prime as any).isAiDiscovered && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-900 border border-amber-300 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-600" />
                            <span>AI Scouted</span>
                          </span>
                        )}
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {prime.smallBusinessGoals.overallPercentage}% Small Biz Goal
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {prime.overview}
                    </p>

                    <div className="mt-3.5 pt-3 border-t border-slate-100 text-xs space-y-2">
                      <div>
                        <span className="text-slate-400 font-medium">Focus Agencies: </span>
                        <span className="text-slate-700 font-medium">{prime.focusAgencies.join(', ')}</span>
                      </div>

                      <div>
                        <span className="text-slate-400 font-medium">SBLO Contact: </span>
                        <strong className="text-slate-800">{prime.sbloContact.name}</strong>
                        <span className="text-slate-500 font-mono text-[11px] block">{prime.sbloContact.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-mono">
                      Rev: {prime.annualFederalRevenue}
                    </span>

                    <button
                      type="button"
                      onClick={() => setSelectedPrime(prime)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Teaming Pitch & SBLO</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Government Agencies & Innovation Units */}
      {activeTab === 'agencies' && (
        <div className="space-y-4">
          {filteredAgencies.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-800 text-sm">No agency innovation units match your search filter</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Discover forward-leaning defense and civilian innovation units (DIU, AFWERX, ARPA-H, etc.) looking for high-tech commercial solutions.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProspectorCategory('agencies');
                  setIsProspectorOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Discover Agency Units with AI</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAgencies.map(agency => (
                <div 
                  key={agency.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider font-mono">
                            {agency.parentDepartment}
                          </span>
                          {(agency as any).isAiDiscovered && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-900 border border-amber-300 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-amber-600" />
                              <span>AI Discovered</span>
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base mt-0.5">
                          {agency.name} ({agency.acronym})
                        </h3>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                        {agency.annualProcurementBudget}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      {agency.primaryMission}
                    </p>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                      <div>
                        <span className="text-slate-500 font-medium">Innovation Vehicles: </span>
                        <span className="text-slate-800 font-medium">{agency.keyInnovationPrograms.join(', ')}</span>
                      </div>

                      <div>
                        <span className="text-slate-500 font-medium">Active Focus Areas: </span>
                        <span className="text-amber-800 font-medium">{agency.activeInitiatives.join(' · ')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">{agency.headquarters}</span>
                    <a
                      href={agency.smallBusinessOfficeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 transition-colors"
                    >
                      <span>Small Business Office</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Interactive Modals */}
      <AIGovProspectorModal
        isOpen={isProspectorOpen}
        onClose={() => setIsProspectorOpen(false)}
        companyName={companyName}
        govProfile={govProfile}
        initialCategory={prospectorCategory}
        onImportOpportunities={handleImportOpportunities}
        onImportPrimes={handleImportPrimes}
        onImportAgencies={handleImportAgencies}
        existingOpportunityNumbers={opportunities.map(o => o.solicitationNumber)}
        existingPrimeNames={primes.map(p => p.name)}
        existingAgencyNames={agencies.map(a => a.name)}
      />

      <OpportunityDetailModal
        isOpen={Boolean(selectedOpportunity) && !showCapabilityModal}
        onClose={() => setSelectedOpportunity(null)}
        opportunity={selectedOpportunity}
        onGenerateCapabilityStatement={(opp) => {
          setSelectedOpportunity(opp);
          setShowCapabilityModal(true);
        }}
        onAddToPipeline={handleAddToPipeline}
      />

      <PrimeTeamingModal
        isOpen={Boolean(selectedPrime)}
        onClose={() => setSelectedPrime(null)}
        prime={selectedPrime}
        company={activeCompany}
        onAddToPipeline={handleAddPrimeToPipeline}
      />

      <GovernmentProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        profile={govProfile}
        onSave={handleSaveProfile}
        companyName={companyName}
      />

      <CapabilityStatementModal
        isOpen={showCapabilityModal}
        onClose={() => setShowCapabilityModal(false)}
        capabilityData={capabilityData}
        quadData={quadData}
        companyId={activeCompany?.id}
      />

      <LiveSamGovFeedModal
        isOpen={showLiveSamGovModal}
        onClose={() => setShowLiveSamGovModal(false)}
        onImportOpportunities={(newOpps) => {
          handleImportOpportunities(newOpps);
        }}
        existingOpportunityNumbers={opportunities.map(o => o.solicitationNumber)}
      />

      <FederalCaptureCalendarModal
        isOpen={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        opportunities={opportunities}
      />

      <SavedSearchAlertsModal
        isOpen={showSavedSearchModal}
        onClose={() => setShowSavedSearchModal(false)}
        companyId={activeCompany?.id}
        company={activeCompany}
        govProfile={govProfile}
        onSelectOpportunity={opp => setSelectedOpportunity(opp)}
        onPipelineUpdated={() => {
          setOpportunities(loadStoredGovernmentOpportunities(activeCompany?.id));
        }}
      />
    </div>
  );
}
