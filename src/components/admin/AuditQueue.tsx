import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Investor } from '../../types/index';
import { X, Sparkles, AlertTriangle, Check, ChevronLeft, ChevronRight, Save, LayoutDashboard, Flag } from 'lucide-react';
import { writeBatch, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface Props {
  investors: Investor[];
  onClose: () => void;
  onComplete: () => void;
}

export default function AuditQueue({ investors, onClose, onComplete }: Props) {
  // Take up to 50 pending investors
  const [batch, setBatch] = useState<Investor[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [edits, setEdits] = useState<Record<string, Partial<Investor>>>({});
  const [isCommitting, setIsCommitting] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Partial<Investor> | null>(null);
  const [isEnriching, setIsEnriching] = useState(false);

  useEffect(() => {
    // Only pick those not recently audited, prioritizing pending
    const pending = investors
      .filter(i => i.auditStatus !== 'Reviewed')
      .slice(0, 50);
    
    // If no pending, just take first 50
    const finalBatch = pending.length > 0 ? pending : investors.slice(0, 50);
    setBatch(finalBatch);
  }, [investors]);

  const activeInvestor = batch[currentIndex];
  
  // Prepare effective current investor including edits
  const currentData = useMemo(() => {
    if (!activeInvestor) return null;
    return { ...activeInvestor, ...(edits[activeInvestor.id] || {}) };
  }, [activeInvestor, edits]);

  const updateCurrent = (updates: Partial<Investor>) => {
    if (!activeInvestor) return;
    setEdits(prev => ({
      ...prev,
      [activeInvestor.id]: {
        ...(prev[activeInvestor.id] || {}),
        ...updates
      }
    }));
  };

  const handleNext = useCallback(() => {
    if (currentIndex < batch.length - 1) {
      setCurrentIndex(c => c + 1);
      setAiSuggestions(null);
    }
  }, [currentIndex, batch.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(c => c - 1);
      setAiSuggestions(null);
    }
  }, [currentIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev]);

  const handleCommitBatch = async () => {
    setIsCommitting(true);
    try {
      const fbBatch = writeBatch(db);
      Object.entries(edits).forEach(([id, updates]) => {
        fbBatch.set(doc(db, 'investors', id), { ...(updates as any), lastAuditedAt: new Date().toISOString() }, { merge: true });
      });
      await fbBatch.commit();
      onComplete();
    } catch (e) {
      console.error("Failed to commit batch", e);
      alert("Failed to commit batch updates.");
    } finally {
      setIsCommitting(false);
    }
  };

  const markStatus = (status: 'Reviewed' | 'Flagged') => {
    updateCurrent({ auditStatus: status });
    if (status === 'Reviewed') handleNext();
  };

  const handleAutoEnrich = async () => {
    if (!currentData) return;
    setIsEnriching(true);
    try {
      const res = await fetch('/api/gemini/bulk-enrich-investors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          investors: [{
            id: currentData.id,
            name: currentData.canonicalName,
            website: currentData.website || '',
            headquarters: currentData.headquarters || ''
          }]
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const results = data.results || (data.result ? JSON.parse(data.result) : []);
      if (results.length > 0) {
        const aiData = results[0];
        const suggestions: Partial<Investor> = {};
        if (aiData.website && aiData.website !== currentData.website) {
          let cleanUrl = aiData.website.trim();
          if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) cleanUrl = `https://${cleanUrl}`;
          suggestions.website = cleanUrl;
        }
        if (aiData.headquarters && aiData.headquarters !== currentData.headquarters) suggestions.headquarters = aiData.headquarters;
        if (aiData.minCheck && Number(aiData.minCheck) !== currentData.initialCheckMin) suggestions.initialCheckMin = Number(aiData.minCheck);
        if (aiData.maxCheck && Number(aiData.maxCheck) !== currentData.initialCheckMax) suggestions.initialCheckMax = Number(aiData.maxCheck);
        if (aiData.latestAnnouncement && aiData.latestAnnouncement !== currentData.latestAnnouncement) suggestions.latestAnnouncement = aiData.latestAnnouncement;
        if (Array.isArray(aiData.stages) && aiData.stages.length > 0 && (!currentData.stages || currentData.stages.length === 0)) suggestions.stages = aiData.stages;
        if (Array.isArray(aiData.sectors) && aiData.sectors.length > 0 && (!currentData.sectors || currentData.sectors.length === 0)) suggestions.sectors = aiData.sectors;
        if (Array.isArray(aiData.investorTypes) && aiData.investorTypes.length > 0) suggestions.investorTypes = aiData.investorTypes;
        
        setAiSuggestions(suggestions);
      } else {
        alert("No suggestions found.");
      }
    } catch(e) {
      console.error(e);
      alert("Enrichment failed");
    } finally {
      setIsEnriching(false);
    }
  };

  const acceptSuggestions = () => {
    if (aiSuggestions) {
      updateCurrent(aiSuggestions);
      setAiSuggestions(null);
    }
  };

  if (batch.length === 0) return null;

  const completedCount = batch.filter(i => {
    const st = edits[i.id]?.auditStatus || i.auditStatus;
    return st === 'Reviewed' || st === 'Flagged';
  }).length;
  const progressPct = Math.round((completedCount / batch.length) * 100) || 0;

  return (
    <div className="fixed inset-0 bg-slate-950 z-[100] flex flex-col text-slate-200 animate-in fade-in">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2 bg-slate-800 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
          <div>
            <h2 className="font-bold text-lg text-white flex items-center gap-2">
              <LayoutDashboard className="w-5 h-5 text-indigo-400" />
              Data Audit & Enrichment Queue
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <div className="w-48 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `%` }}></div>
              </div>
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">{completedCount} of {batch.length} Processed</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400 font-mono hidden md:inline">Unsaved Edits: {Object.keys(edits).length}</span>
          <button 
            onClick={handleCommitBatch}
            disabled={isCommitting || Object.keys(edits).length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isCommitting ? 'Committing...' : 'Commit Batch Updates'}
          </button>
        </div>
      </header>

      {/* Main Split Screen */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Queue */}
        <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col">
          <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
            <h3 className="font-semibold text-sm text-slate-300 uppercase tracking-wider">Current Batch</h3>
            <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-mono">{batch.length} Items</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {batch.map((inv, idx) => {
              const st = edits[inv.id]?.auditStatus || inv.auditStatus || 'Pending';
              const isActive = idx === currentIndex;
              return (
                <button
                  key={inv.id}
                  onClick={() => { setCurrentIndex(idx); setAiSuggestions(null); }}
                  className={`w-full text-left p-3 rounded-lg flex items-center justify-between transition-colors ${isActive ? 'bg-indigo-900/50 border border-indigo-500/50' : 'hover:bg-slate-800 border border-transparent'}`}
                >
                  <div className="truncate pr-2">
                    <div className={`font-medium text-sm truncate ${isActive ? 'text-white' : 'text-slate-300'}`}>{inv.canonicalName}</div>
                    <div className="text-xs text-slate-500 font-mono truncate">{inv.headquarters || 'No HQ'}</div>
                  </div>
                  {st === 'Reviewed' && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                  {st === 'Flagged' && <Flag className="w-4 h-4 text-amber-500 shrink-0" />}
                  {st === 'Pending' && <div className="w-2 h-2 rounded-full bg-slate-600 shrink-0"></div>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Focus View */}
        <div className="flex-1 bg-slate-950 overflow-y-auto p-6 md:p-8">
          {currentData && (
            <div className="max-w-4xl mx-auto space-y-6">
              
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 p-4 rounded-xl border border-slate-800">
                <div className="flex gap-2">
                  <button onClick={handlePrev} disabled={currentIndex === 0} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50" title="Previous (Left Arrow)">
                    <ChevronLeft className="w-5 h-5 text-slate-300" />
                  </button>
                  <button onClick={handleNext} disabled={currentIndex === batch.length - 1} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50" title="Next (Right Arrow)">
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </button>
                </div>
                
                <div className="flex gap-2">
                  <button onClick={() => markStatus('Flagged')} className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-900/40 hover:bg-amber-900/60 text-amber-300 rounded-lg text-sm font-semibold border border-amber-700/50 transition-colors">
                    <Flag className="w-4 h-4" /> Flag for Review
                  </button>
                  <button onClick={() => markStatus('Reviewed')} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-900/40 hover:bg-emerald-900/60 text-emerald-300 rounded-lg text-sm font-semibold border border-emerald-700/50 transition-colors">
                    <Check className="w-4 h-4" /> Mark Reviewed
                  </button>
                  <button onClick={handleAutoEnrich} disabled={isEnriching} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-bold shadow-lg transition-colors ml-4 disabled:opacity-50">
                    <Sparkles className={`w-4 h-4 ${isEnriching ? 'animate-pulse' : ''}`} /> {isEnriching ? 'Enriching...' : 'AI Auto-Enrich'}
                  </button>
                </div>
              </div>

              {/* Suggestions Diff */}
              {aiSuggestions && Object.keys(aiSuggestions).length > 0 && (
                <div className="bg-indigo-950/50 border border-indigo-500/30 rounded-xl p-5 animate-in slide-in-from-top-4">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-indigo-300 font-bold flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Suggested Corrections</h4>
                    <div className="flex gap-2">
                      <button onClick={() => setAiSuggestions(null)} className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">Dismiss</button>
                      <button onClick={acceptSuggestions} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-md transition-colors">Accept All</button>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    {Object.entries(aiSuggestions).map(([k, v]) => (
                      <div key={k} className="bg-slate-900/50 p-3 rounded-lg border border-indigo-500/20">
                        <div className="text-xs text-slate-400 font-mono mb-1 uppercase tracking-wider">{k}</div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="text-slate-500 line-through truncate">{String((currentData as any)[k] || 'Empty')}</div>
                          <div className="text-indigo-300 font-semibold truncate">{String(v)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Form Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h3 className="text-xl font-bold text-white mb-6 border-b border-slate-800 pb-4">
                  {currentData.canonicalName}
                </h3>
                
                <div className="grid md:grid-cols-2 gap-x-8 gap-y-6">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Firm Name</label>
                    <input 
                      type="text"
                      value={currentData.canonicalName}
                      onChange={e => updateCurrent({ canonicalName: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Website</label>
                    <input 
                      type="text"
                      value={currentData.website || ''}
                      onChange={e => updateCurrent({ website: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Headquarters</label>
                    <input 
                      type="text"
                      value={currentData.headquarters || ''}
                      onChange={e => updateCurrent({ headquarters: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Investor Types (comma separated)</label>
                    <input 
                      type="text"
                      value={currentData.investorTypes?.join(', ') || ''}
                      onChange={e => updateCurrent({ investorTypes: e.target.value.split(',').map(s=>s.trim()).filter(Boolean) })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Stages (comma separated)</label>
                    <input 
                      type="text"
                      value={currentData.stages?.join(', ') || ''}
                      onChange={e => updateCurrent({ stages: e.target.value.split(',').map(s=>s.trim()).filter(Boolean) })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Sectors (comma separated)</label>
                    <input 
                      type="text"
                      value={currentData.sectors?.join(', ') || ''}
                      onChange={e => updateCurrent({ sectors: e.target.value.split(',').map(s=>s.trim()).filter(Boolean) })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Min Check ($)</label>
                      <input 
                        type="number"
                        value={currentData.initialCheckMin || ''}
                        onChange={e => updateCurrent({ initialCheckMin: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Max Check ($)</label>
                      <input 
                        type="number"
                        value={currentData.initialCheckMax || ''}
                        onChange={e => updateCurrent({ initialCheckMax: Number(e.target.value) })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">Latest Announcement / Notes</label>
                    <textarea 
                      value={currentData.latestAnnouncement || ''}
                      onChange={e => updateCurrent({ latestAnnouncement: e.target.value })}
                      rows={3}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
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
