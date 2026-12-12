import React, { useState, useEffect } from 'react';
import {
  X, CheckCircle2, Copy, Check, ArrowRight,
  RefreshCw, Loader2, Download
} from 'lucide-react';
import { analyzeTouchFramework } from '../lib/outreachFramework';

export interface ABVariant {
  id: string;
  angleName: string;
  hypothesis: string;
  subject: string;
  body: string;
  croRationale: string;
}

interface ABTestingVariantsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyVariant: (variant: ABVariant) => void;
  entityName: string;
  domain?: string;
  contactName?: string;
  contactTitle?: string;
  myCompany?: string;
  companyValueProp?: string;
  buyingSignals?: any[];
  techStack?: string[];
  mode?: string;
}

export function ABTestingVariantsModal({
  isOpen,
  onClose,
  onApplyVariant,
  entityName,
  domain,
  contactName = 'Decision Maker',
  contactTitle = 'Executive',
  myCompany = 'Our Company',
  companyValueProp = 'Enterprise software platform',
  buyingSignals = [],
  techStack = [],
  mode = 'B2B'
}: ABTestingVariantsModalProps) {
  const [variants, setVariants] = useState<ABVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('variant_a');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchVariants();
    }
  }, [isOpen, entityName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const fetchVariants = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/gemini/generate-ab-variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityName,
          domain,
          contactName,
          contactTitle,
          myCompany,
          companyValueProp,
          buyingSignals,
          techStack,
          mode
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate A/B variants');
      }

      const data = await response.json();
      if (Array.isArray(data.result) && data.result.length > 0) {
        setVariants(data.result);
        setSelectedVariantId(data.result[0].id);
      }
    } catch (err: any) {
      console.error('Failed to load A/B variants:', err);
      setError(err.message || 'Error generating variants');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadCsv = () => {
    const headers = ['Variant', 'AngleName', 'Hypothesis', 'Subject', 'WordCount', 'Body'];
    const rows = variants.map(v => {
      const words = v.body.trim().split(/\s+/).filter(Boolean).length;
      return [
        v.id.toUpperCase(),
        (v.angleName || '').replace(/"/g, '""'),
        (v.hypothesis || '').replace(/"/g, '""'),
        (v.subject || '').replace(/"/g, '""'),
        String(words),
        (v.body || '').replace(/"/g, '""')
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${entityName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ab-variants.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeVariant = variants.find(v => v.id === selectedVariantId) || variants[0];
  const activeRubric = activeVariant ? analyzeTouchFramework(activeVariant.body, 'Email') : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="A/B Testing Variant Generator"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold tracking-tight text-slate-900">
                A/B Testing Variant Generator
              </h3>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-slate-500">3 Contrasting Angles</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Side-by-side split testing angles for Touch 1 targeting <span className="font-semibold text-slate-800">{entityName}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLoading}
              onClick={fetchVariants}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
              title="Regenerate all 3 variants"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Regenerate</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close A/B Testing Variant Generator"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-3 text-center">
            <Loader2 className="w-7 h-7 text-slate-700 animate-spin" />
            <h4 className="text-sm font-bold text-slate-900">Generating 3 Contrasting A/B Variants...</h4>
            <p className="text-xs text-slate-500 max-w-md">
              Structuring Signal Hook, Peer Benchmark Hook, and Technographic Stack Hook under 75 words.
            </p>
          </div>
        ) : error ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-xs text-rose-700">{error}</p>
            <button
              type="button"
              onClick={fetchVariants}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {/* Left Column: Variant Selector */}
            <div className="w-full md:w-5/12 p-5 space-y-3 bg-slate-50/70 overflow-y-auto">
              <div className="flex items-center justify-between text-xs pb-0.5">
                <span className="font-semibold text-slate-700">Select Angle to Compare</span>
                <span className="text-slate-500 tabular-nums">{variants.length} hypotheses</span>
              </div>

              {variants.map((v, idx) => {
                const rubric = analyzeTouchFramework(v.body, 'Email');
                const isSelected = selectedVariantId === v.id;
                return (
                  <button
                    type="button"
                    key={v.id}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-white border-slate-900 ring-1 ring-slate-900/10 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-xs font-mono font-bold shrink-0 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`}>
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <h4 className="text-xs font-semibold text-slate-900 truncate">{v.angleName}</h4>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] shrink-0 tabular-nums">
                        <span className="font-semibold text-emerald-700">{rubric.frameworkGrade}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-slate-500">{rubric.wordCount}w</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      <span className="font-medium text-slate-700">Hypothesis:</span> {v.hypothesis}
                    </p>

                    <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 gap-2">
                      <span className="truncate">Subject: {v.subject}</span>
                      <span className={`font-medium shrink-0 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`}>
                        {isSelected ? 'Selected' : 'View'}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Split Testing Note */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-1">
                <div className="text-xs font-semibold text-slate-900">
                  Split Testing Guidance
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Split your account cohort evenly across two variants and evaluate positive reply rate rather than open rate.
                </p>
              </div>
            </div>

            {/* Right Column: Full Variant Inspection Canvas */}
            {activeVariant && activeRubric && (
              <div className="w-full md:w-7/12 p-6 flex flex-col justify-between space-y-5 overflow-y-auto bg-white">
                <div className="space-y-4">
                  {/* Light Rubric Summary Strip */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70">
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white">
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="font-semibold text-slate-900">
                          {activeVariant.angleName} (Variant {activeVariant.id.replace('variant_', '').toUpperCase()})
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700">
                          Grade {activeRubric.frameworkGrade}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {activeRubric.wordCount} words ({activeRubric.wordCountOptimal ? 'Optimal < 75w' : 'Over 75w'})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopy(
                          `Subject: ${activeVariant.subject}\n\n${activeVariant.body}`,
                          `copy-${activeVariant.id}`
                        )}
                        className="text-xs text-slate-600 hover:text-slate-900 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {copiedKey === `copy-${activeVariant.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <span>{copiedKey === `copy-${activeVariant.id}` ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    {/* 4-Part Hairline Rubric Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
                      {[
                        { label: '1. Observation', ok: activeRubric.hasObservationHook },
                        { label: '2. Problem', ok: activeRubric.hasProblemAgony },
                        { label: '3. Proof Metric', ok: activeRubric.hasProofMetric },
                        { label: '4. Interest CTA', ok: activeRubric.hasInterestCta },
                      ].map((check) => (
                        <div
                          key={check.label}
                          className="px-3 py-2 flex items-center justify-between gap-1.5"
                        >
                          <span className={`truncate font-medium ${check.ok ? 'text-slate-800' : 'text-slate-400'}`}>
                            {check.label}
                          </span>
                          {check.ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <span className="text-[11px] text-slate-400 shrink-0">—</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Subject Line */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <div className="text-xs font-medium text-slate-500">Subject Line</div>
                    <div className="text-sm font-semibold text-slate-900">
                      {activeVariant.subject}
                    </div>
                  </div>

                  {/* Email Body Preview */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">Outreach Email Draft</div>
                    <div className="p-4 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {activeVariant.body}
                    </div>
                  </div>

                  {/* Conversion Rationale */}
                  {activeVariant.croRationale && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <div className="text-xs font-semibold text-slate-900">
                        Hypothesis &amp; Conversion Rationale
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeVariant.croRationale}
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Download all 3 variants as a CSV split-test matrix"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Export 3-Variant CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onApplyVariant(activeVariant);
                      onClose();
                    }}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Apply Variant {activeVariant.id.replace('variant_', '').toUpperCase()} as Active Draft</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
