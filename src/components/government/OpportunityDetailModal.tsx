import React, { useState } from 'react';
import { 
  X, Calendar, Building2, ShieldCheck, DollarSign, 
  ExternalLink, ArrowRight, Award, FileText, CheckCircle2,
  Clock, MapPin, Tag, Users, Sparkles
} from 'lucide-react';
import { GovernmentOpportunity } from '../../types/government';
import { getOfficialAgencyPortalUrl, getSamGovSearchUrl } from '../../lib/governmentData';
import FederalCaptureCalendarModal from './FederalCaptureCalendarModal';

interface OpportunityDetailModalProps {
  isOpen?: boolean;
  onClose: () => void;
  opportunity: GovernmentOpportunity | null;
  onGenerateCapabilityStatement?: (opp: GovernmentOpportunity) => void;
  onDraftProposal?: (opp: GovernmentOpportunity) => void;
  onAddToPipeline?: (opp: GovernmentOpportunity) => void;
}

export default function OpportunityDetailModal({
  isOpen = true,
  onClose,
  opportunity,
  onGenerateCapabilityStatement,
  onDraftProposal,
  onAddToPipeline
}: OpportunityDetailModalProps) {
  const [pipelineAdded, setPipelineAdded] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);

  if (!isOpen || !opportunity) return null;

  const handlePipelineClick = () => {
    if (onAddToPipeline) {
      onAddToPipeline(opportunity);
    }
    setPipelineAdded(true);
    setTimeout(() => setPipelineAdded(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                {opportunity.solicitationNumber}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                {opportunity.contractVehicle.replace(/_/g, ' ')}
              </span>
              {opportunity.sbirPhase && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                  {opportunity.sbirPhase}
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">
              {opportunity.title}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {opportunity.agency} {opportunity.subAgency ? `· ${opportunity.subAgency}` : ''}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Top Key Metrics Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                <span>Estimated Value</span>
              </div>
              <div className="text-base font-bold text-slate-900 font-mono mt-1">
                ${(opportunity.estimatedValueUsd / 1000000).toFixed(2)}M
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                {opportunity.formattedValue}
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Deadline</span>
              </div>
              <div className="text-base font-bold text-slate-900 font-mono mt-1">
                {opportunity.daysRemaining} Days Left
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Due {opportunity.responseDeadline}
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Set-Aside</span>
              </div>
              <div className="text-xs font-bold text-slate-900 mt-1 truncate">
                {opportunity.setAside}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                NAICS: {opportunity.naicsCode}
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-purple-600" />
                <span>Clearance</span>
              </div>
              <div className="text-xs font-bold text-slate-900 mt-1">
                {opportunity.clearanceRequired}
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                {opportunity.placeOfPerformance}
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Scope of Work & Mission Objectives
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
              {opportunity.description}
            </p>
          </div>

          {/* Key Requirements */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Mandatory Proposal Requirements
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {opportunity.keyRequirements.map((req, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold mt-0.5">▪</span>
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Evaluation Criteria */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Agency Evaluation & Award Criteria
            </h3>
            <div className="space-y-1.5 text-xs">
              {opportunity.evaluationCriteria.map((crit, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <span className="text-slate-800 font-medium">{crit}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Contracting POC & Verified Portal Links */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <span>Contracting Officer / Program Contact</span>
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-medium">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Verified Endpoint
                </span>
              </div>
              <div className="font-bold text-slate-900 mt-1">{opportunity.pointOfContact.name}</div>
              <div className="text-slate-600">{opportunity.pointOfContact.title}</div>
              <div className="text-blue-600 font-mono mt-0.5">{opportunity.pointOfContact.email}</div>
              {opportunity.pointOfContact.phone && (
                <div className="text-slate-500 text-[11px] mt-0.5">{opportunity.pointOfContact.phone}</div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              {/* Copy Solicitation Number */}
              <button
                type="button"
                onClick={() => {
                  if (opportunity.solicitationNumber) {
                    navigator.clipboard.writeText(opportunity.solicitationNumber);
                    setCopiedNotice(true);
                    setTimeout(() => setCopiedNotice(false), 2000);
                  }
                }}
                title="Copy exact solicitation notice number to clipboard"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedNotice ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-semibold">Copied #{opportunity.solicitationNumber}</span>
                  </>
                ) : (
                  <>
                    <Tag className="w-3.5 h-3.5 text-slate-400" />
                    <span>Copy #{opportunity.solicitationNumber}</span>
                  </>
                )}
              </button>

              {/* Direct Official Agency Portal Link */}
              <a
                href={opportunity.portalUrl || getOfficialAgencyPortalUrl(opportunity.agency, opportunity.subAgency).url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                title="Open official federal agency work-with-us / solicitations portal"
              >
                <span>{opportunity.officialPortalTitle || getOfficialAgencyPortalUrl(opportunity.agency, opportunity.subAgency).label}</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              </a>

              {/* Verified SAM.gov Search Query Deep-link */}
              <a
                href={opportunity.samGovUrl || getSamGovSearchUrl(opportunity.solicitationNumber, opportunity.title, opportunity.agency)}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                title="Search this exact solicitation notice on SAM.gov official opportunities database"
              >
                <Award className="w-3.5 h-3.5 text-blue-200" />
                <span>Search Notice on SAM.gov</span>
                <ExternalLink className="w-3.5 h-3.5 text-blue-200" />
              </a>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {pipelineAdded && (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Tracked in Government Capture Pipeline!
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap sm:flex-nowrap">
            <button
              type="button"
              onClick={handlePipelineClick}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Track in Pipeline</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCalendarModal(true)}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title="Sync questions due date, red team freeze, and final submission to calendar"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Capture Calendar</span>
            </button>

            {onGenerateCapabilityStatement && (
              <button
                type="button"
                onClick={() => onGenerateCapabilityStatement(opportunity)}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Tailor Capability</span>
              </button>
            )}

            {onDraftProposal && (
              <button
                type="button"
                onClick={() => onDraftProposal(opportunity)}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-950" />
                <span>Draft FAR/DFARS Proposal</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showCalendarModal && (
        <FederalCaptureCalendarModal
          isOpen={showCalendarModal}
          onClose={() => setShowCalendarModal(false)}
          singleOpportunity={opportunity}
        />
      )}
    </div>
  );
}
