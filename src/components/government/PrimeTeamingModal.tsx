import React, { useState } from 'react';
import { 
  X, Building2, ExternalLink, Mail, Copy, Check, 
  ShieldCheck, ArrowRight, Award, Users, CheckCircle2 
} from 'lucide-react';
import { PrimeContractor } from '../../types/government';
import { Company } from '../../types';
import { useCompany } from '../../lib/companyContext';

interface PrimeTeamingModalProps {
  isOpen?: boolean;
  onClose: () => void;
  prime: PrimeContractor | null;
  company?: Company | null;
  onAddToPipeline?: (primeName: string, vehicle: string) => void;
}

export default function PrimeTeamingModal({
  isOpen = true,
  onClose,
  prime,
  company: propCompany,
  onAddToPipeline
}: PrimeTeamingModalProps) {
  const { activeCompany } = useCompany();
  const company = propCompany !== undefined ? propCompany : activeCompany;
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [pipelineSuccess, setPipelineSuccess] = useState(false);

  if (!isOpen || !prime) return null;

  const companyName = company?.name || 'Our Company';
  const companyThesis = company?.oneLineDescription || 'Autonomous AI Platform for Enterprise Workflows';

  const teamingPitchText = `Subject: Small Business Subcontracting Teaming Inquiry — ${companyName} x ${prime.name}

Dear ${prime.sbloContact.name},

I hope this message finds you well. I lead ${companyName} (${companyThesis}).

We are actively tracking upcoming subcontracting and mentor-protégé opportunities across your key programs with ${prime.focusAgencies.slice(0, 3).join(', ')}.

Our core technology directly complements ${prime.name}'s federal practice in:
${prime.preferredStartupTechnologies.slice(0, 2).map(t => `• ${t}`).join('\n')}

We maintain active corporate CAGE & UEI registrations, verified small business socioeconomic status, and modular deployment readiness.

Could we schedule a brief 15-minute introductory call next week to review our 1-page Federal Capability Statement and explore teaming alignment under your active ${prime.activeSubcontractingVehicles[0]} vehicle?

Respectfully,

${company?.divisionLead || 'Robert K. Williams'}
${companyName}
RobertKWilliams.DC@gmail.com`;

  const handleCopyPitch = () => {
    navigator.clipboard.writeText(teamingPitchText);
    setCopiedPitch(true);
    setTimeout(() => setCopiedPitch(false), 2000);
  };

  const handleAddToPipeline = () => {
    if (onAddToPipeline) {
      onAddToPipeline(prime.name, prime.activeSubcontractingVehicles[0] || 'Subcontract Teaming');
      setPipelineSuccess(true);
      setTimeout(() => setPipelineSuccess(false), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-lg">{prime.name}</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                  Tier {prime.tierRank} Defense Prime
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {prime.headquarters} · Federal Revenue: {prime.annualFederalRevenue}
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
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Small Business Subcontracting Goals Box */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Small Business Subcontracting Commitments
              </span>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200 font-mono">
                {prime.smallBusinessGoals.overallPercentage}% Statutory Goal
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <div className="text-slate-500 text-[11px]">SDVOSB Target</div>
                <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                  {prime.smallBusinessGoals.sdvosbPercentage || 5}%
                </div>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <div className="text-slate-500 text-[11px]">WOSB Target</div>
                <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                  {prime.smallBusinessGoals.wosbPercentage || 5}%
                </div>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <div className="text-slate-500 text-[11px]">HUBZone Target</div>
                <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                  {prime.smallBusinessGoals.hubzonePercentage || 3}%
                </div>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <div className="text-slate-500 text-[11px]">Mentor-Protégé</div>
                <div className="text-xs font-bold text-blue-700 mt-1">
                  {prime.mentorProtégéProgram ? 'Active Program' : 'Direct Teaming'}
                </div>
              </div>
            </div>
          </div>

          {/* SBLO & Teaming Contact */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-blue-200/80 bg-blue-50/50">
            <div>
              <div className="text-xs font-bold text-blue-900 uppercase tracking-wider mb-1">
                Small Business Liaison Officer (SBLO)
              </div>
              <div className="text-sm font-bold text-slate-900">{prime.sbloContact.name}</div>
              <div className="text-xs text-slate-600">{prime.sbloContact.title}</div>
              <div className="text-xs text-blue-700 font-mono mt-1">{prime.sbloContact.email}</div>
            </div>

            <div className="flex flex-col gap-2">
              {prime.sbloContact.portalUrl && (
                <a
                  href={prime.sbloContact.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <span>Supplier Registration Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {prime.sbloContact.linkedInUrl && (
                <a
                  href={prime.sbloContact.linkedInUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-blue-300 text-blue-800 hover:bg-blue-100/70 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Search Network for Warm Intro</span>
                </a>
              )}
            </div>
          </div>

          {/* Preferred Startup Technologies */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2.5">
              High-Priority Innovation Needs for Subcontracting
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {prime.preferredStartupTechnologies.map((tech, idx) => (
                <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0"></div>
                  <span className="text-slate-700">{tech}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Contract Vehicles */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Active Prime GWAC & IDIQ Vehicles
            </h4>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {prime.activeSubcontractingVehicles.map((v, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono text-slate-700">
                  {v}
                </span>
              ))}
            </div>
          </div>

          {/* Teaming Outreach Script Box */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                Tailored Teaming Outreach Email
              </span>
              <button
                type="button"
                onClick={handleCopyPitch}
                className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedPitch ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPitch ? 'Copied Pitch!' : 'Copy Email Pitch'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={teamingPitchText}
              rows={8}
              className="w-full text-xs font-mono bg-slate-900 text-slate-300 p-3 rounded-lg border border-slate-800 focus:outline-none"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {pipelineSuccess && (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Added teaming target to Capture Pipeline!
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleAddToPipeline}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Track in Capture Pipeline</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
