import React, { useState, useEffect } from 'react';
import { 
  X, FileText, Sparkles, Loader2, Copy, Check, Download, 
  ShieldCheck, Award, DollarSign, Calendar, Clock, ArrowRight,
  Layers, CheckCircle2, AlertTriangle, Users, Building2, ExternalLink,
  ChevronRight, RefreshCw, Send, BookmarkPlus, SlidersHorizontal
} from 'lucide-react';
import { GovernmentOpportunity, GovernmentProfile } from '../../types/government';
import { Company } from '../../types';
import { useCompany } from '../../lib/companyContext';

interface FARProposalGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: GovernmentOpportunity | null;
  company?: Company | null;
  govProfile?: GovernmentProfile | null;
  onAdvanceToPipeline?: (opp: GovernmentOpportunity) => void;
}

type ProposalTab = 'full' | 'compliance' | 'technical' | 'personnel' | 'cost';

interface WBSMilestone {
  phase: string;
  title: string;
  deliverables: string;
}

interface RiskItem {
  risk: string;
  severity: string;
  mitigation: string;
}

interface ComplianceItem {
  clauseOrReq: string;
  topic: string;
  status: string;
  proposalReference: string;
  narrative: string;
}

interface KeyRole {
  role: string;
  qualifications: string;
  allocation: string;
}

interface PastPerfItem {
  project: string;
  client: string;
  relevance: string;
  impact: string;
}

interface PriceCategory {
  category: string;
  pct: number;
  rationale: string;
}

interface FARProposalData {
  executiveSummary: string;
  technicalVolume: {
    architectureOverview: string;
    methodology: string;
    wbsMilestones: WBSMilestone[];
    riskMatrix: RiskItem[];
  };
  complianceMatrix: ComplianceItem[];
  managementAndPersonnel: {
    organizationOverview: string;
    keyRoles: KeyRole[];
    clearanceReadiness: string;
  };
  pastPerformance: PastPerfItem[];
  costNarrative: {
    basisOfEstimate: string;
    valueRealism: string;
    pricingBreakdown: PriceCategory[];
  };
  formattedMarkdown: string;
}

const FOCUS_ANGLES = [
  'Technical Innovation & Rapid Operational Advantage',
  'Zero-Trust Cybersecurity & CMMC / NIST 800-171 Assurance',
  'Cost Realism, Commercial Agility & Taxpayer Value',
  'Modular Open Systems Architecture (MOSA) & Anti-Vendor Lock-in'
];

