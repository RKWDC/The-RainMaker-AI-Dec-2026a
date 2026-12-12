import React, { useState, useEffect, useCallback } from 'react';
import { 
  ChevronLeft, ChevronRight, Maximize2, Minimize2, Clock, 
  Shield, Share2, Sparkles, FileText, Download, X, Eye, 
  Check, Lock, Layers, Play, Pause, RefreshCw, Loader2,
  FileSpreadsheet
} from 'lucide-react';
import { VDRDocument, VDRSlide } from '../../types/vdr';
import VDRContentRenderer from './VDRContentRenderer';
import { exportDeckToPowerPoint } from '../../lib/pptxExporter';

interface Props {
  document: VDRDocument;
  onClose?: () => void;
  onOpenShareModal?: (doc: VDRDocument) => void;
  watermarkText?: string;
  isPublicView?: boolean;
  onSlideChange?: (currentSlide: number, dwellSeconds: number) => void;
}

export default function VDRDocumentViewer({
  document,
  onClose,
  onOpenShareModal,
  watermarkText,
  isPublicView = false,
  onSlideChange
}: Props) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [slideDwellSecs, setSlideDwellSecs] = useState(0);
  const [totalTimerSecs, setTotalTimerSecs] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  const isSpreadsheet = document.fileType === 'spreadsheet';
  const isDeck = document.fileType === 'slides';
  const unitLabel = isSpreadsheet ? 'Sheets' : isDeck ? 'Slides' : 'Pages';
  const unitSingular = isSpreadsheet ? 'Sheet' : isDeck ? 'Slide' : 'Page';

  const slides = document.slides && document.slides.length > 0 ? document.slides : [];
  const currentSlide = slides[currentSlideIndex] || null;

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      if (isDeck) {
        await exportDeckToPowerPoint(document);
        return;
      }

      if (document.fileDataUrl) {
        const a = window.document.createElement('a');
        a.href = document.fileDataUrl;
        a.download = document.fileName || `${document.title}.pdf`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        return;
      }

      if (isSpreadsheet) {
        const sheet = document.sheets?.[0] || {
          headers: ['Period', 'ARR', 'Growth', 'Margin'],
          rows: [['Q1', '$2.1M', '180%', '82%'], ['Q2', '$2.6M', '210%', '84%']]
        };
        const csvContent = [sheet.headers.join(','), ...sheet.rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = window.document.createElement('a');
        a.href = url;
        a.download = document.fileName.endsWith('.csv') ? document.fileName : `${document.fileName.replace(/\.[^/.]+$/, '')}.csv`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        return;
      }

      // Normal document text export
      let content = `${document.title.toUpperCase()}\n`;
      content += `Confidentiality: ${document.confidentialityLevel}\n`;
      content += `Version: ${document.version}\n\n`;
      if (document.documentContent) {
        content += document.documentContent;
      } else if (document.sections) {
        document.sections.forEach(s => {
          content += `\n\n--- ${s.title.toUpperCase()} ---\n${s.subtitle || ''}\n\n${s.content}\n\nKey Diligence Points:\n`;
          s.keyPoints?.forEach(kp => { content += `- ${kp}\n`; });
        });
      }
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = `${document.fileName.replace(/\.[^/.]+$/, '')}.txt`;
      window.document.body.appendChild(a);
      a.click();
      window.document.body.removeChild(a);
    } catch (e) {
      console.error("Document download error:", e);
    } finally {
      setIsDownloading(false);
    }
  };

  // Dwell time ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideDwellSecs(s => s + 1);
      setTotalTimerSecs(t => t + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [currentSlideIndex]);

  const goToSlide = useCallback((index: number) => {
    if (index < 0 || index >= slides.length) return;
    if (onSlideChange && currentSlide) {
      onSlideChange(currentSlide.slideNumber, slideDwellSecs);
    }
    setSlideDwellSecs(0);
    setCurrentSlideIndex(index);
  }, [slides.length, currentSlide, slideDwellSecs, onSlideChange]);

  const handleNext = useCallback(() => {
    if (currentSlideIndex < slides.length - 1) {
      goToSlide(currentSlideIndex + 1);
    }
  }, [currentSlideIndex, slides.length, goToSlide]);

  const handlePrev = useCallback(() => {
    if (currentSlideIndex > 0) {
      goToSlide(currentSlideIndex - 1);
    }
  }, [currentSlideIndex, goToSlide]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Escape' && onClose && !isFullscreen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, onClose, isFullscreen]);

  const toggleFullscreen = () => {
    if (!documentRef) return;
    if (!window.document.fullscreenElement) {
      documentRef.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      window.document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  let documentRef: HTMLDivElement | null = null;

  const formatSecs = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div 
      ref={el => { documentRef = el; }}
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col text-slate-100 overflow-hidden"
    >
      {/* Top Navigation Bar */}
      <header className="h-16 px-4 md:px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
        
        {/* Document Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm md:text-base font-bold text-white truncate">
              {document.title}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{document.version}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-slate-300">
                <Clock className="w-3 h-3 text-blue-400" />
                Dwell: <span className="font-mono text-blue-300 font-bold">{formatSecs(slideDwellSecs)}</span> (Total: {formatSecs(totalTimerSecs)})
              </span>
            </div>
          </div>
        </div>

        {/* Slide/Page Counter & Main Controls */}
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          
          {/* Thumbnails / Pages filmstrip toggle */}
          <button
            onClick={() => setShowThumbnails(!showThumbnails)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
              showThumbnails 
                ? 'bg-blue-600 text-white border-blue-500' 
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
            title={`Toggle ${unitLabel.toLowerCase()} navigator`}
          >
            {isSpreadsheet ? <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> : <Layers className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{unitLabel}</span> ({currentSlideIndex + 1}/{slides.length})
          </button>

          {/* AI Intelligence Drawer button */}
          {document.aiReview && (
            <button
              onClick={() => setShowAIPanel(!showAIPanel)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                showAIPanel 
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm' 
                  : 'bg-indigo-950/60 text-indigo-300 border-indigo-800/80 hover:bg-indigo-900/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">AI Review</span>
              <span className="px-1.5 py-0.5 bg-indigo-500/30 rounded text-[10px] font-mono font-bold">
                {document.aiReview.gradeScore}/100
              </span>
            </button>
          )}

          {/* Speaker notes / Diligence notes */}
          {currentSlide?.speakerNotes && (
            <button
              onClick={() => setShowNotes(!showNotes)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                showNotes 
                  ? 'bg-slate-700 text-white border-slate-600' 
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Notes</span>
            </button>
          )}

          {/* Download Document / PPTX / Spreadsheet */}
          <button
            onClick={handleDownload}
            disabled={isDownloading}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title={isDeck ? "Download presentation (.pptx)" : isSpreadsheet ? "Download financial model (.csv/.xlsx)" : "Download document"}
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            ) : (
              <Download className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span className="hidden sm:inline">
              {isDownloading ? 'Preparing...' : isDeck ? 'PowerPoint (.pptx)' : isSpreadsheet ? 'Spreadsheet (.csv)' : 'Download Document'}
            </span>
          </button>

          {/* Share Trackable Link CTA */}
          {onOpenShareModal && !isPublicView && (
            <button
              onClick={() => onOpenShareModal(document)}
              className="bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Create Trackable Link</span>
            </button>
          )}

          {/* Close button */}
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close viewer (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Presentation Viewport */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Filmstrip Drawer */}
        {showThumbnails && (
          <aside className="w-60 bg-slate-900 border-r border-slate-800 p-3 overflow-y-auto space-y-2 shrink-0 select-none animate-in slide-in-from-left duration-200">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
              All {unitLabel} ({slides.length})
            </div>
            {slides.map((s, idx) => (
              <button
                key={s.slideNumber}
                onClick={() => goToSlide(idx)}
                className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                  currentSlideIndex === idx
                    ? 'bg-blue-950/60 border-blue-500 text-white ring-1 ring-blue-500'
                    : 'bg-slate-850 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span className="font-bold text-blue-400">{unitSingular} 0{s.slideNumber}</span>
                  <span className="text-slate-500 text-[10px] uppercase">{s.slideType}</span>
                </div>
                <div className="text-xs font-medium truncate">{s.title}</div>
              </button>
            ))}
          </aside>
        )}

        {/* Center Stage Slide / Document Canvas */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 overflow-y-auto relative">
          
          <div className="w-full max-w-5xl transition-all duration-300 transform scale-100">
            <VDRContentRenderer 
              document={document}
              currentIndex={currentSlideIndex}
              watermarkText={watermarkText || (isPublicView ? "INVESTOR DILIGENCE COPY" : undefined)} 
            />
          </div>

          {/* Slide Speaker Notes Overlay */}
          {showNotes && currentSlide?.speakerNotes && (
            <div className="w-full max-w-5xl mt-4 bg-slate-900/90 border border-slate-800 p-4 rounded-xl text-sm text-slate-300">
              <span className="text-xs font-bold font-mono text-amber-400 uppercase tracking-wider block mb-1">
                Speaker & Diligence Guidance Notes
              </span>
              <p>{currentSlide.speakerNotes}</p>
            </div>
          )}

        </div>

        {/* Right AI Intelligence Drawer */}
        {showAIPanel && document.aiReview && (
          <aside className="w-80 md:w-96 bg-slate-900 border-l border-slate-800 p-5 overflow-y-auto space-y-5 shrink-0 animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>AI Pitch Copilot & Review</span>
              </div>
              <button 
                onClick={() => setShowAIPanel(false)}
                className="text-slate-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scorecard */}
            <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs text-indigo-300 font-bold uppercase">Series A Readiness</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono font-bold text-xs border border-emerald-500/30">
                  {document.aiReview.gradeScore}/100
                </span>
              </div>
              <div className="text-lg font-bold text-white mt-1">
                {document.aiReview.ventureGrade}
              </div>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {document.aiReview.executiveTeaser}
              </p>
            </div>

            {/* Core Strengths */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Top Decile Strengths
              </h4>
              <div className="space-y-2">
                {document.aiReview.strengths.map((st, idx) => (
                  <div key={idx} className="flex items-start gap-2 bg-slate-850 p-2.5 rounded-lg border border-slate-800 text-xs text-slate-200">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{st}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Anticipated Diligence Objections */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Anticipated Diligence Objections
              </h4>
              <div className="space-y-2.5">
                {document.aiReview.diligenceObjections.map((obj, idx) => (
                  <div key={idx} className="bg-slate-850 p-3 rounded-lg border border-slate-800 text-xs space-y-1.5">
                    <div className="font-semibold text-rose-300 flex items-start gap-1.5">
                      <span className="text-rose-400 font-mono">Q:</span>
                      <span>{obj.objection}</span>
                    </div>
                    <div className="text-slate-300 pl-4 border-l-2 border-emerald-500/60 py-0.5">
                      <span className="text-[10px] font-bold text-emerald-400 block uppercase">Recommended Counter-Pitch:</span>
                      <span>{obj.counterPitch}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </aside>
        )}

      </div>

      {/* Bottom Floating Control Bar */}
      <footer className="h-16 bg-slate-900 border-t border-slate-800 px-6 flex items-center justify-between shrink-0">
        
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrev}
            disabled={currentSlideIndex === 0}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
            title="Previous slide (Left Arrow)"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="text-sm font-mono font-medium text-slate-300 px-3">
            {currentSlideIndex + 1} <span className="text-slate-600">/</span> {slides.length}
          </span>

          <button
            onClick={handleNext}
            disabled={currentSlideIndex === slides.length - 1}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
            title="Next slide (Right Arrow / Space)"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Slide Progress Track */}
        <div className="hidden md:flex flex-1 max-w-md mx-8 items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => goToSlide(idx)}
              className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                idx === currentSlideIndex 
                  ? 'bg-blue-500 scale-y-125 shadow-sm shadow-blue-500/50' 
                  : idx < currentSlideIndex 
                    ? 'bg-blue-900 hover:bg-blue-700' 
                    : 'bg-slate-800 hover:bg-slate-700'
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-400 hidden sm:block font-mono">
            Use <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700 text-slate-300">←</kbd> <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700 text-slate-300">→</kbd> to navigate
          </div>
        </div>

      </footer>
    </div>
  );
}
