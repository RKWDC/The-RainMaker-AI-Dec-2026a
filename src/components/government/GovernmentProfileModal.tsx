import React, { useState } from 'react';
import { 
  X, ShieldCheck, Building2, Award, Check, Save, 
  Plus, Trash2, CheckCircle2, AlertCircle 
} from 'lucide-react';
import { GovernmentProfile, SocioeconomicSetAside } from '../../types/government';
import { COMMON_GOV_NAICS, COMMON_GOV_PSC, loadGovernmentProfile } from '../../lib/governmentData';
import { useCompany } from '../../lib/companyContext';

interface GovernmentProfileModalProps {
  isOpen?: boolean;
  onClose: () => void;
  profile?: GovernmentProfile;
  onSave?: (updated: GovernmentProfile) => void;
  companyName?: string;
}

const SET_ASIDE_OPTIONS: SocioeconomicSetAside[] = [
  'Total Small Business',
  '8(a) Small Disadvantaged',
  'Service-Disabled Veteran-Owned (SDVOSB)',
  'Women-Owned Small Business (WOSB)',
  'Economically Disadvantaged WOSB (EDWOSB)',
  'HUBZone',
  'Unrestricted / Full & Open'
];

export default function GovernmentProfileModal({
  isOpen = true,
  onClose,
  profile: propProfile,
  onSave,
  companyName: propCompanyName
}: GovernmentProfileModalProps) {
  const { activeCompany } = useCompany();
  const companyName = propCompanyName || activeCompany?.name || 'Company';
  const profile = propProfile || loadGovernmentProfile(activeCompany?.id);

  const [cageCode, setCageCode] = useState(profile.cageCode || '');
  const [ueiNumber, setUeiNumber] = useState(profile.ueiNumber || '');
  const [selectedNaics, setSelectedNaics] = useState<string[]>(profile.primaryNaics || []);
  const [selectedPsc, setSelectedPsc] = useState<string[]>(profile.primaryPscCodes || []);
  const [selectedSetAsides, setSelectedSetAsides] = useState<SocioeconomicSetAside[]>(profile.socioeconomicStatus || []);
  const [facilityClearance, setFacilityClearance] = useState(profile.facilityClearance || 'None');
  const [fedrampStatus, setFedrampStatus] = useState(profile.complianceReadiness.fedrampStatus || 'None');
  const [cmmcLevel, setCmmcLevel] = useState(profile.complianceReadiness.cmmcLevel || 'None');
  const [nist800_171, setNist800_171] = useState(profile.complianceReadiness.nist800_171);
  const [itarRegistered, setItarRegistered] = useState(profile.complianceReadiness.itarRegistered);
  const [section508, setSection508] = useState(profile.complianceReadiness.section508Compliant);

  const [competencies, setCompetencies] = useState<string[]>(profile.coreCompetencies || []);
  const [newCompetency, setNewCompetency] = useState('');
  const [differentiators, setDifferentiators] = useState<string[]>(profile.differentiators || []);
  const [newDiff, setNewDiff] = useState('');

  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleToggleNaics = (code: string) => {
    setSelectedNaics(prev => 
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const handleTogglePsc = (code: string) => {
    setSelectedPsc(prev => 
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const handleToggleSetAside = (sa: SocioeconomicSetAside) => {
    setSelectedSetAsides(prev => 
      prev.includes(sa) ? prev.filter(s => s !== sa) : [...prev, sa]
    );
  };

  const handleAddCompetency = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!newCompetency.trim()) return;
    setCompetencies(prev => [...prev, newCompetency.trim()]);
    setNewCompetency('');
  };

  const handleAddDiff = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault();
    if (!newDiff.trim()) return;
    setDifferentiators(prev => [...prev, newDiff.trim()]);
    setNewDiff('');
  };

  const handleSave = () => {
    const updated: GovernmentProfile = {
      ...profile,
      cageCode: cageCode.trim().toUpperCase(),
      ueiNumber: ueiNumber.trim().toUpperCase(),
      primaryNaics: selectedNaics,
      primaryPscCodes: selectedPsc,
      socioeconomicStatus: selectedSetAsides,
      facilityClearance: facilityClearance as any,
      complianceReadiness: {
        fedrampStatus: fedrampStatus as any,
        cmmcLevel: cmmcLevel as any,
        nist800_171,
        itarRegistered,
        section508Compliant: section508
      },
      coreCompetencies: competencies,
      differentiators
    };

    onSave?.(updated);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Government Contractor Registration & Certifications</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                CAGE, UEI, NAICS, socioeconomic set-asides, and FAR compliance for {companyName}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto text-xs">
          {/* Identifiers (CAGE & UEI) */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-3">
              Official Federal Contractor Identifiers (SAM.gov)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">CAGE Code (Commercial and Government Entity)</label>
                <input
                  type="text"
                  maxLength={5}
                  value={cageCode}
                  onChange={e => setCageCode(e.target.value.toUpperCase())}
                  placeholder="e.g. 9X4B2"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">5-character DLA identifier</span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Unique Entity Identifier (SAM.gov UEI)</label>
                <input
                  type="text"
                  maxLength={12}
                  value={ueiNumber}
                  onChange={e => setUeiNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. KLR8ZNJ49Q27"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">12-character alphanumeric code</span>
              </div>
            </div>
          </div>

          {/* Socioeconomic Set-Asides */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
              SBA Socioeconomic Set-Aside Certifications
            </h4>
            <div className="flex flex-wrap gap-2">
              {SET_ASIDE_OPTIONS.map(sa => {
                const selected = selectedSetAsides.includes(sa);
                return (
                  <button
                    key={sa}
                    type="button"
                    onClick={() => handleToggleSetAside(sa)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                    <span>{sa}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* NAICS Codes Selection */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
              Primary NAICS Codes (Select all applicable)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COMMON_GOV_NAICS.map(n => {
                const selected = selectedNaics.includes(n.code);
                return (
                  <div
                    key={n.code}
                    onClick={() => handleToggleNaics(n.code)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                      selected
                        ? 'bg-blue-50/70 border-blue-400 text-blue-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-col truncate pr-2">
                      <span className="font-mono font-bold text-xs">{n.code}</span>
                      <span className="text-[11px] text-slate-500 truncate">{n.label}</span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* PSC Codes Selection */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
              Product & Service Codes (PSC)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COMMON_GOV_PSC.map(p => {
                const selected = selectedPsc.includes(p.code);
                return (
                  <div
                    key={p.code}
                    onClick={() => handleTogglePsc(p.code)}
                    className={`p-2 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                      selected
                        ? 'bg-amber-50 border-amber-400 text-amber-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-mono font-bold text-xs">{p.code}</span>
                      <span className="text-[11px] text-slate-500 truncate">{p.label}</span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compliance & Security Readiness */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-3">
              Cybersecurity & Regulatory Compliance
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div>
                <label className="block text-slate-600 font-medium mb-1">FedRAMP Status</label>
                <select
                  value={fedrampStatus}
                  onChange={e => setFedrampStatus(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="None">None / Planning</option>
                  <option value="In Process">In Process</option>
                  <option value="Ready">FedRAMP Ready</option>
                  <option value="Authorized">FedRAMP Authorized</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">CMMC Level (DoD)</label>
                <select
                  value={cmmcLevel}
                  onChange={e => setCmmcLevel(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="None">None / Uncertified</option>
                  <option value="Level 1">CMMC Level 1 (FCI)</option>
                  <option value="Level 2">CMMC Level 2 (CUI)</option>
                  <option value="Level 3">CMMC Level 3 (Advanced)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">Facility Clearance (FCL)</label>
                <select
                  value={facilityClearance}
                  onChange={e => setFacilityClearance(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="None">None</option>
                  <option value="Secret">Secret</option>
                  <option value="Top Secret">Top Secret</option>
                  <option value="TS/SCI">TS/SCI</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nist800_171}
                  onChange={e => setNist800_171(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded"
                />
                <span className="text-slate-800 font-medium">NIST SP 800-171 Self-Assessment Done</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itarRegistered}
                  onChange={e => setItarRegistered(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded"
                />
                <span className="text-slate-800 font-medium">ITAR Registered (DDTC)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={section508}
                  onChange={e => setSection508(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded"
                />
                <span className="text-slate-800 font-medium">Section 508 Accessibility Compliant</span>
              </label>
            </div>
          </div>

          {/* Core Competencies Editor */}
          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
              Core Competencies (Bulleted on Federal 1-Pager)
            </h4>
            <div className="space-y-1.5 mb-2">
              {competencies.map((comp, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-800">{comp}</span>
                  <button
                    type="button"
                    onClick={() => setCompetencies(prev => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-600 transition-colors p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newCompetency}
                onChange={e => setNewCompetency(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCompetency(e);
                  }
                }}
                placeholder="Add core competency..."
                className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCompetency}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {savedSuccess && (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Profile & Certifications saved!
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save GovTech Profile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
