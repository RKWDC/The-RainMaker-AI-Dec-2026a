import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, Download, Printer, Copy, Check, FileText, 
  ShieldCheck, FolderLock, Sparkles, Building2, ExternalLink,
  Layers, ArrowRight, Award, Compass, CheckCircle2
} from 'lucide-react';
import { CapabilityStatementData, QuadChartData } from '../../types/government';
import { 
  exportCapabilityStatementToVDR, 
  exportQuadChartToVDR,
  generateCapabilityStatement,
  generateDefenseQuadChart 
} from '../../lib/capabilityStatementGenerator';
import { useCompany } from '../../lib/companyContext';
import { useAuth } from '../../lib/auth';
import { loadGovernmentProfile } from '../../lib/governmentData';

interface CapabilityStatementModalProps {
  isOpen?: boolean;
  onClose: () => void;
  capabilityData?: CapabilityStatementData;
  quadData?: QuadChartData;
  companyId?: string;
}

const SBLO_PRIMES = [
  {
    name: 'Lockheed Martin',
    division: 'Global Supplier Diversity & Small Business Advocacy',
    focusArea: 'Aeronautics, Missiles & Fire Control, Rotary & Mission Systems',
    subcontractingGoal: '38.5% Small Business',
    sbloTitle: 'Director of Supplier Diversity & Strategic Teaming',
    portalUrl: 'https://www.lockheedmartin.com/en-us/suppliers/small-business.html'
  },
  {
    name: 'Booz Allen Hamilton',
    division: 'Defense & National Security Subcontracting Directorate',
    focusArea: 'DoD Advana Data Lake, AI Warfare, C4ISR, Space Networks',
    subcontractingGoal: '42.0% Small Business',
    sbloTitle: 'Small Business Liaison Officer (SBLO)',
    portalUrl: 'https://www.boozallen.com/about/corporate-responsibility/supplier-diversity.html'
  },
  {
    name: 'Northrop Grumman',
    division: 'Global Supplier Diversity & Small Business Programs',
    focusArea: 'Autonomous Systems, Space Situational Awareness, Radar & Microelectronics',
    subcontractingGoal: '38.0% Small Business',
    sbloTitle: 'Manager, Small Business Advocacy',
    portalUrl: 'https://www.northropgrumman.com/suppliers/small-business'
  },
  {
    name: 'General Dynamics IT (GDIT)',
    division: 'Office of Small Business Partnerships',
    focusArea: 'Defense Cloud Modernization, Tactical Edge, Zero Trust Cyber',
    subcontractingGoal: '35.0% Small Business',
    sbloTitle: 'Supplier Diversity Program Director',
    portalUrl: 'https://www.gdit.com/partners/small-business/'
  },
  {
    name: 'CACI International',
    division: 'National Security Teaming & Supplier Diversity',
    focusArea: 'C5ISR, Cyber Operations, Electronic Warfare, Mission AI',
    subcontractingGoal: '36.5% Small Business',
    sbloTitle: 'Small Business Liaison Officer',
    portalUrl: 'https://www.caci.com/suppliers'
  },
  {
    name: 'Leidos',
    division: 'Small Business Development Office',
    focusArea: 'Health IT, Defense Systems, Airborne Multi-Sensor Intelligence',
    subcontractingGoal: '34.0% Small Business',
    sbloTitle: 'Director of Supplier Diversity',
    portalUrl: 'https://www.leidos.com/company/partners/suppliers'
  }
];

