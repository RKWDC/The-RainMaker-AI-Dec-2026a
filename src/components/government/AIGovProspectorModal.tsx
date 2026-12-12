import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, Loader2, Award, Building2, Users, Search, 
  Calendar, DollarSign, CheckCircle2, Shield, Plus, Check, 
  FileText, ArrowRight, ExternalLink, Filter, HelpCircle, Tag
} from 'lucide-react';
import { 
  GovernmentOpportunity, 
  PrimeContractor, 
  GovernmentAgency, 
  GovernmentProfile,
  SocioeconomicSetAside
} from '../../types/government';
import { sanitizeOpportunityUrls } from '../../lib/governmentData';

export type DiscoveryCategory = 'all' | 'opportunities' | 'primes' | 'agencies';

export interface AIGovProspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyName?: string;
  govProfile?: GovernmentProfile;
  initialCategory?: DiscoveryCategory;
  onImportOpportunities: (opps: GovernmentOpportunity[]) => void;
  onImportPrimes: (primes: PrimeContractor[]) => void;
  onImportAgencies: (agencies: GovernmentAgency[]) => void;
  existingOpportunityNumbers?: string[];
  existingPrimeNames?: string[];
  existingAgencyNames?: string[];
}

const QUICK_FOCUS_PROMPTS = [
  'Tactical Edge AI & Drone Swarm Autonomy',
  'Zero-Trust Cloud & FedRAMP High Cyber Resilience',
  'Software-Defined Radio & Spectrum Electronic Warfare',
  'Space Situational Awareness & Satellite Edge Processing',
  'Predictive Clinical Informatics & Healthcare AI',
  'Autonomous Logistics & Secure Supply Chain Provenance'
];

const TARGET_AGENCY_PRESETS = [
  'DoD', 'DARPA', 'DIU', 'Department of the Air Force', 
  'U.S. Army', 'U.S. Navy', 'DHS / CISA', 'NASA', 'HHS / ARPA-H', 'DOE'
];

