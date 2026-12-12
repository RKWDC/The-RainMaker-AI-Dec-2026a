import React from 'react';
import { 
  Shield, CheckCircle2, TrendingUp, AlertTriangle, Users, Award, 
  BarChart3, Cpu, Database, Lock, Sparkles, Globe, DollarSign, ArrowRight,
  Zap, PieChart, Activity, Target, Layers, Check, ExternalLink
} from 'lucide-react';
import { VDRSlide } from '../../types/vdr';

interface Props {
  slide: VDRSlide;
  watermarkText?: string;
}

export default function VDRSlideVisualRenderer({ slide, watermarkText }: Props) {
  const chart = slide.chartData;
  const isUpscaled = slide.isUpscaled || Boolean(chart);

  return (
    <div className="relative w-full aspect-[16/9] bg-slate-950 text-white rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col justify-between p-6 md:p-10 select-none">
      
      {/* Background Subtle Tech Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b15_1px,transparent_1px),linear-gradient(to_bottom,#1e293b15_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

      {/* Dynamic Watermark Overlay */}
      {watermarkText && (
        <div className="absolute inset-0 pointer-events-none z-50 select-none overflow-hidden flex flex-wrap items-center justify-center gap-12 opacity-[0.03] mix-blend-overlay">
          {Array.from({ length: 24 }).map((_, i) => (
            <span key={i} className="text-xl md:text-2xl font-mono font-black uppercase tracking-widest text-white whitespace-nowrap rotate-[-30deg]">
              {watermarkText} • {new Date().toISOString()}
            </span>
          ))}
        </div>
      )}

      {/* Top Slide Header */}
      <div className="relative z-10 flex items-start justify-between gap-4 border-b border-slate-800/80 pb-3 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30">
              Slide {slide.slideNumber} • {slide.slideType.replace(/_/g, ' ')}
            </span>
            {isUpscaled && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-xs">
                <Sparkles className="w-2.5 h-2.5 text-amber-400 animate-pulse" />
                <span>Upscaled Visuals & Charts</span>
              </span>
            )}
          </div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white line-clamp-1">
            {slide.title}
          </h2>
          {slide.subtitle && (
            <p className="text-xs md:text-sm text-slate-400 mt-0.5 line-clamp-1">
              {slide.subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-xs shadow-md shadow-blue-500/20">
            {slide.title.substring(0, 3).toUpperCase()}
          </div>
        </div>
      </div>

      {/* Middle Slide Body */}
      <div className="relative z-10 flex-1 my-3 flex flex-col justify-center overflow-hidden">
        
        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 1: BAR CHART (FINANCIALS / TRACTION) */}
        {/* ==================================================================== */}
        {chart?.type === 'bar_chart' && chart.labels && chart.values && (
          <div className="space-y-4">
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  {chart.title || 'Forward Financial Growth Trajectory ($M ARR)'}
                </span>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-bold">
                  +135% CAGR Trend
                </span>
              </div>

              {/* Bar Columns Visual */}
              <div className="flex items-end justify-between gap-3 h-36 pt-4 pb-1 px-4 border-b border-slate-800">
                {chart.labels.map((lbl, idx) => {
                  const val = chart.values?.[idx] || 1;
                  const maxVal = Math.max(...(chart.values || [10]));
                  const heightPercent = Math.max(18, Math.round((val / maxVal) * 100));
                  const isLatest = idx === (chart.labels?.length || 1) - 1;

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                      <span className="text-xs font-mono font-bold text-white group-hover:text-emerald-300 transition-colors">
                        ${val}M
                      </span>
                      <div 
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[64px] rounded-t-lg transition-all duration-500 shadow-md ${
                          isLatest
                            ? 'bg-emerald-500 shadow-emerald-500/30'
                            : idx === 0
                              ? 'bg-slate-700'
                              : 'bg-blue-600 shadow-blue-500/20'
                        }`}
                      />
                      <span className="text-[10px] text-slate-400 font-mono text-center truncate max-w-[80px]">
                        {lbl}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Metrics Callout Strip */}
            {chart.chartMetrics && chart.chartMetrics.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {chart.chartMetrics.map((m, idx) => (
                  <div key={idx} className="bg-slate-850/80 border border-slate-800 p-2.5 rounded-xl">
                    <span className="text-[10px] uppercase font-semibold text-slate-400 block">{m.label}</span>
                    <div className="text-lg font-black text-white font-mono mt-0.5">{m.value}</div>
                    {m.change && <span className="text-[10px] text-emerald-400 font-bold">{m.change}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 2: 2x2 COMPETITIVE POSITIONING MATRIX (COMPETITION) */}
        {/* ==================================================================== */}
        {chart?.type === 'competitive_matrix' && chart.quadrantMatrix && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center h-full">
            
            {/* The 2x2 Matrix Canvas */}
            <div className="md:col-span-7 bg-slate-950/70 border border-slate-800 rounded-xl p-4 relative h-64 flex flex-col justify-between">
              
              {/* Axis Labels */}
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider text-center border-b border-slate-800/80 pb-1">
                {chart.quadrantMatrix.yAxisLabel}
              </div>

              {/* Grid Body */}
              <div className="relative flex-1 my-1 border border-slate-800/80 rounded-lg overflow-hidden">
                {/* Quadrant dividing lines */}
                <div className="absolute inset-x-0 top-1/2 border-t border-slate-800 border-dashed" />
                <div className="absolute inset-y-0 left-1/2 border-l border-slate-800 border-dashed" />
                
                {/* Quadrant Background Glows */}
                <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-blue-500/10 rounded-tr-lg pointer-events-none" />
                <div className="absolute top-2 right-2 text-[9px] font-mono uppercase font-bold text-blue-400 bg-blue-500/20 px-1.5 py-0.5 rounded border border-blue-500/30">
                  Category Leader
                </div>
                <div className="absolute bottom-2 left-2 text-[9px] font-mono uppercase text-slate-600">
                  Legacy / Sluggish
                </div>

                {/* Plotted Competitors */}
                {chart.quadrantMatrix.competitors.map((comp, idx) => (
                  <div
                    key={idx}
                    style={{ left: `${comp.x}%`, top: `${100 - comp.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 group cursor-default"
                  >
                    <div className="w-3 h-3 rounded-full bg-rose-500/40 border border-rose-400/80 shadow-xs" />
                    <span className="text-[10px] text-slate-300 font-medium whitespace-nowrap bg-slate-900/80 px-1.5 py-0.5 rounded border border-slate-800">
                      {comp.name.split('(')[0].trim()}
                    </span>
                  </div>
                ))}

                {/* The Startup: Top Right Hero Marker */}
                <div
                  style={{
                    left: `${chart.quadrantMatrix.startupX}%`,
                    top: `${100 - chart.quadrantMatrix.startupY}%`
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 z-20"
                >
                  <div className="relative flex items-center justify-center">
                    <div className="w-5 h-5 rounded-full bg-blue-500 animate-ping opacity-75" />
                    <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-white absolute shadow-lg shadow-blue-500/50" />
                  </div>
                  <span className="text-xs font-bold text-white font-mono bg-blue-600 px-2 py-0.5 rounded-md shadow-md border border-blue-400">
                    ★ {chart.quadrantMatrix.startupName}
                  </span>
                </div>
              </div>

              {/* X Axis Label */}
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider text-center border-t border-slate-800/80 pt-1">
                {chart.quadrantMatrix.xAxisLabel}
              </div>
            </div>

            {/* Competitive Differentiation Matrix */}
            <div className="md:col-span-5 space-y-2.5">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1">
                Core Competitive Moats
              </span>
              {slide.keyHighlights.slice(0, 3).map((hl, idx) => (
                <div key={idx} className="bg-slate-850/90 border border-slate-800 p-2.5 rounded-xl flex items-start gap-2.5 text-xs">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-slate-200 leading-snug">{hl}</span>
                </div>
              ))}
            </div>

          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 3: ARCHITECTURE PIPELINE FLOW (SOLUTION & PRODUCT) */}
        {/* ==================================================================== */}
        {chart?.type === 'architecture_flow' && chart.pipelineSteps && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 relative">
              {chart.pipelineSteps.map((step, idx) => (
                <div 
                  key={idx} 
                  className="bg-slate-850 border border-slate-700/80 p-4 rounded-xl flex flex-col justify-between relative shadow-sm group hover:border-blue-500/50 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-600/30 border border-blue-500/40 text-blue-400 font-mono font-bold text-xs flex items-center justify-center">
                        0{step.stepNumber}
                      </span>
                      {step.latency && (
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {step.latency}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
                      {step.title}
                    </h4>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-blue-400" /> Patented Kernel
                    </span>
                    {idx < (chart.pipelineSteps?.length || 1) - 1 && (
                      <ArrowRight className="w-3.5 h-3.5 text-blue-400 hidden md:block" />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Architecture Metrics Strip */}
            {slide.metrics && slide.metrics.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {slide.metrics.map((m, idx) => (
                  <div key={idx} className="bg-slate-850/80 border border-slate-800 px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs">
                    <span className="text-slate-400">{m.label}:</span>
                    <span className="font-bold text-white font-mono">{m.value}</span>
                    {m.subtext && <span className="text-slate-500 text-[10px]">({m.subtext})</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 4: TAM / SAM / SOM CONCENTRIC GRAPHIC (MARKET SIZE) */}
        {/* ==================================================================== */}
        {chart?.type === 'tam_visual' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            
            {/* Concentric Rings Visual */}
            <div className="md:col-span-6 bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center relative h-56">
              {/* Outer TAM Ring */}
              <div className="w-48 h-48 rounded-full border-2 border-indigo-500/30 bg-indigo-950/20 flex flex-col items-center justify-start pt-2 relative">
                <span className="text-[10px] font-mono text-indigo-300 font-bold uppercase">TAM: $28.5B</span>
                
                {/* Middle SAM Ring */}
                <div className="w-36 h-36 rounded-full border-2 border-blue-500/40 bg-blue-950/30 flex flex-col items-center justify-start pt-2 mt-1 relative">
                  <span className="text-[10px] font-mono text-blue-300 font-bold uppercase">SAM: $6.2B</span>
                  
                  {/* Inner SOM Ring */}
                  <div className="w-24 h-24 rounded-full border-2 border-emerald-500/60 bg-emerald-950/50 flex flex-col items-center justify-center mt-1 shadow-lg shadow-emerald-500/20">
                    <span className="text-[10px] font-mono text-emerald-300 font-bold uppercase">SOM</span>
                    <span className="text-sm font-black text-white font-mono">$850M</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Market Sizing Metrics & Narrative */}
            <div className="md:col-span-6 space-y-3">
              {slide.keyHighlights.map((hl, idx) => (
                <div key={idx} className="bg-slate-850/80 border border-slate-800 p-3 rounded-xl flex items-start gap-3 text-xs">
                  <Globe className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <span className="text-slate-200 leading-relaxed font-medium">{hl}</span>
                </div>
              ))}

              {chart.chartMetrics && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {chart.chartMetrics.slice(0, 2).map((m, idx) => (
                    <div key={idx} className="bg-blue-950/40 border border-blue-800/60 px-3 py-1.5 rounded-lg text-xs">
                      <span className="text-blue-300">{m.label}: </span>
                      <span className="font-bold text-white font-mono">{m.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 5: UNIT ECONOMICS GAUGES (BUSINESS MODEL) */}
        {/* ==================================================================== */}
        {chart?.type === 'unit_economics_gauges' && chart.gauges && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {chart.gauges.map((g, idx) => (
                <div key={idx} className="bg-slate-850/90 border border-slate-700/80 p-3.5 rounded-xl flex flex-col justify-between shadow-sm">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                      {g.label}
                    </span>
                    <div className="text-2xl font-black text-white font-mono mt-1">
                      {g.value}
                    </div>
                  </div>

                  {/* Visual Progress Meter */}
                  <div className="my-2">
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${g.percentage}%` }}
                        className="h-full bg-emerald-500 rounded-full"
                      />
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-emerald-400 truncate block">
                    ✓ {g.benchmark}
                  </span>
                </div>
              ))}
            </div>

            {/* Model Highlights */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {slide.keyHighlights.slice(0, 2).map((hl, idx) => (
                <div key={idx} className="bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg text-xs text-slate-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{hl}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 6: PROBLEM SEVERITY CARDS (PROBLEM) */}
        {/* ==================================================================== */}
        {chart?.type === 'problem_severity_cards' && chart.problemCards && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {chart.problemCards.map((card, idx) => (
                <div 
                  key={idx} 
                  className="bg-rose-950/20 border border-rose-900/40 p-4 rounded-xl flex flex-col justify-between space-y-2 relative overflow-hidden"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        {card.severity}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-rose-400">
                        {card.costImpact}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white">
                      {card.title}
                    </h4>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {card.description}
                    </p>
                  </div>

                  {/* Visual Severity Meter */}
                  <div className="pt-2 border-t border-rose-900/30">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                      <span>Severity Index</span>
                      <span className="text-rose-400 font-bold">{card.severityPercent}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${card.severityPercent}%` }}
                        className="h-full bg-rose-500 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 7: CATALYST TIMELINE (WHY NOW) */}
        {/* ==================================================================== */}
        {chart?.type === 'catalyst_timeline' && chart.milestones && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
              {chart.milestones.map((m, idx) => (
                <div 
                  key={idx} 
                  className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 relative ${
                    m.status === 'current'
                      ? 'bg-blue-950/30 border-blue-500/60 ring-1 ring-blue-500/40 shadow-lg shadow-blue-500/10'
                      : 'bg-slate-850/60 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono uppercase font-bold text-blue-400">
                        {m.phase}
                      </span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        m.status === 'current'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                        {m.date}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white">{m.title}</h4>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{m.desc}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                    <Activity className="w-3 h-3 text-blue-400" />
                    <span>{m.status === 'current' ? 'Active Market Window' : 'Category Wave'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 8: CAPITAL ALLOCATION (THE ASK) */}
        {/* ==================================================================== */}
        {chart?.type === 'allocation_pie' && chart.allocationSegments && (
          <div className="space-y-4">
            {/* Visual Allocation Segment Bar */}
            <div className="bg-slate-950/70 border border-slate-800 p-4 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-blue-400" />
                  Use of Proceeds Breakdown
                </span>
                <span className="font-mono text-emerald-400 font-bold">
                  28+ Month Operational Runway
                </span>
              </div>

              {/* Segmented Color Bar */}
              <div className="h-4 w-full rounded-full overflow-hidden flex gap-1 bg-slate-850">
                <div style={{ width: '50%' }} className="bg-blue-500 h-full" title="50% R&D & Product" />
                <div style={{ width: '35%' }} className="bg-emerald-500 h-full" title="35% GTM & Sales" />
                <div style={{ width: '15%' }} className="bg-amber-500 h-full" title="15% Security & Ops" />
              </div>

              {/* Segment Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                {chart.allocationSegments.map((seg, idx) => (
                  <div key={idx} className="bg-slate-850 p-3 rounded-lg border border-slate-800 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-white">{seg.label}</span>
                      <span className="font-mono font-bold text-emerald-400">{seg.amount} ({seg.percentage}%)</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{seg.purpose}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* UPSCALED VISUAL 9: TEAM CARDS (TEAM) */}
        {/* ==================================================================== */}
        {chart?.type === 'team_grid' && chart.teamProfiles && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {chart.teamProfiles.map((member, idx) => (
              <div key={idx} className="bg-slate-850/80 border border-slate-700/80 p-4 rounded-xl flex flex-col justify-between shadow-sm">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-white text-sm mb-3">
                    {member.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                  </div>
                  <h4 className="text-base font-bold text-white">{member.name}</h4>
                  <span className="text-xs text-blue-400 font-medium block mt-0.5">{member.role}</span>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{member.expertise}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Past Execution</span>
                  <div className="flex flex-wrap gap-1">
                    {member.pastCompanies.map((c, cIdx) => (
                      <span key={cIdx} className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ==================================================================== */}
        {/* FALLBACK: STANDARD SLIDE RENDERER IF NO UPSCALED CHART DATA */}
        {/* ==================================================================== */}
        {!chart && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {slide.keyHighlights.map((hl, idx) => (
                <div key={idx} className="bg-slate-800/60 border border-slate-700/60 p-4 rounded-xl flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 text-xs font-bold font-mono">
                    {idx + 1}
                  </div>
                  <p className="text-sm text-slate-200 font-medium leading-relaxed">{hl}</p>
                </div>
              ))}
            </div>

            {slide.metrics && slide.metrics.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                {slide.metrics.map((m, idx) => (
                  <div key={idx} className="bg-slate-850 p-3 rounded-lg border border-slate-700 text-center">
                    <span className="text-xs text-slate-400">{m.label}</span>
                    <div className="text-xl font-bold text-white font-mono mt-0.5">{m.value}</div>
                    {m.subtext && <span className="text-[10px] text-slate-500 block">{m.subtext}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Slide Footer */}
      <div className="relative z-10 flex items-center justify-between pt-3 border-t border-slate-800 text-xs text-slate-500 font-mono shrink-0">
        <div className="flex items-center gap-2">
          <Shield className="w-3.5 h-3.5 text-blue-400" />
          <span>Strictly Confidential • Investment Diligence</span>
        </div>
        <div>
          <span>Slide {slide.slideNumber} of 12</span>
        </div>
      </div>

    </div>
  );
}