export default function CapabilityStatementModal({
  isOpen = true,
  onClose,
  capabilityData: propCapabilityData,
  quadData: propQuadData,
  companyId: propCompanyId
}: CapabilityStatementModalProps) {
  const { activeCompany } = useCompany();
  const { isSuperAdmin } = useAuth();
  const companyId = propCompanyId || activeCompany?.id || 'company-default';

  const capabilityData = useMemo(() => {
    if (propCapabilityData) return propCapabilityData;
    const govProfile = loadGovernmentProfile(activeCompany?.id, activeCompany);
    return generateCapabilityStatement(activeCompany, govProfile);
  }, [propCapabilityData, activeCompany]);

  const quadData = useMemo(() => {
    if (propQuadData) return propQuadData;
    const govProfile = loadGovernmentProfile(activeCompany?.id, activeCompany);
    return generateDefenseQuadChart(activeCompany, govProfile);
  }, [propQuadData, activeCompany]);

  const [activeFormat, setActiveFormat] = useState<'capability_statement' | 'quad_chart' | 'sblo_package'>('capability_statement');
  const [selectedPrimeIndex, setSelectedPrimeIndex] = useState(0);
  const [isExportingVDR, setIsExportingVDR] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const currentPrime = SBLO_PRIMES[selectedPrimeIndex];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleExportVDR = async () => {
    setIsExportingVDR(true);
    setExportSuccess(null);
    try {
      if (activeFormat === 'capability_statement') {
        await exportCapabilityStatementToVDR(companyId, capabilityData);
        setExportSuccess(`Capability Statement exported to Data Room under Diligence Collateral!`);
      } else if (activeFormat === 'quad_chart') {
        await exportQuadChartToVDR(companyId, quadData);
        setExportSuccess(`Defense Quad Chart exported to Data Room under Diligence Collateral!`);
      } else {
        await exportQuadChartToVDR(companyId, {
          ...quadData,
          title: `${currentPrime.name} SBLO Defense Teaming Package`
        });
        setExportSuccess(`${currentPrime.name} SBLO Package exported to Data Room!`);
      }
      setTimeout(() => setExportSuccess(null), 5000);
    } catch (err) {
      console.error('Failed to export to VDR:', err);
    } finally {
      setIsExportingVDR(false);
    }
  };

  const handleCopyText = () => {
    let text = '';
    if (activeFormat === 'capability_statement') {
      text = `FEDERAL CAPABILITY STATEMENT
Company: ${capabilityData.companyName}
Tagline: ${capabilityData.tagline}
CAGE Code: ${capabilityData.cageCode || 'Pending SAM.gov Registration'} | UEI: ${capabilityData.ueiNumber || 'Unassigned'}
Website: ${capabilityData.website} | Email: ${capabilityData.contactEmail}

CORE COMPETENCIES:
${capabilityData.coreCompetencies.map(c => `• ${c}`).join('\n')}

PAST PERFORMANCE:
${capabilityData.pastPerformance && capabilityData.pastPerformance.length > 0 ? capabilityData.pastPerformance.map(p => `• ${p.clientName} (${p.period}): ${p.summary}`).join('\n') : '• Pending contract records'}

DIFFERENTIATORS:
${capabilityData.corporateDifferentiators.map(d => `• ${d}`).join('\n')}

PRIMARY NAICS:
${capabilityData.primaryNaics.map(n => `${n.code} - ${n.label}`).join('\n')}

SET-ASIDES & SOCIOECONOMIC STATUS:
${capabilityData.setAsides.join(', ')}`;
    } else if (activeFormat === 'quad_chart') {
      text = `DEFENSE QUAD CHART: ${quadData.title}
Company: ${quadData.companyName} (CAGE: ${quadData.cageCode || 'Unassigned'})
POC: ${quadData.pointOfContact} <${quadData.contactEmail}>

QUAD 1: OPERATIONAL CHALLENGE
${quadData.quad1OperationalChallenge.bulletPoints.map(b => `• ${b}`).join('\n')}

QUAD 2: TECHNICAL APPROACH (TRL ${quadData.quad2TechnicalApproach.trlLevel})
${quadData.quad2TechnicalApproach.bulletPoints.map(b => `• ${b}`).join('\n')}

QUAD 3: WARFIGHTER & MISSION BENEFIT
${quadData.quad3WarfighterCostBenefit.bulletPoints.map(b => `• ${b}`).join('\n')}

QUAD 4: MILESTONES & TEAMING
${quadData.quad4MilestonesAndTeaming.bulletPoints.map(b => `• ${b}`).join('\n')}`;
    } else {
      text = `SUBJECT: Small Business Teaming Introduction for ${currentPrime.name} SBLO - ${capabilityData.companyName} (CAGE: ${capabilityData.cageCode || 'Pending'}, UEI: ${capabilityData.ueiNumber || 'Pending'})

Dear ${currentPrime.name} Small Business Liaison Officer & Supplier Diversity Team,

I am writing on behalf of ${capabilityData.companyName} to introduce our dual-use commercial capabilities aligned with ${currentPrime.name}'s subcontracting priorities in ${currentPrime.focusArea}.

CONTRACTOR PROFILE:
• CAGE Code: ${capabilityData.cageCode || 'Pending SAM.gov Registration'}
• SAM.gov UEI: ${capabilityData.ueiNumber || 'Unassigned'}
• Socioeconomic Designation: ${capabilityData.setAsides.join(', ') || 'Total Small Business'}
• Primary NAICS: ${capabilityData.primaryNaics.map(n => n.code).join(', ')}
• Technology Readiness Level: TRL ${quadData.quad2TechnicalApproach.trlLevel}
• Security / Compliance: ${capabilityData.complianceBadges.join(', ') || 'NIST SP 800-171, CMMC Ready'}

CORE CAPABILITIES & WARFIGHTER VALUE:
${capabilityData.coreCompetencies.slice(0, 3).map(c => `• ${c}`).join('\n')}

We would welcome a 15-minute introductory technical brief with your capture team to evaluate how our technology accelerates your active task orders while supporting ${currentPrime.name}'s ${currentPrime.subcontractingGoal} supplier diversity goals.

Respectfully submitted,
${quadData.pointOfContact}
${quadData.contactEmail} | ${capabilityData.website}`;
    }

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Government Proposal Studio"
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
    >
      <div 
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold tracking-tight text-slate-900 text-base">Government Proposal Studio</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                FAR & DoD compliant collateral ready for prime contractors and contracting officers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Format Switcher */}
            <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveFormat('capability_statement')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  activeFormat === 'capability_statement'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Capability Statement
              </button>
              <button
                type="button"
                onClick={() => setActiveFormat('quad_chart')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  activeFormat === 'quad_chart'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Defense Quad Chart
              </button>
              <button
                type="button"
                onClick={() => setActiveFormat('sblo_package')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  activeFormat === 'sblo_package'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                SBLO Prime Package
              </button>
            </div>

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

        {/* Action Toolbar */}
        <div className="px-6 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 text-slate-500 font-mono tabular-nums flex-wrap">
            <span>CAGE: <strong className="text-slate-900">{capabilityData.cageCode || 'Pending'}</strong></span>
            <span aria-hidden="true">·</span>
            <span>UEI: <strong className="text-slate-900">{capabilityData.ueiNumber || 'Unassigned'}</strong></span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-sans font-medium">
              FAR Compliant
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copied ? 'Copied' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print / PDF</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleExportVDR}
                disabled={isExportingVDR}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FolderLock className="w-3.5 h-3.5" />
                <span>{isExportingVDR ? 'Exporting...' : 'Export to Data Room'}</span>
              </button>
            )}
          </div>
        </div>

        {exportSuccess && (
          <div className="px-6 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{exportSuccess}</span>
          </div>
        )}

        {/* Scrollable Document Canvas */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-slate-100 flex justify-center">
          {activeFormat === 'capability_statement' ? (
            /* Standard 1-Page Federal Capability Statement Layout */
            <div className="w-full max-w-3xl bg-white rounded-xl shadow-md border border-slate-200 p-8 text-slate-800 print:shadow-none print:border-none print:p-0">
              {/* Document Banner */}
              <div className="border-b-2 border-slate-900 pb-4 mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {capabilityData.companyName}
                  </h1>
                  <p className="text-sm font-medium text-amber-700 mt-0.5">
                    {capabilityData.tagline}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {capabilityData.headquarters} · {capabilityData.website}
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1 font-mono shrink-0">
                  <div className="text-[11px] font-bold text-slate-900 uppercase tracking-wider font-sans border-b border-slate-200 pb-1 mb-1">
                    Corporate Identifiers
                  </div>
                  <div>CAGE: <strong className={capabilityData.cageCode ? "text-slate-900" : "text-amber-600 font-sans italic"}>{capabilityData.cageCode || 'Pending SAM.gov'}</strong></div>
                  <div>UEI: <strong className={capabilityData.ueiNumber ? "text-slate-900" : "text-amber-600 font-sans italic"}>{capabilityData.ueiNumber || 'Unassigned'}</strong></div>
                  <div className="text-slate-600 text-[11px]">Gov POC: {capabilityData.contactName}</div>
                  <div className="text-slate-600 text-[11px]">{capabilityData.contactEmail}</div>
                </div>
              </div>

              {/* Grid 2-Column Content */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left 2 Cols: Competencies, Past Performance, Differentiators */}
                <div className="md:col-span-2 space-y-5">
                  {/* Core Competencies */}
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                      Core Competencies
                    </h2>
                    <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                      {capabilityData.coreCompetencies.map((comp, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-600 font-bold mt-0.5">▪</span>
                          <span>{comp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Past Performance */}
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-blue-600" />
                      Verified Past Performance
                    </h2>
                    {capabilityData.pastPerformance && capabilityData.pastPerformance.length > 0 ? (
                      <div className="space-y-2 text-xs">
                        {capabilityData.pastPerformance.map((item, idx) => (
                          <div key={idx} className="p-2.5 rounded bg-slate-50 border border-slate-100">
                            <div className="flex items-center justify-between font-semibold text-slate-900 text-xs">
                              <span>{item.clientName}</span>
                              <span className="text-[10px] text-slate-500 font-mono">{item.period}</span>
                            </div>
                            <p className="text-slate-600 text-[11px] mt-1 leading-relaxed">
                              {item.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500 italic text-center">
                        No federal contract past performance logged yet. Update via Government Profile Settings.
                      </div>
                    )}
                  </div>

                  {/* Corporate Differentiators */}
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      Corporate Differentiators
                    </h2>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {capabilityData.corporateDifferentiators.map((diff, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-slate-900 font-bold">✓</span>
                          <span>{diff}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Right 1 Col: Codes, Set-Asides, Compliance */}
                <div className="space-y-5 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs self-start">
                  {/* Socioeconomic Status */}
                  <div>
                    <h3 className="font-semibold text-slate-900 text-xs mb-1.5">
                      Socioeconomic Designations
                    </h3>
                    <div className="space-y-1 text-slate-700">
                      {capabilityData.setAsides.map((sa, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-xs">
                          <span className="text-emerald-700 font-semibold">✓</span>
                          <span>{sa}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* NAICS Codes */}
                  <div>
                    <h3 className="font-semibold text-slate-900 text-xs mb-1.5">
                      Primary NAICS Codes
                    </h3>
                    <div className="space-y-1 text-xs">
                      {capabilityData.primaryNaics.map((naics, idx) => (
                        <div key={idx} className="flex flex-col border-b border-slate-200/60 pb-1 last:border-none">
                          <span className="font-mono tabular-nums font-semibold text-slate-900">{naics.code}</span>
                          <span className="text-slate-600 text-[11px] leading-tight">{naics.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* PSC Codes */}
                  <div>
                    <h3 className="font-semibold text-slate-900 text-xs mb-1.5">
                      Product & Service Codes (PSC)
                    </h3>
                    <div className="space-y-1 text-xs">
                      {capabilityData.primaryPsc.map((psc, idx) => (
                        <div key={idx} className="flex items-center justify-between text-slate-700">
                          <span className="font-mono tabular-nums font-semibold text-slate-900">{psc.code}</span>
                          <span className="text-[11px] text-slate-500 truncate max-w-[120px]">{psc.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Compliance Badges */}
                  {capabilityData.complianceBadges.length > 0 && (
                    <div className="pt-2 border-t border-slate-200">
                      <h3 className="font-semibold text-slate-900 text-xs mb-1.5">
                        Security & Standards
                      </h3>
                      <p className="text-[11px] font-mono text-slate-700 leading-relaxed">
                        {capabilityData.complianceBadges.join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeFormat === 'quad_chart' ? (
            /* Military-Grade 4-Quadrant (Quad) Chart Layout */
            <div className="w-full max-w-3xl bg-white rounded-xl shadow-md border border-slate-300 p-6 text-slate-800 print:shadow-none print:border-none print:p-0">
              {/* Header Strip */}
              <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-center justify-between">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 uppercase">
                    {quadData.title}
                  </h1>
                  <p className="text-xs text-amber-700 font-medium">
                    {quadData.companyName} · {quadData.tagline}
                  </p>
                </div>
                <div className="text-right text-xs font-mono text-slate-600">
                  <div>CAGE: <strong className={quadData.cageCode ? "text-slate-900" : "text-amber-600 font-sans italic"}>{quadData.cageCode || 'Unassigned'}</strong></div>
                  <div>UEI: <strong className={quadData.ueiNumber ? "text-slate-900" : "text-amber-600 font-sans italic"}>{quadData.ueiNumber || 'Unassigned'}</strong></div>
                  <div className="text-[10px] text-slate-500">{quadData.pointOfContact}</div>
                </div>
              </div>

              {/* 4 Quadrants Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Quad 1: Top-Left (Operational Challenge) */}
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                      <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                        1. Operational Challenge
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">PROBLEM</span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 mb-2">
                      {quadData.quad1OperationalChallenge.headline}
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {quadData.quad1OperationalChallenge.bulletPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-red-500 font-bold mt-0.5">▸</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Quad 2: Top-Right (Technical Approach + TRL) */}
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                      <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                        2. Technical Approach
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-[10px]">
                        TRL {quadData.quad2TechnicalApproach.trlLevel}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 mb-2">
                      {quadData.quad2TechnicalApproach.headline}
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {quadData.quad2TechnicalApproach.bulletPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-blue-500 font-bold mt-0.5">▸</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Quad 3: Bottom-Left (Warfighter Benefit) */}
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                      <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                        3. Warfighter & Mission Impact
                      </span>
                      <span className="text-[10px] font-mono text-emerald-600 font-bold">BENEFIT</span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 mb-2">
                      {quadData.quad3WarfighterCostBenefit.headline}
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {quadData.quad3WarfighterCostBenefit.bulletPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Quad 4: Bottom-Right (Milestones & Teaming) */}
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                      <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                        4. Milestones & Target Agility
                      </span>
                      <span className="text-[10px] font-mono text-amber-600 font-bold">EXECUTION</span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 mb-2">
                      {quadData.quad4MilestonesAndTeaming.headline}
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600 mb-3">
                      {quadData.quad4MilestonesAndTeaming.bulletPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-amber-500 font-bold mt-0.5">▸</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1 text-[10px]">
                      {quadData.quad4MilestonesAndTeaming.targetAgencies.map((agency, i) => (
                        <span key={i} className="px-1.5 py-0.5 bg-slate-200/70 text-slate-700 rounded font-mono">
                          {agency}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* SBLO Defense Prime Package */
            <div className="w-full max-w-4xl space-y-4">
              {/* Prime Selector Bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs font-semibold text-slate-900 mb-2.5 flex items-center justify-between gap-2 flex-wrap">
                  <span>Target Tier-1 Prime Contractor for SBLO Intake</span>
                  <span className="text-slate-500 font-mono tabular-nums text-[11px] font-normal">FAR 19.7 Subcontracting Quota Match</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {SBLO_PRIMES.map((prime, idx) => (
                    <button
                      key={prime.name}
                      type="button"
                      onClick={() => setSelectedPrimeIndex(idx)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors text-left flex flex-col justify-between cursor-pointer border ${
                        selectedPrimeIndex === idx
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <span className="truncate">{prime.name}</span>
                      <span className={`text-[10px] font-mono tabular-nums mt-0.5 ${selectedPrimeIndex === idx ? 'text-slate-300' : 'text-slate-500'}`}>
                        {prime.subcontractingGoal}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Prime Partnership Alignment Banner */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1 flex-wrap">
                    <span className="font-semibold text-slate-700">
                      Prime Subcontracting Alignment
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-medium">
                      {currentPrime.subcontractingGoal} Goal
                    </span>
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-slate-900">
                    {currentPrime.name} · {currentPrime.division}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Strategic Priority Focus: <strong className="text-slate-900 font-medium">{currentPrime.focusArea}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={currentPrime.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <span>Supplier Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Prime SBLO Email Pitch Generator */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>Targeted SBLO Introduction Email (FAR Compliant)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="text-xs font-medium text-slate-700 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copied ? 'Copied' : 'Copy SBLO Email'}</span>
                  </button>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200 text-xs text-slate-700 font-mono whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                  {`SUBJECT: Small Business Teaming Introduction for ${currentPrime.name} SBLO - ${capabilityData.companyName} (CAGE: ${capabilityData.cageCode || 'Pending'}, UEI: ${capabilityData.ueiNumber || 'Pending'})

Dear ${currentPrime.name} Small Business Liaison Officer & Supplier Diversity Team,

I am writing on behalf of ${capabilityData.companyName} to introduce our dual-use commercial capabilities aligned with ${currentPrime.name}'s subcontracting priorities in ${currentPrime.focusArea}.

CONTRACTOR PROFILE:
• CAGE Code: ${capabilityData.cageCode || 'Pending SAM.gov Registration'}
• SAM.gov UEI: ${capabilityData.ueiNumber || 'Unassigned'}
• Socioeconomic Designation: ${capabilityData.setAsides.join(', ') || 'Total Small Business'}
• Primary NAICS: ${capabilityData.primaryNaics.map(n => n.code).join(', ')}
• Technology Readiness Level: TRL ${quadData.quad2TechnicalApproach.trlLevel}
• Security / Compliance: ${capabilityData.complianceBadges.join(', ') || 'NIST SP 800-171, CMMC Ready'}

CORE CAPABILITIES & WARFIGHTER VALUE:
${capabilityData.coreCompetencies.slice(0, 3).map(c => `• ${c}`).join('\n')}

We would welcome a 15-minute introductory technical brief with your capture team to evaluate how our technology accelerates your active task orders while supporting ${currentPrime.name}'s ${currentPrime.subcontractingGoal} supplier diversity goals.

Respectfully submitted,
${quadData.pointOfContact}
${quadData.contactEmail} | ${capabilityData.website}`}
                </div>
              </div>

              {/* Subcontracting Defense Quad Chart */}
              <div className="bg-white rounded-xl shadow-md border border-slate-300 p-6 text-slate-800 print:shadow-none print:border-none print:p-0">
                <div className="border-b-2 border-slate-900 pb-3 mb-4 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-amber-700 uppercase tracking-wider font-mono">
                      Subcontracting Quad Chart · Prepared for {currentPrime.name} SBLO
                    </div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 uppercase">
                      {quadData.title}
                    </h1>
                    <p className="text-xs text-slate-600 font-medium">
                      {quadData.companyName} · {capabilityData.setAsides.join(', ') || 'Total Small Business'}
                    </p>
                  </div>
                  <div className="text-right text-xs font-mono text-slate-600">
                    <div>CAGE: <strong className="text-slate-900">{capabilityData.cageCode || 'Pending'}</strong></div>
                    <div>UEI: <strong className="text-slate-900">{capabilityData.ueiNumber || 'Pending'}</strong></div>
                    <div>Target Prime: <strong className="text-blue-700 font-sans">{currentPrime.name}</strong></div>
                  </div>
                </div>

                {/* 4 Quadrants */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                        <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                          1. Operational Challenge
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">PROBLEM</span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 mb-2">
                        {quadData.quad1OperationalChallenge.headline}
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {quadData.quad1OperationalChallenge.bulletPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-red-500 font-bold mt-0.5">▸</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                        <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                          2. Technical Innovation & TRL
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-[10px]">
                          TRL {quadData.quad2TechnicalApproach.trlLevel}
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 mb-2">
                        {quadData.quad2TechnicalApproach.headline}
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {quadData.quad2TechnicalApproach.bulletPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-blue-500 font-bold mt-0.5">▸</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                        <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                          3. Warfighter & Subcontract Cost Impact
                        </span>
                        <span className="text-[10px] font-mono text-emerald-600 font-bold">BENEFIT</span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 mb-2">
                        {quadData.quad3WarfighterCostBenefit.headline}
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {quadData.quad3WarfighterCostBenefit.bulletPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                        <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                          4. Teaming & {currentPrime.name} Integration
                        </span>
                        <span className="text-[10px] font-mono text-amber-600 font-bold">ALIGNMENT</span>
                      </div>
                      <h3 className="text-xs font-bold text-slate-800 mb-2">
                        {quadData.quad4MilestonesAndTeaming.headline}
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-600 mb-3">
                        {quadData.quad4MilestonesAndTeaming.bulletPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-amber-500 font-bold mt-0.5">▸</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                        <span>Direct Subcontracting Lead: <strong className="text-slate-900">{currentPrime.sbloTitle}</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
