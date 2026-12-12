import React, { useState } from 'react';
import { 
  Target, Sparkles, Users, DollarSign, Clock, Building2, 
  Layers, Plus, Trash2, CheckCircle2, AlertCircle, Edit3, X, Zap, ChevronDown, ChevronUp, Briefcase, Shield
} from 'lucide-react';
import { CompanyICP, BuyerPersona, EntityType } from '../../types';

interface ICPConfigurationPanelProps {
  icp: CompanyICP;
  onChange: (updated: CompanyICP) => void;
  companyName?: string;
  oneLineDescription?: string;
  fullDescription?: string;
  sectors?: string | string[];
  entityType?: EntityType;
}

const COMMON_COMPANY_SIZES: Array<CompanyICP['companySizes'][number]> = [
  '1-10', '11-50', '51-200', '201-1000', '1000+'
];

const COMMON_INDUSTRIES = [
  'Enterprise SaaS', 'Cybersecurity', 'Financial Services', 'Healthcare & Life Sciences',
  'Defense & GovTech', 'E-commerce & Retail', 'Logistics & Supply Chain', 'DevTools & Cloud'
];

const COMMON_PAIN_PRESETS = [
  'Excessive manual configuration & engineering toil',
  'Complex compliance audit burdens (SOC2, HIPAA, FedRAMP)',
  'High cloud & data infrastructure run-rate costs',
  'Third-party software data leakage risks',
  'Slow cross-functional approval & review cycles'
];

const COMMON_TECH_PRESETS = [
  'Kubernetes', 'AWS', 'Google Cloud', 'Azure', 'Snowflake', 'Datadog', 'PostgreSQL', 'Salesforce'
];

