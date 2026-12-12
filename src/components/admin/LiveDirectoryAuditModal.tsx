import React, { useMemo, useRef, useState } from 'react';
import { doc, writeBatch } from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Wrench,
  Square,
  CheckSquare,
  StopCircle,
} from 'lucide-react';
import { Investor } from '../../types';
import { db, OperationType, buildFirestoreErrorInfo } from '../../lib/firebase';
import { logAuditEvent } from '../../lib/auditLogger';
import { useAuth } from '../../lib/auth';

type AuditStatus = 'live' | 'live_waf' | 'parked' | 'dead' | 'missing_url' | 'fabricated';

interface AuditRowResult {
  id: string;
  canonicalName: string;
  website: string;
  status: AuditStatus;
  httpCode: number;
  finalUrl: string;
  pageTitle: string;
  reason: string;
  suggestedWebsite?: string;
  // Optional AI verification results
  aiVerdict?: 'REAL_ACTIVE' | 'ACQUIRED_OR_REBRANDED' | 'DEFUNCT_OR_FAKE';
  aiVerifiedWebsite?: string;
  aiExplanation?: string;
  aiLatestAnnouncement?: string;
}

interface Props {
  isOpen: boolean;
  investors: Investor[];
  onClose: () => void;
  onSyncComplete: (deletedIds: string[], updatedMap: Map<string, Partial<Investor>>) => Promise<void>;
}

type FilterTab = 'flagged' | 'dead' | 'parked' | 'missing_url' | 'fabricated' | 'fixable' | 'live';

