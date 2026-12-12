import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShieldCheck, ShieldAlert, CheckCircle2, XCircle, AlertTriangle,
  Sparkles, RefreshCw, X, Mail, Loader2, Square, Search, ArrowRight
} from 'lucide-react';
import { CustomerAccount, SmtpVerificationResult } from '../../types';

export interface BulkEmailUpdate {
  accountId: string;
  contactId: string;
  oldEmail: string;
  newEmail: string;
  contactName?: string;
}

interface BulkEmailTarget {
  key: string;
  accountId: string;
  accountName: string;
  contactId: string;
  contactName: string;
  contactTitle?: string;
  email: string;
}

interface BulkEmailVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetAccounts: CustomerAccount[];
  verifiedMailboxes: Record<string, SmtpVerificationResult>;
  onSaveVerifiedResult: (email: string, result: SmtpVerificationResult) => void;
  onApplySuggestedEmailsBulk: (updates: BulkEmailUpdate[]) => void;
  onInspectContact: (item: {
    email: string;
    contactName: string;
    contactTitle?: string;
    companyName: string;
    accountId: string;
    contactId: string;
  }) => void;
}

type FilterTab = 'all' | 'attention' | 'mismatch' | 'high_risk' | 'high_confidence';

function classifyResult(email: string, result?: SmtpVerificationResult) {
  if (!result) return { bucket: 'pending' as const, hasSuggestion: false, score: null as number | null };
  const intel = result.intelligence;
  const suggested = intel?.suggestedEmail?.trim().toLowerCase();
  const hasSuggestion = Boolean(suggested && suggested !== email.trim().toLowerCase());
  const score = typeof intel?.confidenceScore === 'number' ? intel.confidenceScore : null;
  const tier = intel?.confidenceTier;

  if (tier === 'INVALID' || tier === 'LOW' || result.status === 'INVALID' || result.mailboxExists === false) {
    return { bucket: 'high_risk' as const, hasSuggestion, score };
  }
  if (tier === 'HIGH' || (result.status === 'DELIVERABLE' && result.mailboxExists === true)) {
    return { bucket: 'high_confidence' as const, hasSuggestion, score };
  }
  return { bucket: 'moderate' as const, hasSuggestion, score };
}