export default function ICPConfigurationPanel({
  icp,
  onChange,
  companyName = '',
  oneLineDescription = '',
  fullDescription = '',
  sectors = [],
  entityType = 'company'
}: ICPConfigurationPanelProps) {
  const [calibrating, setCalibrating] = useState(false);
  const [calibrateError, setCalibrateError] = useState<string | null>(null);
  const [calibrateSuccess, setCalibrateSuccess] = useState(false);

  // New item input states
  const [newPain, setNewPain] = useState('');
  const [newTech, setNewTech] = useState('');
  const [customVertical, setCustomVertical] = useState('');
  const [newSignal, setNewSignal] = useState('');

  // B2C specific input states
  const [newAcquisitionChannel, setNewAcquisitionChannel] = useState('');
  const [newPsychographic, setNewPsychographic] = useState('');
  const [newB2cTrigger, setNewB2cTrigger] = useState('');
  const [newDemographicLocation, setNewDemographicLocation] = useState('');

  // Buyer Persona Modal / Drawer
  const [editingPersona, setEditingPersona] = useState<BuyerPersona | null>(null);
  const [showPersonaModal, setShowPersonaModal] = useState(false);

  const [isB2BExpanded, setIsB2BExpanded] = useState(true);
  const [isB2CExpanded, setIsB2CExpanded] = useState(true);

  // Handle Gemini ICP Calibration
  const handleAutoCalibrateICP = async () => {
    setCalibrating(true);
    setCalibrateError(null);
    setCalibrateSuccess(false);

    try {
      const res = await fetch('/api/gemini/generate-icp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          oneLineDescription,
          fullDescription,
          sectors: Array.isArray(sectors) ? sectors : typeof sectors === 'string' ? sectors.split(',').map(s => s.trim()) : []
        })
      });

      if (!res.ok) {
        throw new Error('Failed to auto-calibrate ICP from AI');
      }

      const data = await res.json();
      const generated = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;

      if (generated) {
        onChange({
          targetIndustries: Array.isArray(generated.targetIndustries) ? generated.targetIndustries : icp.targetIndustries,
          companySizes: Array.isArray(generated.companySizes) ? generated.companySizes : icp.companySizes,
          targetBuyerPersonas: Array.isArray(generated.targetBuyerPersonas) && generated.targetBuyerPersonas.length > 0 
            ? generated.targetBuyerPersonas 
            : icp.targetBuyerPersonas,
          coreValueProposition: generated.coreValueProposition || icp.coreValueProposition,
          painPointsSolved: Array.isArray(generated.painPointsSolved) ? generated.painPointsSolved : icp.painPointsSolved,
          targetACV: typeof generated.targetACV === 'number' ? generated.targetACV : icp.targetACV,
          techStackDependencies: Array.isArray(generated.techStackDependencies) ? generated.techStackDependencies : icp.techStackDependencies,
          salesCycleMonths: typeof generated.salesCycleMonths === 'number' ? generated.salesCycleMonths : icp.salesCycleMonths,
          willingnessToPaySignals: Array.isArray(generated.willingnessToPaySignals) ? generated.willingnessToPaySignals : icp.willingnessToPaySignals
        });
        setCalibrateSuccess(true);
        setTimeout(() => setCalibrateSuccess(false), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setCalibrateError(err.message || 'Error auto-calibrating ICP');
    } finally {
      setCalibrating(false);
    }
  };

  const toggleSize = (size: CompanyICP['companySizes'][number]) => {
    const exists = icp.companySizes.includes(size);
    const updated = exists 
      ? icp.companySizes.filter(s => s !== size)
      : [...icp.companySizes, size];
    onChange({ ...icp, companySizes: updated });
  };

  const toggleIndustry = (ind: string) => {
    const exists = icp.targetIndustries.includes(ind);
    const updated = exists
      ? icp.targetIndustries.filter(i => i !== ind)
      : [...icp.targetIndustries, ind];
    onChange({ ...icp, targetIndustries: updated });
  };

  const handleAddCustomVertical = () => {
    const val = customVertical.trim();
    if (!val) return;
    if (!icp.targetIndustries.includes(val)) {
      onChange({ ...icp, targetIndustries: [...(icp.targetIndustries || []), val] });
    }
    setCustomVertical('');
  };

  const addPainPoint = (pain: string) => {
    if (!pain.trim()) return;
    if (!icp.painPointsSolved.includes(pain.trim())) {
      onChange({ ...icp, painPointsSolved: [...icp.painPointsSolved, pain.trim()] });
    }
    setNewPain('');
  };

  const removePainPoint = (index: number) => {
    const updated = icp.painPointsSolved.filter((_, i) => i !== index);
    onChange({ ...icp, painPointsSolved: updated });
  };

  const addTechStack = (tech: string) => {
    if (!tech.trim()) return;
    if (!icp.techStackDependencies.includes(tech.trim())) {
      onChange({ ...icp, techStackDependencies: [...icp.techStackDependencies, tech.trim()] });
    }
    setNewTech('');
  };

  const removeTechStack = (index: number) => {
    const updated = icp.techStackDependencies.filter((_, i) => i !== index);
    onChange({ ...icp, techStackDependencies: updated });
  };

  const addSignal = () => {
    if (!newSignal.trim()) return;
    if (!icp.willingnessToPaySignals.includes(newSignal.trim())) {
      onChange({ ...icp, willingnessToPaySignals: [...icp.willingnessToPaySignals, newSignal.trim()] });
    }
    setNewSignal('');
  };

  const removeSignal = (index: number) => {
    const updated = icp.willingnessToPaySignals.filter((_, i) => i !== index);
    onChange({ ...icp, willingnessToPaySignals: updated });
  };

  const addAcquisitionChannel = () => {
    if (!newAcquisitionChannel.trim()) return;
    const current = icp.b2cAcquisitionChannels || [];
    if (!current.includes(newAcquisitionChannel.trim())) {
      onChange({ ...icp, b2cAcquisitionChannels: [...current, newAcquisitionChannel.trim()] });
    }
    setNewAcquisitionChannel('');
  };

  const removeAcquisitionChannel = (index: number) => {
    const current = icp.b2cAcquisitionChannels || [];
    onChange({ ...icp, b2cAcquisitionChannels: current.filter((_, i) => i !== index) });
  };

  const addPsychographic = () => {
    if (!newPsychographic.trim()) return;
    const current = icp.b2cPsychographics || [];
    if (!current.includes(newPsychographic.trim())) {
      onChange({ ...icp, b2cPsychographics: [...current, newPsychographic.trim()] });
    }
    setNewPsychographic('');
  };

  const removePsychographic = (index: number) => {
    const current = icp.b2cPsychographics || [];
    onChange({ ...icp, b2cPsychographics: current.filter((_, i) => i !== index) });
  };

  const addB2cTrigger = () => {
    if (!newB2cTrigger.trim()) return;
    const current = icp.b2cBuyingTriggers || [];
    if (!current.includes(newB2cTrigger.trim())) {
      onChange({ ...icp, b2cBuyingTriggers: [...current, newB2cTrigger.trim()] });
    }
    setNewB2cTrigger('');
  };

  const removeB2cTrigger = (index: number) => {
    const current = icp.b2cBuyingTriggers || [];
    onChange({ ...icp, b2cBuyingTriggers: current.filter((_, i) => i !== index) });
  };
  
  const addDemographicLocation = () => {
    if (!newDemographicLocation.trim()) return;
    const currentLocs = icp.b2cDemographics?.locations || [];
    if (!currentLocs.includes(newDemographicLocation.trim())) {
      onChange({ 
        ...icp, 
        b2cDemographics: {
          ...(icp.b2cDemographics || {}),
          locations: [...currentLocs, newDemographicLocation.trim()]
        }
      });
    }
    setNewDemographicLocation('');
  };
  
  const removeDemographicLocation = (index: number) => {
    const currentLocs = icp.b2cDemographics?.locations || [];
    onChange({ 
      ...icp, 
      b2cDemographics: {
        ...(icp.b2cDemographics || {}),
        locations: currentLocs.filter((_, i) => i !== index)
      }
    });
  };

  const savePersona = (persona: BuyerPersona) => {
    const existingIndex = icp.targetBuyerPersonas.findIndex(p => p.id === persona.id);
    let updated: BuyerPersona[];
    if (existingIndex >= 0) {
      updated = [...icp.targetBuyerPersonas];
      updated[existingIndex] = persona;
    } else {
      updated = [...icp.targetBuyerPersonas, persona];
    }
    onChange({ ...icp, targetBuyerPersonas: updated });
    setShowPersonaModal(false);
    setEditingPersona(null);
  };

  const deletePersona = (id: string) => {
    const updated = icp.targetBuyerPersonas.filter(p => p.id !== id);
    onChange({ ...icp, targetBuyerPersonas: updated });
  };

  const currentGTM = icp.gtmModel || 'B2B';
  const showB2B = currentGTM === 'B2B' || currentGTM === 'Hybrid';
  const showB2C = currentGTM === 'B2C' || currentGTM === 'Hybrid';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Banner / Header */}
      <div className="bg-slate-900 p-6 sm:p-7 rounded-2xl border border-slate-800 text-white shadow-sm relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase">
                Customer Mode Beta
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                entityType === 'business_unit'
                  ? 'bg-purple-500/20 text-purple-200 border-purple-400/40'
                  : entityType === 'practice_group'
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                  : 'bg-blue-500/20 text-blue-200 border-blue-400/40'
              }`}>
                {entityType === 'business_unit' && <Layers className="w-3 h-3" />}
                {entityType === 'practice_group' && <Briefcase className="w-3 h-3" />}
                {entityType === 'company' && <Building2 className="w-3 h-3" />}
                <span>
                  {entityType === 'business_unit'
                    ? 'Isolated Scope: Enterprise BU'
                    : entityType === 'practice_group'
                    ? 'Isolated Scope: Practice Group'
                    : 'Scope: Standalone Company'}
                </span>
              </span>
              <span className="text-xs text-slate-400">GTM Fit Calibration</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-emerald-400" />
              Ideal Customer Profile (ICP) & Buyer Personas
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {entityType === 'business_unit' 
                ? 'Define divisional ICP, target buyers, and qualification triggers isolated exclusively for this enterprise business unit.'
                : entityType === 'practice_group'
                ? 'Calibrate advisory client requirements, specialized buyer personas, and deal sizes for this practice area.'
                : 'Define firmographics, decision-makers, and buying triggers to calibrate discovery matching and sales sequences.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              id="calibrate-icp-ai-btn"
              disabled={calibrating}
              onClick={handleAutoCalibrateICP}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {calibrating ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Calibrating with Gemini...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                  <span>Auto-Calibrate with AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        {calibrateSuccess && (
          <div className="mt-4 p-3 bg-emerald-900/60 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>AI Calibration complete! Ideal customer profile and buyer personas have been populated.</span>
          </div>
        )}

        {calibrateError && (
          <div className="mt-4 p-3 bg-red-900/60 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{calibrateError}</span>
          </div>
        )}
      </div>

      {/* GTM Model Toggle */}
      <div className="flex items-center justify-center pt-2 pb-2">
        <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl shadow-sm border border-slate-200">
          {(['B2B', 'B2C', 'Hybrid'] as const).map((model) => (
            <button
              key={model}
              type="button"
              onClick={() => onChange({ ...icp, gtmModel: model })}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
                currentGTM === model
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 border border-transparent'
              }`}
            >
              {model}
            </button>
          ))}
        </div>
      </div>

      {showB2B && (
        <div className="bg-slate-50/50 rounded-2xl border border-slate-200 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsB2BExpanded(!isB2BExpanded)}
            className="w-full flex items-center justify-between p-5 bg-white hover:bg-slate-50 transition-colors border-b border-slate-200 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-bold text-slate-800">B2B Firmographics & Go-To-Market</h3>
            </div>
            {isB2BExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </button>

          {isB2BExpanded && (
            <div className="p-5 space-y-6">
              {/* Grid: Deal Size & Sales Velocity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Target ACV */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              Target ACV (Annual Contract Value)
            </label>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              ${(icp.targetACV || 0).toLocaleString()} / yr
            </span>
          </div>
          
          <div className="relative">
            <span className="absolute left-3.5 top-3 text-slate-400 font-bold text-sm">$</span>
            <input
              type="number"
              id="icp-target-acv-input"
              value={icp.targetACV || ''}
              onChange={(e) => onChange({ ...icp, targetACV: parseInt(e.target.value) || 0 })}
              className="w-full border border-slate-300 rounded-xl p-2.5 pl-8 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder="e.g. 35000"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[11px] text-slate-400 font-medium mr-1">Presets:</span>
            {[15000, 30000, 50000, 75000, 100000].map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => onChange({ ...icp, targetACV: preset })}
                className={`text-[11px] px-2 py-1 rounded-lg border transition-colors cursor-pointer font-mono ${
                  icp.targetACV === preset
                    ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                ${(preset / 1000).toFixed(0)}k
              </button>
            ))}
          </div>
        </div>

        {/* Sales Cycle Duration */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" />
            Typical Enterprise Sales Cycle
          </label>

          <select
            id="icp-sales-cycle-select"
            value={icp.salesCycleMonths || 3}
            onChange={(e) => onChange({ ...icp, salesCycleMonths: parseInt(e.target.value) || 3 })}
            className="w-full border border-slate-300 rounded-xl p-3 text-sm font-medium text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer"
          >
            <option value={1}>1 Month (High Velocity / Self-Serve Assist)</option>
            <option value={2}>2 Months (Fast Inbound / SMB)</option>
            <option value={3}>3 Months (Mid-Market Standard)</option>
            <option value={6}>6 Months (Enterprise Procurement & Security Review)</option>
            <option value={9}>9 Months (Strategic Enterprise / Complex POC)</option>
            <option value={12}>12+ Months (Government / Global Regulated)</option>
          </select>

          <p className="text-[11px] text-slate-500">
            Drives revenue forecasting, CRM stage staging, and automated cadence triggers.
          </p>
        </div>
      </div>

      {/* Target Company Sizes */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-emerald-600" />
          Target Company Sizing (Employee Count)
        </label>
        <p className="text-xs text-slate-500">Select employee headcount ranges that match your best-converting customer profiles.</p>

        <div className="flex flex-wrap gap-2 pt-1">
          {COMMON_COMPANY_SIZES.map((size) => {
            const isSelected = icp.companySizes.includes(size);
            return (
              <button
                type="button"
                key={size}
                onClick={() => toggleSize(size)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                <span>{size} employees</span>
                {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Target Industries */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-emerald-600" />
          Target Verticals & Industries
        </label>
        
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...COMMON_INDUSTRIES, ...(icp.targetIndustries || [])])).map((ind) => {
            const isSelected = (icp.targetIndustries || []).includes(ind);
            return (
              <button
                type="button"
                key={ind}
                onClick={() => toggleIndustry(ind)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-400 font-bold'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {ind}
              </button>
            );
          })}
        </div>

        {/* Custom Industry Input */}
        <div className="flex items-center gap-2 pt-2">
          <input
            type="text"
            value={customVertical}
            onChange={(e) => setCustomVertical(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomVertical(); } }}
            placeholder="Add custom industry (e.g. EnergyTech, EdTech, Real Estate)..."
            className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={handleAddCustomVertical}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>

      {/* Core Value Proposition */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          Core B2B Value Proposition (Why Enterprise Buyers Pay)
        </label>
        <textarea
          rows={2}
          value={icp.coreValueProposition}
          onChange={(e) => onChange({ ...icp, coreValueProposition: e.target.value })}
          className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          placeholder="State the primary operational payoff, cost avoidance, or revenue expansion your customer receives..."
        />
        <p className="text-[11px] text-slate-500">
          This proposition is dynamically injected into AI outreach sequences and customer pitch collateral.
        </p>
      </div>

      {/* Target Buyer Personas */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" />
              Target Buyer Personas & Champions ({icp.targetBuyerPersonas.length})
            </label>
            <p className="text-xs text-slate-500 mt-0.5">The specific job titles and decision-makers you sell to.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingPersona({
                id: `persona-${Date.now()}`,
                title: '',
                department: 'Engineering & Platform',
                seniority: 'VP',
                keyResponsibilities: '',
                corePains: ''
              });
              setShowPersonaModal(true);
            }}
            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Persona</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {icp.targetBuyerPersonas.map((persona) => (
            <div 
              key={persona.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-emerald-300 transition-all space-y-2 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {persona.seniority || 'Decision Maker'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPersona(persona);
                        setShowPersonaModal(true);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700 transition-colors"
                      title="Edit persona"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePersona(persona.id)}
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                      title="Delete persona"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="text-sm font-bold text-slate-900 mt-2">{persona.title}</h4>
                <p className="text-[11px] text-slate-500 font-medium">{persona.department}</p>
                
                {persona.corePains && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700 block text-[11px]">Primary Pain:</span>
                    <p className="text-[11px] leading-relaxed mt-0.5 line-clamp-3">{persona.corePains}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pain Points Solved */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-emerald-600" />
          Acute Customer Pain Points Solved ({icp.painPointsSolved.length})
        </label>
        
        <div className="flex flex-wrap gap-2">
          {icp.painPointsSolved.map((pain, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-medium"
            >
              <span>{pain}</span>
              <button
                type="button"
                onClick={() => removePainPoint(idx)}
                className="text-emerald-700 hover:text-red-600 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>

        {/* Presets to click */}
        <div className="pt-1">
          <span className="text-[11px] text-slate-400 block mb-1">Click to add common enterprise pains:</span>
          <div className="flex flex-wrap gap-1.5">
            {COMMON_PAIN_PRESETS.map((preset, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => addPainPoint(preset)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-colors cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Input */}
        <div className="flex items-center gap-2 pt-2">
          <input
            type="text"
            value={newPain}
            onChange={(e) => setNewPain(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPainPoint(newPain); } }}
            placeholder="Add custom acute customer pain..."
            className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => addPainPoint(newPain)}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Add Pain Point
          </button>
        </div>
      </div>

      {/* Tech Stack Dependencies & Buying Intent Signals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Tech Stack Dependencies */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-600" />
            Tech Stack Indicators / Integrations
          </label>
          <p className="text-[11px] text-slate-500">Technologies the customer must use for high product compatibility.</p>

          <div className="flex flex-wrap gap-1.5">
            {icp.techStackDependencies.map((tech, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-mono font-medium"
              >
                <span>{tech}</span>
                <button
                  type="button"
                  onClick={() => removeTechStack(idx)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={newTech}
              onChange={(e) => setNewTech(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTechStack(newTech); } }}
              placeholder="e.g. Snowflake, AWS, Datadog..."
              className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => addTechStack(newTech)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>

        {/* Buying Intent Signals */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-emerald-600" />
            High-Intent Buying Triggers
          </label>
          <p className="text-[11px] text-slate-500">External triggers signaling budget availability and acute timing.</p>

          <div className="space-y-1.5">
            {icp.willingnessToPaySignals.map((sig, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-50/60 border border-emerald-100 text-xs text-slate-700"
              >
                <span className="truncate">{sig}</span>
                <button
                  type="button"
                  onClick={() => removeSignal(idx)}
                  className="text-slate-400 hover:text-red-600 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={newSignal}
              onChange={(e) => setNewSignal(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSignal(); } }}
              placeholder="e.g. Hiring DevOps engineers, new compliance mandate..."
              className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={addSignal}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
      </div>
      </div>
      )}
      </div>
      )}

      {showB2C && (
        <div className="bg-slate-50/50 rounded-2xl border border-slate-200 overflow-hidden mt-6">
          <button
            type="button"
            onClick={() => setIsB2CExpanded(!isB2CExpanded)}
            className="w-full flex items-center justify-between p-5 bg-white hover:bg-slate-50 transition-colors border-b border-slate-200 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-bold text-slate-800">B2C Consumer Profile & Go-To-Market</h3>
            </div>
            {isB2CExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </button>

          {isB2CExpanded && (
            <div className="p-5 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Target AOV */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Target AOV (Average Order Value)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3 text-slate-400 font-bold text-sm">$</span>
                <input
                  type="number"
                  value={icp.targetAOV || ''}
                  onChange={(e) => onChange({ ...icp, targetAOV: parseInt(e.target.value) || 0 })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 pl-8 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="e.g. 150"
                />
              </div>
            </div>

            {/* Target LTV */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Target LTV (Lifetime Value)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3 text-slate-400 font-bold text-sm">$</span>
                <input
                  type="number"
                  value={icp.targetLTV || ''}
                  onChange={(e) => onChange({ ...icp, targetLTV: parseInt(e.target.value) || 0 })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 pl-8 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  placeholder="e.g. 1500"
                />
              </div>
            </div>
          </div>

          {/* Demographics */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Target className="w-4 h-4 text-emerald-600" />
              Consumer Demographics
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Age Range</label>
                <input
                  type="text"
                  value={icp.b2cDemographics?.ageRange || ''}
                  onChange={(e) => onChange({ ...icp, b2cDemographics: { ...(icp.b2cDemographics || {}), ageRange: e.target.value }})}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g. 25-34"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Income Level</label>
                <input
                  type="text"
                  value={icp.b2cDemographics?.incomeLevel || ''}
                  onChange={(e) => onChange({ ...icp, b2cDemographics: { ...(icp.b2cDemographics || {}), incomeLevel: e.target.value }})}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g. $75k - $120k"
                />
              </div>
            </div>
            
            <div className="pt-2">
              <label className="block text-xs font-medium text-slate-500 mb-2">Locations / Geographies</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {(icp.b2cDemographics?.locations || []).map((loc, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium">
                    <span>{loc}</span>
                    <button type="button" onClick={() => removeDemographicLocation(idx)} className="text-slate-400 hover:text-red-600"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newDemographicLocation}
                  onChange={(e) => setNewDemographicLocation(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDemographicLocation(); } }}
                  placeholder="e.g. Urban US, EMEA, APAC..."
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button type="button" onClick={addDemographicLocation} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">Add</button>
              </div>
            </div>
          </div>

          {/* B2C Value Proposition */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              B2C Value Proposition (Why Consumers Buy)
            </label>
            <textarea
              rows={2}
              value={icp.b2cValueProposition || ''}
              onChange={(e) => onChange({ ...icp, b2cValueProposition: e.target.value })}
              className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder="State the primary consumer benefit, status signal, or convenience payoff..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Acquisition Channels */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600" />
                Primary Acquisition Channels
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(icp.b2cAcquisitionChannels || []).map((ch, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-medium">
                    <span>{ch}</span>
                    <button type="button" onClick={() => removeAcquisitionChannel(idx)} className="text-emerald-700 hover:text-red-600"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newAcquisitionChannel}
                  onChange={(e) => setNewAcquisitionChannel(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAcquisitionChannel(); } }}
                  placeholder="e.g. Paid Social, Retail, SEO..."
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button type="button" onClick={addAcquisitionChannel} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">Add</button>
              </div>
            </div>

            {/* Buying Triggers (B2C) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-600" />
                Consumer Buying Triggers
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(icp.b2cBuyingTriggers || []).map((tr, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium">
                    <span>{tr}</span>
                    <button type="button" onClick={() => removeB2cTrigger(idx)} className="text-slate-400 hover:text-red-600"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newB2cTrigger}
                  onChange={(e) => setNewB2cTrigger(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addB2cTrigger(); } }}
                  placeholder="e.g. Life events, seasonal, impulse..."
                  className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button type="button" onClick={addB2cTrigger} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">Add</button>
              </div>
            </div>
          </div>
          
          {/* Psychographics */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Psychographics & Affinities
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(icp.b2cPsychographics || []).map((ps, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium">
                  <span>{ps}</span>
                  <button type="button" onClick={() => removePsychographic(idx)} className="text-slate-400 hover:text-red-600"><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={newPsychographic}
                onChange={(e) => setNewPsychographic(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPsychographic(); } }}
                placeholder="e.g. Health-conscious, luxury-seeking, early adopters..."
                className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
              <button type="button" onClick={addPsychographic} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">Add</button>
            </div>
          </div>
          
        </div>
        )}
      </div>
      )}

      {/* Edit/Add Persona Modal */}
      {showPersonaModal && editingPersona && (
        <div className="fixed inset-0 z-60 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>{editingPersona.id.startsWith('persona-') && !editingPersona.title ? 'Add Buyer Persona' : 'Edit Buyer Persona'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowPersonaModal(false);
                  setEditingPersona(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Job Title / Target Role <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editingPersona.title}
                  onChange={(e) => setEditingPersona({ ...editingPersona, title: e.target.value })}
                  placeholder="e.g. VP of Platform Engineering, Chief Information Security Officer"
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm font-medium focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={editingPersona.department}
                    onChange={(e) => setEditingPersona({ ...editingPersona, department: e.target.value })}
                    placeholder="e.g. Security, Engineering, Product"
                    className="w-full border border-slate-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Seniority Level
                  </label>
                  <select
                    value={editingPersona.seniority}
                    onChange={(e) => setEditingPersona({ ...editingPersona, seniority: e.target.value as any })}
                    className="w-full border border-slate-300 rounded-xl p-2 text-sm bg-white focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Manager">Manager</option>
                    <option value="Director">Director</option>
                    <option value="VP">VP</option>
                    <option value="C-Level">C-Level / Exec</option>
                    <option value="Head">Head of Department</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Core Buying Motivation & Acute Pain
                </label>
                <textarea
                  rows={3}
                  value={editingPersona.corePains}
                  onChange={(e) => setEditingPersona({ ...editingPersona, corePains: e.target.value })}
                  placeholder="What keeps this buyer up at night? Why will they allocate budget to solve this problem?"
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-sm focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowPersonaModal(false);
                  setEditingPersona(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!editingPersona.title.trim()}
                onClick={() => savePersona(editingPersona)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                Save Persona
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
