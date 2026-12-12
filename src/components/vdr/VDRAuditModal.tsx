import React, { useState, useEffect } from 'react';
import { VDRDocument, VDRAIReview } from '../../types/vdr';
import { useCompany } from '../../lib/companyContext';
import { saveCompanyVDRDocument } from '../../lib/vdrStorage';
import {
  Brain, Sparkles, Loader2, Target, AlertTriangle, Lightbulb,
  CheckCircle2, FileText, ArrowRight, X
} from 'lucide-react';

interface VDRAuditModalProps {
  document: VDRDocument;
  onClose: () => void;
  onDocumentUpdated: (doc: VDRDocument) => void;
}

export default function VDRAuditModal({ document, onClose, onDocumentUpdated }: VDRAuditModalProps) {
  const { activeCompany } = useCompany();
  const [loading, setLoading] = useState(false);
  const [loadingRevise, setLoadingRevise] = useState(false);
  const [step, setStep] = useState<'intro' | 'auditing' | 'results' | 'revising' | 'complete'>(document.aiReview ? 'results' : 'intro');
  const [review, setReview] = useState<VDRAIReview | null>(document.aiReview || null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const runAudit = async () => {
    setLoading(true);
    setErrorMessage(null);
    setStep('auditing');
    try {
      const response = await fetch('/api/gemini/vdr-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document, companyData: activeCompany })
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Server responded with ${response.status}`);
      }

      setReview(data);

      const updatedDoc = { ...document, aiReview: data, updatedAt: new Date().toISOString() };
      if (activeCompany) {
        await saveCompanyVDRDocument(activeCompany.id, updatedDoc);
      }
      onDocumentUpdated(updatedDoc);
      setStep('results');
    } catch (e: any) {
      console.error('VDR Audit error:', e);
      setErrorMessage(e.message || 'Audit request failed');
      setStep('intro');
    } finally {
      setLoading(false);
    }
  };

  const autoRevise = async () => {
    if (!review) return;
    setLoadingRevise(true);
    setErrorMessage(null);
    setStep('revising');
    try {
      const response = await fetch('/api/gemini/vdr-revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document, aiReview: review, companyData: activeCompany })
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Server responded with ${response.status}`);
      }

      const oldVer = parseFloat(document.version?.replace('v', '') || '1.0');
      const newVersionNum = isNaN(oldVer) ? 1.1 : oldVer + 0.1;
      const cleanTitle = document.title.replace(/\s*\(AI Revised\)/gi, '').trim();

      const newDoc: VDRDocument = {
        ...document,
        id: `doc_${Date.now()}`,
        title: `${cleanTitle} (AI Revised)`,
        version: `v${newVersionNum.toFixed(1)}`,
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        slides: data.revisedSlides || document.slides
      };
      delete newDoc.aiReview;

      if (activeCompany) {
        await saveCompanyVDRDocument(activeCompany.id, newDoc);
      }
      onDocumentUpdated(newDoc);
      setStep('complete');
    } catch (e: any) {
      console.error('VDR Revise error:', e);
      setErrorMessage('Failed to revise deck: ' + (e.message || 'Unknown error'));
      setStep('results');
    } finally {
      setLoadingRevise(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Pitch Deck Auditor and VC Grader"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center gap-4 bg-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Pitch Deck Auditor &amp; VC Grader
              </h2>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-slate-500 truncate">
                {activeCompany?.name || 'Grounded Diligence'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulated venture partner diligence review for {activeCompany?.name || 'your company'} ({activeCompany?.stage || 'Series A'}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pitch Deck Auditor"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error notification banner */}
        {errorMessage && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-3 flex items-center justify-between text-xs text-rose-800 shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-700 hover:text-rose-900 text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 'intro' && (
            <div className="py-6 space-y-6 max-w-xl mx-auto text-center">
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 mx-auto">
                <Brain className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-slate-900">
                  Run a Simulated Venture Partner Diligence Pass
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Before sharing trackable links with investors, evaluate narrative flow, identify critical metric gaps, anticipate partner objections, and grade deck readiness.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left space-y-3">
                <div className="text-xs font-semibold text-slate-700">Evaluation Dimensions</div>
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Value Proposition</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Narrative Flow</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Diligence Objections</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Metric Clarity</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={runAudit}
                disabled={loading}
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-6 py-3 rounded-lg inline-flex items-center justify-center gap-2 w-full transition-colors cursor-pointer disabled:opacity-50"
              >
                <Brain className="w-4 h-4" />
                <span>Run Partner Review</span>
              </button>
            </div>
          )}

          {step === 'auditing' && (
            <div className="text-center py-16 space-y-4">
              <Loader2 className="w-8 h-8 text-slate-700 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Reviewing your deck...</h3>
                <p className="text-xs text-slate-500">
                  Evaluating narrative cohesion, unit economics, and anticipated partner diligence questions.
                </p>
              </div>
            </div>
          )}

          {step === 'results' && review && (
            <div className="space-y-6">
              {/* Hairline Summary Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-white overflow-hidden">
                <div className="p-5 flex flex-col justify-center bg-slate-50/70">
                  <div className="text-xs font-medium text-slate-500">Venture Grade</div>
                  <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                    {review.gradeScore}
                    <span className="text-sm font-medium text-slate-400">/100</span>
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 mt-1">{review.ventureGrade}</div>
                </div>
                <div className="md:col-span-2 p-5 flex flex-col justify-center">
                  <div className="text-xs font-semibold text-slate-500 mb-1.5">
                    Partner One-Sentence Teaser
                  </div>
                  <p className="text-sm font-medium text-slate-900 leading-relaxed">
                    &ldquo;{review.executiveTeaser}&rdquo;
                  </p>
                </div>
              </div>

              {/* Findings Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-5">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 mb-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Key Strengths</span>
                    </h4>
                    <ul className="space-y-2">
                      {review.strengths.map((s, i) => (
                        <li key={i} className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
                          <span className="text-emerald-600 mt-0.5 shrink-0">•</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 mb-2.5">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                      <span>Narrative Flow Recommendations</span>
                    </h4>
                    <ul className="space-y-2">
                      {review.narrativeFlowTips.map((s, i) => (
                        <li key={i} className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
                          <span className="text-amber-600 mt-0.5 shrink-0">•</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>Diligence Objections &amp; Counter-Pitches</span>
                  </h4>
                  <div className="space-y-3">
                    {review.diligenceObjections.map((obj, i) => (
                      <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                        <div>
                          <div className="text-[11px] font-semibold text-rose-700 mb-0.5">Objection</div>
                          <p className="text-xs text-slate-700 leading-relaxed">{obj.objection}</p>
                        </div>
                        <div className="pt-2 border-t border-slate-200/80">
                          <div className="text-[11px] font-semibold text-emerald-700 mb-0.5">Suggested Counter-Pitch</div>
                          <p className="text-xs text-slate-700 leading-relaxed">{obj.counterPitch}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 'revising' && (
            <div className="text-center py-16 space-y-4">
              <Loader2 className="w-8 h-8 text-slate-700 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Revising Pitch Deck...</h3>
                <p className="text-xs text-slate-500">
                  Applying diligence feedback and tightening the slide narrative across your deck.
                </p>
              </div>
            </div>
          )}

          {step === 'complete' && (
            <div className="text-center py-12 space-y-5 max-w-md mx-auto">
              <div className="w-14 h-14 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-emerald-600" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-slate-900">Revised Version Saved</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Partner objections have been addressed and the updated deck has been saved as a new version in your Collateral Hub.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors w-full cursor-pointer"
              >
                Return to Collateral Hub
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        {step === 'results' && (
          <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-between items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={runAudit}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Re-run Audit
            </button>
            <button
              type="button"
              onClick={autoRevise}
              disabled={loadingRevise}
              className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2 rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apply Improvements &amp; Revise Deck</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
