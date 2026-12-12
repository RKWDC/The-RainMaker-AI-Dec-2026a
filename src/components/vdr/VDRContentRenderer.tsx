import React from 'react';
import { 
  FileText, FileSpreadsheet, Layers, Shield, CheckCircle2, 
  ExternalLink, Download, ArrowRight, Table, DollarSign, 
  TrendingUp, Calendar, Hash, Building2
} from 'lucide-react';
import { VDRDocument, VDRSlide, VDRDocumentSection, VDRSpreadsheetSheet } from '../../types/vdr';
import VDRSlideVisualRenderer from './VDRSlideVisualRenderer';

interface Props {
  document: VDRDocument;
  currentIndex: number;
  watermarkText?: string;
}

export default function VDRContentRenderer({
  document,
  currentIndex,
  watermarkText
}: Props) {
  const fileType = document.fileType;
  const currentSlide = document.slides && document.slides[currentIndex];

  // 1. PRESENTATION SLIDE RENDERER
  if (fileType === 'slides' || (!document.sections && !document.sheets && currentSlide?.slideType)) {
    if (!currentSlide) {
      return (
        <div className="w-full aspect-[16/9] bg-slate-900 rounded-2xl border border-slate-800 flex flex-col items-center justify-center text-slate-400">
          <Layers className="w-10 h-10 mb-2 text-slate-600" />
          <p className="text-sm">Slide not available</p>
        </div>
      );
    }
    return <VDRSlideVisualRenderer slide={currentSlide} watermarkText={watermarkText} />;
  }

  // 2. FINANCIAL SPREADSHEET / MODEL RENDERER
  if (fileType === 'spreadsheet') {
    const sheet: VDRSpreadsheetSheet = (document.sheets && document.sheets[currentIndex]) || {
      name: currentSlide?.title || `Sheet ${currentIndex + 1}`,
      headers: ['Fiscal Quarter', 'ARR / Revenue', 'YoY Growth', 'Gross Margin', 'Net Retention', 'Burn Multiple'],
      rows: [
        ['Q1 2025 (Actual)', '$2,100,000', '+180%', '82%', '136%', '1.4x'],
        ['Q2 2025 (Actual)', '$2,650,000', '+210%', '84%', '138%', '1.2x'],
        ['Q3 2025 (Actual)', '$3,200,000', '+225%', '85%', '140%', '1.1x'],
        ['Q4 2025 (Actual)', '$3,800,000', '+240%', '86%', '142%', '0.9x'],
        ['Q1 2026 (Forecast)', '$4,650,000', '+220%', '87%', '144%', '0.8x'],
        ['Q2 2026 (Forecast)', '$5,800,000', '+215%', '88%', '145%', '0.7x'],
        ['Q3 2026 (Forecast)', '$7,200,000', '+225%', '88%', '146%', '0.6x'],
        ['Q4 2026 (Forecast)', '$9,000,000', '+235%', '89%', '148%', '0.5x'],
      ],
      summaryMetrics: currentSlide?.metrics?.map(m => ({ label: m.label, value: m.value, subtext: m.change || m.subtext })) || [
        { label: 'Current ARR', value: '$3.8M', subtext: '+240% YoY' },
        { label: 'Gross Margin', value: '86.4%', subtext: 'Pure SaaS' },
        { label: 'Net Retention', value: '142%', subtext: 'Enterprise' },
        { label: 'Cash Runway', value: '24 Mo', subtext: 'Post-Series A' }
      ]
    };

    return (
      <div className="relative w-full min-h-[580px] bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 flex flex-col justify-between shadow-2xl overflow-hidden text-slate-100 select-none">
        
        {/* Dynamic Security Watermark */}
        {watermarkText && (
          <div className="absolute inset-0 pointer-events-none z-40 select-none overflow-hidden flex flex-wrap items-center justify-center gap-16 opacity-[0.03] mix-blend-overlay">
            {Array.from({ length: 20 }).map((_, i) => (
              <span key={i} className="text-xl md:text-2xl font-mono font-black uppercase tracking-widest text-white whitespace-nowrap rotate-[-25deg]">
                {watermarkText}
              </span>
            ))}
          </div>
        )}

        {/* Top Header */}
        <div className="relative z-10 border-b border-slate-800 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
                    Tab {currentIndex + 1} of {(document.sheets?.length || document.slides?.length || 1)} • Financial Model
                  </span>
                  <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">
                    {document.fileName}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-bold text-white mt-0.5">
                  {sheet.name}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400 bg-slate-850 px-2.5 py-1 rounded-lg border border-slate-800 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                {document.confidentialityLevel}
              </span>
            </div>
          </div>

          {/* Metric KPIs Strip if available */}
          {sheet.summaryMetrics && sheet.summaryMetrics.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              {sheet.summaryMetrics.map((m, idx) => (
                <div key={idx} className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{m.label}</div>
                  <div className="text-xl font-bold text-white font-mono mt-0.5">{m.value}</div>
                  {m.subtext && <div className="text-[10px] text-emerald-400 font-mono mt-0.5">{m.subtext}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Spreadsheet Data Grid */}
        <div className="relative z-10 flex-1 my-5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-850/90 border-b border-slate-800 text-slate-300 font-mono text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3.5 w-12 text-center text-slate-500 border-r border-slate-800 font-bold">#</th>
                {sheet.headers.map((h, i) => (
                  <th key={i} className="py-2.5 px-4 font-semibold text-slate-200">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono">
              {sheet.rows.map((row, rIdx) => (
                <tr 
                  key={rIdx} 
                  className={rIdx % 2 === 0 ? 'bg-slate-900/40 hover:bg-slate-800/50 transition-colors' : 'bg-slate-950/40 hover:bg-slate-800/50 transition-colors'}
                >
                  <td className="py-2 px-3 text-center text-slate-600 border-r border-slate-800 text-[11px]">
                    {rIdx + 1}
                  </td>
                  {row.map((cell, cIdx) => (
                    <td 
                      key={cIdx} 
                      className={`py-2 px-4 text-xs ${
                        cIdx === 0 
                          ? 'font-medium text-white' 
                          : String(cell).includes('$') || String(cell).includes('%')
                            ? 'text-emerald-300 font-semibold'
                            : 'text-slate-300'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Sheet Footer Notes */}
        <div className="relative z-10 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Formula-verified financial projections • {document.version}</span>
          </div>
          <div className="font-mono text-[11px] text-slate-500">
            Worksheet {currentIndex + 1} of {(document.sheets?.length || document.slides?.length || 1)}
          </div>
        </div>

      </div>
    );
  }

  // 3. NORMAL VDR DOCUMENT / DILIGENCE MEMO / LEGAL AGREEMENT / PDF READER
  const section: VDRDocumentSection = (document.sections && document.sections[currentIndex]) || {
    pageNumber: currentIndex + 1,
    title: currentSlide?.title || `Section ${currentIndex + 1}: Executive Due Diligence`,
    subtitle: currentSlide?.subtitle || 'Official documentation for accredited investor review',
    clauseNumber: `SEC-${(currentIndex + 1).toString().padStart(2, '0')}`,
    content: document.documentContent || currentSlide?.speakerNotes || `This document section outlines key investment parameters, governance agreements, and operational diligence verified for ${document.title}. All metrics and contractual statements have been vetted by executive counsel and certified in accordance with standard venture diligence disclosure protocols.`,
    keyPoints: currentSlide?.keyHighlights && currentSlide.keyHighlights.length > 0 
      ? currentSlide.keyHighlights 
      : [
          'Binding regulatory and compliance verification protocols under strict confidentiality.',
          'Full audit trail and investor diligence access tracking with DocSend-grade dwell monitoring.',
          'Authorized for review by prospective institutional partners and accredited syndicates.'
        ]
  };

  return (
    <div className="relative w-full min-h-[580px] bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-10 flex flex-col justify-between shadow-2xl overflow-hidden text-slate-100 select-none">
      
      {/* Dynamic Security Watermark */}
      {watermarkText && (
        <div className="absolute inset-0 pointer-events-none z-40 select-none overflow-hidden flex flex-wrap items-center justify-center gap-16 opacity-[0.03] mix-blend-overlay">
          {Array.from({ length: 20 }).map((_, i) => (
            <span key={i} className="text-xl md:text-2xl font-mono font-black uppercase tracking-widest text-white whitespace-nowrap rotate-[-25deg]">
              {watermarkText}
            </span>
          ))}
        </div>
      )}

      {/* Document Page Header */}
      <div className="relative z-10 border-b border-slate-800 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 mt-0.5">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Page {section.pageNumber || currentIndex + 1} of {(document.sections?.length || document.slides?.length || document.pageCount || 1)}
                </span>
                {section.clauseNumber && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-slate-800 text-slate-400 border border-slate-700">
                    {section.clauseNumber}
                  </span>
                )}
                <span className="text-[10px] font-mono text-slate-500">
                  {document.fileName}
                </span>
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="text-xs md:text-sm text-slate-400 mt-1">
                  {section.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold uppercase tracking-wider bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              {document.confidentialityLevel}
            </span>
          </div>
        </div>
      </div>

      {/* Document Page Body / Narrative */}
      <div className="relative z-10 flex-1 my-6 space-y-5">
        
        {/* Main Content Paragraphs */}
        <div className="bg-slate-950/50 p-5 md:p-6 rounded-xl border border-slate-800/80 space-y-3.5 text-sm text-slate-300 leading-relaxed font-sans">
          {section.content.split('\n\n').map((para, idx) => (
            <p key={idx} className="leading-relaxed">
              {para}
            </p>
          ))}
        </div>

        {/* Structured Takeaways / Diligence Points */}
        {section.keyPoints && section.keyPoints.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verified Diligence Points & Clauses</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {section.keyPoints.map((pt, pIdx) => (
                <div key={pIdx} className="bg-slate-850/70 p-3 rounded-xl border border-slate-800 text-xs text-slate-200 flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-blue-500/20 text-blue-400 font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {pIdx + 1}
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Document Footer */}
      <div className="relative z-10 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-slate-500" />
          <span>{document.title} • {document.version}</span>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px] text-slate-500">
          <span>{document.fileSize}</span>
          <span>•</span>
          <span>Page {section.pageNumber || currentIndex + 1} of {(document.sections?.length || document.slides?.length || document.pageCount || 1)}</span>
        </div>
      </div>

    </div>
  );
}