export default function AIGovProspectorModal({
  isOpen,
  onClose,
  companyName = 'Company',
  govProfile,
  initialCategory = 'all',
  onImportOpportunities,
  onImportPrimes,
  onImportAgencies,
  existingOpportunityNumbers = [],
  existingPrimeNames = [],
  existingAgencyNames = []
}: AIGovProspectorModalProps) {
  // Discovery Configuration
  const [category, setCategory] = useState<DiscoveryCategory>(initialCategory);

  useEffect(() => {
    if (isOpen && initialCategory) {
      setCategory(initialCategory);
    }
  }, [isOpen, initialCategory]);
  const [focusKeywords, setFocusKeywords] = useState(
    (govProfile?.coreCompetencies && govProfile.coreCompetencies.length > 0)
      ? govProfile.coreCompetencies.slice(0, 2).join(', ')
      : 'Autonomous AI decision support, zero-trust cybersecurity, multi-cloud data orchestration'
  );
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>([
    'DoD', 'DARPA', 'DIU', 'Department of the Air Force'
  ]);
  const [selectedSetAside, setSelectedSetAside] = useState<string>(
    govProfile?.socioeconomicStatus?.[0] || 'All'
  );
  const [selectedClearance, setSelectedClearance] = useState<string>(
    govProfile?.facilityClearance || 'All'
  );
  const [itemCount, setItemCount] = useState<number>(5);

  // Discovery Execution State
  const [isProspecting, setIsProspecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Discovered Results State
  const [discoveredOpps, setDiscoveredOpps] = useState<GovernmentOpportunity[]>([]);
  const [discoveredPrimes, setDiscoveredPrimes] = useState<PrimeContractor[]>([]);
  const [discoveredAgencies, setDiscoveredAgencies] = useState<GovernmentAgency[]>([]);

  // Selection Sets for Import
  const [selectedOppIds, setSelectedOppIds] = useState<Set<string>>(new Set());
  const [selectedPrimeIds, setSelectedPrimeIds] = useState<Set<string>>(new Set());
  const [selectedAgencyIds, setSelectedAgencyIds] = useState<Set<string>>(new Set());

  // Success Confirmation State
  const [importSummary, setImportSummary] = useState<{
    oppsCount: number;
    primesCount: number;
    agenciesCount: number;
  } | null>(null);

  if (!isOpen) return null;

  const toggleAgency = (agency: string) => {
    setSelectedAgencies(prev => 
      prev.includes(agency) ? prev.filter(a => a !== agency) : [...prev, agency]
    );
  };

  const handleRunProspector = async () => {
    setIsProspecting(true);
    setError(null);
    setImportSummary(null);

    try {
      const payload = {
        category,
        focusKeywords,
        targetAgencies: selectedAgencies,
        naicsCodes: govProfile?.primaryNaics || ['541512', '541715'],
        pscCodes: govProfile?.primaryPscCodes || [],
        setAside: selectedSetAside,
        clearance: selectedClearance,
        companyName,
        companyDescription: govProfile?.differentiators?.join('; ') || '',
        coreCompetencies: govProfile?.coreCompetencies || [],
        count: itemCount,
        excludedOpportunityNumbers: [
          ...existingOpportunityNumbers,
          ...discoveredOpps.map(o => o.solicitationNumber)
        ],
        excludedPrimeNames: [
          ...existingPrimeNames,
          ...discoveredPrimes.map(p => p.name)
        ],
        excludedAgencyNames: [
          ...existingAgencyNames,
          ...discoveredAgencies.map(a => a.name),
          ...discoveredAgencies.map(a => a.acronym)
        ]
      };

      const res = await fetch('/api/gemini/discover-government-prospects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to prospect government opportunities');
      }

      const result = data.result || {};
      const rawOpps: GovernmentOpportunity[] = Array.isArray(result.opportunities) ? result.opportunities : [];
      const newOpps: GovernmentOpportunity[] = rawOpps.map(sanitizeOpportunityUrls);
      const newPrimes: PrimeContractor[] = Array.isArray(result.primes) ? result.primes : [];
      const newAgencies: GovernmentAgency[] = Array.isArray(result.agencies) ? result.agencies : [];

      setDiscoveredOpps(newOpps);
      setDiscoveredPrimes(newPrimes);
      setDiscoveredAgencies(newAgencies);

      // Pre-select all newly discovered items for quick 1-click import
      setSelectedOppIds(new Set(newOpps.map(o => o.id)));
      setSelectedPrimeIds(new Set(newPrimes.map(p => p.id)));
      setSelectedAgencyIds(new Set(newAgencies.map(a => a.id)));

      if (newOpps.length === 0 && newPrimes.length === 0 && newAgencies.length === 0) {
        setError('No net-new federal prospects matching the exact parameters were found. Try broadening the keywords or selecting additional target agencies.');
      }
    } catch (err: any) {
      console.error('Error prospecting government items:', err);
      setError(err.message || 'Error running AI GovTech Prospector. Please try again.');
    } finally {
      setIsProspecting(false);
    }
  };

  const handleToggleOppSelection = (id: string) => {
    setSelectedOppIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleTogglePrimeSelection = (id: string) => {
    setSelectedPrimeIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAgencySelection = (id: string) => {
    setSelectedAgencyIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalSelectedCount = selectedOppIds.size + selectedPrimeIds.size + selectedAgencyIds.size;
  const totalDiscoveredCount = discoveredOpps.length + discoveredPrimes.length + discoveredAgencies.length;

  const handleSelectAll = () => {
    setSelectedOppIds(new Set(discoveredOpps.map(o => o.id)));
    setSelectedPrimeIds(new Set(discoveredPrimes.map(p => p.id)));
    setSelectedAgencyIds(new Set(discoveredAgencies.map(a => a.id)));
  };

  const handleDeselectAll = () => {
    setSelectedOppIds(new Set());
    setSelectedPrimeIds(new Set());
    setSelectedAgencyIds(new Set());
  };

  const handleImportSelected = () => {
    const oppsToImport = discoveredOpps.filter(o => selectedOppIds.has(o.id));
    const primesToImport = discoveredPrimes.filter(p => selectedPrimeIds.has(p.id));
    const agenciesToImport = discoveredAgencies.filter(a => selectedAgencyIds.has(a.id));

    if (oppsToImport.length > 0) onImportOpportunities(oppsToImport);
    if (primesToImport.length > 0) onImportPrimes(primesToImport);
    if (agenciesToImport.length > 0) onImportAgencies(agenciesToImport);

    setImportSummary({
      oppsCount: oppsToImport.length,
      primesCount: primesToImport.length,
      agenciesCount: agenciesToImport.length
    });

    // Remove imported items from the discovered queue
    setDiscoveredOpps(prev => prev.filter(o => !selectedOppIds.has(o.id)));
    setDiscoveredPrimes(prev => prev.filter(p => !selectedPrimeIds.has(p.id)));
    setDiscoveredAgencies(prev => prev.filter(a => !selectedAgencyIds.has(a.id)));

    setSelectedOppIds(new Set());
    setSelectedPrimeIds(new Set());
    setSelectedAgencyIds(new Set());
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">AI Federal Prospector & GovTech Scout</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono font-medium">
                  Gemini 3.8 Flash + Live Google Search Grounding
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Discover live SAM.gov solicitations, Tier-1 defense primes, and federal agency innovation units calibrated against {companyName}'s certifications.
              </p>
            </div>
          </div>

          <button 
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 text-xs">
          
          {/* Active Company Government Calibration Context Card */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-300 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Active Federal Contractor Baseline ({companyName})</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                CAGE: <strong className="text-white">{govProfile?.cageCode || 'Unassigned'}</strong> | UEI: <strong className="text-white">{govProfile?.ueiNumber || 'Unassigned'}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-slate-400">Primary NAICS:</span>
              {(govProfile?.primaryNaics || ['541512', '541715']).map(n => (
                <span key={n} className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px] border border-slate-700">
                  {n}
                </span>
              ))}

              <span className="text-slate-500 ml-2">|</span>
              <span className="text-slate-400">Set-Asides:</span>
              {(govProfile?.socioeconomicStatus && govProfile.socioeconomicStatus.length > 0 
                ? govProfile.socioeconomicStatus 
                : ['Total Small Business']
              ).map(sa => (
                <span key={sa} className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 text-[10px]">
                  {sa}
                </span>
              ))}

              <span className="text-slate-500 ml-2">|</span>
              <span className="text-slate-400">Clearance:</span>
              <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/30 text-[10px]">
                {govProfile?.facilityClearance || 'None Required'}
              </span>
            </div>
          </div>

          {/* Discovery Category Switcher */}
          <div>
            <label className="block text-slate-300 font-semibold mb-2">Select Prospecting Scope</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'all' as const, label: 'All-in-One Federal Scout', icon: Sparkles, badge: 'Full Spectrum' },
                { id: 'opportunities' as const, label: 'Active Solicitations & Grants', icon: Award, badge: 'SAM.gov / SBIR' },
                { id: 'primes' as const, label: 'Prime Contractor Teaming', icon: Building2, badge: 'Tier-1 Primes' },
                { id: 'agencies' as const, label: 'Agencies & Innovation Units', icon: Users, badge: 'DoD & Civilian' }
              ].map(cat => {
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-500 text-white shadow-xs'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-amber-400' : 'text-slate-500'}`} />
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold bg-slate-800 text-slate-300">
                        {cat.badge}
                      </span>
                    </div>
                    <span className="text-xs font-bold leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parameters & Configuration Grid */}
          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-4">
            
            {/* Mission & Technology Focus */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-300 font-semibold">Mission Focus / Core Capabilities Keywords</label>
                <span className="text-[10px] text-slate-500">Guides live web search grounding</span>
              </div>
              <input
                type="text"
                value={focusKeywords}
                onChange={e => setFocusKeywords(e.target.value)}
                placeholder="e.g. Autonomous drone swarm telemetry, zero-trust edge security, satellite mission planning..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              />

              {/* Quick suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[10px] text-slate-500">Quick suggestions:</span>
                {QUICK_FOCUS_PROMPTS.map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setFocusKeywords(p)}
                    className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/80 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Agencies Pills */}
            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">Target Federal Agencies & Departments</label>
              <div className="flex flex-wrap gap-1.5">
                {TARGET_AGENCY_PRESETS.map(agency => {
                  const active = selectedAgencies.includes(agency);
                  return (
                    <button
                      key={agency}
                      type="button"
                      onClick={() => toggleAgency(agency)}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-semibold'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {active ? <Check className="w-3 h-3 text-amber-400" /> : null}
                      <span>{agency}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter Dropdowns: Set-Aside, Clearance, Count */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Socioeconomic Set-Aside</label>
                <select
                  value={selectedSetAside}
                  onChange={e => setSelectedSetAside(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="All">All / Unrestricted</option>
                  <option value="Total Small Business">Total Small Business</option>
                  <option value="8(a) Small Disadvantaged">8(a) Small Disadvantaged</option>
                  <option value="Service-Disabled Veteran-Owned (SDVOSB)">SDVOSB</option>
                  <option value="Women-Owned Small Business (WOSB)">WOSB</option>
                  <option value="HUBZone">HUBZone Certified</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Clearance Level</label>
                <select
                  value={selectedClearance}
                  onChange={e => setSelectedClearance(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value="All">Any / None Required</option>
                  <option value="None">None</option>
                  <option value="Public Trust">Public Trust</option>
                  <option value="Secret">Secret</option>
                  <option value="Top Secret">Top Secret</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Result Count</label>
                <select
                  value={itemCount}
                  onChange={e => setItemCount(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                >
                  <option value={3}>3 Grounded Items</option>
                  <option value={5}>5 Grounded Items (Standard)</option>
                  <option value={8}>8 Grounded Items (Deep)</option>
                </select>
              </div>
            </div>

            {/* Run Prospector Button */}
            <div className="pt-2">
              <button
                type="button"
                disabled={isProspecting}
                onClick={handleRunProspector}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {isProspecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Searching SAM.gov, SBIR portals & defense prime directories...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-slate-950" />
                    <span>Run AI GovTech Prospector</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <span>{error}</span>
            </div>
          )}

          {/* Import Success Banner */}
          {importSummary && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <strong className="font-bold text-white">Successfully Imported to Government Database!</strong>
                  <div className="text-[11px] text-emerald-200 mt-0.5">
                    Added {importSummary.oppsCount > 0 ? `${importSummary.oppsCount} Solicitations, ` : ''}
                    {importSummary.primesCount > 0 ? `${importSummary.primesCount} Prime Contractors, ` : ''}
                    {importSummary.agenciesCount > 0 ? `${importSummary.agenciesCount} Agency Innovation Hubs` : ''}
                    directly into your active catalog.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Discovered Items Results Section */}
          {totalDiscoveredCount > 0 && (
            <div className="space-y-4">
              
              {/* Results Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">
                    Found {totalDiscoveredCount} Prospect Targets
                  </span>
                  <span className="text-[11px] text-slate-400">
                    ({selectedOppIds.size + selectedPrimeIds.size + selectedAgencyIds.size} selected)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 rounded-lg text-xs transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-2.5 py-1 text-slate-400 hover:text-slate-200 text-xs transition-colors cursor-pointer"
                  >
                    Deselect
                  </button>
                  <button
                    type="button"
                    disabled={totalSelectedCount === 0}
                    onClick={handleImportSelected}
                    className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Import {totalSelectedCount} Selected to Database</span>
                  </button>
                </div>
              </div>

              {/* 1. Solicitations & Grants Preview */}
              {discoveredOpps.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-300 font-bold text-xs uppercase tracking-wider">
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>Discovered Active Solicitations ({discoveredOpps.length})</span>
                  </div>

                  <div className="space-y-2.5">
                    {discoveredOpps.map(opp => {
                      const isSelected = selectedOppIds.has(opp.id);
                      return (
                        <div
                          key={opp.id}
                          onClick={() => handleToggleOppSelection(opp.id)}
                          className={`p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/10 border-amber-500/60 shadow-xs'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleOppSelection(opp.id)}
                              onClick={e => e.stopPropagation()}
                              className="mt-1 w-4 h-4 rounded text-amber-500 focus:ring-amber-400 bg-slate-900 border-slate-700"
                            />

                            <div className="flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-amber-400">
                                    {opp.solicitationNumber}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                                    {opp.agency}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    {opp.setAside}
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 text-xs">
                                  <span className="font-bold text-emerald-400 font-mono">
                                    {opp.formattedValue || `$${(opp.estimatedValueUsd / 1000000).toFixed(2)}M`}
                                  </span>
                                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                                    <Calendar className="w-3 h-3 text-slate-500" />
                                    Due: {opp.responseDeadline}
                                  </span>
                                </div>
                              </div>

                              <h4 className="text-sm font-bold text-white">{opp.title}</h4>
                              <p className="text-xs text-slate-400 line-clamp-2">{opp.description}</p>

                              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                                <span className="text-slate-500">Key Tech:</span>
                                {opp.targetTechStack.map(tech => (
                                  <span key={tech} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                                    {tech}
                                  </span>
                                ))}
                                <span className="ml-auto text-amber-300 font-semibold">
                                  Match Score: {opp.matchScore || 90}%
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Prime Contractors Preview */}
              {discoveredPrimes.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2 text-slate-300 font-bold text-xs uppercase tracking-wider">
                    <Building2 className="w-4 h-4 text-blue-400" />
                    <span>Discovered Prime Contractors ({discoveredPrimes.length})</span>
                  </div>

                  <div className="space-y-2.5">
                    {discoveredPrimes.map(prime => {
                      const isSelected = selectedPrimeIds.has(prime.id);
                      return (
                        <div
                          key={prime.id}
                          onClick={() => handleTogglePrimeSelection(prime.id)}
                          className={`p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-blue-500/10 border-blue-500/60 shadow-xs'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleTogglePrimeSelection(prime.id)}
                              onClick={e => e.stopPropagation()}
                              className="mt-1 w-4 h-4 rounded text-blue-500 focus:ring-blue-400 bg-slate-900 border-slate-700"
                            />

                            <div className="flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <h4 className="text-sm font-bold text-white">{prime.name}</h4>
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">
                                    Tier #{prime.tierRank} Prime
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {prime.annualFederalRevenue} Fed Rev
                                  </span>
                                </div>

                                <span className="text-xs font-semibold text-emerald-400">
                                  Small Business Goal: {prime.smallBusinessGoals?.overallPercentage || 38}%
                                </span>
                              </div>

                              <p className="text-xs text-slate-400 line-clamp-2">{prime.overview}</p>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400 border-t border-slate-800/80">
                                <div>
                                  SBLO: <strong className="text-slate-200">{prime.sbloContact?.name}</strong> ({prime.sbloContact?.title})
                                </div>
                                <span className="text-blue-400">{prime.sbloContact?.email}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Agency Innovation Units Preview */}
              {discoveredAgencies.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2 text-slate-300 font-bold text-xs uppercase tracking-wider">
                    <Users className="w-4 h-4 text-purple-400" />
                    <span>Discovered Federal Innovation Units ({discoveredAgencies.length})</span>
                  </div>

                  <div className="space-y-2.5">
                    {discoveredAgencies.map(agency => {
                      const isSelected = selectedAgencyIds.has(agency.id);
                      return (
                        <div
                          key={agency.id}
                          onClick={() => handleToggleAgencySelection(agency.id)}
                          className={`p-4 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-purple-500/10 border-purple-500/60 shadow-xs'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleAgencySelection(agency.id)}
                              onClick={e => e.stopPropagation()}
                              className="mt-1 w-4 h-4 rounded text-purple-500 focus:ring-purple-400 bg-slate-900 border-slate-700"
                            />

                            <div className="flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-purple-400">
                                    {agency.acronym}
                                  </span>
                                  <h4 className="text-sm font-bold text-white">{agency.name}</h4>
                                </div>

                                <span className="text-xs font-bold text-slate-300 font-mono">
                                  Budget: {agency.annualProcurementBudget}
                                </span>
                              </div>

                              <p className="text-xs text-slate-400 line-clamp-2">{agency.primaryMission}</p>

                              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                                <span className="text-slate-500">Key Programs:</span>
                                {agency.keyInnovationPrograms?.map(prog => (
                                  <span key={prog} className="px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 border border-purple-500/30">
                                    {prog}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-400">
            {totalDiscoveredCount > 0 ? (
              <span>
                {totalSelectedCount} of {totalDiscoveredCount} items selected for addition
              </span>
            ) : (
              <span>Ready to search live federal contract registries</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Close
            </button>

            {totalDiscoveredCount > 0 && (
              <button
                type="button"
                disabled={totalSelectedCount === 0}
                onClick={handleImportSelected}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Import {totalSelectedCount} Selected to Database</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
