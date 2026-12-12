import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calendar,
  Sparkles,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  FileText,
  ArrowRight,
  ShieldCheck,
  Database,
  BellRing,
  Globe,
} from 'lucide-react';
import { Link } from 'react-router';
import { useCompany } from '../../lib/companyContext';
import { useAuth } from '../../lib/auth';
import {
  loadGovernmentProfile,
  loadGovernmentPipeline,
  saveGovernmentProfile,
  loadStoredGovernmentOpportunities,
  saveStoredGovernmentOpportunities,
  loadStoredPrimeContractors,
  saveStoredPrimeContractors,
  loadStoredGovernmentAgencies,
  saveStoredGovernmentAgencies,
  loadSavedSearches,
  runSavedSearchScan,
} from '../../lib/governmentData';
import {
  GovernmentOpportunity,
  GovernmentProfile,
  PrimeContractor,
  GovernmentAgency,
  SamGovSavedSearch,
} from '../../types/government';
import CapabilityStatementModal from './CapabilityStatementModal';
import GovernmentProfileModal from './GovernmentProfileModal';
import OpportunityDetailModal from './OpportunityDetailModal';
import PrimeTeamingModal from './PrimeTeamingModal';
import AIGovProspectorModal from './AIGovProspectorModal';
import LiveSamGovFeedModal from './LiveSamGovFeedModal';
import FederalCaptureCalendarModal from './FederalCaptureCalendarModal';
import SavedSearchAlertsModal from './SavedSearchAlertsModal';

