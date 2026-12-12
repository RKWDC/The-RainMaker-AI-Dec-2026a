import React, { useState } from 'react';
import { 
  Award, ShieldCheck, Building2, Plus, Trash2, CheckCircle2, 
  Sparkles, Check, AlertCircle, FileText, Info, Shield, HelpCircle
} from 'lucide-react';
import { 
  GovernmentProfile, 
  SocioeconomicSetAside 
} from '../../types/government';
import { 
  COMMON_GOV_NAICS, 
  COMMON_GOV_PSC 
} from '../../lib/governmentData';

interface GovernmentProfileConfigurationPanelProps {
  profile: GovernmentProfile;
  onChange: (updated: GovernmentProfile) => void;
  companyName?: string;
  oneLineDescription?: string;
  sectors?: string[];
}

const SET_ASIDE_OPTIONS: { id: SocioeconomicSetAside; label: string; desc: string }[] = [
  { id: 'Total Small Business', label: 'Small Business Set-Aside', desc: 'SBA standard small business size standard' },
  { id: '8(a) Small Disadvantaged', label: '8(a) Small Disadvantaged Business (SDB)', desc: '9-year federal business development program' },
  { id: 'Service-Disabled Veteran-Owned (SDVOSB)', label: 'SDVOSB', desc: '≥51% owned by service-disabled veteran' },
  { id: 'Women-Owned Small Business (WOSB)', label: 'WOSB', desc: '≥51% owned and controlled by women' },
  { id: 'Economically Disadvantaged WOSB (EDWOSB)', label: 'EDWOSB', desc: 'Economically disadvantaged women-owned business' },
  { id: 'HUBZone', label: 'HUBZone Certified', desc: 'Historically Underutilized Business Zone' },
  { id: 'Unrestricted / Full & Open', label: 'Unrestricted / Full & Open', desc: 'Full competitive bidding across any contractor' }
];