export default function LiveDirectoryAuditModal({ isOpen, investors, onClose, onSyncComplete }: Props) {
  const { user } = useAuth();
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditedCount, setAuditedCount] = useState(0);
  const [results, setResults] = useState<AuditRowResult[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('flagged');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');

  const [isAiVerifying, setIsAiVerifying] = useState(false);
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const cancelRef = useRef(false);

  const investorMap = useMemo(() => {
    const map = new Map<string, Investor>();
    investors.forEach((inv) => map.set(inv.id, inv));
    return map;
  }, [investors]);

  const counts = useMemo(() => {
    let live = 0;
    let dead = 0;
    let parked = 0;
    let missing_url = 0;
    let fabricated = 0;
    let fixable = 0;
    for (const r of results) {
      if (r.status === 'live' || r.status === 'live_waf') live++;
      else if (r.status === 'dead') dead++;
      else if (r.status === 'parked') parked++;
      else if (r.status === 'missing_url') missing_url++;
      else if (r.status === 'fabricated') fabricated++;
      if (r.suggestedWebsite || r.aiVerifiedWebsite) fixable++;
    }
    const flagged = dead + parked + missing_url + fabricated;
    return { live, dead, parked, missing_url, fabricated, flagged, fixable };
  }, [results]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((r) => {
      if (activeTab === 'flagged' && (r.status === 'live' || r.status === 'live_waf')) return false;
      if (activeTab === 'dead' && r.status !== 'dead') return false;
      if (activeTab === 'parked' && r.status !== 'parked') return false;
      if (activeTab === 'missing_url' && r.status !== 'missing_url') return false;
      if (activeTab === 'fabricated' && r.status !== 'fabricated') return false;
      if (activeTab === 'fixable' && !r.suggestedWebsite && !r.aiVerifiedWebsite) return false;
      if (activeTab === 'live' && r.status !== 'live' && r.status !== 'live_waf') return false;
      if (q) {
        return (
          r.canonicalName.toLowerCase().includes(q) ||
          (r.website || '').toLowerCase().includes(q) ||
          (r.reason || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [results, activeTab, searchQuery]);

  if (!isOpen) return null;

  const handleStartAudit = async () => {
    if (isAuditing || investors.length === 0) return;
    cancelRef.current = false;
    setIsAuditing(true);
    setFeedback(null);
    setResults([]);
    setSelectedIds(new Set());
    setAuditedCount(0);

    const CHUNK_SIZE = 50;
    const accumulated: AuditRowResult[] = [];
    const flaggedToPreselect = new Set<string>();

    try {
      for (let i = 0; i < investors.length; i += CHUNK_SIZE) {
        if (cancelRef.current) break;
        const slice = investors.slice(i, i + CHUNK_SIZE);
        const payload = slice.map((inv) => ({
          id: inv.id,
          canonicalName: inv.canonicalName,
          website: inv.website || '',
          headquarters: inv.headquarters || '',
          addedAt: inv.addedAt || inv.addedDateTime,
          partners: (inv.partners || []).slice(0, 5).map((p) => ({
            name: p.name,
            linkedInUrl: p.linkedInUrl,
          })),
        }));

        const resp = await fetch('/api/admin/audit-investor-websites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ investors: payload }),
        });

        const data = await resp.json();
        if (!resp.ok || data.error) {
          throw new Error(data.error || `Audit batch failed (${resp.status})`);
        }

        const batchRows: AuditRowResult[] = Array.isArray(data.results) ? data.results : [];
        for (const row of batchRows) {
          accumulated.push(row);
          if (row.status === 'fabricated' || row.status === 'parked') {
            flaggedToPreselect.add(row.id);
          }
        }
        setResults([...accumulated]);
        setAuditedCount(accumulated.length);
      }

      setSelectedIds(flaggedToPreselect);
      if (cancelRef.current) {
        setFeedback({
          type: 'success',
          text: `Paused after auditing ${accumulated.length.toLocaleString()} of ${investors.length.toLocaleString()} investors.`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Live DNS & HTTP audit complete across all ${accumulated.length.toLocaleString()} investors.`,
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Audit encountered an error. Partial results are preserved below.',
      });
    } finally {
      setIsAuditing(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      visibleRows.forEach((r) => next.add(r.id));
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleAiVerifySelected = async () => {
    const targets = results.filter((r) => selectedIds.has(r.id));
    if (targets.length === 0 || isAiVerifying) return;
    setIsAiVerifying(true);
    setFeedback(null);
    setAiProgress({ done: 0, total: targets.length });

    const CHUNK = 5;
    let realFound = 0;
    let defunctFound = 0;

    try {
      const updatedById = new Map<string, Partial<AuditRowResult>>();
      for (let i = 0; i < targets.length; i += CHUNK) {
        const chunk = targets.slice(i, i + CHUNK);
        const resp = await fetch('/api/admin/ai-verify-investors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            investors: chunk.map((c) => ({
              id: c.id,
              canonicalName: c.canonicalName,
              website: c.website,
              headquarters: investorMap.get(c.id)?.headquarters || '',
              reason: c.reason,
            })),
          }),
        });
        const data = await resp.json();
        if (!resp.ok || data.error) {
          throw new Error(data.error || `AI verification failed (${resp.status})`);
        }

        const aiRows = Array.isArray(data.results) ? data.results : [];
        for (const aiRow of aiRows) {
          if (aiRow.verdict === 'DEFUNCT_OR_FAKE') defunctFound++;
          else if (aiRow.websiteVerifiedLive && aiRow.verifiedWebsite) realFound++;

          updatedById.set(aiRow.id, {
            aiVerdict: aiRow.verdict,
            aiVerifiedWebsite: aiRow.websiteVerifiedLive ? aiRow.verifiedWebsite : undefined,
            aiExplanation: aiRow.explanation,
            aiLatestAnnouncement: aiRow.latestAnnouncement || undefined,
          });
        }

        setResults((prev) =>
          prev.map((row) => (updatedById.has(row.id) ? { ...row, ...updatedById.get(row.id) } : row))
        );
        setAiProgress({ done: Math.min(i + CHUNK, targets.length), total: targets.length });
      }

      setFeedback({
        type: 'success',
        text: `AI verification complete: ${realFound} confirmed real with live working websites, ${defunctFound} confirmed fake or defunct.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'AI verification failed on one or more batches.',
      });
    } finally {
      setIsAiVerifying(false);
      setAiProgress(null);
    }
  };

  const handleApplyVerifiedFixes = async () => {
    const fixTargets = results.filter(
      (r) => (selectedIds.size === 0 || selectedIds.has(r.id)) && (r.aiVerifiedWebsite || r.suggestedWebsite)
    );
    if (fixTargets.length === 0 || isCommitting) return;

    setIsCommitting(true);
    setFeedback(null);
    const nowIso = new Date().toISOString();
    const updatedMap = new Map<string, Partial<Investor>>();

    try {
      const BATCH_SIZE = 350;
      for (let i = 0; i < fixTargets.length; i += BATCH_SIZE) {
        const chunk = fixTargets.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        for (const item of chunk) {
          const newWebsite = item.aiVerifiedWebsite || item.suggestedWebsite;
          if (!newWebsite) continue;
          const updates: Partial<Investor> = {
            website: newWebsite,
            auditStatus: 'Reviewed',
            lastAuditedAt: nowIso,
            ...(item.aiLatestAnnouncement ? { latestAnnouncement: item.aiLatestAnnouncement } : {}),
          };
          updatedMap.set(item.id, updates);
          batch.set(doc(db, 'investors', item.id), updates, { merge: true });
        }
        await batch.commit();
      }

      setResults((prev) =>
        prev.map((row) => {
          const upd = updatedMap.get(row.id);
          if (!upd) return row;
          return {
            ...row,
            website: upd.website || row.website,
            status: 'live',
            reason: 'Repaired & verified live website',
            suggestedWebsite: undefined,
            aiVerifiedWebsite: undefined,
          };
        })
      );

      await onSyncComplete([], updatedMap);
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Live Directory Audit — Repaired Websites',
        details: `Updated ${updatedMap.size} investor websites with verified live URLs in Firestore.`,
        status: 'success',
      });

      setFeedback({
        type: 'success',
        text: `Saved ${updatedMap.size.toLocaleString()} verified working website fixes to live Firestore.`,
      });
    } catch (err: any) {
      const errInfo = buildFirestoreErrorInfo(err, OperationType.UPDATE, 'investors');
      setFeedback({
        type: 'error',
        text: errInfo.error || err?.message || 'Failed to save website updates to Firestore.',
      });
    } finally {
      setIsCommitting(false);
    }
  };

  const handleDeleteSelectedFromFirestore = async () => {
    const deleteIds: string[] = Array.from(selectedIds);
    if (deleteIds.length === 0 || isCommitting) return;

    setIsCommitting(true);
    setFeedback(null);

    try {
      const BATCH_SIZE = 350;
      for (let i = 0; i < deleteIds.length; i += BATCH_SIZE) {
        const chunk = deleteIds.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'investors', id));
        }
        await batch.commit();
      }

      const deletedSet = new Set(deleteIds);
      setResults((prev) => prev.filter((r) => !deletedSet.has(r.id)));
      setSelectedIds(new Set());
      await onSyncComplete(deleteIds, new Map());

      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Live Directory Audit — Purged Dead/Fake Investors',
        details: `Deleted ${deleteIds.length} unverified/dead/fake investor documents from live Firestore.`,
        status: 'success',
      });

      setFeedback({
        type: 'success',
        text: `Permanently deleted ${deleteIds.length.toLocaleString()} selected investors from live Firestore.`,
      });
    } catch (err: any) {
      const errInfo = buildFirestoreErrorInfo(err, OperationType.DELETE, 'investors');
      setFeedback({
        type: 'error',
        text: errInfo.error || err?.message || 'Failed to delete selected investors from Firestore.',
      });
    } finally {
      setIsCommitting(false);
    }
  };

  const progressPct = investors.length > 0 ? Math.round((auditedCount / investors.length) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-[90] flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/95">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Live Directory Website &amp; Authenticity Audit ({investors.length.toLocaleString()} Investors)
              </h3>
              <p className="text-xs text-slate-400">
                Tests every investor in your live Firestore + catalog via DNS lookup, HTTP/HTTPS reachability, parked-domain detection, and AI search verification.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isAuditing || isCommitting}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="px-6 py-4 grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-950/40 border-b border-slate-800">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">Audited</span>
            <span className="text-xl font-bold text-white mt-0.5 block">
              {auditedCount.toLocaleString()} <span className="text-xs font-normal text-slate-500">/ {investors.length.toLocaleString()}</span>
            </span>
          </div>
          <div className="rounded-xl bg-emerald-950/40 border border-emerald-800/50 p-3">
            <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold block">Verified Live</span>
            <span className="text-xl font-bold text-emerald-300 mt-0.5 block">{counts.live.toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-amber-950/40 border border-amber-800/50 p-3">
            <span className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold block">Parked / Expired</span>
            <span className="text-xl font-bold text-amber-300 mt-0.5 block">{counts.parked.toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-rose-950/40 border border-rose-800/50 p-3">
            <span className="text-[11px] uppercase tracking-wider text-rose-400 font-semibold block">Dead / Missing</span>
            <span className="text-xl font-bold text-rose-300 mt-0.5 block">
              {(counts.dead + counts.missing_url).toLocaleString()}
            </span>
          </div>
          <div className="rounded-xl bg-purple-950/40 border border-purple-800/50 p-3">
            <span className="text-[11px] uppercase tracking-wider text-purple-400 font-semibold block">Fabricated / Fixable</span>
            <span className="text-xl font-bold text-purple-300 mt-0.5 block">
              {counts.fabricated} <span className="text-xs font-normal text-indigo-300">/ {counts.fixable} fix</span>
            </span>
          </div>
        </div>

        {/* Run Controls & Progress Bar */}
        <div className="px-6 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900/70">
          <div className="flex items-center gap-2.5 flex-wrap">
            {!isAuditing ? (
              <button
                type="button"
                onClick={handleStartAudit}
                disabled={isCommitting || isAiVerifying}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                {results.length > 0 ? 'Re-Run Full Live Website Audit' : `Audit All ${investors.length.toLocaleString()} Websites Now`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                Pause Audit ({progressPct}%)
              </button>
            )}

            {results.length > 0 && !isAuditing && (
              <>
                <button
                  type="button"
                  onClick={handleAiVerifySelected}
                  disabled={selectedIds.size === 0 || isAiVerifying || isCommitting}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {isAiVerifying ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      AI Verifying {aiProgress ? `${aiProgress.done}/${aiProgress.total}` : '...'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Verify &amp; Find Working URL ({selectedIds.size})
                    </>
                  )}
                </button>

                {counts.fixable > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyVerifiedFixes}
                    disabled={isCommitting || isAiVerifying}
                    className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Save Verified URL Fixes ({counts.fixable})
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDeleteSelectedFromFirestore}
                  disabled={selectedIds.size === 0 || isCommitting || isAiVerifying}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected from Firestore ({selectedIds.size})
                </button>
              </>
            )}
          </div>

          {isAuditing && (
            <div className="flex items-center gap-3 min-w-[220px]">
              <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-xs font-mono text-emerald-300 font-bold">{progressPct}%</span>
            </div>
          )}
        </div>

        {/* Inline Feedback Banner */}
        {feedback && (
          <div
            className={`mx-6 mt-3 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between border ${
              feedback.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline opacity-75 hover:opacity-100 ml-3 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Tabs & Selection Bar */}
        {results.length > 0 && (
          <div className="px-6 pt-3 pb-2 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              {(
                [
                  ['flagged', `All Flagged (${counts.flagged})`],
                  ['dead', `Dead (${counts.dead})`],
                  ['parked', `Parked (${counts.parked})`],
                  ['missing_url', `Missing URL (${counts.missing_url})`],
                  ['fabricated', `Fabricated (${counts.fabricated})`],
                  ['fixable', `Auto-Fixable (${counts.fixable})`],
                  ['live', `Verified Live (${counts.live})`],
                ] as Array<[FilterTab, string]>
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    activeTab === tabKey
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter firms or URLs..."
                className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
              />
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Select All ({visibleRows.length})
              </button>
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs cursor-pointer"
                >
                  Clear ({selectedIds.size})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Results Table */}
        <div className="flex-1 overflow-y-auto px-6 py-3 space-y-2">
          {results.length === 0 && !isAuditing ? (
            <div className="py-14 text-center space-y-3">
              <Globe className="w-10 h-10 text-emerald-400 mx-auto opacity-80" />
              <h4 className="text-sm font-bold text-white">
                Ready to verify all {investors.length.toLocaleString()} investors in your live directory
              </h4>
              <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                This runs live server-side DNS and HTTP checks in chunks of 50 (no timeouts), catches parked or expired domains, flags fabricated records, and lets you AI-verify or delete any broken entries straight from live Firestore.
              </p>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No investors match the current filter.
            </div>
          ) : (
            visibleRows.slice(0, 500).map((row) => {
              const isSelected = selectedIds.has(row.id);
              const badgeClass =
                row.status === 'live' || row.status === 'live_waf'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : row.status === 'parked'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : row.status === 'fabricated'
                      ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/30';

              return (
                <div
                  key={row.id}
                  onClick={() => handleToggleSelect(row.id)}
                  className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500/60'
                      : 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 text-indigo-400 shrink-0">
                      {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-500" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-white truncate">{row.canonicalName}</span>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${badgeClass}`}>
                          {row.status === 'live_waf' ? 'LIVE (WAF)' : row.status.replace('_', ' ')}
                        </span>
                        {row.aiVerdict && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              row.aiVerdict === 'DEFUNCT_OR_FAKE'
                                ? 'bg-rose-600/20 text-rose-300 border-rose-500/40'
                                : 'bg-teal-600/20 text-teal-300 border-teal-500/40'
                            }`}
                          >
                            AI: {row.aiVerdict.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                        {row.website ? (
                          <a
                            href={row.website.startsWith('http') ? row.website : `https://${row.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-sky-400 hover:underline inline-flex items-center gap-1"
                          >
                            {row.website}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="italic text-slate-500">No URL</span>
                        )}
                        <span className="text-slate-600">•</span>
                        <span>{row.reason}</span>
                      </div>

                      {(row.suggestedWebsite || row.aiVerifiedWebsite) && (
                        <div className="mt-1.5 text-xs text-teal-300 font-medium">
                          Verified Working URL Found:{' '}
                          <a
                            href={row.aiVerifiedWebsite || row.suggestedWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="underline"
                          >
                            {row.aiVerifiedWebsite || row.suggestedWebsite}
                          </a>
                        </div>
                      )}

                      {row.aiExplanation && (
                        <p className="mt-1 text-[11px] text-slate-300">{row.aiExplanation}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {visibleRows.length > 500 && (
            <p className="text-center text-xs text-slate-500 py-2">
              Showing first 500 of {visibleRows.length.toLocaleString()} matching records. Use the search box or filter tabs to narrow down.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