export default function GovernmentDashboard() {
  const { activeCompany: company } = useCompany();
  const { isSuperAdmin } = useAuth();

  // Load active Government Profile & Pipeline
  const [govProfile, setGovProfile] = useState<GovernmentProfile>(() =>
    loadGovernmentProfile(company?.id, company)
  );
  const [pipelineDeals, setPipelineDeals] = useState(() =>
    loadGovernmentPipeline(company?.id)
  );

  // Stored Catalogs
  const [opportunities, setOpportunities] = useState<GovernmentOpportunity[]>(() =>
    loadStoredGovernmentOpportunities(company?.id)
  );
  const [primes, setPrimes] = useState<PrimeContractor[]>(() =>
    loadStoredPrimeContractors(company?.id)
  );
  const [agencies, setAgencies] = useState<GovernmentAgency[]>(() =>
    loadStoredGovernmentAgencies(company?.id)
  );

  // Re-sync when active company profile changes
  useEffect(() => {
    setGovProfile(loadGovernmentProfile(company?.id, company));
    setPipelineDeals(loadGovernmentPipeline(company?.id));
    setOpportunities(loadStoredGovernmentOpportunities(company?.id));
    setPrimes(loadStoredPrimeContractors(company?.id));
    setAgencies(loadStoredGovernmentAgencies(company?.id));
  }, [company]);

  // Modals & menu state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCapabilityModal, setShowCapabilityModal] = useState(false);
  const [showProspectorModal, setShowProspectorModal] = useState(false);
  const [prospectorCategory, setProspectorCategory] = useState<'all' | 'opportunities' | 'primes' | 'agencies'>('all');
  const [selectedOpportunity, setSelectedOpportunity] = useState<GovernmentOpportunity | null>(null);
  const [selectedPrime, setSelectedPrime] = useState<PrimeContractor | null>(null);
  const [dismissChecklist, setDismissChecklist] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showLiveSamGovModal, setShowLiveSamGovModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showSavedSearchModal, setShowSavedSearchModal] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setShowActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowActionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Saved Search Monitors & Daily Alerts
  const [savedSearches, setSavedSearches] = useState<SamGovSavedSearch[]>(() =>
    loadSavedSearches(company?.id, company, govProfile)
  );

  const totalUnreadAlerts = useMemo(() => {
    return savedSearches.reduce((acc, s) => acc + (s.unseenCount || 0), 0);
  }, [savedSearches]);

  // Sync saved searches and handle reactive updates
  useEffect(() => {
    const loaded = loadSavedSearches(company?.id, company, govProfile);
    setSavedSearches(loaded);

    const handleSavedSearchesUpdated = () => {
      setSavedSearches(loadSavedSearches(company?.id, company, govProfile));
    };

    window.addEventListener('rm_gov_saved_searches_updated', handleSavedSearchesUpdated);
    return () => window.removeEventListener('rm_gov_saved_searches_updated', handleSavedSearchesUpdated);
  }, [company]);

  // Initial background scan check on mount if > 12 hours old
  useEffect(() => {
    const checkBackgroundScan = async () => {
      const current = loadSavedSearches(company?.id, company, govProfile);
      const needsScan = current.some((s) => {
        if (!s.enabled) return false;
        if (!s.lastCheckedAt) return true;
        const diff = Date.now() - new Date(s.lastCheckedAt).getTime();
        return diff > 12 * 3600000;
      });

      if (needsScan) {
        try {
          const { updatedSearches } = await runSavedSearchScan(company?.id);
          setSavedSearches(updatedSearches);
        } catch (e) {
          console.warn('Background saved search scan error:', e);
        }
      }
    };
    checkBackgroundScan();
  }, [company?.id]);

  // Import Handlers for AI Federal Prospector
  const handleImportOpportunities = (newOpps: GovernmentOpportunity[]) => {
    const existingIds = new Set(opportunities.map((o) => o.id));
    const deduped = newOpps.filter((o) => !existingIds.has(o.id));
    const updated = [...deduped, ...opportunities];
    setOpportunities(updated);
    saveStoredGovernmentOpportunities(company?.id, updated);
    setNotice(`Imported ${deduped.length} new government solicitations & grants.`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleImportPrimes = (newPrimes: PrimeContractor[]) => {
    const existingNames = new Set(primes.map((p) => p.name.toLowerCase().trim()));
    const deduped = newPrimes.filter((p) => !existingNames.has(p.name.toLowerCase().trim()));
    const updated = [...deduped, ...primes];
    setPrimes(updated);
    saveStoredPrimeContractors(company?.id, updated);
    setNotice(`Imported ${deduped.length} new prime contractors.`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleImportAgencies = (newAgencies: GovernmentAgency[]) => {
    const existingNames = new Set(agencies.map((a) => a.name.toLowerCase().trim()));
    const deduped = newAgencies.filter((a) => !existingNames.has(a.name.toLowerCase().trim()));
    const updated = [...deduped, ...agencies];
    setAgencies(updated);
    saveStoredGovernmentAgencies(company?.id, updated);
    setNotice(`Imported ${deduped.length} new agency innovation units.`);
    setTimeout(() => setNotice(null), 4000);
  };

  // Calculate Metrics
  const metrics = useMemo(() => {
    let totalTCV = 0;
    let weightedTCV = 0;
    let awardedTCV = 0;
    let activeDealsCount = 0;

    pipelineDeals.forEach((d) => {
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

    return { totalTCV, weightedTCV, awardedTCV, activeDealsCount };
  }, [pipelineDeals]);

  // Format currency helper
  const formatUSD = (val: number) => {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(2)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
    return `$${val.toLocaleString()}`;
  };

  const matchedOpportunities = useMemo(() => opportunities.slice(0, 5), [opportunities]);
  const topPrimes = useMemo(() => primes.slice(0, 5), [primes]);
  const isSamRegistered = Boolean(govProfile.cageCode && govProfile.ueiNumber);

  return (
    <div className="space-y-8 pb-12">
      {/* Clean Light Page Header — Unified with Capital & Customer Dashboards */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 truncate">
            {company?.name || 'Federal Contracting'}
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5 flex-wrap">
            <span className="font-medium text-amber-700">Federal & SLED Contracting</span>
            <span aria-hidden="true">·</span>
            {govProfile.cageCode ? (
              <span className="font-mono tabular-nums text-slate-700">CAGE {govProfile.cageCode}</span>
            ) : (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="font-medium text-amber-700 hover:text-amber-800 cursor-pointer"
                title="Register your official SAM.gov CAGE & UEI codes"
              >
                + Register CAGE & UEI
              </button>
            )}
            {govProfile.ueiNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-700">UEI {govProfile.ueiNumber}</span>
              </>
            )}
            {govProfile.primaryNaics.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums truncate max-w-xs">
                  NAICS {govProfile.primaryNaics.slice(0, 2).join(', ')}
                </span>
              </>
            )}
          </div>
        </div>

        {/* 1 Primary CTA + 1 Secondary Link + 1 Accessible Overflow Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/database"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Solicitation Explorer
          </Link>

          <div className="relative" ref={actionsMenuRef}>
            <button
              type="button"
              onClick={() => setShowActionsMenu((v) => !v)}
              aria-expanded={showActionsMenu}
              aria-haspopup="menu"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Actions</span>
              {totalUnreadAlerts > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-700">
                  ({totalUnreadAlerts})
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showActionsMenu && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setShowCapabilityModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Capability Statement & Quad</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setShowProfileModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Gov Profile & Certs</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setShowCalendarModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Capture Calendar</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setShowSavedSearchModal(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <BellRing className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>SAM.gov Alerts</span>
                  </span>
                  {totalUnreadAlerts > 0 && (
                    <span className="font-mono tabular-nums font-semibold text-amber-700">
                      {totalUnreadAlerts}
                    </span>
                  )}
                </button>

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowActionsMenu(false);
                    setShowLiveSamGovModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Live SAM.gov Feed</span>
                </button>
                <Link
                  to="/crm"
                  role="menuitem"
                  onClick={() => setShowActionsMenu(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Open Capture Pipeline</span>
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            id="gov-dashboard-prospector-btn"
            onClick={() => {
              setProspectorCategory('all');
              setShowProspectorModal(true);
            }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Search active federal solicitations, prime contractors, and agency programs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Federal Scout</span>
          </button>
        </div>
      </header>

      {/* Quiet SAM.gov Saved-Search Alert Strip */}
      {totalUnreadAlerts > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs">
          <div className="flex items-center gap-2.5 text-slate-700">
            <BellRing className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {totalUnreadAlerts} new federal solicitation{totalUnreadAlerts > 1 ? 's' : ''} detected.
              </span>{' '}
              Matches found for your NAICS codes and SAM.gov saved-search monitors.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSavedSearchModal(true)}
            className="font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <span>Review alerts</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Import Notice Banner */}
      {notice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Clean Single-Elevation KPI Strip */}
      <section className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Capture Pipeline TCV</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {formatUSD(metrics.totalTCV)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Weighted win value: <span className="font-medium text-emerald-700">{formatUSD(metrics.weightedTCV)}</span>
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active Pursuits</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {pipelineDeals.length.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {opportunities.length.toLocaleString()} solicitations tracked ·{' '}
            <Link to="/crm" className="text-amber-700 hover:text-amber-800 font-medium">
              View CRM
            </Link>
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Set-Aside Status</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {govProfile.socioeconomicStatus.length}
          </div>
          <div className="text-xs text-slate-500 mt-1 truncate">
            {govProfile.socioeconomicStatus[0] || 'Small Business'} ·{' '}
            <span className="text-emerald-700 font-medium">Qualified</span>
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Prime Contractors</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {primes.length.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            SBLO teaming directories ready
          </div>
        </div>
      </section>

      {/* Quiet 4-Step Federal Contracting Readiness Guide */}
      {!dismissChecklist && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Federal Contracting Readiness Guide
            </h2>
            <button
              type="button"
              onClick={() => setDismissChecklist(true)}
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>

          <div className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="bg-white hover:bg-slate-50/80 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    01. {isSamRegistered ? 'SAM.gov Codes Active' : 'Register CAGE & UEI'}
                  </span>
                  {isSamRegistered && (
                    <span className="text-[11px] font-medium text-emerald-700 shrink-0">Done</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  {govProfile.cageCode
                    ? `CAGE ${govProfile.cageCode} · NAICS ${govProfile.primaryNaics.slice(0, 2).join(', ')}`
                    : 'Add your SAM.gov identifiers, NAICS codes, and socioeconomic set-asides.'}
                </p>
              </div>
            </button>

            <Link
              to="/database"
              className="bg-white hover:bg-slate-50/80 p-4 text-left transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  02. Match Solicitations & SBIRs
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Review SAM.gov, AFWERX, DIU, and state procurement RFPs matched to your profile.
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setShowCapabilityModal(true)}
              className="bg-white hover:bg-slate-50/80 p-4 text-left transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  03. 1-Page Capability Statement
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Generate a FAR-ready capability sheet and defense quad chart for agency buyers.
                </p>
              </div>
            </button>

            <Link
              to="/crm"
              className="bg-white hover:bg-slate-50/80 p-4 text-left transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  04. Teaming & Capture Pipeline
                </div>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Engage SBLOs at Tier-1 primes and track federal capture milestones.
                </p>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Two-Column Section: High-Fit Solicitations & Tier-1 Prime Contractors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Recommended Solicitations */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              Recommended Solicitations & SBIRs
            </h2>
            <div className="flex items-center gap-3 shrink-0 text-xs">
              <button
                type="button"
                onClick={() => setShowLiveSamGovModal(true)}
                className="font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                title="Search live federal contract notices and BAA opportunities from SAM.gov"
              >
                Live SAM.gov
              </button>
              <button
                type="button"
                onClick={() => {
                  setProspectorCategory('opportunities');
                  setShowProspectorModal(true);
                }}
                className="font-medium text-amber-700 hover:text-amber-800 cursor-pointer whitespace-nowrap"
              >
                AI Scout
              </button>
              <Link
                to="/database"
                className="font-medium text-slate-600 hover:text-slate-900 flex items-center gap-0.5 whitespace-nowrap"
              >
                <span className="tabular-nums">All ({opportunities.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {matchedOpportunities.length > 0 ? (
              matchedOpportunities.map((opp) => (
                <button
                  key={opp.id}
                  type="button"
                  onClick={() => setSelectedOpportunity(opp)}
                  className="w-full px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {opp.title}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                      <span className="font-mono tabular-nums font-medium text-amber-700">
                        {opp.formattedValue}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{opp.solicitationNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{opp.agency}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Due {opp.responseDeadline}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                No solicitations tracked yet. Run AI Federal Scout or pull from Live SAM.gov.
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Tier-1 Prime Contractors */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              Tier-1 Prime Contractors & SBLOs
            </h2>
            <div className="flex items-center gap-3 shrink-0 text-xs">
              <button
                type="button"
                onClick={() => {
                  setProspectorCategory('primes');
                  setShowProspectorModal(true);
                }}
                className="font-medium text-amber-700 hover:text-amber-800 cursor-pointer whitespace-nowrap"
              >
                AI Scout
              </button>
              <Link
                to="/database"
                className="font-medium text-slate-600 hover:text-slate-900 flex items-center gap-0.5 whitespace-nowrap"
              >
                <span className="tabular-nums">All ({primes.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {topPrimes.length > 0 ? (
              topPrimes.map((prime) => (
                <button
                  key={prime.id}
                  type="button"
                  onClick={() => setSelectedPrime(prime)}
                  className="w-full px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {prime.name}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                      <span className="font-mono tabular-nums font-medium text-slate-700">
                        {prime.annualFederalRevenue} Gov Rev
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-xs">SBLO: {prime.sbloContact.name}</span>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-600 flex items-center gap-1 shrink-0 whitespace-nowrap">
                    <span>Teaming</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </span>
                </button>
              ))
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                No prime contractors listed yet. Use AI Scout to identify defense and civilian teaming partners.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Flat Federal Compliance Baseline Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {isSuperAdmin ? 'Federal Compliance & Diligence Baseline' : 'Federal Compliance Readiness Baseline'}
          </h2>
          {isSuperAdmin && (
            <Link
              to="/dataroom"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <span>Open Diligence Vault</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
          <div className="bg-white p-4">
            <div className="text-xs font-medium text-slate-500">FedRAMP Readiness</div>
            <div className="text-sm font-semibold text-emerald-700 mt-1 tabular-nums">
              {govProfile.complianceReadiness.fedrampStatus}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Moderate / High Baseline</div>
          </div>

          <div className="bg-white p-4">
            <div className="text-xs font-medium text-slate-500">CMMC Cybersecurity</div>
            <div className="text-sm font-semibold text-blue-700 mt-1 tabular-nums">
              {govProfile.complianceReadiness.cmmcLevel}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">DoD CUI Protection</div>
          </div>

          <div className="bg-white p-4">
            <div className="text-xs font-medium text-slate-500">NIST SP 800-171</div>
            <div className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
              {govProfile.complianceReadiness.nist800_171 ? 'Self-Assessed (110/110)' : 'Pending Review'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Defense Safeguards</div>
          </div>

          <div className="bg-white p-4">
            <div className="text-xs font-medium text-slate-500">ITAR & Export Control</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">
              {govProfile.complianceReadiness.itarRegistered ? 'ITAR Compliant' : 'Commercial Spec'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">US-Persons Support</div>
          </div>
        </div>
      </section>

      {/* Modals */}
      <AIGovProspectorModal
        isOpen={showProspectorModal}
        onClose={() => setShowProspectorModal(false)}
        companyName={company?.name}
        govProfile={govProfile}
        initialCategory={prospectorCategory}
        onImportOpportunities={handleImportOpportunities}
        onImportPrimes={handleImportPrimes}
        onImportAgencies={handleImportAgencies}
        existingOpportunityNumbers={opportunities.map(o => o.solicitationNumber)}
        existingPrimeNames={primes.map(p => p.name)}
        existingAgencyNames={agencies.map(a => a.name)}
      />

      {showCapabilityModal && (
        <CapabilityStatementModal onClose={() => setShowCapabilityModal(false)} />
      )}
      {showProfileModal && (
        <GovernmentProfileModal 
          onClose={() => setShowProfileModal(false)}
          onSave={updated => {
            setGovProfile(updated);
            saveGovernmentProfile(company?.id, updated);
          }}
        />
      )}
      {selectedOpportunity && (
        <OpportunityDetailModal 
          opportunity={selectedOpportunity} 
          onClose={() => setSelectedOpportunity(null)} 
        />
      )}
      {selectedPrime && (
        <PrimeTeamingModal 
          prime={selectedPrime} 
          onClose={() => setSelectedPrime(null)} 
        />
      )}

      <LiveSamGovFeedModal
        isOpen={showLiveSamGovModal}
        onClose={() => setShowLiveSamGovModal(false)}
        onImportOpportunities={handleImportOpportunities}
        existingOpportunityNumbers={opportunities.map(o => o.solicitationNumber)}
      />

      <FederalCaptureCalendarModal
        isOpen={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        deals={pipelineDeals}
        opportunities={opportunities}
      />

      <SavedSearchAlertsModal
        isOpen={showSavedSearchModal}
        onClose={() => setShowSavedSearchModal(false)}
        companyId={company?.id}
        company={company}
        govProfile={govProfile}
        onPipelineUpdated={() => {
          setPipelineDeals(loadGovernmentPipeline(company?.id));
          setOpportunities(loadStoredGovernmentOpportunities(company?.id));
        }}
      />
    </div>
  );
}