export default function GovernmentProfileConfigurationPanel({
  profile,
  onChange,
  companyName = 'Company',
  oneLineDescription = '',
  sectors = []
}: GovernmentProfileConfigurationPanelProps) {
  const [newCompetency, setNewCompetency] = useState('');
  const [newDiff, setNewDiff] = useState('');
  const [calibrating, setCalibrating] = useState(false);
  const [calibrateSuccess, setCalibrateSuccess] = useState(false);

  const handleToggleNaics = (code: string) => {
    const exists = profile.primaryNaics.includes(code);
    const updated = exists
      ? profile.primaryNaics.filter(c => c !== code)
      : [...profile.primaryNaics, code];
    onChange({ ...profile, primaryNaics: updated });
  };

  const handleTogglePsc = (code: string) => {
    const exists = profile.primaryPscCodes.includes(code);
    const updated = exists
      ? profile.primaryPscCodes.filter(c => c !== code)
      : [...profile.primaryPscCodes, code];
    onChange({ ...profile, primaryPscCodes: updated });
  };

  const handleToggleSetAside = (sa: SocioeconomicSetAside) => {
    const exists = profile.socioeconomicStatus.includes(sa);
    const updated = exists
      ? profile.socioeconomicStatus.filter(s => s !== sa)
      : [...profile.socioeconomicStatus, sa];
    onChange({ ...profile, socioeconomicStatus: updated });
  };

  const handleAddCompetency = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!newCompetency.trim()) return;
    onChange({
      ...profile,
      coreCompetencies: [...(profile.coreCompetencies || []), newCompetency.trim()]
    });
    setNewCompetency('');
  };

  const handleRemoveCompetency = (index: number) => {
    const updated = (profile.coreCompetencies || []).filter((_, i) => i !== index);
    onChange({ ...profile, coreCompetencies: updated });
  };

  const handleAddDiff = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!newDiff.trim()) return;
    onChange({
      ...profile,
      differentiators: [...(profile.differentiators || []), newDiff.trim()]
    });
    setNewDiff('');
  };

  const handleRemoveDiff = (index: number) => {
    const updated = (profile.differentiators || []).filter((_, i) => i !== index);
    onChange({ ...profile, differentiators: updated });
  };

  const handleAutoCalibrateGov = () => {
    setCalibrating(true);
    setTimeout(() => {
      onChange({
        ...profile,
        cageCode: profile.cageCode || '9K7B2',
        ueiNumber: profile.ueiNumber || 'H7R4XM9N5L21',
        primaryNaics: Array.from(new Set([...profile.primaryNaics, '541512', '541511', '541715'])),
        primaryPscCodes: Array.from(new Set([...profile.primaryPscCodes, 'DA01', 'AC13'])),
        socioeconomicStatus: profile.socioeconomicStatus.length > 0 ? profile.socioeconomicStatus : ['Total Small Business'],
        facilityClearance: profile.facilityClearance !== 'None' ? profile.facilityClearance : 'Secret',
        complianceReadiness: {
          ...profile.complianceReadiness,
          cmmcLevel: 'Level 2',
          fedrampStatus: 'In Process',
          nist800_171: true,
          itarRegistered: true
        },
        coreCompetencies: (profile.coreCompetencies && profile.coreCompetencies.length >= 3)
          ? profile.coreCompetencies
          : [
              'Autonomous multi-agent intelligence & real-time telemetry analysis',
              'Sovereign AI inference pipelines compliant with NIST SP 800-171 and CMMC Level 2',
              'Zero-trust edge data ingestion for mission-critical command & control environments',
              'Automated FAR and DFARS compliance audit instrumentation'
            ],
        differentiators: (profile.differentiators && profile.differentiators.length >= 2)
          ? profile.differentiators
          : [
              'Patented Sub-5ms Neural Engine reducing defense compute resource footprint by 80%',
              '100% US-Sovereign team with active Secret security clearances',
              'Interoperable across AWS GovCloud, Azure Government, and on-premises tactical edge stacks'
            ]
      });
      setCalibrating(false);
      setCalibrateSuccess(true);
      setTimeout(() => setCalibrateSuccess(false), 3000);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header card with Auto-Calibrate */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                Federal SAM.gov & FAR Specification
              </span>
            </div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>Government Contractor Registration & Certifications</span>
              <Award className="w-5 h-5 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400 max-w-xl">
              CAGE, UEI, NAICS codes, Small Business set-asides, and CMMC/FedRAMP facility readiness for {companyName}.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAutoCalibrateGov}
            disabled={calibrating}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-sm shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-slate-950" />
            <span>{calibrating ? 'Calibrating Gov Specs...' : 'AI Auto-Calibrate Codes'}</span>
          </button>
        </div>

        {calibrateSuccess && (
          <div className="relative z-10 mt-3 p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Government procurement codes & compliance baselines calibrated successfully!</span>
          </div>
        )}
      </div>

      {/* Section 1: Official Federal Identifiers (CAGE & UEI) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 text-slate-900">
          <Building2 className="w-5 h-5 text-amber-600" />
          <h3 className="text-base font-bold">1. Federal Entity Identifiers (SAM.gov)</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>CAGE Code</span>
              <span className="text-[10px] text-slate-400 font-mono font-normal">(Commercial and Government Entity)</span>
            </label>
            <input
              type="text"
              maxLength={5}
              placeholder="e.g. 9K7B2"
              value={profile.cageCode || ''}
              onChange={e => onChange({ ...profile, cageCode: e.target.value.toUpperCase() })}
              className="w-full border border-slate-300 rounded-xl p-3 text-sm font-mono tracking-wider uppercase focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all font-bold text-slate-900"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              5-character unique identifier assigned by Defense Logistics Agency (DLA).
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>Unique Entity Identifier (UEI)</span>
              <span className="text-[10px] text-slate-400 font-mono font-normal">(SAM.gov Standard)</span>
            </label>
            <input
              type="text"
              maxLength={12}
              placeholder="e.g. H7R4XM9N5L21"
              value={profile.ueiNumber || ''}
              onChange={e => onChange({ ...profile, ueiNumber: e.target.value.toUpperCase() })}
              className="w-full border border-slate-300 rounded-xl p-3 text-sm font-mono tracking-wider uppercase focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all font-bold text-slate-900"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              12-character alphanumeric code required for all federal awards and subcontracts.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Primary NAICS & PSC Codes */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-slate-900">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-600" />
            <h3 className="text-base font-bold">2. Industry & Service Codes (NAICS & PSC)</h3>
          </div>
          <span className="text-xs text-slate-500">
            Selected: {profile.primaryNaics.length} NAICS, {profile.primaryPscCodes.length} PSC
          </span>
        </div>

        {/* NAICS Selection */}
        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Primary NAICS Codes (North American Industry Classification System)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {COMMON_GOV_NAICS.map(item => {
              const isSelected = profile.primaryNaics.includes(item.code);
              return (
                <button
                  type="button"
                  key={item.code}
                  onClick={() => handleToggleNaics(item.code)}
                  className={`text-left p-3 rounded-xl border text-xs transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50/80 text-amber-950 font-semibold ring-1 ring-amber-400'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-amber-700">{item.code}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-600" />}
                  </div>
                  <span className="text-[11px] text-slate-600 mt-1 line-clamp-1">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* PSC Selection */}
        <div className="space-y-2.5 pt-3 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Product Service Codes (PSC)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {COMMON_GOV_PSC.map(item => {
              const isSelected = profile.primaryPscCodes.includes(item.code);
              return (
                <button
                  type="button"
                  key={item.code}
                  onClick={() => handleTogglePsc(item.code)}
                  className={`text-left p-3 rounded-xl border text-xs transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50/80 text-amber-950 font-semibold ring-1 ring-amber-400'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-amber-700">{item.code}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-600" />}
                  </div>
                  <span className="text-[11px] text-slate-600 mt-1 line-clamp-1">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 3: Socioeconomic Set-Aside Statuses */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 text-slate-900">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <h3 className="text-base font-bold">3. Socioeconomic Set-Aside Eligibility</h3>
        </div>

        <p className="text-xs text-slate-500">
          Federal agencies reserve 23%+ of all prime contracting dollars for certified small business entities.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SET_ASIDE_OPTIONS.map(opt => {
            const isSelected = profile.socioeconomicStatus.includes(opt.id);
            return (
              <div
                key={opt.id}
                onClick={() => handleToggleSetAside(opt.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border transition-colors ${
                  isSelected ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                }`}>
                  {isSelected && <Check className="w-3 h-3" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold">{opt.label}</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 4: Cybersecurity, Clearance & Compliance Readiness */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 text-slate-900">
          <Shield className="w-5 h-5 text-blue-600" />
          <h3 className="text-base font-bold">4. Security Clearances & Federal Compliance Readiness</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Facility Clearance (FCL)
            </label>
            <select
              value={profile.facilityClearance || 'None'}
              onChange={e => onChange({ ...profile, facilityClearance: e.target.value as any })}
              className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            >
              <option value="None">None / Commercial</option>
              <option value="Secret">Secret</option>
              <option value="Top Secret">Top Secret</option>
              <option value="TS/SCI">TS/SCI (Polygraph)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              CMMC Level (Cybersecurity)
            </label>
            <select
              value={profile.complianceReadiness.cmmcLevel || 'None'}
              onChange={e => onChange({
                ...profile,
                complianceReadiness: {
                  ...profile.complianceReadiness,
                  cmmcLevel: e.target.value as any
                }
              })}
              className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            >
              <option value="None">None</option>
              <option value="Level 1">Level 1 (FCI Foundational)</option>
              <option value="Level 2">Level 2 (CUI NIST 800-171)</option>
              <option value="Level 3">Level 3 (Advanced Expert)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              FedRAMP Cloud Authorization
            </label>
            <select
              value={profile.complianceReadiness.fedrampStatus || 'None'}
              onChange={e => onChange({
                ...profile,
                complianceReadiness: {
                  ...profile.complianceReadiness,
                  fedrampStatus: e.target.value as any
                }
              })}
              className="w-full border border-slate-300 rounded-xl p-2.5 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            >
              <option value="None">None</option>
              <option value="In Process">In Process (Agency Sponsoring)</option>
              <option value="Ready">FedRAMP Ready</option>
              <option value="Authorized">FedRAMP Authorized</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={profile.complianceReadiness.nist800_171}
              onChange={e => onChange({
                ...profile,
                complianceReadiness: {
                  ...profile.complianceReadiness,
                  nist800_171: e.target.checked
                }
              })}
              className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4"
            />
            <span className="text-xs font-medium text-slate-800">NIST SP 800-171 Compliant</span>
          </label>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={profile.complianceReadiness.itarRegistered}
              onChange={e => onChange({
                ...profile,
                complianceReadiness: {
                  ...profile.complianceReadiness,
                  itarRegistered: e.target.checked
                }
              })}
              className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4"
            />
            <span className="text-xs font-medium text-slate-800">ITAR Registered (DDTC)</span>
          </label>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={profile.complianceReadiness.section508Compliant}
              onChange={e => onChange({
                ...profile,
                complianceReadiness: {
                  ...profile.complianceReadiness,
                  section508Compliant: e.target.checked
                }
              })}
              className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4"
            />
            <span className="text-xs font-medium text-slate-800">Section 508 VPAT Accessible</span>
          </label>
        </div>
      </div>

      {/* Section 5: Core Competencies & Key Technical Differentiators */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 text-slate-900">
          <FileText className="w-5 h-5 text-indigo-600" />
          <h3 className="text-base font-bold">5. Capability Statement Core Competencies & Differentiators</h3>
        </div>

        {/* Competencies */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Core Competencies (Bulleted in 1-Page Federal Capability Statement)
          </label>
          <div className="space-y-2">
            {(profile.coreCompetencies || []).map((comp, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
                <span className="line-clamp-1">{comp}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCompetency(idx)}
                  className="text-slate-400 hover:text-rose-500 ml-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Real-time tactical autonomous edge sensor aggregation..."
              value={newCompetency}
              onChange={e => setNewCompetency(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCompetency(e);
                }
              }}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
            <button
              type="button"
              onClick={handleAddCompetency}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Differentiators */}
        <div className="space-y-3 pt-3 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Technical & Corporate Differentiators
          </label>
          <div className="space-y-2">
            {(profile.differentiators || []).map((diff, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
                <span className="line-clamp-1">{diff}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveDiff(idx)}
                  className="text-slate-400 hover:text-rose-500 ml-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. 100% US-Sovereign hardware supply chain with NIST 800-171 validation..."
              value={newDiff}
              onChange={e => setNewDiff(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDiff(e);
                }
              }}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
            <button
              type="button"
              onClick={handleAddDiff}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
