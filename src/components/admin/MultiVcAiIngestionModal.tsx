import React, { useState, useMemo } from 'react';
import { Investor, InvestorPartner } from '../../types';
import { 
  X, Sparkles, Building2, Globe, MapPin, DollarSign, 
  CheckCircle2, AlertCircle, RefreshCw, Mail, ExternalLink, 
  Trash2, Plus, Copy, Check, ChevronDown, ChevronUp, Edit3, 
  Layers, Users, ArrowRight, ShieldCheck, Search
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  existingInvestors: Investor[];
  onCommitInvestors: (newInvestors: Investor[]) => Promise<void>;
}

const PRESET_SUGGESTIONS = [
  'Radical Ventures',
  'Benchmark',
  'Ribbit Capital',
  'Addition',
  'Initialized Capital',
  'Costanoa Ventures',
  'Spark Capital',
  'Felicis Ventures',
  'Craft Ventures',
  'Forerunner Ventures',
  'Lowercase Capital',
  'Greycroft',
  'First Round Capital',
  'Uncork Capital'
];

export default function MultiVcAiIngestionModal({
  isOpen,
  onClose,
  existingInvestors,
  onCommitInvestors
}: Props) {
  const [step, setStep] = useState<'input' | 'processing' | 'review'>('input');
  const [rawInput, setRawInput] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [includePartners, setIncludePartners] = useState(true);
  
  // Processing state
  const [progressStep, setProgressStep] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Review & Staged state
  const [stagedInvestors, setStagedInvestors] = useState<Investor[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [reviewSearchTerm, setReviewSearchTerm] = useState('');
  const [expandedPartnerCardId, setExpandedPartnerCardId] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [editingInvestor, setEditingInvestor] = useState<Investor | null>(null);

  // Parse entered names dynamically
  const parsedNames = useMemo(() => {
    if (!rawInput.trim()) return [];
    const lines = rawInput
      .split(/[\n,;]+/)
      .map(line => line.replace(/^[\s*•\-\d.)]+/, '').trim())
      .filter(line => line.length > 1);

    // Deduplicate within the input list case-insensitively
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const name of lines) {
      const lower = name.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        unique.push(name);
      }
    }
    return unique;
  }, [rawInput]);

  // Cross-reference parsed names against the existing investor database
  const nameAnalysis = useMemo(() => {
    const existingNameMap = new Map<string, Investor>();
    for (const inv of existingInvestors) {
      if (inv.canonicalName) {
        existingNameMap.set(inv.canonicalName.toLowerCase().trim(), inv);
      }
      if (inv.id) {
        existingNameMap.set(inv.id.toLowerCase().trim(), inv);
      }
    }

    const missing: string[] = [];
    const existing: Array<{ name: string; match: Investor }> = [];

    for (const name of parsedNames) {
      const lower = name.toLowerCase().trim();
      const matched = existingNameMap.get(lower);
      if (matched) {
        existing.push({ name, match: matched });
      } else {
        missing.push(name);
      }
    }

    return { missing, existing };
  }, [parsedNames, existingInvestors]);

  if (!isOpen) return null;

  const handleAddPreset = (name: string) => {
    if (parsedNames.some(n => n.toLowerCase() === name.toLowerCase())) return;
    setRawInput(prev => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}\n${name}` : name;
    });
  };

  const handleClear = () => {
    setRawInput('');
    setErrorMessage(null);
  };

  const handleLoadSample = () => {
    setRawInput(
      ['Radical Ventures', 'Benchmark', 'Ribbit Capital', 'Addition', 'Initialized Capital'].join('\n')
    );
    setErrorMessage(null);
  };

  const handleStartFleshOut = async (namesToFleshOut?: string[]) => {
    const targets = namesToFleshOut || (nameAnalysis.missing.length > 0 ? nameAnalysis.missing : parsedNames);
    if (targets.length === 0) {
      setErrorMessage('Please enter at least one venture capital firm name.');
      return;
    }

    setStep('processing');
    setErrorMessage(null);
    setProgressPercent(15);
    setProgressStep(`Initiating deep intelligence research on ${targets.length} missing VC firm(s)...`);

    try {
      const clientBatchSize = 3;
      const totalBatches = Math.ceil(targets.length / clientBatchSize);
      const allResults: Investor[] = [];

      for (let b = 0; b < totalBatches; b++) {
        const batchNames = targets.slice(b * clientBatchSize, (b + 1) * clientBatchSize);
        const percent = Math.round(((b + 0.3) / totalBatches) * 100);
        setProgressPercent(percent);
        setProgressStep(
          `Batch ${b + 1} of ${totalBatches}: Gathering official domains, check sizes, and partners for ${batchNames.join(', ')}...`
        );

        const response = await fetch('/api/gemini/flesh-out-vcs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            names: batchNames,
            options: {
              includePartners,
              locationHint: locationHint.trim() || undefined
            }
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Server responded with status ${response.status}`);
        }

        const data = await response.json();
        if (Array.isArray(data.results)) {
          allResults.push(...data.results);
        }
      }

      setProgressPercent(100);
      setProgressStep(`Successfully fleshed out ${allResults.length} venture capital firm(s)!`);

      setStagedInvestors(allResults);
      setSelectedIds(new Set(allResults.map(i => i.id)));
      setStep('review');
    } catch (err: any) {
      console.error('Flesh out error:', err);
      setErrorMessage(err.message || 'Failed to flesh out VCs with AI. Please retry.');
      setStep('input');
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(stagedInvestors.map(i => i.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleRemoveStaged = (id: string) => {
    setStagedInvestors(prev => prev.filter(i => i.id !== id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleSaveEditedInvestor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvestor) return;
    setStagedInvestors(prev =>
      prev.map(inv => (inv.id === editingInvestor.id ? editingInvestor : inv))
    );
    setEditingInvestor(null);
  };

  const handleCommit = async () => {
    const toCommit = stagedInvestors.filter(inv => selectedIds.has(inv.id));
    if (toCommit.length === 0) {
      setErrorMessage('Please select at least one VC to commit to the database.');
      return;
    }

    setIsCommitting(true);
    try {
      await onCommitInvestors(toCommit);
      onClose();
    } catch (err: any) {
      console.error('Failed to commit investors:', err);
      setErrorMessage(err.message || 'Failed to save investors to database.');
      setIsCommitting(false);
    }
  };

  const filteredStagedInvestors = stagedInvestors.filter(inv => {
    if (!reviewSearchTerm.trim()) return true;
    const term = reviewSearchTerm.toLowerCase();
    return (
      inv.canonicalName.toLowerCase().includes(term) ||
      (inv.headquarters && inv.headquarters.toLowerCase().includes(term)) ||
      (inv.sectors && inv.sectors.some(s => s.toLowerCase().includes(term))) ||
      (inv.stages && inv.stages.some(s => s.toLowerCase().includes(term))) ||
      (inv.partners && inv.partners.some(p => p.name.toLowerCase().includes(term)))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col border border-slate-200 overflow-hidden text-slate-900">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-4.5 flex justify-between items-center shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-600/30">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg tracking-tight">Multi-VC AI Ingestion</h3>
                <span className="bg-purple-900/80 text-purple-200 border border-purple-700/80 text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded">
                  RainMaker Copilot
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-0.5">
                Add missing VC firm names. RainMaker automatically researches websites, check sizes, investment thesis, and verified partner contact details.
              </p>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {errorMessage && (
            <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3.5 rounded-xl flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Multi-Name Entry Form */}
          {step === 'input' && (
            <div className="space-y-5">
              {/* Instructions banner */}
              <div className="bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border border-purple-200/80 rounded-xl p-4 text-xs text-slate-700 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-slate-900">
                    Effortless Multi-Firm Ingestion
                  </p>
                  <p className="text-slate-600 leading-relaxed text-[11px]">
                    Paste a list of VC names (one per line or comma-separated). You don't need to manually lookup websites, HQ locations, check sizes, or partner emails—RainMaker’s Gemini search grounding gathers and structures all intelligence in real time.
                  </p>
                </div>
              </div>

              {/* Textarea Multi-Name Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-purple-600" />
                    Enter VC Firm Names <span className="text-slate-400 font-normal">(one per line or comma-separated)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="text-[11px] text-purple-700 hover:text-purple-900 font-semibold cursor-pointer underline"
                    >
                      Load Sample
                    </button>
                    {rawInput && (
                      <button
                        type="button"
                        onClick={handleClear}
                        className="text-[11px] text-slate-400 hover:text-rose-600 font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={rawInput}
                  onChange={e => setRawInput(e.target.value)}
                  placeholder={`e.g.\nRadical Ventures\nBenchmark\nRibbit Capital\nAddition\nInitialized Capital\nCostanoa Ventures`}
                  className="w-full px-3.5 py-3 border border-slate-300 rounded-xl text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-slate-50/50"
                />

                {/* Parsing Status Bar */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700">
                      {parsedNames.length} firm{parsedNames.length !== 1 ? 's' : ''} detected
                    </span>
                    {nameAnalysis.missing.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        <Sparkles className="w-3 h-3 text-emerald-600" />
                        {nameAnalysis.missing.length} new / missing from database
                      </span>
                    )}
                    {nameAnalysis.existing.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3 text-amber-600" />
                        {nameAnalysis.existing.length} already in database
                      </span>
                    )}
                  </div>
                </div>

                {/* Visual Name Chips Preview */}
                {parsedNames.length > 0 && (
                  <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 block uppercase tracking-wider">
                      Firm Detection & Database Match:
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {parsedNames.map((name, idx) => {
                        const isExisting = nameAnalysis.existing.some(e => e.name.toLowerCase() === name.toLowerCase());
                        return (
                          <span
                            key={idx}
                            className={`text-xs px-2.5 py-1 rounded-lg border font-medium flex items-center gap-1.5 ${
                              isExisting
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : 'bg-purple-50 text-purple-900 border-purple-200 font-semibold'
                            }`}
                          >
                            {isExisting ? (
                              <CheckCircle2 className="w-3 h-3 text-amber-600" />
                            ) : (
                              <Sparkles className="w-3 h-3 text-purple-600" />
                            )}
                            {name}
                            <span className="text-[10px] text-slate-400">
                              {isExisting ? '(In DB)' : '(Missing)'}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Add Suggestions */}
              <div>
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-2">
                  Popular Top VCs Often Requested (Click to Add):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_SUGGESTIONS.map(preset => {
                    const isAdded = parsedNames.some(n => n.toLowerCase() === preset.toLowerCase());
                    return (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => handleAddPreset(preset)}
                        disabled={isAdded}
                        className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all flex items-center gap-1 cursor-pointer ${
                          isAdded
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                            : 'bg-white hover:bg-purple-50 hover:text-purple-700 text-slate-700 border-slate-200 shadow-2xs hover:border-purple-300'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Guidance / Settings */}
              <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Headquarters / Geography Hint <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={locationHint}
                    onChange={e => setLocationHint(e.target.value)}
                    placeholder="e.g. San Francisco, CA or New York, NY"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Helps disambiguate regional offices or names with multiple locations.
                  </span>
                </div>

                <div className="space-y-2 pt-1 sm:pt-4">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={includePartners}
                      onChange={e => setIncludePartners(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span>Extract Verified Key Partners & Contact Details</span>
                  </label>
                  <span className="text-[10px] text-slate-500 block pl-5">
                    Fleshes out general partners, work email patterns, LinkedIn URLs, and sector fit reasons.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Processing Progress */}
          {step === 'processing' && (
            <div className="py-14 flex flex-col items-center justify-center text-center space-y-4 max-w-md mx-auto">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-purple-100 border border-purple-200 flex items-center justify-center text-purple-600 shadow-lg">
                  <RefreshCw className="w-8 h-8 animate-spin text-purple-600" />
                </div>
                <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900">
                  RainMaker AI is Fleshing Out Venture Capital Profiles
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed max-w-sm">
                  {progressStep}
                </p>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
                <div
                  className="bg-gradient-to-r from-purple-600 to-indigo-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="text-[11px] font-mono text-purple-700 font-semibold">
                {progressPercent}% Complete
              </div>
            </div>
          )}

          {/* STEP 3: Staged Review & Curation Screen */}
          {step === 'review' && (
            <div className="space-y-4">
              {/* Staged Summary Bar */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-emerald-950 text-sm">
                      {stagedInvestors.length} VC Firm{stagedInvestors.length !== 1 ? 's' : ''} Fleshed Out & Ready
                    </h4>
                    <p className="text-emerald-700 text-[11px]">
                      {selectedIds.size} of {stagedInvestors.length} firms selected to commit to the global database.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Deselect All
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('input')}
                    className="px-2.5 py-1 text-purple-700 hover:text-purple-900 font-semibold cursor-pointer underline text-xs"
                  >
                    + Add More
                  </button>
                </div>
              </div>

              {/* Search Filter in Staged List */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter fleshed out VCs by firm name, sector, stage, partner..."
                  value={reviewSearchTerm}
                  onChange={e => setReviewSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white"
                />
              </div>

              {/* Cards for each Fleshed Out Investor */}
              <div className="space-y-3.5">
                {filteredStagedInvestors.map((inv) => {
                  const isSelected = selectedIds.has(inv.id);
                  const isExpanded = expandedPartnerCardId === inv.id;

                  return (
                    <div
                      key={inv.id}
                      className={`border rounded-xl transition-all ${
                        isSelected
                          ? 'border-purple-300 bg-purple-50/20 shadow-xs'
                          : 'border-slate-200 bg-white opacity-60'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(inv.id)}
                            className="mt-1 rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-sm text-slate-900">
                                {inv.canonicalName}
                              </h4>
                              {inv.website && (
                                <a
                                  href={inv.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-blue-600 hover:text-blue-800 font-mono flex items-center gap-1 hover:underline"
                                  title={`Visit ${inv.website}`}
                                >
                                  <Globe className="w-3 h-3 text-blue-500" />
                                  {inv.website.replace(/^https?:\/\/(www\.)?/, '')}
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                                Score: {inv.activityScore || 90}/100
                              </span>
                              {inv.totalAUM && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                                  AUM: {inv.totalAUM}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                {inv.headquarters || 'United States'}
                              </span>
                              {inv.initialCheckMin && inv.initialCheckMax && (
                                <span className="flex items-center gap-1 font-mono text-emerald-700 font-semibold">
                                  <DollarSign className="w-3 h-3 text-emerald-600" />
                                  Check: ${(inv.initialCheckMin / 1000000).toFixed(1)}M – ${(inv.initialCheckMax / 1000000).toFixed(1)}M
                                </span>
                              )}
                              {inv.leadPreference && (
                                <span className="text-[11px] text-slate-600">
                                  Preference: <strong className="text-slate-800">{inv.leadPreference}</strong>
                                </span>
                              )}
                            </div>

                            {/* Stages & Sectors */}
                            <div className="flex flex-wrap gap-1 mt-2.5">
                              {(inv.stages || []).map((stage, sIdx) => (
                                <span
                                  key={sIdx}
                                  className="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium"
                                >
                                  {stage}
                                </span>
                              ))}
                              {(inv.sectors || []).map((sec, secIdx) => (
                                <span
                                  key={secIdx}
                                  className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                                >
                                  {sec}
                                </span>
                              ))}
                            </div>

                            {/* Thesis Summary */}
                            {inv.aiResearchSummary && (
                              <p className="text-xs text-slate-600 mt-2.5 leading-relaxed line-clamp-2">
                                {inv.aiResearchSummary}
                              </p>
                            )}

                            {/* Notable Portfolio */}
                            {inv.notablePortfolio && inv.notablePortfolio.length > 0 && (
                              <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                                <span className="font-semibold text-slate-700">Portfolio:</span>
                                {inv.notablePortfolio.slice(0, 6).map((comp, cIdx) => (
                                  <span key={cIdx} className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-medium">
                                    {comp}
                                  </span>
                                ))}
                                {inv.notablePortfolio.length > 6 && (
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    +{inv.notablePortfolio.length - 6} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action buttons on card */}
                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                          <button
                            type="button"
                            onClick={() => setEditingInvestor({ ...inv })}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit this record"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStaged(inv.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove from import"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Partner Contact Details Section */}
                      {inv.partners && inv.partners.length > 0 && (
                        <div className="border-t border-slate-200/80 bg-slate-50/70 p-3 rounded-b-xl">
                          <div
                            onClick={() =>
                              setExpandedPartnerCardId(isExpanded ? null : inv.id)
                            }
                            className="flex items-center justify-between cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900"
                          >
                            <span className="flex items-center gap-1.5 text-purple-900 font-bold">
                              <Users className="w-3.5 h-3.5 text-purple-600" />
                              Verified Decision Makers & Contact Details ({inv.partners.length}):
                            </span>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500">
                              <span>{isExpanded ? 'Collapse' : 'View Partners'}</span>
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="mt-2.5 space-y-2 pt-2 border-t border-slate-200 animate-in fade-in duration-150">
                              {inv.partners.map((partner, pIdx) => (
                                <div
                                  key={partner.id || pIdx}
                                  className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-slate-900">{partner.name}</span>
                                      <span className="text-[10px] text-slate-500 font-medium bg-slate-100 px-1.5 py-0.5 rounded">
                                        {partner.title}
                                      </span>
                                      {partner.isLeadPartner && (
                                        <span className="text-[9px] uppercase font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                          Lead Partner
                                        </span>
                                      )}
                                    </div>
                                    {partner.bio && (
                                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                                        {partner.bio}
                                      </p>
                                    )}
                                    {partner.fitReason && (
                                      <p className="text-[11px] text-purple-700 font-medium mt-0.5">
                                        Focus: {partner.fitReason}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                    {partner.email && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopyEmail(partner.email!)}
                                        className="text-[11px] font-mono px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                        title="Click to copy email"
                                      >
                                        <Mail className="w-3 h-3 text-slate-500" />
                                        <span>{partner.email}</span>
                                        {copiedEmail === partner.email ? (
                                          <Check className="w-3 h-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="w-2.5 h-2.5 text-slate-400" />
                                        )}
                                      </button>
                                    )}

                                    {partner.linkedInUrl && (
                                      <a
                                        href={partner.linkedInUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 flex items-center gap-1 cursor-pointer transition-colors"
                                        title="View LinkedIn Profile"
                                      >
                                        <span>LinkedIn</span>
                                        <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            {step === 'input' && (
              <span>
                {nameAnalysis.missing.length > 0 ? (
                  <strong className="text-purple-700 font-bold">{nameAnalysis.missing.length} missing VC firm(s) ready to flesh out.</strong>
                ) : (
                  'Enter names above or pick suggestions.'
                )}
              </span>
            )}
            {step === 'review' && (
              <span>
                Ready to commit <strong className="text-slate-900 font-bold">{selectedIds.size}</strong> verified VC profile(s) into database.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {step === 'input' && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleStartFleshOut()}
                  disabled={parsedNames.length === 0}
                  className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/30 flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Flesh Out with RainMaker AI ({parsedNames.length})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {step === 'review' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('input')}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Back to List
                </button>
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={selectedIds.size === 0 || isCommitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isCommitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Committing to Database...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Commit {selectedIds.size} VC{selectedIds.size !== 1 ? 's' : ''} to Database</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Quick Edit Sub-Modal for Staged Investor */}
        {editingInvestor && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto border border-slate-200">
              <div className="flex justify-between items-center p-4 border-b border-slate-100">
                <h4 className="font-bold text-sm text-slate-900">Edit Staged VC: {editingInvestor.canonicalName}</h4>
                <button
                  onClick={() => setEditingInvestor(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-full"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveEditedInvestor} className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Firm Name</label>
                  <input
                    type="text"
                    value={editingInvestor.canonicalName}
                    onChange={e => setEditingInvestor({ ...editingInvestor, canonicalName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Website</label>
                  <input
                    type="text"
                    value={editingInvestor.website || ''}
                    onChange={e => setEditingInvestor({ ...editingInvestor, website: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Headquarters</label>
                  <input
                    type="text"
                    value={editingInvestor.headquarters || ''}
                    onChange={e => setEditingInvestor({ ...editingInvestor, headquarters: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Min Check ($)</label>
                    <input
                      type="number"
                      value={editingInvestor.initialCheckMin || 0}
                      onChange={e => setEditingInvestor({ ...editingInvestor, initialCheckMin: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Max Check ($)</label>
                    <input
                      type="number"
                      value={editingInvestor.initialCheckMax || 0}
                      onChange={e => setEditingInvestor({ ...editingInvestor, initialCheckMax: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stages (comma separated)</label>
                  <input
                    type="text"
                    value={(editingInvestor.stages || []).join(', ')}
                    onChange={e => setEditingInvestor({ ...editingInvestor, stages: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sectors (comma separated)</label>
                  <input
                    type="text"
                    value={(editingInvestor.sectors || []).join(', ')}
                    onChange={e => setEditingInvestor({ ...editingInvestor, sectors: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingInvestor(null)}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-blue-600 text-white font-semibold rounded-lg text-xs"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
