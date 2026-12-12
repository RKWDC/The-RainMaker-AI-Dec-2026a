import React, { useState } from 'react';
import { 
  X, BarChart3, Clock, Users, Eye, TrendingUp, ShieldAlert, 
  CheckCircle2, AlertTriangle, Globe, Monitor, Share2, Flame, Lock
} from 'lucide-react';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell 
} from 'recharts';
import { 
  VDRDocument, VDRTrackableLink, VDRViewingSession 
} from '../../types/vdr';
import { computeSlideHeatmap } from '../../lib/vdrStorage';

interface Props {
  document: VDRDocument;
  link?: VDRTrackableLink | null;
  sessions: VDRViewingSession[];
  onClose: () => void;
  onRevokeLink?: (linkId: string) => void;
}

export default function VDRAnalyticsDrawer({
  document,
  link,
  sessions,
  onClose,
  onRevokeLink
}: Props) {
  const [activeTab, setActiveTab] = useState<'heatmap' | 'sessions' | 'funnel'>('heatmap');

  // Filter sessions for this link or whole document
  const filteredSessions = link 
    ? sessions.filter(s => s.linkId === link.id)
    : sessions.filter(s => s.documentId === document.id);

  const heatmapData = computeSlideHeatmap(document, filteredSessions);

  // Compute aggregate stats
  const totalViews = filteredSessions.length;
  const uniqueEmails = new Set(filteredSessions.map(s => s.viewerEmail.toLowerCase()));
  const uniqueViewersCount = uniqueEmails.size;
  
  const totalSeconds = filteredSessions.reduce((acc, s) => acc + (s.totalDurationSeconds || 0), 0);
  const totalMinutes = (totalSeconds / 60).toFixed(1);
  
  const avgCompletion = totalViews > 0 
    ? Math.round(filteredSessions.reduce((acc, s) => acc + (s.completionPercentage || 0), 0) / totalViews)
    : 0;

  // Identify most studied slide
  let mostStudiedSlide = heatmapData[0];
  heatmapData.forEach(item => {
    if (item.averageTimeSeconds > (mostStudiedSlide?.averageTimeSeconds || 0)) {
      mostStudiedSlide = item;
    }
  });

  const chartData = heatmapData.map(h => ({
    name: `S${h.slideNumber}`,
    fullTitle: `Slide ${h.slideNumber}: ${h.title}`,
    seconds: h.averageTimeSeconds,
    views: h.totalViews,
    dropoff: h.dropoffRate,
    rating: h.engagementRating
  }));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-3xl bg-slate-900 border-l border-slate-800 text-slate-100 flex flex-col h-full shadow-2xl overflow-hidden animate-in slide-in-from-right duration-300">
        
        {/* Drawer Header */}
        <header className="px-6 py-5 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/90 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30">
                Deck Telemetry & Heatmap
              </span>
              {link?.forwardingDetected && (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <Share2 className="w-3 h-3" /> Internal Forwarding Detected
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-white">
              {link ? link.name : document.title}
            </h2>
            <p className="text-xs text-slate-400">
              {link ? `Associated with ${document.title}` : `All active links across ${document.pageCount} slides`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {link && onRevokeLink && link.isActive && (
              <button
                onClick={() => onRevokeLink(link.id)}
                className="bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/80 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Revoke Link
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Top KPI Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6 border-b border-slate-800/80 bg-slate-950/40 shrink-0">
          <div className="bg-slate-850 p-3.5 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-medium flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-blue-400" /> Total Views
            </span>
            <div className="text-2xl font-black text-white font-mono mt-1">{totalViews}</div>
            <span className="text-[11px] text-slate-500">{uniqueViewersCount} unique readers</span>
          </div>

          <div className="bg-slate-850 p-3.5 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-400" /> Total Time
            </span>
            <div className="text-2xl font-black text-indigo-300 font-mono mt-1">{totalMinutes}m</div>
            <span className="text-[11px] text-slate-500">{totalSeconds} total seconds</span>
          </div>

          <div className="bg-slate-850 p-3.5 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-medium flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Avg Completion
            </span>
            <div className="text-2xl font-black text-emerald-400 font-mono mt-1">{avgCompletion}%</div>
            <span className="text-[11px] text-slate-500">deck read-through</span>
          </div>

          <div className="bg-slate-850 p-3.5 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-medium flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Hotspot Slide
            </span>
            <div className="text-2xl font-black text-amber-300 font-mono mt-1">
              S{mostStudiedSlide ? mostStudiedSlide.slideNumber : '1'}
            </div>
            <span className="text-[11px] text-slate-400 truncate block">
              {mostStudiedSlide?.averageTimeSeconds || 0}s avg dwell
            </span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 px-6 gap-6 bg-slate-900 shrink-0">
          <button
            onClick={() => setActiveTab('heatmap')}
            className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'heatmap' 
                ? 'border-blue-500 text-blue-400' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Slide Dwell Heatmap
          </button>
          <button
            onClick={() => setActiveTab('sessions')}
            className={`py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'sessions' 
                ? 'border-blue-500 text-blue-400' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Viewer Session Audit ({filteredSessions.length})
          </button>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* TAB 1: SLIDE HEATMAP */}
          {activeTab === 'heatmap' && (
            <div className="space-y-6">
              
              {/* Recharts Bar Chart */}
              <div className="bg-slate-850 p-5 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-white">Average Dwell Time per Slide (Seconds)</h3>
                    <p className="text-xs text-slate-400">Discover which slides hold investor attention the longest</p>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    High &gt; 45s • Skim &lt; 15s
                  </span>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} unit="s" />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-slate-900 border border-slate-700 p-3 rounded-xl shadow-xl text-xs text-white space-y-1">
                                <div className="font-bold text-blue-400">{data.fullTitle}</div>
                                <div>Average Time: <span className="font-mono font-bold text-emerald-400">{data.seconds} seconds</span></div>
                                <div>Total Readers: <span className="font-mono text-slate-300">{data.views} viewers</span></div>
                                <div>Drop-off Rate: <span className="font-mono text-rose-400">{data.dropoff}%</span></div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="seconds" radius={[6, 6, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={entry.seconds >= 45 ? '#3b82f6' : entry.seconds >= 20 ? '#6366f1' : '#64748b'} 
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Detailed Slide Breakdown Table */}
              <div className="bg-slate-850 rounded-2xl border border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 font-bold text-xs uppercase tracking-wider text-slate-400">
                  Slide-by-Slide Telemetry Breakdown
                </div>
                <div className="divide-y divide-slate-800">
                  {heatmapData.map(h => (
                    <div key={h.slideNumber} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-800/50 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-mono font-bold text-xs text-blue-400 shrink-0">
                          {h.slideNumber}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{h.title}</div>
                          <span className="text-xs text-slate-500 uppercase">{h.slideType}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="text-sm font-mono font-bold text-white">{h.averageTimeSeconds}s</div>
                          <span className="text-[10px] text-slate-400">avg dwell</span>
                        </div>

                        <span className={`px-2.5 py-1 rounded text-xs font-bold font-mono ${
                          h.engagementRating === 'High'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : h.engagementRating === 'Moderate'
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                              : 'bg-slate-700/50 text-slate-400 border border-slate-600'
                        }`}>
                          {h.engagementRating}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: VIEWER SESSION AUDIT LOG */}
          {activeTab === 'sessions' && (
            <div className="space-y-4">
              {filteredSessions.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Eye className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm">No recorded investor sessions yet for this link.</p>
                </div>
              ) : (
                filteredSessions.map(session => (
                  <div key={session.id} className="bg-slate-850 p-4 rounded-xl border border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">
                            {session.viewerName || session.viewerEmail}
                          </span>
                          {session.viewerFirm && (
                            <span className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 font-medium">
                              {session.viewerFirm}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                          <span>{session.viewerEmail}</span>
                          <span>•</span>
                          <span>{new Date(session.startedAt).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-bold font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded">
                          {session.completionPercentage}% Read
                        </span>
                      </div>
                    </div>

                    {/* Meta tags */}
                    <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-400">
                      {session.location && (
                        <span className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded">
                          <Globe className="w-3 h-3 text-slate-500" /> {session.location}
                        </span>
                      )}
                      {session.device && (
                        <span className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded">
                          <Monitor className="w-3 h-3 text-slate-500" /> {session.device}
                        </span>
                      )}
                      <span className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded">
                        <Clock className="w-3 h-3 text-slate-500" /> {Math.round(session.totalDurationSeconds / 60)}m {session.totalDurationSeconds % 60}s spent
                      </span>
                    </div>

                    {/* Per-Slide Mini Dwell Strip */}
                    <div className="pt-2 border-t border-slate-800/80">
                      <span className="text-[11px] text-slate-500 uppercase font-mono block mb-1.5">
                        Slide Dwell Distribution
                      </span>
                      <div className="flex items-center gap-1">
                        {document.slides.map(slide => {
                          const dwell = session.slideDwellTimes?.[slide.slideNumber] || 0;
                          return (
                            <div 
                              key={slide.slideNumber} 
                              className={`flex-1 text-center py-1 rounded text-[10px] font-mono font-bold ${
                                dwell > 45 
                                  ? 'bg-blue-600 text-white' 
                                  : dwell > 15 
                                    ? 'bg-indigo-700 text-slate-200' 
                                    : dwell > 0 
                                      ? 'bg-slate-700 text-slate-300' 
                                      : 'bg-slate-800/40 text-slate-600'
                              }`}
                              title={`Slide ${slide.slideNumber}: ${dwell}s`}
                            >
                              S{slide.slideNumber}
                              <div className="text-[9px] opacity-80">{dwell}s</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                ))
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