export default function FARProposalGeneratorModal({
  isOpen,
  onClose,
  opportunity,
  company: propCompany,
  govProfile,
  onAdvanceToPipeline
}: FARProposalGeneratorModalProps) {
  const { activeCompany } = useCompany();
  const company = propCompany !== undefined ? propCompany : activeCompany;

  const [activeTab, setActiveTab] = useState<ProposalTab>('full');
  const [focusAngle, setFocusAngle] = useState(FOCUS_ANGLES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<FARProposalData | null>(null);
  const [copied, setCopied] = useState(false);
  const [pipelineSuccess, setPipelineSuccess] = useState(false);

  // Trigger proposal generation when modal opens or opportunity changes
  useEffect(() => {
    if (isOpen && opportunity) {
      handleGenerateProposal();
    }
  }, [isOpen, opportunity?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !opportunity) return null;

  const companyName = company?.name || 'Prime Contractor Offeror';
  const cageCode = govProfile?.cageCode || '9XYZ1';
  const ueiNumber = govProfile?.ueiNumber || 'VANGUARD99';

  const handleGenerateProposal = async (customAngle?: string) => {
    setIsGenerating(true);
    setError(null);
    setGenerationStep(1);

    const stepInterval = setInterval(() => {
      setGenerationStep(prev => (prev < 4 ? prev + 1 : prev));
    }, 1200);

    try {
      const payload = {
        solicitation: opportunity,
        contractorProfile: {
          name: companyName,
          companyName,
          cageCode,
          ueiNumber,
          divisionLead: company?.divisionLead || 'Robert K. Williams',
          email: 'RobertKWilliams.DC@gmail.com',
          coreCompetencies: govProfile?.coreCompetencies || [],
          differentiators: govProfile?.differentiators || [],
          socioeconomicStatus: govProfile?.socioeconomicStatus || ['Total Small Business'],
          facilityClearance: govProfile?.facilityClearance || 'Secret',
          primaryNaics: govProfile?.primaryNaics || ['541512', '541715']
        },
        focusAngle: customAngle || focusAngle
      };

      const res = await fetch('/api/gemini/generate-far-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate proposal');
      }

      setProposal(data.proposal);
    } catch (err: any) {
      console.error('Error generating FAR proposal:', err);
      setError(err.message || 'Error generating proposal. Please try again.');
    } finally {
      clearInterval(stepInterval);
      setIsGenerating(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (!proposal) return;
    const textToCopy = proposal.formattedMarkdown || `${proposal.executiveSummary}\n\n${proposal.technicalVolume.architectureOverview}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadMarkdown = () => {
    if (!proposal) return;
    const content = proposal.formattedMarkdown || `# Proposal for ${opportunity.solicitationNumber}\n\n${proposal.executiveSummary}`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Proposal_${opportunity.solicitationNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_${companyName.replace(/[^a-zA-Z0-9]/g, '_')}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleTrackPipeline = () => {
    if (onAdvanceToPipeline) {
      onAdvanceToPipeline(opportunity);
      setPipelineSuccess(true);
      setTimeout(() => setPipelineSuccess(false), 3500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAR Proposal Generator"
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
    >
      <div 
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white text-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 font-mono tabular-nums">
                <span className="font-semibold text-slate-900">{opportunity.solicitationNumber}</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-medium text-slate-700">FAR Part 15 / DFARS Proposal</span>
                <span aria-hidden="true">·</span>
                <span>CAGE <strong className="text-slate-800">{cageCode}</strong></span>
                <span aria-hidden="true">·</span>
                <span>UEI <strong className="text-slate-800">{ueiNumber}</strong></span>
              </div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 mt-0.5 line-clamp-1">
                {opportunity.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              disabled={!proposal || isGenerating}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
              title="Copy complete proposal markdown to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              disabled={!proposal || isGenerating}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
              title="Download proposal as markdown (.md) file"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export .MD</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Strategic Angle & Regeneration Bar */}
        <div className="px-6 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-slate-600 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>Win Theme:</span>
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {FOCUS_ANGLES.map(angle => (
                <button
                  key={angle}
                  type="button"
                  onClick={() => {
                    setFocusAngle(angle);
                    handleGenerateProposal(angle);
                  }}
                  disabled={isGenerating}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                    focusAngle === angle
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {angle.split(' & ')[0]}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleGenerateProposal()}
            disabled={isGenerating}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>Regenerate Draft</span>
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-6 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white shrink-0">
          {[
            { id: 'full' as const, label: 'Full Proposal', icon: FileText },
            { id: 'compliance' as const, label: 'Compliance Matrix', icon: ShieldCheck, count: proposal?.complianceMatrix.length || 5 },
            { id: 'technical' as const, label: 'Technical & WBS', icon: Layers },
            { id: 'personnel' as const, label: 'Personnel & Past Perf', icon: Users },
            { id: 'cost' as const, label: 'Cost Realism', icon: DollarSign }
          ].map(tab => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  isSelected
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="text-xs font-mono tabular-nums text-slate-400 font-normal">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 text-xs space-y-6 bg-slate-50/50">
          {isGenerating ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Drafting FAR Part 15 / DFARS Compliant Proposal
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {generationStep === 1 && "Cross-referencing Section L instructions and Section M evaluation criteria..."}
                  {generationStep === 2 && "Synthesizing Technical Volume, WBS milestones, and risk mitigation strategies..."}
                  {generationStep === 3 && "Verifying DFARS 252.204-7012 and NIST SP 800-171 cybersecurity compliance matrices..."}
                  {generationStep >= 4 && "Finalizing Cost Realism Narrative and GSA Schedule 70 labor categories..."}
                </p>
              </div>
              <div className="w-48 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-slate-900 h-full transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, generationStep * 25)}%` }}
                />
              </div>
            </div>
          ) : error ? (
            <div className="p-5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Proposal Generation Error</span>
              </div>
              <p className="text-xs leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={() => handleGenerateProposal()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer"
              >
                Retry Generation
              </button>
            </div>
          ) : proposal ? (
            <>
              {/* TAB 1: FULL PROPOSAL VIEW */}
              {activeTab === 'full' && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                  {/* Proposal Metadata Header Banner */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between gap-2 text-slate-500 text-xs font-mono tabular-nums flex-wrap">
                      <span>Solicitation: <strong className="text-slate-900">{opportunity.solicitationNumber}</strong></span>
                      <span>Agency: <strong className="text-slate-900 font-sans">{opportunity.agency}</strong></span>
                    </div>
                    <h3 className="text-base font-bold tracking-tight text-slate-900">
                      Technical & Management Proposal for {opportunity.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
                      <span>Offeror: <strong className="text-slate-900">{companyName}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">CAGE: <strong className="text-slate-900">{cageCode}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">UEI: <strong className="text-slate-900">{ueiNumber}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>Set-Aside: <strong className="text-emerald-700">{opportunity.setAside}</strong></span>
                    </div>
                  </div>

                  {/* Section 1: Executive Summary */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>1.0 Executive Summary & Operational Mission Thesis</span>
                      <span className="text-xs font-mono text-slate-400 font-normal">Section L.1</span>
                    </h4>
                    <div className="text-xs text-slate-700 leading-relaxed space-y-3 whitespace-pre-line bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.executiveSummary}
                    </div>
                  </div>

                  {/* Section 2: Technical Approach Summary */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>2.0 Technical Solution & Architecture Overview</span>
                      <span className="text-xs font-mono text-slate-400 font-normal">Volume I</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.technicalVolume.architectureOverview}
                    </p>
                  </div>

                  {/* Section 3: WBS Milestones */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>3.0 Work Breakdown Structure (WBS) & Deliverables</span>
                      <span className="text-xs font-mono text-slate-400 font-normal">Section C.4</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {proposal.technicalVolume.wbsMilestones.map((m, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-1.5">
                          <span className="text-xs font-mono font-semibold text-slate-500 block">
                            {m.phase}
                          </span>
                          <div className="font-semibold text-slate-900 text-xs">
                            {m.title}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <strong className="text-slate-800">Deliverables:</strong> {m.deliverables}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 4: Compliance Matrix Snapshot */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>4.0 Regulatory & Cybersecurity Compliance Summary</span>
                      <span className="text-xs font-mono text-slate-400 font-normal">Section M.2</span>
                    </h4>
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                      {proposal.complianceMatrix.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <strong className="text-slate-900 font-mono text-xs">{item.clauseOrReq}</strong>
                              <span className="text-xs text-slate-500">· {item.topic}</span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{item.narrative}</p>
                          </div>
                          <span className="text-xs font-medium text-emerald-700 shrink-0 self-start sm:self-auto">
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 5: Cost Realism */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>5.0 Cost & Value Realism Summary</span>
                      <span className="text-xs font-mono text-slate-400 font-normal">Volume III</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.costNarrative.basisOfEstimate}
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 2: COMPLIANCE MATRIX */}
              {activeTab === 'compliance' && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 p-4 rounded-xl flex items-start gap-3">
                    <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-slate-900 text-xs">Section L & M Statutory Cross-Reference Matrix</h4>
                      <p className="text-slate-600 text-xs mt-0.5 leading-relaxed">
                        Evaluators verify proposal responsiveness via direct clause citations. Each regulatory requirement below is mapped to its exact section in your proposal with verified small business compliance language.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-xs">
                          <th className="p-3.5">FAR / DFARS Clause</th>
                          <th className="p-3.5">Regulatory Focus Area</th>
                          <th className="p-3.5">Status</th>
                          <th className="p-3.5">Proposal Ref</th>
                          <th className="p-3.5">Compliance Verification Narrative</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {proposal.complianceMatrix.map((c, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="p-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {c.clauseOrReq}
                            </td>
                            <td className="p-3.5 font-medium text-slate-800">
                              {c.topic}
                            </td>
                            <td className="p-3.5 whitespace-nowrap">
                              <span className={`text-xs font-medium ${
                                c.status.includes('Exceeds')
                                  ? 'text-slate-900 font-semibold'
                                  : 'text-emerald-700'
                              }`}>
                                {c.status}
                              </span>
                            </td>
                            <td className="p-3.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                              {c.proposalReference}
                            </td>
                            <td className="p-3.5 text-slate-600 text-xs leading-relaxed">
                              {c.narrative}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: TECHNICAL VOLUME & WBS */}
              {activeTab === 'technical' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-slate-500" />
                      <span>Technical Architecture & Security Boundary</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.technicalVolume.architectureOverview}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-500" />
                      <span>Agile Delivery Cadence & DevSecOps Pipeline</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.technicalVolume.methodology}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-slate-500" />
                      <span>Work Breakdown Structure (WBS) & Performance Milestones</span>
                    </h4>
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                      {proposal.technicalVolume.wbsMilestones.map((m, idx) => (
                        <div key={idx} className="p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                              <span className="font-semibold text-slate-700">{m.phase}</span>
                              <span aria-hidden="true">·</span>
                              <span>Milestone #{idx + 1}</span>
                            </div>
                            <div className="font-semibold text-slate-900 text-xs">{m.title}</div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              <strong className="text-slate-800">Key Deliverables:</strong> {m.deliverables}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-slate-500" />
                      <span>Technical & Operational Risk Mitigation Matrix</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {proposal.technicalVolume.riskMatrix.map((r, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-1.5">
                          <div className={`text-xs font-semibold ${
                            r.severity === 'High' ? 'text-rose-700' : 'text-amber-700'
                          }`}>
                            {r.severity} Risk
                          </div>
                          <div className="font-semibold text-slate-900 text-xs">{r.risk}</div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <strong className="text-slate-800">Mitigation:</strong> {r.mitigation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: KEY PERSONNEL & PAST PERFORMANCE */}
              {activeTab === 'personnel' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-slate-500" />
                      <span>Governance Model & Key Personnel Staffing Plan</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.managementAndPersonnel.organizationOverview}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                      {proposal.managementAndPersonnel.keyRoles.map((role, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 text-xs">{role.role}</span>
                            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                              {role.allocation}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {role.qualifications}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-xs flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-slate-600 shrink-0" />
                      <span>{proposal.managementAndPersonnel.clearanceReadiness}</span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-slate-500" />
                      <span>Relevant Government Past Performance Proof-Points</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {proposal.pastPerformance.map((p, idx) => (
                        <div key={idx} className="p-4 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 text-xs">{p.project}</span>
                            <span className="text-xs font-mono text-slate-500 shrink-0">
                              {p.client}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <strong className="text-slate-800">Technical Relevance:</strong> {p.relevance}
                          </p>
                          <div className="pt-2 border-t border-slate-200/80 text-emerald-700 text-xs">
                            <strong className="text-emerald-800">Operational Impact:</strong> {p.impact}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: COST REALISM & SMALL BIZ TEAMING */}
              {activeTab === 'cost' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-slate-500" />
                      <span>Basis of Estimate (BOE) & Labor Realism</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.costNarrative.basisOfEstimate}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Value Realism & Taxpayer Investment Optimization</span>
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/70 p-4 rounded-lg border border-slate-200/80">
                      {proposal.costNarrative.valueRealism}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-900">
                      Proposed Cost Allocation Breakdown
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {proposal.costNarrative.pricingBreakdown.map((item, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900 text-xs">{item.category}</span>
                            <span className="font-mono tabular-nums font-semibold text-xs text-slate-900">
                              {item.pct}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-slate-900 h-full rounded-full" style={{ width: `${item.pct}%` }} />
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{item.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            {pipelineSuccess ? (
              <span className="text-emerald-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Advanced to "RFP Drafting / Proposal Submitted" in Capture Pipeline
              </span>
            ) : (
              <span>Grounded in FAR Part 15, DFARS Part 215, and NIST SP 800-171 standards.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleTrackPipeline}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-slate-500" />
              <span>Advance in Pipeline</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              disabled={!proposal || isGenerating}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Proposal Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Formatted Proposal</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
