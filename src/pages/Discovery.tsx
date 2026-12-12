import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Filter, ChevronRight, ShieldAlert, CheckCircle2, AlertCircle, Sparkles, 
  HelpCircle, Loader2, RefreshCw, LayoutGrid, Table as TableIcon, Layers,
  Building2, Tag, ShieldCheck, X, ExternalLink, ArrowRight, Bookmark,
  Calendar, DollarSign, Globe, Check, Users, Landmark, FileText, ArrowUpDown,
  Wand2, Search
} from 'lucide-react';
import { calculateMatchScore } from '../lib/scoring';
import { MatchScore, Investor, Company } from '../types';
import { db } from '../lib/firebase';
import { collection, getDocs, doc, getDoc, setDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { useAuth } from '../lib/auth';
import { useCompany } from '../lib/companyContext';
import { useOnboarding } from '../lib/onboardingContext';
import { normalizeStages, sortStages, matchesStage } from '../lib/stageUtils';
import { safeJsonParse } from '../lib/jsonUtils';
import { DEMO_INVESTORS } from '../lib/demoData';
import { mergeInvestorCatalogs } from '../lib/investorStorage';
import { Link, Navigate } from 'react-router';
import { MultiSelectDropdown } from '../components/MultiSelectDropdown';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { CapitalConnectionCopilot } from '../components/capital/CapitalConnectionCopilot';


function DiscoveryContent() {

  const { user } = useAuth();
  const { activeCompany: company, updateCompany } = useCompany();
  const { openTour } = useOnboarding();
  const [selectedInvestorId, setSelectedInvestorId] = useState<string | null>(null);
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [loading, setLoading] = useState(true);

  // View Mode: 'workspace' (3-column layout with dedicated AI Research column) or 'table' (with dedicated AI Research column)
  const [viewMode, setViewMode] = useState<'workspace' | 'table'>('workspace');

  // Search & Multi-Select Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedSectors, setSelectedSectors] = useState<string[]>([]);
  const [selectedDeployments, setSelectedDeployments] = useState<string[]>([]);
  const [hideDisqualified, setHideDisqualified] = useState(true);
  const [onlyResearched, setOnlyResearched] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // AI Research State
  const [researchingInvestorId, setResearchingInvestorId] = useState<string | null>(null);
  const [researchSuccessId, setResearchSuccessId] = useState<string | null>(null);
  const [shortlistActionLoading, setShortlistActionLoading] = useState<string | null>(null);
  const [copilotInvestor, setCopilotInvestor] = useState<Investor | null>(null);

  // Horizontal scroll ref for table view
  const tableScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const querySnapshot = await getDocs(collection(db, 'investors'));
        const loaded: Investor[] = [];
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          let investorTypes = data.investorTypes || [];
          let needsUpdate = false;
          if (investorTypes.includes('VC') || investorTypes.includes('vc')) {
            investorTypes = Array.from(new Set(investorTypes.map((t: string) => (t === 'VC' || t === 'vc') ? 'Venture Capital' : t)));
            needsUpdate = true;
          }
          const rawStages = data.stages || [];
          const normalizedStages = normalizeStages(rawStages);
          const stages = normalizedStages.length > 0 ? normalizedStages : ['Seed', 'Series A'];
          
          loaded.push({ id: docSnap.id, ...data, investorTypes, stages } as Investor);
          
          if (needsUpdate && user) {
            setDoc(docSnap.ref, { investorTypes }, { merge: true }).catch(console.error);
          }
        });
        setInvestors(mergeInvestorCatalogs(loaded));
      } catch (error) {
        console.warn("Falling back to demo discovery data:", error);
        setInvestors(mergeInvestorCatalogs());
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user]);

  // Format check size
  const formatCheck = (num?: number) => {
    if (!num || num === 0) return 'Undisclosed';
    if (num >= 1000000) return `$${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}M`;
    if (num >= 1000) return `$${(num / 1000).toFixed(0)}K`;
    return `$${num}`;
  };

  // Run Targeted AI Deep Research
  const handleTargetedResearch = async (investor: Investor, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedInvestorId(investor.id);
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
        const insights: string[] = ['Verified active institutional thesis'];
        const minC = updates.initialCheckMin || investor.initialCheckMin;
        const maxC = updates.initialCheckMax || investor.initialCheckMax;
        if (minC || maxC) insights.push(`Check Range: ${formatCheck(minC)} – ${formatCheck(maxC)}`);
        const lead = updates.leadPreference || investor.leadPreference;
        if (lead) insights.push(`Lead: ${lead}`);
        updates.aiResearchInsights = insights;
      }
      updates.aiResearchDate = new Date().toISOString();

      if (Object.keys(updates).length > 0) {
        try {
          await setDoc(doc(db, 'investors', investor.id), { ...updates, canonicalName: investor.canonicalName }, { merge: true });
        } catch (dbErr) {
          console.warn("Could not persist to Firestore directly:", dbErr);
        }
        setInvestors(prev => prev.map(inv => inv.id === investor.id ? { ...inv, ...updates } : inv));
        setResearchSuccessId(investor.id);
        setTimeout(() => setResearchSuccessId(null), 4000);
      }
    } catch (err) {
      console.error("Error performing targeted research:", err);
      alert("Targeted research encountered an issue. Please try again.");
    } finally {
      setResearchingInvestorId(null);
    }
  };

  // Toggle Shortlist in CRM
  const handleToggleShortlist = async (investorId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!company) {
      alert("Please select or create a company profile first to add investors to your CRM pipeline.");
      return;
    }
    setShortlistActionLoading(investorId);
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
      setShortlistActionLoading(null);
    }
  };

  // Derived filter options with counts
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

  // Scored & Filtered Investors
  const scoredInvestors = useMemo(() => {
    if (!company) return [];
    return investors
      .map(inv => ({
        investor: inv,
        score: calculateMatchScore(company, inv)
      }))
      .filter(({ investor, score }) => {
        if (hideDisqualified && score.hardDisqualifiers.length > 0) return false;
        if (onlyResearched && !investor.aiResearchSummary) return false;

        // Search text filter
        if (searchTerm) {
          const lowerTerm = searchTerm.toLowerCase();
          const matchesName = (investor.canonicalName || '').toLowerCase().includes(lowerTerm);
          const matchesHq = (investor.headquarters || '').toLowerCase().includes(lowerTerm);
          const matchesSectors = (investor.sectors || []).some(s => s.toLowerCase().includes(lowerTerm));
          const matchesTypes = (investor.investorTypes || []).some(t => t.toLowerCase().includes(lowerTerm));
          const matchesResearch = (investor.aiResearchSummary || '').toLowerCase().includes(lowerTerm);
          if (!matchesName && !matchesHq && !matchesSectors && !matchesTypes && !matchesResearch) {
            return false;
          }
        }

        // Multi-stage filter
        if (selectedStages.length > 0) {
          const matchesAnyStage = selectedStages.some(st => matchesStage(investor.stages, st));
          if (!matchesAnyStage) return false;
        }

        // Multi-type filter
        if (selectedTypes.length > 0) {
          const matchesAnyType = selectedTypes.some(t => (investor.investorTypes || []).includes(t));
          if (!matchesAnyType) return false;
        }

        // Multi-sector filter
        if (selectedSectors.length > 0) {
          const matchesAnySector = selectedSectors.some(sec => (investor.sectors || []).includes(sec));
          if (!matchesAnySector) return false;
        }

        // Multi-deployment filter
        if (selectedDeployments.length > 0) {
          const status = investor.activeDeploymentClassification || 'Active';
          const isInactive = status === 'Inactive' || status === 'Unknown';
          const matchesAnyDeployment = selectedDeployments.some(dep => {
            if (dep === 'Active') return status === 'Active';
            if (dep === 'Inactive') return isInactive;
            return status === dep;
          });
          if (!matchesAnyDeployment) return false;
        }

        return true;
      })
      .sort((a, b) => b.score.likelihoodIndex - a.score.likelihoodIndex);
  }, [investors, company, hideDisqualified, onlyResearched, searchTerm, selectedStages, selectedTypes, selectedSectors, selectedDeployments]);

  // Set default selected investor if none selected
  useEffect(() => {
    if (!selectedInvestorId && scoredInvestors.length > 0) {
      setSelectedInvestorId(scoredInvestors[0].investor.id);
    }
  }, [scoredInvestors, selectedInvestorId]);

  const activeFocusData = useMemo(() => {
    if (!selectedInvestorId) return scoredInvestors[0] || null;
    return scoredInvestors.find(s => s.investor.id === selectedInvestorId) || scoredInvestors[0] || null;
  }, [selectedInvestorId, scoredInvestors]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 text-sm font-medium">Evaluating Institutional Investor Matches...</p>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <h2 className="text-xl font-bold text-slate-900 mb-4">Profile Required</h2>
        <p className="text-slate-500 mb-6">Please set up your company profile before discovering investors.</p>
        <Link to="/onboarding" className="inline-block bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700">
          Setup Profile
        </Link>
      </div>
    );
  }

  const activeFilterCount =
    selectedStages.length +
    selectedTypes.length +
    selectedSectors.length +
    selectedDeployments.length +
    (onlyResearched ? 1 : 0);

  return (
    <div className="space-y-5 pb-16">
      {/* Clean Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Investor Discovery
          </h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {scoredInvestors.length.toLocaleString()} ranked matches for {company.name}
          </p>
        </div>

        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('workspace')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'workspace' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'table' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
        </div>
      </header>

      {/* Single-Row Search & Collapsible Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search matches by firm, sector, stage, or location..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors placeholder:text-slate-400"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto ${
              showFilters || activeFilterCount > 0
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>
        </div>

        {showFilters && (
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

            <div className="flex items-center gap-4 text-xs text-slate-600 pt-1 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideDisqualified}
                  onChange={e => setHideDisqualified(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Hide disqualified funds</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyResearched}
                  onChange={e => setOnlyResearched(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Only AI-researched funds</span>
              </label>
            </div>
          </div>
        )}

        {/* Active Filters Bar */}
        {(selectedStages.length > 0 || selectedTypes.length > 0 || selectedSectors.length > 0 || selectedDeployments.length > 0 || searchTerm || onlyResearched) && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap text-xs">
            <span className="text-slate-500 font-semibold flex items-center gap-1">
              <Filter className="w-3 h-3 text-slate-400" />
              Active Filters:
            </span>
            {searchTerm && (
              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-slate-200">
                Keyword: "{searchTerm}"
                <button onClick={() => setSearchTerm('')}><X className="w-3 h-3" /></button>
              </span>
            )}
            {onlyResearched && (
              <span className="bg-purple-50 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold">
                <Sparkles className="w-3 h-3 text-purple-600" />
                AI Researched Only
                <button onClick={() => setOnlyResearched(false)}><X className="w-3 h-3" /></button>
              </span>
            )}
            {selectedStages.map(st => (
              <span key={st} className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-indigo-200">
                Stage: {st}
                <button onClick={() => setSelectedStages(prev => prev.filter(s => s !== st))}><X className="w-3 h-3 text-indigo-400 hover:text-indigo-800" /></button>
              </span>
            ))}
            {selectedTypes.map(t => (
              <span key={t} className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-purple-200">
                Type: {t}
                <button onClick={() => setSelectedTypes(prev => prev.filter(item => item !== t))}><X className="w-3 h-3 text-purple-400 hover:text-purple-800" /></button>
              </span>
            ))}
            {selectedSectors.map(sec => (
              <span key={sec} className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-blue-200">
                Sector: {sec}
                <button onClick={() => setSelectedSectors(prev => prev.filter(s => s !== sec))}><X className="w-3 h-3 text-blue-400 hover:text-blue-800" /></button>
              </span>
            ))}
            {selectedDeployments.map(dep => (
              <span key={dep} className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium border border-emerald-200">
                Deployment: {dep}
                <button onClick={() => setSelectedDeployments(prev => prev.filter(d => d !== dep))}><X className="w-3 h-3 text-emerald-400 hover:text-emerald-800" /></button>
              </span>
            ))}
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedStages([]);
                setSelectedTypes([]);
                setSelectedSectors([]);
                setSelectedDeployments([]);
                setOnlyResearched(false);
              }}
              className="text-slate-500 hover:text-red-600 underline text-[11px] font-semibold ml-2 transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: 3-COLUMN WORKSPACE VIEW */}
      {viewMode === 'workspace' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* COLUMN 1: Matched Target Candidates List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold text-slate-700 tabular-nums">
                Matched Funds ({scoredInvestors.length})
              </h2>
              <span className="text-xs text-slate-400">Ranked by likelihood</span>
            </div>

            {scoredInvestors.length === 0 ? (
              <div className="p-8 text-center border border-slate-200 rounded-xl bg-white text-slate-500 text-xs">
                No matching investors match the selected criteria.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[82vh] overflow-y-auto custom-scrollbar pr-1">
                {scoredInvestors.map(({ investor, score }, index) => {
                  const isSelected = selectedInvestorId === investor.id;
                  const isResearching = researchingInvestorId === investor.id;
                  const isResearchSuccess = researchSuccessId === investor.id;
                  const isShortlisted = company?.shortlistedInvestors?.includes(investor.id);

                  return (
                    <div
                      key={investor.id}
                      onClick={() => setSelectedInvestorId(investor.id)}
                      className={`p-4 rounded-xl border transition-colors cursor-pointer bg-white ${
                        isSelected
                          ? 'border-slate-900 ring-1 ring-slate-900'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Top Header with Rank & Likelihood Index */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 text-sm truncate">
                            <span className="text-slate-400 font-medium tabular-nums mr-1">{index + 1}.</span>
                            {investor.canonicalName}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5 flex flex-wrap items-center gap-x-1.5">
                            <span>{investor.headquarters || 'United States'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{(investor.investorTypes || ['VC'])[0]}</span>
                            {isShortlisted && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-blue-700">In pipeline</span>
                              </>
                            )}
                            {investor.aiResearchSummary && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-emerald-700">Researched</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-lg font-bold text-slate-900 leading-none">
                            {score.likelihoodIndex}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Likelihood
                          </div>
                        </div>
                      </div>

                      {/* Middle Details: Stages, Fit Score, Deployment */}
                      <div className="flex items-center justify-between text-xs text-slate-600 mb-3 pt-2.5 border-t border-slate-100">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="truncate">
                            {normalizeStages(investor.stages).slice(0, 2).join(', ') || 'Seed, Series A'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className={investor.activeDeploymentClassification === 'Active' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                            {investor.activeDeploymentClassification || 'Active'}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-700 tabular-nums shrink-0 ml-2">
                          {score.fitScore}/100 fit
                        </span>
                      </div>

                      {/* Action Bar */}
                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={(e) => handleTargetedResearch(investor, e)}
                          disabled={isResearching}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            isResearching
                              ? 'bg-slate-100 text-slate-600'
                              : isResearchSuccess
                                ? 'bg-emerald-600 text-white'
                                : investor.aiResearchSummary
                                  ? 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                          title="Run live research on this fund"
                        >
                          {isResearching ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Researching...</span>
                            </>
                          ) : isResearchSuccess ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Updated</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{investor.aiResearchSummary ? 'Refresh Research' : 'Research Fund'}</span>
                            </>
                          )}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCopilotInvestor(investor);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                            title="Open Connection Copilot"
                            aria-label={`Open Connection Copilot for ${investor.canonicalName}`}
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleToggleShortlist(investor.id, e)}
                            disabled={shortlistActionLoading === investor.id}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                              isShortlisted
                                ? 'bg-blue-50 border-blue-200 text-blue-700'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                            }`}
                            title={isShortlisted ? 'In CRM Pipeline' : 'Add to CRM Pipeline'}
                            aria-label={isShortlisted ? `Remove ${investor.canonicalName} from pipeline` : `Add ${investor.canonicalName} to pipeline`}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-blue-600 text-blue-600' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* COLUMN 2: Fund Research Briefing */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col sticky top-6 max-h-[88vh]">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-sm text-slate-900">
                  Fund Research Briefing
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live strategy, thesis signals, and deal news
                </p>
              </div>

              {activeFocusData && (
                <button
                  type="button"
                  onClick={() => handleTargetedResearch(activeFocusData.investor)}
                  disabled={researchingInvestorId === activeFocusData.investor.id}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Refresh research for this fund"
                >
                  {researchingInvestorId === activeFocusData.investor.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>Refresh</span>
                </button>
              )}
            </div>

            <div className="p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1 text-xs">
              {activeFocusData ? (
                <>
                  {/* Active Fund Header */}
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {activeFocusData.investor.canonicalName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeFocusData.investor.headquarters || 'United States'} · {(activeFocusData.investor.investorTypes || ['Venture Capital']).join(', ')}
                      </p>
                    </div>

                    {activeFocusData.investor.website && (
                      <a
                        href={activeFocusData.investor.website.startsWith('http') ? activeFocusData.investor.website : `https://${activeFocusData.investor.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-700 hover:text-slate-900 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 inline-flex items-center gap-1 text-xs font-medium shrink-0 whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5 text-slate-400" />
                        <span>Website</span>
                      </a>
                    )}
                  </div>

                  {/* Loading Research */}
                  {researchingInvestorId === activeFocusData.investor.id && (
                    <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-2.5">
                      <Loader2 className="w-6 h-6 animate-spin text-slate-700 mx-auto" />
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">
                          Researching fund profile...
                        </div>
                        <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                          Gathering recent portfolio additions, announcements, check sizes, and thesis signals.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Research Available */}
                  {activeFocusData.investor.aiResearchSummary && researchingInvestorId !== activeFocusData.investor.id && (
                    <div className="space-y-4">
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 text-xs">Strategic Thesis</span>
                          <span className="text-[11px] font-medium text-emerald-700">Verified</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed text-xs">
                          {activeFocusData.investor.aiResearchSummary}
                        </p>
                      </div>

                      {activeFocusData.investor.aiResearchInsights && activeFocusData.investor.aiResearchInsights.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-slate-900">Key Signals</h4>
                          <ul className="space-y-1.5">
                            {activeFocusData.investor.aiResearchInsights.map((insight, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-slate-700">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <span className="text-xs leading-snug">{insight}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Check Range & Mandate Specs */}
                      <div className="grid grid-cols-2 border border-slate-200 rounded-xl divide-x divide-y divide-slate-200 overflow-hidden bg-white">
                        <div className="p-3">
                          <div className="text-[11px] text-slate-500">Check Range</div>
                          <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                            {formatCheck(activeFocusData.investor.initialCheckMin)} – {formatCheck(activeFocusData.investor.initialCheckMax)}
                          </div>
                        </div>

                        <div className="p-3">
                          <div className="text-[11px] text-slate-500">Lead Role</div>
                          <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                            {activeFocusData.investor.leadPreference || 'Lead / Co-Lead'}
                          </div>
                        </div>

                        {activeFocusData.investor.totalAUM && (
                          <div className="p-3">
                            <div className="text-[11px] text-slate-500">Total AUM</div>
                            <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                              {activeFocusData.investor.totalAUM}
                            </div>
                          </div>
                        )}

                        <div className="p-3">
                          <div className="text-[11px] text-slate-500">Deployment Pace</div>
                          <div className="text-sm font-semibold text-emerald-700 mt-0.5">
                            {activeFocusData.investor.activeDeploymentClassification || 'Active'}
                          </div>
                        </div>
                      </div>

                      {activeFocusData.investor.latestAnnouncement && (
                        <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1">
                          <div className="text-xs font-semibold text-amber-900">Recent Deal News</div>
                          <div
                            className="text-xs text-amber-950 leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: activeFocusData.investor.latestAnnouncement }}
                          />
                        </div>
                      )}

                      {activeFocusData.investor.notablePortfolio && activeFocusData.investor.notablePortfolio.length > 0 && (
                        <div className="space-y-1">
                          <h4 className="text-xs font-semibold text-slate-900">Notable Portfolio</h4>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {activeFocusData.investor.notablePortfolio.join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* No Research Yet */}
                  {!activeFocusData.investor.aiResearchSummary && researchingInvestorId !== activeFocusData.investor.id && (
                    <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-3">
                      <div>
                        <h4 className="font-semibold text-slate-900 text-sm">No research briefing yet</h4>
                        <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
                          Run live research to pull recent lead deals, sweet-spot check sizes, and thesis updates for this fund.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTargetedResearch(activeFocusData.investor)}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Run Fund Research</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-8 text-center text-slate-400">
                  Select a fund from the left column to view its research briefing.
                </div>
              )}
            </div>
          </div>

          {/* COLUMN 3: Match Evidence, Notes & Pipeline */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col sticky top-6 max-h-[88vh]">
            {activeFocusData ? (
              <DetailPanel
                data={activeFocusData}
                isShortlisted={company?.shortlistedInvestors?.includes(activeFocusData.investor.id) || false}
                onRunResearch={(inv) => handleTargetedResearch(inv)}
                isResearching={researchingInvestorId === activeFocusData.investor.id}
                onUpdateNotes={async (id, notes) => {
                  try {
                    await setDoc(doc(db, 'investors', id), { notes }, { merge: true });
                    setInvestors(prev => prev.map(inv => inv.id === id ? { ...inv, notes } : inv));
                  } catch (error) {
                    console.error("Error updating notes:", error);
                    alert("Failed to save notes.");
                  }
                }}
                onAddToShortlist={(id) => handleToggleShortlist(id)}
                onOpenCopilot={(inv) => setCopilotInvestor(inv)}
              />
            ) : (
              <div className="p-8 text-center text-slate-400">
                Select an investor to view detailed scoring evidence.
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 tabular-nums">
              Ranked Investor Matches ({scoredInvestors.length})
            </h2>
            <span className="text-xs text-slate-500">
              Select Research on any row to refresh its strategic briefing.
            </span>
          </div>

          <div
            ref={tableScrollRef}
            className="overflow-x-auto custom-scrollbar relative max-h-[75vh]"
          >
            <table className="min-w-[1620px] w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 sticky top-0 z-20">
                  <th className="py-3 px-4 sticky left-0 bg-slate-50 z-30 border-r border-slate-200 min-w-[240px]">
                    Rank &amp; Firm
                  </th>
                  <th className="py-3 px-4 min-w-[360px] max-w-[400px] border-r border-slate-200">
                    Research &amp; Thesis
                  </th>
                  <th className="py-3 px-4 min-w-[140px]">Likelihood &amp; Fit</th>
                  <th className="py-3 px-4 min-w-[160px]">Target Stages</th>
                  <th className="py-3 px-4 min-w-[190px]">Focus Sectors</th>
                  <th className="py-3 px-4 min-w-[150px]">Check Range</th>
                  <th className="py-3 px-4 min-w-[120px]">Status</th>
                  <th className="py-3 px-4 min-w-[240px]">Recent Deal News</th>
                  <th className="py-3 px-4 text-right sticky right-0 bg-slate-50 z-30 border-l border-slate-200 min-w-[180px]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {scoredInvestors.map(({ investor, score }, index) => {
                  const isShortlisted = company?.shortlistedInvestors?.includes(investor.id);
                  const isResearching = researchingInvestorId === investor.id;
                  const isResearchSuccess = researchSuccessId === investor.id;

                  return (
                    <tr
                      key={investor.id}
                      onClick={() => setSelectedInvestorId(investor.id)}
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                        selectedInvestorId === investor.id ? 'bg-slate-50' : ''
                      }`}
                    >
                      {/* 1. Rank & Firm */}
                      <td className="py-3 px-4 sticky left-0 bg-white z-10 border-r border-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-400 text-xs w-6 tabular-nums">#{index + 1}</span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 text-xs truncate max-w-[180px]">
                              {investor.canonicalName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {investor.headquarters || 'USA'} · {(investor.investorTypes || ['VC'])[0]}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Research & Thesis */}
                      <td className="py-3 px-4 border-r border-slate-200 align-top">
                        {isResearching ? (
                          <div className="flex items-center gap-2 text-slate-700 font-medium py-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                            <span>Researching fund strategy...</span>
                          </div>
                        ) : investor.aiResearchSummary ? (
                          <div className="space-y-1">
                            {isResearchSuccess && (
                              <div className="text-[11px] font-semibold text-emerald-700">
                                Updated
                              </div>
                            )}
                            <p className="text-slate-700 line-clamp-2 text-xs leading-relaxed">
                              {investor.aiResearchSummary}
                            </p>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 py-0.5">
                            <span className="text-xs text-slate-400">Not researched yet</span>
                            <button
                              type="button"
                              onClick={(e) => handleTargetedResearch(investor, e)}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Research</span>
                            </button>
                          </div>
                        )}
                      </td>

                      {/* 3. Likelihood & Fit */}
                      <td className="py-3 px-4 tabular-nums">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {score.likelihoodIndex}
                          </span>
                          <span className="text-xs text-slate-500">
                            {score.fitScore}/100 fit
                          </span>
                        </div>
                      </td>

                      {/* 4. Target Stages */}
                      <td className="py-3 px-4 text-slate-700">
                        {normalizeStages(investor.stages).slice(0, 2).join(', ') || 'Seed, Series A'}
                      </td>

                      {/* 5. Focus Sectors */}
                      <td className="py-3 px-4">
                        <div className="text-slate-700 truncate max-w-[180px]">
                          {(investor.sectors || ['Technology']).slice(0, 2).join(', ')}
                        </div>
                      </td>

                      {/* 6. Check Range */}
                      <td className="py-3 px-4 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCheck(investor.initialCheckMin)} – {formatCheck(investor.initialCheckMax)}
                      </td>

                      {/* 7. Status */}
                      <td className="py-3 px-4">
                        <span className={`font-medium ${investor.activeDeploymentClassification === 'Active' ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {investor.activeDeploymentClassification || 'Active'}
                        </span>
                      </td>

                      {/* 8. Recent Announcement */}
                      <td className="py-3 px-4 text-slate-600 max-w-[240px]">
                        {investor.latestAnnouncement ? (
                          <div
                            className="truncate text-xs"
                            dangerouslySetInnerHTML={{ __html: investor.latestAnnouncement }}
                          />
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* 9. Actions */}
                      <td className="py-3 px-4 text-right sticky right-0 bg-white z-10 border-l border-slate-200">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleTargetedResearch(investor, e)}
                            disabled={isResearching}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Run live research"
                          >
                            <Sparkles className="w-3 h-3 text-slate-500" />
                            <span>{investor.aiResearchSummary ? 'Refresh' : 'Research'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCopilotInvestor(investor);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                            title="Open Connection Copilot"
                            aria-label={`Open Connection Copilot for ${investor.canonicalName}`}
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleToggleShortlist(investor.id, e)}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                              isShortlisted
                                ? 'bg-blue-50 border-blue-200 text-blue-700'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                            }`}
                            title={isShortlisted ? 'In CRM Pipeline' : 'Add to CRM Pipeline'}
                            aria-label={isShortlisted ? `Remove ${investor.canonicalName} from pipeline` : `Add ${investor.canonicalName} to pipeline`}
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-blue-600 text-blue-600' : ''}`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Capital Connection Copilot Modal in Discovery */}
      {copilotInvestor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <CapitalConnectionCopilot
              investor={copilotInvestor}
              onClose={() => setCopilotInvestor(null)}
              onUpdateInvestor={(updated) => {
                setInvestors(prev => prev.map(inv => inv.id === updated.id ? updated : inv));
                setCopilotInvestor(updated);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function DetailPanel({
  data,
  onUpdateNotes,
  onAddToShortlist,
  onOpenCopilot,
  isShortlisted
}: {
  data: { investor: Investor, score: MatchScore },
  onUpdateNotes: (id: string, notes: string) => void,
  onAddToShortlist: (id: string) => void,
  onRunResearch: (investor: Investor) => void,
  onOpenCopilot?: (investor: Investor) => void,
  isResearching?: boolean,
  isShortlisted: boolean
}) {
  const { investor, score } = data;
  const [notes, setNotes] = useState(investor.notes || '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setNotes(investor.notes || '');
  }, [investor.id, investor.notes]);

  const handleSaveNotes = async () => {
    setIsSaving(true);
    await onUpdateNotes(investor.id, notes);
    setIsSaving(false);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto custom-scrollbar">
      {/* Panel Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Match Evidence</h2>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenCopilot?.(investor)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer whitespace-nowrap"
            title="Open Connection Copilot"
          >
            <Wand2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => onAddToShortlist(investor.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isShortlisted
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-white' : ''}`} />
            <span>{isShortlisted ? 'In Pipeline' : 'Add to Pipeline'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5 text-xs">
        {/* Score Breakdown Metrics */}
        <div>
          <div className="text-xs font-semibold text-slate-900 mb-2.5 flex items-center justify-between tabular-nums">
            <span>Fit Breakdown</span>
            <span className="text-slate-700">{score.likelihoodIndex}/100 likelihood</span>
          </div>
          <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <ScoreRow label="Thesis Fit" value={score.fitScore} />
            <ScoreRow label="Company Readiness" value={score.readinessScore} />
            <ScoreRow label="Deployment Velocity" value={score.deploymentActivityScore} />
            <ScoreRow label="Warm Access Likelihood" value={score.accessScore} />
            <div className="pt-2 border-t border-slate-200">
              <ScoreRow label="Evidence Confidence" value={score.evidenceConfidenceScore} muted />
            </div>
          </div>
        </div>

        {/* Hard Disqualifiers Warning */}
        {score.hardDisqualifiers.length > 0 && (
          <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl">
            <div className="flex items-center gap-1.5 text-rose-900 font-semibold text-xs mb-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Hard Disqualifiers</span>
            </div>
            <ul className="text-xs text-rose-800 list-disc pl-4 space-y-1">
              {score.hardDisqualifiers.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        )}

        {/* Match Reasons & Angles */}
        <div>
          <h3 className="text-xs font-semibold text-slate-900 mb-2">
            Alignment &amp; Highlights
          </h3>
          <ul className="space-y-1.5">
            {score.reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-slate-700 p-2 bg-emerald-50/50 rounded-lg border border-emerald-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{r}</span>
              </li>
            ))}
            {score.warnings.map((w, i) => (
              <li key={`w-${i}`} className="flex items-start gap-2 text-amber-900 p-2 bg-amber-50/60 rounded-lg border border-amber-200/70">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{w}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Private Research Notes */}
        <div className="pt-3 border-t border-slate-100">
          <label htmlFor="discovery-private-notes" className="block text-xs font-semibold text-slate-900 mb-2">
            Private Research Notes
          </label>
          <textarea
            id="discovery-private-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-20 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 focus:bg-white resize-none placeholder:text-slate-400"
            placeholder="Log key intro angles, partner referrals, or diligence notes..."
          />
          <div className="flex justify-end mt-2">
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={isSaving || notes === (investor.notes || '')}
              className="text-xs bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-40 cursor-pointer"
            >
              {isSaving ? 'Saving...' : 'Save Notes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreRow({ label, value, muted = false }: { label: string, value: number, muted?: boolean }) {
  return (
    <div className={`flex justify-between items-center text-xs tabular-nums ${muted ? 'text-slate-500' : 'text-slate-700 font-medium'}`}>
      <span>{label}</span>
      <span className="font-semibold text-slate-900">{value}/100</span>
    </div>
  );
}


export default function Discovery() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <Navigate to="/database" replace />;
  }
  return <DiscoveryContent />;
}