export default function BulkEmailVerificationModal({
  isOpen,
  onClose,
  targetAccounts,
  verifiedMailboxes,
  onSaveVerifiedResult,
  onApplySuggestedEmailsBulk,
  onInspectContact
}: BulkEmailVerificationModalProps) {
  const [running, setRunning] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [totalToRun, setTotalToRun] = useState(0);
  const [activeEmail, setActiveEmail] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [reverifyKey, setReverifyKey] = useState<string | null>(null);

  const cancelledRef = useRef(false);
  const hasAutoStartedRef = useRef(false);

  const targets = useMemo<BulkEmailTarget[]>(() => {
    const items: BulkEmailTarget[] = [];
    for (const acc of targetAccounts) {
      for (const c of acc.contacts || []) {
        const cleanEmail = (c.email || '').trim();
        if (!cleanEmail) continue;
        items.push({
          key: `${acc.id}::${c.id}`,
          accountId: acc.id,
          accountName: acc.name,
          contactId: c.id,
          contactName: c.name || 'Unnamed Contact',
          contactTitle: c.title,
          email: cleanEmail,
        });
      }
    }
    return items;
  }, [targetAccounts]);

  const verifySingleTarget = async (target: BulkEmailTarget) => {
    setActiveEmail(target.email);
    try {
      const resp = await fetch('/api/smtp/verify-mailbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: target.email,
          contactName: target.contactName,
          contactTitle: target.contactTitle || '',
          companyName: target.accountName,
        }),
      });
      const data = await resp.json();
      if (!data.success && !data.transcript) {
        throw new Error(data.error || 'Verification failed');
      }
      onSaveVerifiedResult(target.email, data);
      setRowErrors(prev => {
        if (!prev[target.key]) return prev;
        const copy = { ...prev };
        delete copy[target.key];
        return copy;
      });
    } catch (err: any) {
      setRowErrors(prev => ({
        ...prev,
        [target.key]: err?.message || 'Verification request failed',
      }));
    }
  };

  const runBatchVerification = async (onlyUnverified: boolean) => {
    if (running) return;
    const queue = onlyUnverified
      ? targets.filter(t => !verifiedMailboxes[t.email.toLowerCase()])
      : [...targets];

    if (queue.length === 0) return;

    cancelledRef.current = false;
    setRunning(true);
    setCompletedCount(0);
    setTotalToRun(queue.length);
    setAppliedBanner(null);

    let cursor = 0;
    const concurrency = 2;

    const worker = async () => {
      while (!cancelledRef.current) {
        const idx = cursor++;
        if (idx >= queue.length) break;
        const item = queue[idx];
        await verifySingleTarget(item);
        if (!cancelledRef.current) {
          setCompletedCount(prev => prev + 1);
        }
      }
    };

    try {
      await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
    } finally {
      setRunning(false);
      setActiveEmail(null);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cancelledRef.current = true;
      hasAutoStartedRef.current = false;
      setRunning(false);
      setActiveEmail(null);
      setAppliedBanner(null);
      setFilterTab('all');
      setSearchQuery('');
      return;
    }

    if (!hasAutoStartedRef.current && targets.length > 0) {
      hasAutoStartedRef.current = true;
      const unverified = targets.filter(t => !verifiedMailboxes[t.email.toLowerCase()]);
      if (unverified.length > 0) {
        runBatchVerification(true);
      }
    }
  }, [isOpen, targets.length]);

  const handleStop = () => {
    cancelledRef.current = true;
    setRunning(false);
    setActiveEmail(null);
  };

  const handleClose = () => {
    cancelledRef.current = true;
    onClose();
  };

  const stats = useMemo(() => {
    let highConfidence = 0;
    let moderate = 0;
    let highRisk = 0;
    let mismatches = 0;
    let unverified = 0;
    const suggestedUpdates: BulkEmailUpdate[] = [];

    for (const t of targets) {
      const res = verifiedMailboxes[t.email.toLowerCase()];
      const info = classifyResult(t.email, res);
      if (info.bucket === 'pending') unverified++;
      else if (info.bucket === 'high_confidence') highConfidence++;
      else if (info.bucket === 'high_risk') highRisk++;
      else moderate++;

      if (info.hasSuggestion && res?.intelligence?.suggestedEmail) {
        mismatches++;
        suggestedUpdates.push({
          accountId: t.accountId,
          contactId: t.contactId,
          oldEmail: t.email,
          newEmail: res.intelligence.suggestedEmail.trim().toLowerCase(),
          contactName: t.contactName,
        });
      }
    }

    return {
      highConfidence,
      moderate,
      highRisk,
      mismatches,
      unverified,
      needsAttention: highRisk + mismatches,
      suggestedUpdates,
    };
  }, [targets, verifiedMailboxes]);

  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return targets
      .filter(t => {
        if (q) {
          const hay = `${t.accountName} ${t.contactName} ${t.contactTitle || ''} ${t.email}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        const res = verifiedMailboxes[t.email.toLowerCase()];
        const info = classifyResult(t.email, res);
        if (filterTab === 'attention') return info.bucket === 'high_risk' || info.hasSuggestion;
        if (filterTab === 'mismatch') return info.hasSuggestion;
        if (filterTab === 'high_risk') return info.bucket === 'high_risk';
        if (filterTab === 'high_confidence') return info.bucket === 'high_confidence';
        return true;
      })
      .sort((a, b) => {
        const ca = classifyResult(a.email, verifiedMailboxes[a.email.toLowerCase()]);
        const cb = classifyResult(b.email, verifiedMailboxes[b.email.toLowerCase()]);
        const rank = (c: ReturnType<typeof classifyResult>) =>
          c.hasSuggestion ? 0 : c.bucket === 'high_risk' ? 1 : c.bucket === 'moderate' ? 2 : c.bucket === 'pending' ? 3 : 4;
        return rank(ca) - rank(cb);
      });
  }, [targets, verifiedMailboxes, filterTab, searchQuery]);

  const handleApplyOne = async (target: BulkEmailTarget, suggestedEmail: string) => {
    const cleanNew = suggestedEmail.trim().toLowerCase();
    onApplySuggestedEmailsBulk([{
      accountId: target.accountId,
      contactId: target.contactId,
      oldEmail: target.email,
      newEmail: cleanNew,
      contactName: target.contactName,
    }]);
    setAppliedBanner(`Updated ${target.contactName}'s email to ${cleanNew}.`);
    setReverifyKey(target.key);
    try {
      await verifySingleTarget({ ...target, email: cleanNew });
    } finally {
      setReverifyKey(null);
    }
  };

  const handleApplyAllSuggested = () => {
    if (stats.suggestedUpdates.length === 0) return;
    const count = stats.suggestedUpdates.length;
    onApplySuggestedEmailsBulk(stats.suggestedUpdates);
    setAppliedBanner(
      `Applied ${count} higher-confidence corporate email${count === 1 ? '' : 's'} across your selected accounts. Click "Re-verify All" to confirm updated scores.`
    );
  };

  if (!isOpen) return null;

  const pct = totalToRun > 0 ? Math.min(100, Math.round((completedCount / totalToRun) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-150">
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex items-start justify-between gap-4 border-b border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center ring-1 ring-emerald-500/30 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold tracking-tight">Bulk Email Verification Pass</h3>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold uppercase border border-emerald-500/30">
                  {targetAccounts.length} Account{targetAccounts.length === 1 ? '' : 's'} • {targets.length} Email{targets.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Scores live DNS/MX/SPF/DMARC, corporate email patterns, and zero-send port-25 checks (if VPS connected) to flag high-risk or mismatched contacts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close bulk verification pass"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Progress Bar */}
        {running && (
          <div className="px-5 py-3 bg-emerald-950 text-emerald-100 border-b border-emerald-900 space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                <span className="font-semibold">
                  Verifying {Math.min(completedCount + 1, totalToRun)} of {totalToRun} contacts...
                </span>
                {activeEmail && (
                  <span className="font-mono text-[11px] text-emerald-300 truncate hidden sm:inline">
                    ({activeEmail})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleStop}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            </div>
            <div className="w-full h-1.5 bg-emerald-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(5, pct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {targets.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
              <Mail className="w-8 h-8 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">No Buyer Contact Emails Found</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                The selected account{targetAccounts.length === 1 ? '' : 's'} do not have buyer persona email addresses yet. Run <strong>Enrich Selected</strong> first to populate executive buyer personas.
              </p>
            </div>
          ) : (
            <>
              {/* Applied notice */}
              {appliedBanner && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{appliedBanner}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppliedBanner(null)}
                    className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Summary KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">High Confidence</div>
                  <div className="text-xl font-black text-emerald-900 mt-0.5">{stats.highConfidence}</div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Pattern Mismatches</div>
                  <div className="text-xl font-black text-indigo-900 mt-0.5">{stats.mismatches}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">High Bounce Risk</div>
                  <div className="text-xl font-black text-rose-900 mt-0.5">{stats.highRisk}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Moderate / Unscored</div>
                  <div className="text-xl font-black text-amber-900 mt-0.5">{stats.moderate + stats.unverified}</div>
                </div>
              </div>

              {/* Action & Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { id: 'all', label: `All (${targets.length})` },
                    { id: 'attention', label: `Needs Attention (${stats.needsAttention})` },
                    { id: 'mismatch', label: `Mismatched (${stats.mismatches})` },
                    { id: 'high_risk', label: `High Risk (${stats.highRisk})` },
                    { id: 'high_confidence', label: `High Confidence (${stats.highConfidence})` },
                  ] as { id: FilterTab; label: string }[]).map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        filterTab === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {stats.suggestedUpdates.length > 0 && (
                    <button
                      type="button"
                      disabled={running}
                      onClick={handleApplyAllSuggested}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Apply All Suggested ({stats.suggestedUpdates.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => runBatchVerification(false)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
                    <span>{stats.unverified > 0 && stats.unverified < targets.length ? 'Re-verify All' : 'Verify All'}</span>
                  </button>
                </div>
              </div>

              {/* Search input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by account, contact name, title, or email..."
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              {/* Contact Results List */}
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {filteredTargets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No contacts match the selected filter.
                  </div>
                ) : (
                  filteredTargets.map((t) => {
                    const res = verifiedMailboxes[t.email.toLowerCase()];
                    const intel = res?.intelligence;
                    const info = classifyResult(t.email, res);
                    const rowErr = rowErrors[t.key];
                    const isRowActive = activeEmail === t.email || reverifyKey === t.key;

                    const rowHighlight = info.hasSuggestion
                      ? 'bg-indigo-50/40'
                      : info.bucket === 'high_risk'
                      ? 'bg-rose-50/40'
                      : '';

                    return (
                      <div key={t.key} className={`p-3.5 space-y-2 ${rowHighlight}`}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-slate-900">{t.contactName}</span>
                              {t.contactTitle && (
                                <span className="text-[11px] text-slate-500">• {t.contactTitle}</span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
                                {t.accountName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="font-mono text-xs text-slate-800">{t.email}</span>
                              {isRowActive ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                                  <Loader2 className="w-3 h-3 animate-spin" /> Checking...
                                </span>
                              ) : res ? (
                                <>
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                    info.bucket === 'high_confidence'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                      : info.bucket === 'high_risk'
                                      ? 'bg-rose-50 text-rose-800 border-rose-300'
                                      : 'bg-amber-50 text-amber-800 border-amber-300'
                                  }`}>
                                    {info.bucket === 'high_confidence' ? (
                                      <ShieldCheck className="w-3 h-3" />
                                    ) : info.bucket === 'high_risk' ? (
                                      <ShieldAlert className="w-3 h-3" />
                                    ) : (
                                      <AlertTriangle className="w-3 h-3" />
                                    )}
                                    <span>
                                      {info.score !== null ? `${info.score}%` : res.status}{' '}
                                      {intel?.confidenceTier || ''}
                                    </span>
                                  </span>
                                  {intel?.verificationMethod && (
                                    <span className="text-[10px] text-slate-500 font-medium">
                                      {intel.verificationMethod === 'SELF_HOSTED_SMTP'
                                        ? 'Port-25 SMTP'
                                        : intel.verificationMethod === 'DIRECT_SMTP'
                                        ? 'Direct SMTP'
                                        : 'DNS + Web Intel'}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10px] text-slate-400 italic">Not yet verified</span>
                              )}
                            </div>

                            {intel?.summary && (
                              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{intel.summary}</p>
                            )}
                            {rowErr && (
                              <p className="text-[11px] text-rose-700 mt-1 flex items-center gap-1">
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{rowErr}</span>
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onInspectContact({
                                email: t.email,
                                contactName: t.contactName,
                                contactTitle: t.contactTitle,
                                companyName: t.accountName,
                                accountId: t.accountId,
                                contactId: t.contactId,
                              })}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              Inspect
                            </button>
                          </div>
                        </div>

                        {/* Pattern Mismatch Fix Callout */}
                        {info.hasSuggestion && intel?.suggestedEmail && (
                          <div className="p-2.5 rounded-lg bg-indigo-100/70 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-950">
                            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                              <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <span className="font-semibold">Pattern Mismatch:</span>
                              <span>Org uses</span>
                              <span className="font-mono font-bold">{intel.detectedPattern || 'different format'}</span>
                              <ArrowRight className="w-3 h-3 text-indigo-500" />
                              <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-indigo-200">
                                {intel.suggestedEmail}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={running || isRowActive}
                              onClick={() => handleApplyOne(t, intel.suggestedEmail!)}
                              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Apply &amp; Re-verify</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Zero-send verification: no emails are transmitted to prospects during this pass.
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-slate-800 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
