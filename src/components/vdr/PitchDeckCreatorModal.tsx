import React, { useState, useEffect } from 'react';
import {
  Sparkles, Download, Check, FileText, Layers,
  ChevronRight, ChevronLeft, Eye, X, Loader2, ArrowRight,
  CheckCircle2
} from 'lucide-react';
import { VDRDocument } from '../../types/vdr';
import { Company } from '../../types';
import { generateSequoiaPitchDeckWithAI, generateSequoiaPitchDeck, SequoiaGenerationConfig } from '../../lib/sequoiaDeckGenerator';
import { upscalePitchDeckWithAI, upscalePitchDeckLocally } from '../../lib/slideUpscaler';
import { exportDeckToPowerPoint } from '../../lib/pptxExporter';
import VDRSlideVisualRenderer from './VDRSlideVisualRenderer';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  activeCompany?: Company | null;
  onSaveDeck: (deck: VDRDocument) => Promise<void>;
  onPresentDeck?: (deck: VDRDocument) => void;
}

const SEQUOIA_SLIDES = [
  'Purpose',
  'Problem',
  'Solution',
  'Why Now?',
  'Market Size',
  'Architecture',
  'Business Model',
  'Traction',
  'Competition',
  'Financials',
  'Team',
  'The Ask',
];

export default function PitchDeckCreatorModal({
  isOpen,
  onClose,
  activeCompany,
  onSaveDeck,
  onPresentDeck
}: Props) {
  const [step, setStep] = useState<'configure' | 'generating' | 'preview'>('configure');
  const [isExportingPPTX, setIsExportingPPTX] = useState(false);
  const [isSavingToVDR, setIsSavingToVDR] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Configuration options
  const [stage, setStage] = useState<string>(activeCompany?.stage || 'Series A');
  const [targetRaise, setTargetRaise] = useState<string>(
    activeCompany?.currentRoundTarget ? `$${(activeCompany.currentRoundTarget / 1000000).toFixed(1)}M` : '$12.0M'
  );
  const [strategicEmphasis, setStrategicEmphasis] = useState<'balanced' | 'hypergrowth' | 'defensibility' | 'profitability'>('balanced');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [autoUpscale, setAutoUpscale] = useState(true);

  // Upscale state
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [upscaleStatus, setUpscaleStatus] = useState('');

  // Generated deck state
  const [generatedDeck, setGeneratedDeck] = useState<VDRDocument | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setStep('generating');

    const config: SequoiaGenerationConfig = {
      companyName: activeCompany?.name || 'Startup',
      stage,
      targetRaise,
      strategicEmphasis,
      theme: theme === 'dark' ? 'dark_onyx' : 'modern_minimalist',
      companyData: activeCompany || undefined
    };

    try {
      let deck = await generateSequoiaPitchDeckWithAI(config);
      if (autoUpscale) {
        deck = upscalePitchDeckLocally(deck, activeCompany);
      }
      setGeneratedDeck(deck);
      setActiveSlideIndex(0);
      setStep('preview');
    } catch (err) {
      console.error('Failed to generate Sequoia pitch deck:', err);
      let fallbackDeck = generateSequoiaPitchDeck(config);
      if (autoUpscale) {
        fallbackDeck = upscalePitchDeckLocally(fallbackDeck, activeCompany);
      }
      setGeneratedDeck(fallbackDeck);
      setActiveSlideIndex(0);
      setStep('preview');
    }
  };

  const handleUpscaleDeck = async () => {
    if (!generatedDeck) return;
    setIsUpscaling(true);
    setUpscaleStatus('Analyzing slide narratives and financial metrics...');

    setTimeout(() => {
      setUpscaleStatus('Generating 2x2 competitive positioning matrix and architecture pipeline...');
    }, 400);

    setTimeout(() => {
      setUpscaleStatus('Synthesizing ARR trajectory bar charts and SaaS unit economics gauges...');
    }, 800);

    try {
      const upscaled = await upscalePitchDeckWithAI(generatedDeck, activeCompany);
      setGeneratedDeck(upscaled);
    } catch (err) {
      console.error('Failed to upscale pitch deck:', err);
      const localUpscaled = upscalePitchDeckLocally(generatedDeck, activeCompany);
      setGeneratedDeck(localUpscaled);
    } finally {
      setTimeout(() => {
        setIsUpscaling(false);
        setUpscaleStatus('');
      }, 1200);
    }
  };

  const handleDownloadPowerPoint = async () => {
    if (!generatedDeck) return;
    setIsExportingPPTX(true);
    try {
      await exportDeckToPowerPoint(generatedDeck, {
        theme,
        includeSpeakerNotes: true,
        author: activeCompany?.name || 'RainMaker'
      });
    } catch (err) {
      console.error('Failed to export PowerPoint:', err);
    } finally {
      setIsExportingPPTX(false);
    }
  };

  const handleSaveDeck = async () => {
    if (!generatedDeck) return;
    setIsSavingToVDR(true);
    try {
      await onSaveDeck(generatedDeck);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 3000);
    } catch (err) {
      console.error('Failed to save deck to VDR:', err);
    } finally {
      setIsSavingToVDR(false);
    }
  };

  const currentSlide = generatedDeck?.slides?.[activeSlideIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Sequoia Capital Pitch Deck Creator"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 w-full max-w-6xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Sequoia Capital Pitch Deck Creator
              </h2>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                12-Slide Venture Standard
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate a 12-slide presentation tailored to your company profile with PowerPoint (.pptx) export.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pitch Deck Creator"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP 1: CONFIGURE */}
        {step === 'configure' && (
          <div className="p-6 overflow-y-auto space-y-6 max-w-4xl mx-auto w-full">
            {/* Framework Overview */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-500">
                    Canonical 12-Slide Structure
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Sequoia Capital Investment Framework
                  </h3>
                  <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                    Structured around the venture standard: company purpose, customer problem, breakthrough solution, timing catalysts, bottom-up market sizing, defensible moats, unit economics, and capital allocation.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGenerate}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2.5 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Deck</span>
                </button>
              </div>

              <div className="pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-left">
                {SEQUOIA_SLIDES.map((sName, idx) => (
                  <div key={idx} className="bg-white border border-slate-200 rounded-lg py-2 px-2.5">
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums block">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 truncate block mt-0.5">
                      {sName}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Customization Parameters */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Deck Parameters &amp; Visual Preferences
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure stage, target raise, narrative emphasis, and export theme before generating.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Funding Stage
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-slate-900 text-xs rounded-lg px-3 py-2.5 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                  >
                    <option value="Pre-Seed">Pre-Seed ($500k - $1.5M)</option>
                    <option value="Seed">Seed ($2.0M - $4.0M)</option>
                    <option value="Series A">Series A ($8.0M - $15.0M)</option>
                    <option value="Series B">Series B ($20.0M - $40.0M)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Target Raise Amount
                  </label>
                  <input
                    type="text"
                    value={targetRaise}
                    onChange={(e) => setTargetRaise(e.target.value)}
                    placeholder="$12.0M"
                    className="w-full bg-white border border-slate-200 text-slate-900 text-xs rounded-lg px-3 py-2.5 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Strategic Emphasis
                  </label>
                  <select
                    value={strategicEmphasis}
                    onChange={(e) => setStrategicEmphasis(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 text-slate-900 text-xs rounded-lg px-3 py-2.5 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                  >
                    <option value="balanced">Balanced Sequoia Standard</option>
                    <option value="hypergrowth">ARR Growth &amp; Velocity</option>
                    <option value="defensibility">Deep Tech &amp; Defensible Moats</option>
                    <option value="profitability">Unit Economics &amp; Capital Efficiency</option>
                  </select>
                </div>
              </div>

              {/* Visual Presentation Fidelity */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-2">
                  Slide Graphics &amp; Visual Style
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAutoUpscale(true)}
                    className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      autoUpscale
                        ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900/10'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <span>Visuals &amp; Data Charts</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-[11px] font-medium text-emerald-700">Recommended</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Renders 2x2 competitive matrix, ARR trajectory charts, architecture pipelines, and unit economics gauges.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoUpscale(false)}
                    className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      !autoUpscale
                        ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900/10'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0 mt-0.5">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">Narrative Text Baseline</div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Concise text-first bullet points aligned directly to canonical partner speaking notes.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* PowerPoint Theme Selection */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-2">
                  PowerPoint (.pptx) Export Theme
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900/10'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      <div className="w-3.5 h-3.5 rounded-sm bg-blue-500" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Executive Onyx &amp; Slate</div>
                      <div className="text-xs text-slate-500">High-contrast dark presentation slides</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900/10'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-300 flex items-center justify-center shrink-0">
                      <div className="w-3.5 h-3.5 rounded-sm bg-slate-900" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Clean Corporate White</div>
                      <div className="text-xs text-slate-500">Printable light theme with crisp contrast</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Action Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 py-2.5 rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Generate Pitch Deck</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: GENERATING */}
        {step === 'generating' && (
          <div className="p-12 flex flex-col items-center justify-center text-center space-y-4 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="text-base font-bold text-slate-900">
                Building Pitch Deck for {activeCompany?.name || 'your company'}...
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Grounding all 12 slides in {activeCompany?.name || 'your startup'}&apos;s value proposition, customer ICP, market sizing, and competitive differentiation.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Grounded in {activeCompany?.sectors?.[0] || 'Active Profile'} &amp; uploaded documents</span>
            </div>
          </div>
        )}

        {/* STEP 3: INTERACTIVE PREVIEW & EXPORT */}
        {step === 'preview' && generatedDeck && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Action Bar */}
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <span className="font-semibold text-slate-900 truncate max-w-xs sm:max-w-md">
                  {generatedDeck.title}
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-slate-500 font-mono tabular-nums shrink-0">
                  {generatedDeck.slides.length} slides
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className={`font-medium shrink-0 ${generatedDeck.isUpscaled ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {generatedDeck.isUpscaled ? 'Upscaled visuals' : 'Text baseline'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUpscaleDeck}
                  disabled={isUpscaling}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  title="Enhance text slides with charts, 2x2 matrices, architecture pipelines, and financial gauges"
                >
                  {isUpscaling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>
                    {isUpscaling
                      ? 'Upscaling...'
                      : generatedDeck.isUpscaled
                        ? 'Re-Upscale Graphics'
                        : 'Upscale Graphics'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPowerPoint}
                  disabled={isExportingPPTX}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  title="Download presentation as Microsoft PowerPoint (.pptx)"
                >
                  {isExportingPPTX ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>{isExportingPPTX ? 'Exporting...' : 'Download .pptx'}</span>
                </button>

                {onPresentDeck && (
                  <button
                    type="button"
                    onClick={() => {
                      onPresentDeck(generatedDeck);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>Present</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setStep('configure')}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Edit Options
                </button>

                <button
                  type="button"
                  onClick={handleSaveDeck}
                  disabled={isSavingToVDR || saveSuccess}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    saveSuccess
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {saveSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Saved to Collateral Hub</span>
                    </>
                  ) : isSavingToVDR ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Layers className="w-3.5 h-3.5" />
                      <span>Save to Data Room</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Slide Navigation Tabs */}
            <div className="bg-white border-b border-slate-200 px-4 py-2 overflow-x-auto no-scrollbar flex gap-1 shrink-0 select-none">
              {generatedDeck.slides.map((s, idx) => (
                <button
                  type="button"
                  key={s.slideNumber}
                  onClick={() => setActiveSlideIndex(idx)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                    activeSlideIndex === idx
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{s.title.split('—')[0].split(':')[0].substring(0, 18)}</span>
                </button>
              ))}
            </div>

            {/* Slide Stage Preview */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-start bg-slate-100/70 relative">
              {isUpscaling && (
                <div className="absolute inset-0 bg-white/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 z-30 animate-in fade-in duration-150">
                  <div className="bg-white border border-slate-200 p-6 rounded-xl max-w-md w-full text-center space-y-3 shadow-lg">
                    <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Upscaling Slide Graphics &amp; Charts</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {upscaleStatus || 'Transforming text slides into visual charts and diagrams...'}
                      </p>
                    </div>
                    <div className="text-xs text-slate-500">
                      2x2 Matrix · ARR Trajectory · Pipeline Flows
                    </div>
                  </div>
                </div>
              )}

              {currentSlide && (
                <div className="w-full max-w-4xl space-y-4">
                  {/* Slide Metadata Header */}
                  <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        Slide {String(currentSlide.slideNumber).padStart(2, '0')} of {generatedDeck.slides.length}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="capitalize text-slate-600">
                        {currentSlide.slideType.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-emerald-700">
                      Sequoia Standard
                    </span>
                  </div>

                  {/* Render Slide Visual */}
                  <div className="shadow-md rounded-xl overflow-hidden border border-slate-200">
                    <VDRSlideVisualRenderer slide={currentSlide} />
                  </div>

                  {/* Speaker Notes */}
                  {currentSlide.speakerNotes && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-700 space-y-1">
                      <div className="font-semibold text-slate-900">
                        Partner Pitch Guidance &amp; Talking Points
                      </div>
                      <p className="leading-relaxed text-slate-600">
                        {currentSlide.speakerNotes}
                      </p>
                    </div>
                  )}

                  {/* Slide Prev / Next Controls */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveSlideIndex(i => Math.max(0, i - 1))}
                      disabled={activeSlideIndex === 0}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous Slide</span>
                    </button>

                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {activeSlideIndex + 1} / {generatedDeck.slides.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => setActiveSlideIndex(i => Math.min(generatedDeck.slides.length - 1, i + 1))}
                      disabled={activeSlideIndex === generatedDeck.slides.length - 1}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Next Slide</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
