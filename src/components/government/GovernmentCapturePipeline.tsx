import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Award, Shield, DollarSign, Calendar, Clock, Plus, Search, 
  Filter, Sparkles, ChevronRight, ChevronDown, CheckCircle2, AlertTriangle, 
  Layers, Building2, Users, FileText, ArrowRight, ExternalLink,
  Table as TableIcon, LayoutGrid, BarChart3, Trash2, Edit3, X,
  Briefcase, Check, ShieldCheck
} from 'lucide-react';
import { useCompany } from '../../lib/companyContext';
import { useAuth } from '../../lib/auth';
import { 
  GovernmentPipelineDeal, 
  GovernmentOpportunity,
  PrimeContractor,
  GovernmentProfile,
  GovernmentAgency 
} from '../../types/government';
import { 
  loadGovernmentPipeline, 
  saveGovernmentPipeline,
  SAMPLE_GOVERNMENT_OPPORTUNITIES,
  PRIME_CONTRACTORS,
  loadGovernmentProfile,
  loadStoredGovernmentOpportunities,
  saveStoredGovernmentOpportunities,
  loadStoredPrimeContractors,
  saveStoredPrimeContractors,
  loadStoredGovernmentAgencies,
  saveStoredGovernmentAgencies
} from '../../lib/governmentData';
import CapabilityStatementModal from './CapabilityStatementModal';
import OpportunityDetailModal from './OpportunityDetailModal';
import PrimeTeamingModal from './PrimeTeamingModal';
import AIGovProspectorModal, { DiscoveryCategory } from './AIGovProspectorModal';
import FederalCaptureCalendarModal from './FederalCaptureCalendarModal';

const CAPTURE_STAGES: {
  id: GovernmentPipelineDeal['stage'];
  label: string;
  defaultProb: number;
  headerColor: string;
  badgeColor: string;
  description: string;
}[] = [
  { 
    id: 'rfi_sources_sought', 
    label: 'RFI & Sources Sought', 
    defaultProb: 25, 
    headerColor: 'border-t-sky-500', 
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
    description: 'Market research response & capabilities pitch'
  },
  { 
    id: 'teaming_agreement', 
    label: 'Teaming & SBLO Partner', 
    defaultProb: 45, 
    headerColor: 'border-t-purple-500', 
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
    description: 'Subcontracting agreement / Prime partner alignment'
  },
  { 
    id: 'rfp_drafting', 
    label: 'RFP Drafting & Strategy', 
    defaultProb: 65, 
    headerColor: 'border-t-amber-500', 
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    description: 'Technical volume, quad chart & pricing matrix'
  },
  { 
    id: 'proposal_submitted', 
    label: 'Proposal Under Review', 
    defaultProb: 80, 
    headerColor: 'border-t-indigo-500', 
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
    description: 'Official submission to Contracting Officer / FAR evaluation'
  },
  { 
    id: 'awarded', 
    label: 'Awarded & Obligated', 
    defaultProb: 100, 
    headerColor: 'border-t-emerald-500', 
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    description: 'Contract win / Phase I/II or Task Order active'
  }
];

export default function GovernmentCapturePipeline() {
  const { activeCompany: company } = useCompany();
  const { user } = useAuth();

  // Tab View: Board vs Table vs Analytics
  const [viewTab, setViewTab] = useState<'board' | 'table' | 'analytics'>('board');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Deals State
  const [deals, setDeals] = useState<GovernmentPipelineDeal[]>(() => 
    loadGovernmentPipeline(company?.id)
  );

  // Sync deals when company changes
  useEffect(() => {
    setDeals(loadGovernmentPipeline(company?.id));
  }, [company?.id]);

  // Persist helper
  const updateDeals = (updated: GovernmentPipelineDeal[]) => {
    setDeals(updated);
    saveGovernmentPipeline(company?.id, updated);
  };

  // Modals State
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCapabilityModal, setShowCapabilityModal] = useState(false);
  const [showProspectorModal, setShowProspectorModal] = useState(false);
  const [prospectorCategory, setProspectorCategory] = useState<DiscoveryCategory>('all');
  const [selectedOpportunity, setSelectedOpportunity] = useState<GovernmentOpportunity | null>(null);
  const [selectedPrime, setSelectedPrime] = useState<PrimeContractor | null>(null);
  const [editingDeal, setEditingDeal] = useState<GovernmentPipelineDeal | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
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

  // Government Profile
  const [govProfile, setGovProfile] = useState<GovernmentProfile>(() => 
    loadGovernmentProfile(company?.id)
  );

  useEffect(() => {
    setGovProfile(loadGovernmentProfile(company?.id));
  }, [company?.id]);

  // Import Handlers for AI Capture Scout (Option C)
  const handleImportOpportunities = (newOpps: GovernmentOpportunity[]) => {
    // 1. Update stored opportunities
    const currentOpps = loadStoredGovernmentOpportunities(company?.id);
    const existingOppIds = new Set(currentOpps.map(o => o.id));
    const dedupedOpps = newOpps.filter(o => !existingOppIds.has(o.id));
    const updatedOpps = [...dedupedOpps, ...currentOpps];
    saveStoredGovernmentOpportunities(company?.id, updatedOpps);

    // 2. Add directly as active pursuits in the Capture Pipeline
    const existingDealOppIds = new Set(deals.map(d => d.opportunityId));
    const existingDealNums = new Set(deals.map(d => d.solicitationNumber.toLowerCase().trim()));
    const newDeals: GovernmentPipelineDeal[] = newOpps
      .filter(o => !existingDealOppIds.has(o.id) && !existingDealNums.has(o.solicitationNumber.toLowerCase().trim()))
      .map((opp, idx) => ({
        id: `deal-${Date.now()}-${idx}`,
        opportunityId: opp.id,
        solicitationTitle: opp.title,
        solicitationNumber: opp.solicitationNumber,
        agency: opp.agency,
        stage: 'rfi_sources_sought',
        contractValueUsd: opp.estimatedValueUsd || 500000,
        winProbabilityPercent: opp.matchScore ? Math.min(85, Math.max(30, opp.matchScore - 20)) : 35,
        submissionDeadline: opp.responseDeadline || new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0],
        primePartner: opp.teamingOpportunity ? 'Teaming Evaluation' : 'Small Business Prime',
        notes: `AI Sourced · NAICS ${opp.naicsCode} · Set-Aside: ${opp.setAside}`,
        lastUpdated: new Date().toISOString()
      }));

    if (newDeals.length > 0) {
      const updatedDeals = [...newDeals, ...deals];
      updateDeals(updatedDeals);
      setToastNotice(`AI Capture Scout: Added ${newDeals.length} live solicitations directly to your Capture Pipeline!`);
    } else {
      setToastNotice(`Updated ${newOpps.length} solicitations in your federal catalog.`);
    }
    setTimeout(() => setToastNotice(null), 5000);
  };

  const handleImportPrimes = (newPrimes: PrimeContractor[]) => {
    // 1. Update stored primes
    const currentPrimes = loadStoredPrimeContractors(company?.id);
    const existingNames = new Set(currentPrimes.map(p => p.name.toLowerCase().trim()));
    const dedupedPrimes = newPrimes.filter(p => !existingNames.has(p.name.toLowerCase().trim()));
    saveStoredPrimeContractors(company?.id, [...dedupedPrimes, ...currentPrimes]);

    // 2. Add directly as pursuits in the Teaming Agreement stage
    const existingPrimeDeals = new Set(deals.map(d => d.primePartner?.toLowerCase().trim()));
    const newDeals: GovernmentPipelineDeal[] = newPrimes
      .filter(p => !existingPrimeDeals.has(p.name.toLowerCase().trim()))
      .map((prime, idx) => ({
        id: `teaming-${Date.now()}-${idx}`,
        opportunityId: prime.id,
        solicitationTitle: `Subcontract Teaming: ${prime.name}`,
        solicitationNumber: `GWAC-${prime.activeSubcontractingVehicles?.[0]?.split(' ')?.[0] || 'OASIS+'}`,
        agency: prime.focusAgencies?.[0] || 'Tier-1 Prime Partner',
        stage: 'teaming_agreement',
        contractValueUsd: 2500000,
        winProbabilityPercent: 45,
        submissionDeadline: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
        primePartner: prime.name,
        notes: `SBLO Contact: ${prime.sbloContact.name} (${prime.sbloContact.email}) · Small Biz Goal: ${prime.smallBusinessGoals.overallPercentage}%`,
        lastUpdated: new Date().toISOString()
      }));

    if (newDeals.length > 0) {
      const updatedDeals = [...newDeals, ...deals];
      updateDeals(updatedDeals);
      setToastNotice(`AI Capture Scout: Added ${newDeals.length} prime teaming targets to Teaming Agreement stage!`);
    } else {
      setToastNotice(`Updated ${newPrimes.length} primes in your federal catalog.`);
    }
    setTimeout(() => setToastNotice(null), 5000);
  };

  const handleImportAgencies = (newAgencies: GovernmentAgency[]) => {
    const currentAgencies = loadStoredGovernmentAgencies(company?.id);
    const existingNames = new Set(currentAgencies.map(a => a.name.toLowerCase().trim()));
    const dedupedAgencies = newAgencies.filter(a => !existingNames.has(a.name.toLowerCase().trim()));
    saveStoredGovernmentAgencies(company?.id, [...dedupedAgencies, ...currentAgencies]);
    setToastNotice(`Imported ${dedupedAgencies.length} agency innovation units to your federal directory!`);
    setTimeout(() => setToastNotice(null), 4000);
  };

  // Filtered deals
  const filteredDeals = useMemo(() => {
    if (!searchQuery.trim()) return deals;
    const q = searchQuery.toLowerCase().trim();
    return deals.filter(d => 
      d.solicitationTitle.toLowerCase().includes(q) ||
      d.solicitationNumber.toLowerCase().includes(q) ||
      d.agency.toLowerCase().includes(q) ||
      (d.primePartner && d.primePartner.toLowerCase().includes(q))
    );
  }, [deals, searchQuery]);

  // Pipeline Metrics
  const metrics = useMemo(() => {
    let totalTCV = 0;
    let weightedTCV = 0;
    let awardedTCV = 0;
    let activeDealsCount = 0;

    deals.forEach(d => {
      if (d.stage === 'closed_lost') return;
      const val = d.contractValueUsd || 0;
      if (d.stage === 'awarded') {
        awardedTCV += val;
      } else {
        totalTCV += val;
        const prob = (d.winProbabilityPercent || 50) / 100;
        weightedTCV += val * prob;
        activeDealsCount++;
      }
    });

    const avgProb = activeDealsCount > 0 
      ? Math.round(deals.filter(d => d.stage !== 'awarded' && d.stage !== 'closed_lost').reduce((acc, d) => acc + (d.winProbabilityPercent || 50), 0) / activeDealsCount)
      : 0;

    return { totalTCV, weightedTCV, awardedTCV, activeDealsCount, avgProb };
  }, [deals]);

  // Move deal to next or specific stage
  const handleMoveStage = (dealId: string, newStage: GovernmentPipelineDeal['stage']) => {
    const stageConfig = CAPTURE_STAGES.find(s => s.id === newStage);
    const updated = deals.map(d => {
      if (d.id === dealId) {
        return {
          ...d,
          stage: newStage,
          winProbabilityPercent: stageConfig ? stageConfig.defaultProb : d.winProbabilityPercent,
          lastUpdated: new Date().toISOString()
        };
      }
      return d;
    });
    updateDeals(updated);
  };

  // Delete deal
  const handleDeleteDeal = (dealId: string) => {
    if (confirm('Are you sure you want to remove this pursuit from your Capture Pipeline?')) {
      const updated = deals.filter(d => d.id !== dealId);
      updateDeals(updated);
    }
  };

  // Quick format currency
  const formatUSD = (val: number) => {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(2)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
    return `$${val.toLocaleString()}`;
  };

  // Calculate days remaining
  const getDaysLeft = (deadlineStr: string) => {
    try {
      const target = new Date(deadlineStr).getTime();
      const now = new Date().getTime();
      return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    } catch {
      return null;
    }
  };

  // Add new deal submit handler
  const handleAddNewDeal = (newDeal: Partial<GovernmentPipelineDeal>) => {
    const stageConfig = CAPTURE_STAGES.find(s => s.id === (newDeal.stage || 'rfi_sources_sought'));
    const deal: GovernmentPipelineDeal = {
      id: `deal-${Date.now()}`,
      opportunityId: newDeal.opportunityId || `custom-${Date.now()}`,
      solicitationTitle: newDeal.solicitationTitle || 'New Federal Procurement Pursuit',
      solicitationNumber: newDeal.solicitationNumber || 'RFP-PENDING',
      agency: newDeal.agency || 'Federal Agency',
      stage: newDeal.stage || 'rfi_sources_sought',
      contractValueUsd: Number(newDeal.contractValueUsd) || 500000,
      winProbabilityPercent: Number(newDeal.winProbabilityPercent) || (stageConfig?.defaultProb || 40),
      submissionDeadline: newDeal.submissionDeadline || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      primePartner: newDeal.primePartner || 'Small Business Prime',
      notes: newDeal.notes || '',
      lastUpdated: new Date().toISOString()
    };
    updateDeals([deal, ...deals]);
    setShowAddModal(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950 text-slate-100 overflow-y-auto">
      {/* Top Banner / Breadcrumb */}
      <div className="p-6 pb-4 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              <span>FAR &amp; Defense Capture</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 normal-case font-medium tracking-normal">
                {company?.name ? `${company.name} GovTech Pipeline` : 'Federal Pipeline'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Government Capture Pipeline
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Track solicitations, Sources Sought notices, prime teaming agreements, and proposal submittals across SAM.gov, SBIR/STTR, and state procurement offices.
            </p>
          </div>

          {/* Action Controls — Secondary + Actions Dropdown + 1 Primary CTA */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Add Pursuit</span>
            </button>

            <div className="relative" ref={headerActionsMenuRef}>
              <button
                type="button"
                onClick={() => setShowHeaderActionsMenu((prev) => !prev)}
                aria-expanded={showHeaderActionsMenu}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Actions</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showHeaderActionsMenu ? 'rotate-180' : ''}`} />
              </button>

              {showHeaderActionsMenu && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-60 bg-white text-slate-800 border border-slate-200 rounded-xl shadow-lg py-1.5 z-40 text-xs"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      setShowCapabilityModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Capability &amp; Quad Studio</span>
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
                </div>
              )}
            </div>

            <button
              type="button"
              id="pipeline-ai-scout-btn"
              onClick={() => {
                setProspectorCategory('all');
                setShowProspectorModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap cursor-pointer shadow-xs"
              title="Prospect live solicitations and prime partners directly into your capture pipeline"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-950 shrink-0" />
              <span>AI Capture Scout</span>
            </button>
          </div>
        </div>

        {/* AI Capture Scout Toast Banner */}
        {toastNotice && (
          <div className="mt-4 px-4 py-3 bg-emerald-950/90 border border-emerald-700 text-emerald-200 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastNotice}</span>
            </div>
            <button 
              type="button" 
              onClick={() => setToastNotice(null)} 
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* High-Level Financial & Pipeline Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 mt-6">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-amber-400" />
              <span>Pipeline TCV</span>
            </div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              {formatUSD(metrics.totalTCV)}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {metrics.activeDealsCount} active solicitations
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Weighted Value</span>
            </div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
              {formatUSD(metrics.weightedTCV)}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Probability-discounted
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>Contracts Awarded</span>
            </div>
            <div className="text-xl font-bold font-mono text-blue-400 mt-1">
              {formatUSD(metrics.awardedTCV)}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Obligated funding to date
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Avg Win Probability</span>
            </div>
            <div className="text-xl font-bold font-mono text-white mt-1">
              {metrics.avgProb}%
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Across active pursuits
            </div>
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-1 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-center">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Prime Teaming Status
            </div>
            <div className="text-xs font-semibold text-amber-300 mt-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Top Primes Mapped</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Lockheed, Booz Allen, Leidos
            </div>
          </div>
        </div>

        {/* View Switcher & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-5">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 w-full sm:w-auto">
            <button
              onClick={() => setViewTab('board')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewTab === 'board'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Capture Board</span>
            </button>
            <button
              onClick={() => setViewTab('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewTab === 'table'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Solicitation Table</span>
            </button>
            <button
              onClick={() => setViewTab('analytics')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewTab === 'analytics'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Agency Analytics</span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search RFP, agency, or prime partner..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-6 flex-1">
        {viewTab === 'board' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-start min-w-full">
            {CAPTURE_STAGES.map(stage => {
              const stageDeals = filteredDeals.filter(d => d.stage === stage.id);
              const stageValue = stageDeals.reduce((sum, d) => sum + (d.contractValueUsd || 0), 0);

              return (
                <div 
                  key={stage.id} 
                  className={`bg-slate-900/70 border border-slate-800 rounded-2xl flex flex-col max-h-[calc(100vh-280px)] border-t-4 ${stage.headerColor}`}
                >
                  {/* Column Header */}
                  <div className="p-3.5 border-b border-slate-800/80 bg-slate-900/90 rounded-t-xl">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-white tracking-tight">
                        {stage.label}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-400">
                      <span>{formatUSD(stageValue)}</span>
                      <span className="font-mono text-amber-400 text-[10px]">{stage.defaultProb}% base</span>
                    </div>
                  </div>

                  {/* Deals List */}
                  <div className="p-2 space-y-2.5 overflow-y-auto flex-1">
                    {stageDeals.map(deal => {
                      const daysLeft = getDaysLeft(deal.submissionDeadline);
                      const isImminent = daysLeft !== null && daysLeft <= 14 && daysLeft >= 0;

                      return (
                        <div
                          key={deal.id}
                          className="p-3 bg-slate-950/80 hover:bg-slate-950 border border-slate-800/90 hover:border-amber-500/50 rounded-xl transition-all shadow-xs group cursor-pointer"
                          onClick={() => setEditingDeal(deal)}
                        >
                          {/* Agency & Solicitation # */}
                          <div className="flex items-center justify-between gap-1.5 text-[10px]">
                            <span className="font-mono font-bold text-amber-400/90 truncate max-w-[130px]">
                              {deal.solicitationNumber}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-800 text-slate-300 font-medium truncate max-w-[100px]">
                              {deal.agency.replace('Department of the ', '').replace('Department of ', '')}
                            </span>
                          </div>

                          {/* Title */}
                          <h4 className="text-xs font-semibold text-slate-100 mt-1.5 leading-snug line-clamp-2 group-hover:text-amber-200 transition-colors">
                            {deal.solicitationTitle}
                          </h4>

                          {/* Contract Value & Win Probability */}
                          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/60 text-xs">
                            <span className="font-bold font-mono text-white">
                              {formatUSD(deal.contractValueUsd)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                              {deal.winProbabilityPercent}% win prob
                            </span>
                          </div>

                          {/* Teaming Partner / Small Business Badge */}
                          {deal.primePartner && (
                            <div className="mt-2 text-[10px] text-slate-400 flex items-center gap-1 truncate">
                              <Users className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="truncate">{deal.primePartner}</span>
                            </div>
                          )}

                          {/* Deadline warning */}
                          {deal.submissionDeadline && (
                            <div className={`mt-2 flex items-center justify-between text-[10px] ${
                              isImminent ? 'text-amber-400 font-semibold' : 'text-slate-400'
                            }`}>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Due: {deal.submissionDeadline}</span>
                              </span>
                              {daysLeft !== null && (
                                <span className={`px-1 rounded text-[9px] font-mono ${
                                  daysLeft < 0 ? 'bg-rose-500/20 text-rose-300' : isImminent ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400'
                                }`}>
                                  {daysLeft < 0 ? 'Expired' : `${daysLeft}d left`}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Stage Transition Quick Actions on Hover */}
                          <div 
                            className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1 text-[10px]"
                            onClick={e => e.stopPropagation()}
                          >
                            <button
                              onClick={() => {
                                const currIdx = CAPTURE_STAGES.findIndex(s => s.id === deal.stage);
                                if (currIdx < CAPTURE_STAGES.length - 1) {
                                  handleMoveStage(deal.id, CAPTURE_STAGES[currIdx + 1].id);
                                }
                              }}
                              disabled={deal.stage === 'awarded'}
                              className="text-amber-400 hover:text-amber-300 flex items-center gap-0.5 font-medium disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <span>Advance</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>

                            <button
                              onClick={() => handleDeleteDeal(deal.id)}
                              className="text-slate-400 hover:text-rose-400 p-1 transition-colors"
                              title="Delete pursuit"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {stageDeals.length === 0 && (
                      <div className="p-4 text-center text-xs text-slate-400 italic border border-dashed border-slate-800 rounded-xl my-2 space-y-2">
                        <div>No pursuits in {stage.label}</div>
                        {(stage.id === 'rfi_sources_sought' || stage.id === 'teaming_agreement') && (
                          <button
                            type="button"
                            onClick={() => {
                              setProspectorCategory(stage.id === 'teaming_agreement' ? 'primes' : 'opportunities');
                              setShowProspectorModal(true);
                            }}
                            className="text-[10px] text-amber-400 hover:text-amber-300 font-bold not-italic inline-flex items-center justify-center gap-1 mx-auto cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 rounded-lg border border-amber-500/20 transition-colors shadow-xs"
                          >
                            <Sparkles className="w-3 h-3 text-amber-400" />
                            <span>{stage.id === 'teaming_agreement' ? 'Scout Prime Partners' : 'Scout Solicitations'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {viewTab === 'table' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/80 text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Solicitation #</th>
                    <th className="py-3 px-4">Opportunity Title</th>
                    <th className="py-3 px-4">Agency</th>
                    <th className="py-3 px-4">Capture Stage</th>
                    <th className="py-3 px-4">Contract TCV</th>
                    <th className="py-3 px-4">Win Prob</th>
                    <th className="py-3 px-4">Teaming / Prime</th>
                    <th className="py-3 px-4">Deadline</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredDeals.map(deal => {
                    const stage = CAPTURE_STAGES.find(s => s.id === deal.stage);
                    return (
                      <tr key={deal.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-amber-400">
                          {deal.solicitationNumber}
                        </td>
                        <td className="py-3 px-4 font-medium text-white max-w-xs truncate">
                          {deal.solicitationTitle}
                        </td>
                        <td className="py-3 px-4 text-slate-300">
                          {deal.agency}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${stage?.badgeColor || 'bg-slate-800 text-slate-300'}`}>
                            {stage?.label || deal.stage}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-white">
                          {formatUSD(deal.contractValueUsd)}
                        </td>
                        <td className="py-3 px-4 font-mono text-amber-300">
                          {deal.winProbabilityPercent}%
                        </td>
                        <td className="py-3 px-4 text-slate-400 truncate max-w-[150px]">
                          {deal.primePartner || 'Small Business Prime'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400">
                          {deal.submissionDeadline}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            onClick={() => setEditingDeal(deal)}
                            className="text-amber-400 hover:text-amber-300 font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteDeal(deal.id)}
                            className="text-rose-400 hover:text-rose-300"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {viewTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Stage breakdown */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  <span>Pipeline by Capture Stage</span>
                </h3>
                <div className="space-y-3">
                  {CAPTURE_STAGES.map(stage => {
                    const count = deals.filter(d => d.stage === stage.id).length;
                    const val = deals.filter(d => d.stage === stage.id).reduce((s, d) => s + d.contractValueUsd, 0);
                    const pct = metrics.totalTCV > 0 ? Math.round((val / (metrics.totalTCV + metrics.awardedTCV)) * 100) : 0;
                    return (
                      <div key={stage.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{stage.label}</span>
                          <span className="font-mono text-white">{formatUSD(val)} ({count})</span>
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-amber-500 h-full rounded-full" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top Federal Agencies Targeted */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-400" />
                  <span>Key Target Agencies</span>
                </h3>
                <div className="space-y-2.5">
                  {['Department of Defense (AFWERX / DIU)', 'Department of Homeland Security (CISA)', 'Health and Human Services (BARDA)', 'General Services Administration (GSA)', 'State & Local / SLED'].map((agency, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs">
                      <span className="text-slate-300 truncate max-w-[200px]">{agency}</span>
                      <span className="text-[10px] font-mono font-bold text-amber-400 px-1.5 py-0.5 rounded bg-amber-500/10">
                        Active Scope
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* FAR & Set-Aside Alignment */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Compliance Readiness</span>
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                    <span>Small Business Set-Aside Eligible</span>
                    <Check className="w-4 h-4" />
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-300">
                    <span>SAM.gov & UEI Active Registration</span>
                    <Check className="w-4 h-4" />
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300">
                    <span>CMMC Level 2 & FedRAMP Roadmap</span>
                    <Check className="w-4 h-4" />
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300">
                    <span>ITAR & US-Sovereign Architecture</span>
                    <Check className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add New Pursuit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Add Procurement Capture Pursuit</span>
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form 
              onSubmit={e => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const fd = new FormData(form);
                handleAddNewDeal({
                  solicitationTitle: fd.get('solicitationTitle') as string,
                  solicitationNumber: fd.get('solicitationNumber') as string,
                  agency: fd.get('agency') as string,
                  contractValueUsd: Number(fd.get('contractValueUsd')),
                  stage: fd.get('stage') as GovernmentPipelineDeal['stage'],
                  winProbabilityPercent: Number(fd.get('winProbabilityPercent')),
                  submissionDeadline: fd.get('submissionDeadline') as string,
                  primePartner: fd.get('primePartner') as string,
                  notes: fd.get('notes') as string
                });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Solicitation Title</label>
                <input
                  name="solicitationTitle"
                  required
                  placeholder="e.g. DARPA Multi-Agent Autonomous Security Systems"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Solicitation / Notice #</label>
                  <input
                    name="solicitationNumber"
                    required
                    placeholder="e.g. DARPA-BAA-26-01"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Target Agency</label>
                  <input
                    name="agency"
                    required
                    placeholder="e.g. DARPA / DoD"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Contract Value (USD)</label>
                  <input
                    name="contractValueUsd"
                    type="number"
                    defaultValue={1500000}
                    step={50000}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Initial Capture Stage</label>
                  <select
                    name="stage"
                    defaultValue="rfi_sources_sought"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  >
                    {CAPTURE_STAGES.map(s => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Submission Deadline</label>
                  <input
                    name="submissionDeadline"
                    type="date"
                    defaultValue={new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0]}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Prime / Teaming Partner</label>
                  <input
                    name="primePartner"
                    placeholder="e.g. Booz Allen or Small Business Prime"
                    defaultValue="Self (Small Business Prime)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Pursuit Strategy & Notes</label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Key differentiators, teaming lead, or Contracting Officer interactions..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all"
                >
                  Save to Pipeline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Deal Modal */}
      {editingDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">
                  {editingDeal.solicitationNumber}
                </span>
                <h3 className="text-base font-bold text-white truncate max-w-sm">
                  {editingDeal.solicitationTitle}
                </h3>
              </div>
              <button 
                onClick={() => setEditingDeal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Capture Stage</label>
                <select
                  value={editingDeal.stage}
                  onChange={e => {
                    const st = e.target.value as GovernmentPipelineDeal['stage'];
                    const cfg = CAPTURE_STAGES.find(s => s.id === st);
                    setEditingDeal({ 
                      ...editingDeal, 
                      stage: st,
                      winProbabilityPercent: cfg ? cfg.defaultProb : editingDeal.winProbabilityPercent 
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  {CAPTURE_STAGES.map(s => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                  <option value="closed_lost">Closed / Lost</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Contract Value (USD)</label>
                  <input
                    type="number"
                    value={editingDeal.contractValueUsd}
                    onChange={e => setEditingDeal({ ...editingDeal, contractValueUsd: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Win Probability (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editingDeal.winProbabilityPercent}
                    onChange={e => setEditingDeal({ ...editingDeal, winProbabilityPercent: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Submission Deadline</label>
                  <input
                    type="date"
                    value={editingDeal.submissionDeadline}
                    onChange={e => setEditingDeal({ ...editingDeal, submissionDeadline: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Teaming / Prime Partner</label>
                  <input
                    type="text"
                    value={editingDeal.primePartner || ''}
                    onChange={e => setEditingDeal({ ...editingDeal, primePartner: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Notes & Past Activity</label>
                <textarea
                  rows={3}
                  value={editingDeal.notes || ''}
                  onChange={e => setEditingDeal({ ...editingDeal, notes: e.target.value })}
                  placeholder="Record capture notes, meetings with SBLO, or FAR compliance questions..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteDeal(editingDeal.id);
                    setEditingDeal(null);
                  }}
                  className="px-3 py-2 rounded-xl text-rose-400 hover:text-rose-300 flex items-center gap-1 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Pursuit</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDeal(null)}
                    className="px-3 py-2 rounded-xl text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = deals.map(d => d.id === editingDeal.id ? editingDeal : d);
                      updateDeals(updated);
                      setEditingDeal(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-all"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Capability Statement & Quad Chart Modal */}
      {showCapabilityModal && (
        <CapabilityStatementModal onClose={() => setShowCapabilityModal(false)} />
      )}

      {/* AI Federal Prospector & Capture Scout Modal (Option C) */}
      <AIGovProspectorModal
        isOpen={showProspectorModal}
        onClose={() => setShowProspectorModal(false)}
        companyName={company?.name}
        govProfile={govProfile}
        initialCategory={prospectorCategory}
        onImportOpportunities={handleImportOpportunities}
        onImportPrimes={handleImportPrimes}
        onImportAgencies={handleImportAgencies}
        existingOpportunityNumbers={deals.map(d => d.solicitationNumber)}
        existingPrimeNames={deals.filter(d => d.primePartner).map(d => d.primePartner!)}
      />

      <FederalCaptureCalendarModal
        isOpen={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        deals={deals}
      />
    </div>
  );
}
