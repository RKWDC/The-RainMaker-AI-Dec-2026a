import React, { useState, useEffect, useMemo } from 'react';
import { Investor } from '../../types';
import {
  executeBatchCleanUp,
  applySelectedCleanUp,
  mergeInvestorPair,
  BatchCleanUpExecutionResult,
  MergeRecord,
} from '../../lib/investorCleanUpUtils';
import { stripUndefinedDeep } from '../../lib/investorExportImport';
import { db } from '../../lib/firebase';
import { writeBatch, doc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../../lib/firestoreErrors';
import { logAuditEvent } from '../../lib/auditLogger';
import { useAuth } from '../../lib/auth';
import {
  CheckCircle2,
  AlertTriangle,
  GitMerge,
  X,
  RefreshCw,
  Database,
  ShieldCheck,
  Wrench,
  FileCheck,
  Check,
  Search,
  ArrowLeftRight,
  Globe,
  MapPin,
  Users,
  ShieldAlert,
  Square,
  CheckSquare,
} from 'lucide-react';

interface Props {
  investors: Investor[];
  isOpen: boolean;
  onClose: () => void;
  onComplete: (cleanedInvestors: Investor[]) => Promise<void>;
}

interface AppliedSummary {
  appliedCorrectionsCount: number;
  appliedInvestorsCorrectedCount: number;
  appliedMergesCount: number;
  modifiedDocsWritten: number;
}

export default function BatchCleanUpModal({ investors, isOpen, onClose, onComplete }: Props) {
  const { user } = useAuth();
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<BatchCleanUpExecutionResult | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'corrections' | 'merges'>('all');
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'high' | 'review'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSummary, setAppliedSummary] = useState<AppliedSummary | null>(null);

  // Selective approval state
  const [selectedCorrectionIds, setSelectedCorrectionIds] = useState<Set<string>>(new Set());
  const [selectedMergeIds, setSelectedMergeIds] = useState<Set<string>>(new Set());
  const [swappedMergeIds, setSwappedMergeIds] = useState<Set<string>>(new Set());

  const investorMap = useMemo(() => {
    const map = new Map<string, Investor>();
    for (const inv of investors) {
      if (inv?.id) map.set(inv.id, inv);
    }
    return map;
  }, [investors]);

  useEffect(() => {
    if (isOpen) {
      runAnalysis();
    } else {
      setResult(null);
      setAppliedSummary(null);
      setSaveError(null);
      setSaveProgress(0);
      setSearchTerm('');
      setConfidenceFilter('all');
      setSelectedCorrectionIds(new Set());
      setSelectedMergeIds(new Set());
      setSwappedMergeIds(new Set());
    }
  }, [isOpen, investors]);

  const runAnalysis = () => {
    setIsRunning(true);
    setSaveError(null);
    setAppliedSummary(null);
    setTimeout(() => {
      const res = executeBatchCleanUp(investors);
      setResult(res);
      // Pre-select all field corrections and ONLY high-confidence duplicate merges.
      // Uncertain "review" matches stay unchecked until explicitly approved by the admin.
      setSelectedCorrectionIds(new Set(res.allCorrections.map(c => c.id)));
      setSelectedMergeIds(
        new Set(res.mergeRecords.filter(m => m.confidence === 'high').map(m => m.id))
      );
      setSwappedMergeIds(new Set());
      setIsRunning(false);
    }, 150);
  };

  // Filtered lists for current tab, confidence filter, and search query
  const filteredMerges = useMemo(() => {
    if (!result) return [];
    const term = searchTerm.trim().toLowerCase();
    return result.mergeRecords.filter(m => {
      if (confidenceFilter !== 'all' && m.confidence !== confidenceFilter) return false;
      if (!term) return true;
      return (
        m.primaryName.toLowerCase().includes(term) ||
        m.duplicateName.toLowerCase().includes(term) ||
        (m.primaryWebsite || '').toLowerCase().includes(term) ||
        (m.duplicateWebsite || '').toLowerCase().includes(term) ||
        (m.primaryHeadquarters || '').toLowerCase().includes(term) ||
        (m.duplicateHeadquarters || '').toLowerCase().includes(term) ||
        m.reason.toLowerCase().includes(term)
      );
    });
  }, [result, searchTerm, confidenceFilter]);

  const filteredCorrections = useMemo(() => {
    if (!result) return [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return result.allCorrections;
    return result.allCorrections.filter(item =>
      item.investorName.toLowerCase().includes(term) ||
      item.correction.field.toLowerCase().includes(term) ||
      item.correction.before.toLowerCase().includes(term) ||
      item.correction.after.toLowerCase().includes(term) ||
      item.correction.reason.toLowerCase().includes(term)
    );
  }, [result, searchTerm]);

  // Toggle single items
  const toggleCorrection = (id: string) => {
    setSelectedCorrectionIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMerge = (id: string) => {
    setSelectedMergeIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSwapPrimary = (id: string) => {
    setSwappedMergeIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Bulk selection actions scoped to the active view/filter
  const handleSelectAllVisible = () => {
    if (activeTab === 'all' || activeTab === 'corrections') {
      setSelectedCorrectionIds(prev => {
        const next = new Set(prev);
        filteredCorrections.forEach(c => next.add(c.id));
        return next;
      });
    }
    if (activeTab === 'all' || activeTab === 'merges') {
      setSelectedMergeIds(prev => {
        const next = new Set(prev);
        filteredMerges.forEach(m => next.add(m.id));
        return next;
      });
    }
  };

  const handleDeselectAllVisible = () => {
    if (activeTab === 'all' || activeTab === 'corrections') {
      setSelectedCorrectionIds(prev => {
        const next = new Set(prev);
        filteredCorrections.forEach(c => next.delete(c.id));
        return next;
      });
    }
    if (activeTab === 'all' || activeTab === 'merges') {
      setSelectedMergeIds(prev => {
        const next = new Set(prev);
        filteredMerges.forEach(m => next.delete(m.id));
        return next;
      });
    }
  };

  const handleSelectHighConfidenceOnly = () => {
    if (!result) return;
    setSelectedCorrectionIds(new Set(result.allCorrections.map(c => c.id)));
    setSelectedMergeIds(
      new Set(result.mergeRecords.filter(m => m.confidence === 'high').map(m => m.id))
    );
  };

  const visibleSelectedCount = useMemo(() => {
    let count = 0;
    if (activeTab === 'all' || activeTab === 'merges') {
      count += filteredMerges.filter(m => selectedMergeIds.has(m.id)).length;
    }
    if (activeTab === 'all' || activeTab === 'corrections') {
      count += filteredCorrections.filter(c => selectedCorrectionIds.has(c.id)).length;
    }
    return count;
  }, [activeTab, filteredMerges, filteredCorrections, selectedMergeIds, selectedCorrectionIds]);

  const visibleTotalCount = useMemo(() => {
    let count = 0;
    if (activeTab === 'all' || activeTab === 'merges') count += filteredMerges.length;
    if (activeTab === 'all' || activeTab === 'corrections') count += filteredCorrections.length;
    return count;
  }, [activeTab, filteredMerges, filteredCorrections]);

  const totalSelectedActions = selectedCorrectionIds.size + selectedMergeIds.size;

  const handleApplyCleanUp = async () => {
    if (!result || totalSelectedActions === 0) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveProgress(10);

    try {
      const selective = applySelectedCleanUp(
        investors,
        result.allCorrections,
        result.mergeRecords,
        selectedCorrectionIds,
        selectedMergeIds,
        swappedMergeIds
      );

      const {
        finalInvestors,
        modifiedInvestors,
        deletedIds,
        appliedCorrectionsCount,
        appliedInvestorsCorrectedCount,
        appliedMergesCount,
      } = selective;

      const BATCH_SIZE = 380;
      const totalOperations = Math.max(1, modifiedInvestors.length + deletedIds.length);
      let completedOps = 0;

      // 1. Write ONLY the investors that were modified by selected corrections or selected merges
      for (let i = 0; i < modifiedInvestors.length; i += BATCH_SIZE) {
        const chunk = modifiedInvestors.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);

        for (const inv of chunk) {
          if (!inv.id) continue;
          const ref = doc(db, 'investors', inv.id);
          const cleanDoc = stripUndefinedDeep(inv);
          batch.set(ref, cleanDoc, { merge: true });
        }

        try {
          await batch.commit();
        } catch (fbErr) {
          try {
            handleFirestoreError(fbErr, OperationType.WRITE, 'investors');
          } catch {
            // Structured error already logged via handleFirestoreError
          }
          throw fbErr;
        }

        completedOps += chunk.length;
        setSaveProgress(Math.min(92, Math.round((completedOps / totalOperations) * 100)));
      }

      // 2. Delete ONLY the absorbed duplicate documents from selected merges
      for (let i = 0; i < deletedIds.length; i += BATCH_SIZE) {
        const chunk = deletedIds.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);

        for (const delId of chunk) {
          const ref = doc(db, 'investors', delId);
          batch.delete(ref);
        }

        try {
          await batch.commit();
        } catch (fbErr) {
          try {
            handleFirestoreError(fbErr, OperationType.DELETE, 'investors');
          } catch {
            // Structured error already logged via handleFirestoreError
          }
          throw fbErr;
        }

        completedOps += chunk.length;
        setSaveProgress(Math.min(98, Math.round((completedOps / totalOperations) * 100)));
      }

      setSaveProgress(100);

      // 3. Log audit trail with exact selective counts
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Selective Batch Clean Up & Deduplication',
        status: 'success',
        details: `Applied ${appliedCorrectionsCount} selected field fixes across ${appliedInvestorsCorrectedCount} funds and merged ${appliedMergesCount} approved duplicates (${modifiedInvestors.length} docs updated, ${deletedIds.length} duplicates removed).`,
      });

      // 4. Sync parent state
      await onComplete(finalInvestors);
      setAppliedSummary({
        appliedCorrectionsCount,
        appliedInvestorsCorrectedCount,
        appliedMergesCount,
        modifiedDocsWritten: modifiedInvestors.length,
      });
    } catch (err: any) {
      console.error('Failed to commit selective batch cleanup:', err);
      setSaveError(
        err?.message || 'Unable to save selected changes to Firestore. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const renderMergeRow = (m: MergeRecord) => {
    const isChecked = selectedMergeIds.has(m.id);
    const isSwapped = swappedMergeIds.has(m.id);

    const keepName = isSwapped ? m.duplicateName : m.primaryName;
    const keepWebsite = isSwapped ? m.duplicateWebsite : m.primaryWebsite;
    const keepHQ = isSwapped ? m.duplicateHeadquarters : m.primaryHeadquarters;
    const keepTypes = isSwapped ? m.duplicateTypes : m.primaryTypes;
    const keepPartners = isSwapped ? m.duplicatePartnerCount : m.primaryPartnerCount;

    const absorbName = isSwapped ? m.primaryName : m.duplicateName;
    const absorbWebsite = isSwapped ? m.primaryWebsite : m.duplicateWebsite;
    const absorbHQ = isSwapped ? m.primaryHeadquarters : m.duplicateHeadquarters;
    const absorbTypes = isSwapped ? m.primaryTypes : m.duplicateTypes;
    const absorbPartners = isSwapped ? m.primaryPartnerCount : m.duplicatePartnerCount;

    // Live enriched fields preview when swapped
    let liveMergedFields = m.mergedFields;
    if (isSwapped) {
      const kInv = investorMap.get(m.duplicateId);
      const aInv = investorMap.get(m.primaryId);
      if (kInv && aInv) {
        liveMergedFields = mergeInvestorPair(kInv, aInv).mergedFields;
      }
    }

    const isReview = m.confidence === 'review';

    return (
      <div
        key={m.id}
        className={`rounded-xl border p-3.5 transition-colors ${
          isChecked
            ? 'bg-slate-800/75 border-indigo-500/60'
            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
        }`}
      >
        <div className="flex items-start gap-3">
          {/* Checkbox */}
          <button
            type="button"
            onClick={() => toggleMerge(m.id)}
            disabled={isSaving || Boolean(appliedSummary)}
            aria-label={`${isChecked ? 'Deselect' : 'Select'} merge of ${absorbName} into ${keepName}`}
            className="mt-0.5 shrink-0 p-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-700/60 transition-colors disabled:opacity-50"
          >
            {isChecked ? (
              <CheckSquare className="w-5 h-5 text-indigo-400" />
            ) : (
              <Square className="w-5 h-5 text-slate-500" />
            )}
          </button>

          {/* Main Comparison Content */}
          <div className="flex-1 min-w-0 space-y-2.5">
            {/* Top Meta Line */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {isReview ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    Needs Review
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    High Confidence
                  </span>
                )}
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-300">{m.reason}</span>
              </div>

              <button
                type="button"
                onClick={() => toggleSwapPrimary(m.id)}
                disabled={isSaving || Boolean(appliedSummary)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Swap which record is kept as Primary vs Absorbed"
              >
                <ArrowLeftRight className="w-3 h-3 text-slate-400" />
                Swap Primary
              </button>
            </div>

            {/* Side-by-Side Primary vs Absorbed */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {/* Kept Primary */}
              <div className="rounded-lg bg-slate-950/60 border border-emerald-500/25 p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-emerald-400">Keep (Primary)</span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {keepPartners} {keepPartners === 1 ? 'partner' : 'partners'}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white truncate" title={keepName}>
                  {keepName}
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                    {keepWebsite || 'No website'}
                  </span>
                  {keepHQ && keepHQ !== 'Unknown' && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                      {keepHQ}
                    </span>
                  )}
                </div>
                {keepTypes && keepTypes.length > 0 && (
                  <div className="text-[11px] text-slate-500 truncate">
                    {keepTypes.join(' · ')}
                  </div>
                )}
              </div>

              {/* Absorbed Duplicate */}
              <div className="rounded-lg bg-slate-950/60 border border-amber-500/25 p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-amber-400">
                    {isChecked ? 'Absorb & Remove' : 'Skipped (Will Stay Separate)'}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {absorbPartners} {absorbPartners === 1 ? 'partner' : 'partners'}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-200 truncate" title={absorbName}>
                  {absorbName}
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                    {absorbWebsite || 'No website'}
                  </span>
                  {absorbHQ && absorbHQ !== 'Unknown' && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                      {absorbHQ}
                    </span>
                  )}
                </div>
                {absorbTypes && absorbTypes.length > 0 && (
                  <div className="text-[11px] text-slate-500 truncate">
                    {absorbTypes.join(' · ')}
                  </div>
                )}
              </div>
            </div>

            {/* Enriched fields summary */}
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
              <span className="truncate">
                Fields carried into Primary:{' '}
                <span className="text-slate-200 font-medium">{liveMergedFields.join(', ')}</span>
              </span>
              {keepPartners + absorbPartners > 0 && (
                <span className="inline-flex items-center gap-1 text-slate-400 shrink-0 ml-2 tabular-nums">
                  <Users className="w-3 h-3" />
                  All contacts preserved
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-white tracking-tight">
              Batch Clean Up & Deduplication
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Review detected field fixes and duplicate matches. Select all or choose specific items to apply and save.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close Batch Clean Up modal"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {isRunning ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-4 text-center">
              <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Scanning Investor Directory...
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md">
                  Checking malformed syntax, canonical stages, verified domains, and exact brand stems across{' '}
                  <span className="font-mono tabular-nums text-slate-200">{investors.length.toLocaleString()}</span> records.
                </p>
              </div>
            </div>
          ) : result ? (
            <>
              {/* Applied Confirmation Banner */}
              {appliedSummary && (
                <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-4 flex items-center gap-3 text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                  <div className="flex-1 text-xs">
                    <span className="font-semibold text-sm block text-emerald-100">
                      Selected Clean Up Saved to Firestore
                    </span>
                    Applied{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {appliedSummary.appliedCorrectionsCount}
                    </span>{' '}
                    field fixes across{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {appliedSummary.appliedInvestorsCorrectedCount}
                    </span>{' '}
                    funds and merged{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {appliedSummary.appliedMergesCount}
                    </span>{' '}
                    approved duplicates ({appliedSummary.modifiedDocsWritten} records written).
                  </div>
                </div>
              )}

              {/* Inline Save Error Banner */}
              {saveError && (
                <div className="bg-red-500/15 border border-red-500/30 rounded-xl p-4 flex items-start gap-3 text-red-200">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-red-400 mt-0.5" />
                  <div className="flex-1 text-xs">
                    <span className="font-semibold text-sm block text-red-100">
                      Error Saving Selected Changes
                    </span>
                    {saveError}
                  </div>
                </div>
              )}

              {/* 4-Column Live KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-800/50 border border-slate-700/60 p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 mb-1">
                    <span className="text-xs font-medium">Total Scanned</span>
                    <Database className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-2xl font-bold text-white font-mono tabular-nums">
                    {result.totalRecordsProcessed.toLocaleString()}
                  </div>
                  <span className="text-[11px] text-slate-400">Directory records</span>
                </div>

                <div className="bg-slate-800/50 border border-slate-700/60 p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-slate-300 mb-1">
                    <span className="text-xs font-medium">Corrections Selected</span>
                    <Wrench className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="text-2xl font-bold text-indigo-300 font-mono tabular-nums">
                    {selectedCorrectionIds.size.toLocaleString()}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}/ {result.totalCorrectionsCount.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Across {result.investorsCorrectedCount.toLocaleString()} funds
                  </span>
                </div>

                <div className="bg-slate-800/50 border border-slate-700/60 p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-slate-300 mb-1">
                    <span className="text-xs font-medium">Merges Selected</span>
                    <GitMerge className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold text-amber-300 font-mono tabular-nums">
                    {selectedMergeIds.size.toLocaleString()}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}/ {result.deduplicatedCount.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {result.highConfidenceMergesCount} high-conf · {result.reviewMergesCount} review
                  </span>
                </div>

                <div className="bg-slate-800/50 border border-slate-700/60 p-3.5 rounded-xl">
                  <div className="flex items-center justify-between text-slate-300 mb-1">
                    <span className="text-xs font-medium">Resulting Catalog</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold text-emerald-300 font-mono tabular-nums">
                    {(result.totalRecordsProcessed - selectedMergeIds.size).toLocaleString()}
                  </div>
                  <span className="text-[11px] text-slate-400">After selected merges</span>
                </div>
              </div>

              {/* Main Review Panel */}
              <div className="border border-slate-800 rounded-xl bg-slate-950/40 overflow-hidden">
                {/* Tab & Search Bar */}
                <div className="p-4 border-b border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <FileCheck className="w-4 h-4 text-indigo-400" />
                      <span>Proposed Actions</span>
                    </div>

                    {/* Segmented Filter Tabs */}
                    <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          activeTab === 'all'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        All ({(result.totalCorrectionsCount + result.deduplicatedCount).toLocaleString()})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('merges')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          activeTab === 'merges'
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Deduplications ({selectedMergeIds.size}/{result.deduplicatedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('corrections')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          activeTab === 'corrections'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Corrections ({selectedCorrectionIds.size}/{result.totalCorrectionsCount})
                      </button>
                    </div>
                  </div>

                  {/* Search + Bulk Selection Controls */}
                  <div className="flex flex-col md:flex-row md:items-center gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search firms, domains, fields, or match reasons..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(activeTab === 'all' || activeTab === 'merges') && result.deduplicatedCount > 0 && (
                        <div className="flex items-center gap-1 p-0.5 bg-slate-900 border border-slate-800 rounded-lg">
                          {(['all', 'high', 'review'] as const).map(tier => (
                            <button
                              key={tier}
                              type="button"
                              onClick={() => setConfidenceFilter(tier)}
                              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                                confidenceFilter === tier
                                  ? 'bg-slate-700 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {tier === 'all' ? 'All Matches' : tier === 'high' ? 'High Conf' : 'Needs Review'}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleSelectAllVisible}
                        disabled={isSaving || Boolean(appliedSummary) || visibleTotalCount === 0}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap disabled:opacity-40"
                      >
                        Select All
                      </button>

                      {result.reviewMergesCount > 0 && (
                        <button
                          type="button"
                          onClick={handleSelectHighConfidenceOnly}
                          disabled={isSaving || Boolean(appliedSummary)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-emerald-300 transition-colors whitespace-nowrap disabled:opacity-40"
                          title="Select all field fixes and high-confidence duplicates only; uncheck items marked Needs Review"
                        >
                          High Confidence Only
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleDeselectAllVisible}
                        disabled={isSaving || Boolean(appliedSummary) || visibleSelectedCount === 0}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap disabled:opacity-40"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>

                  {/* Live Selection Status Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-0.5">
                    <span className="tabular-nums">
                      Showing <strong className="text-slate-200">{visibleTotalCount.toLocaleString()}</strong> items ·{' '}
                      <strong className="text-indigo-300">{visibleSelectedCount.toLocaleString()}</strong> selected in this view
                    </span>
                    {result.reviewMergesCount > 0 && (
                      <span className="text-amber-300/90">
                        Items marked Needs Review are unchecked by default — review websites before approving.
                      </span>
                    )}
                  </div>
                </div>

                {/* Scrollable Action List */}
                <div className="max-h-[46vh] overflow-y-auto p-4 space-y-4">
                  {/* Duplicate Candidates Section */}
                  {(activeTab === 'all' || activeTab === 'merges') && (
                    <div className="space-y-2.5">
                      {activeTab === 'all' && result.deduplicatedCount > 0 && (
                        <div className="flex items-center justify-between px-0.5">
                          <h4 className="text-xs font-semibold text-amber-300">
                            Duplicate Merge Candidates ({filteredMerges.length})
                          </h4>
                        </div>
                      )}

                      {filteredMerges.length === 0 ? (
                        activeTab === 'merges' ? (
                          <div className="py-8 text-center text-xs text-slate-400">
                            {result.deduplicatedCount === 0 ? (
                              <span className="inline-flex items-center gap-2 text-emerald-400">
                                <CheckCircle2 className="w-4 h-4" />
                                No duplicate investor firms detected across {result.totalRecordsProcessed.toLocaleString()} records.
                              </span>
                            ) : (
                              'No duplicate candidates match your current filter.'
                            )}
                          </div>
                        ) : null
                      ) : (
                        filteredMerges.map(renderMergeRow)
                      )}
                    </div>
                  )}

                  {/* Field Corrections Section */}
                  {(activeTab === 'all' || activeTab === 'corrections') && (
                    <div className="space-y-2">
                      {activeTab === 'all' && result.totalCorrectionsCount > 0 && (
                        <div className="flex items-center justify-between px-0.5 pt-1">
                          <h4 className="text-xs font-semibold text-indigo-300">
                            Field Corrections ({filteredCorrections.length})
                          </h4>
                        </div>
                      )}

                      {filteredCorrections.length === 0 && result.totalCorrectionsCount > 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400">
                          No corrections match your search query.
                        </div>
                      ) : filteredCorrections.length === 0 && result.totalCorrectionsCount === 0 ? (
                        <div className="py-6 text-center text-xs text-emerald-400 flex items-center justify-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          Zero field syntax inconsistencies detected across all records.
                        </div>
                      ) : (
                        filteredCorrections.map(item => {
                          const isChecked = selectedCorrectionIds.has(item.id);
                          return (
                            <div
                              key={item.id}
                              onClick={() => !isSaving && !appliedSummary && toggleCorrection(item.id)}
                              className={`rounded-lg border p-3 text-xs transition-colors cursor-pointer ${
                                isChecked
                                  ? 'bg-slate-900/90 border-indigo-500/50'
                                  : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 opacity-75'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    toggleCorrection(item.id);
                                  }}
                                  disabled={isSaving || Boolean(appliedSummary)}
                                  aria-label={`${isChecked ? 'Deselect' : 'Select'} ${item.correction.field} fix for ${item.investorName}`}
                                  className="mt-0.5 shrink-0 text-slate-300 hover:text-white disabled:opacity-50"
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-indigo-400" />
                                  ) : (
                                    <Square className="w-4 h-4 text-slate-500" />
                                  )}
                                </button>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-semibold text-white truncate">
                                        {item.investorName}
                                      </span>
                                      <span className="text-slate-600" aria-hidden="true">·</span>
                                      <span className="font-mono text-[11px] text-indigo-300">
                                        {item.correction.field}
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-slate-400">
                                      {item.correction.reason}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <div className="bg-red-950/25 border border-red-900/40 rounded px-2.5 py-1 text-[11px] font-mono text-red-300 flex items-center gap-1.5 overflow-hidden">
                                      <span className="text-red-400 text-[10px] font-sans font-semibold shrink-0">
                                        Before:
                                      </span>
                                      <span className="truncate">{item.correction.before}</span>
                                    </div>
                                    <div className="bg-emerald-950/25 border border-emerald-900/40 rounded px-2.5 py-1 text-[11px] font-mono text-emerald-300 flex items-center gap-1.5 overflow-hidden">
                                      <span className="text-emerald-400 text-[10px] font-sans font-semibold shrink-0">
                                        After:
                                      </span>
                                      <span className="truncate font-semibold">{item.correction.after}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}

          {/* Saving Progress Bar */}
          {isSaving && (
            <div className="bg-slate-800/80 border border-slate-700 p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-2 font-semibold">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  Saving selected updates to Firestore in chunked batches...
                </span>
                <span className="font-mono tabular-nums text-indigo-300 font-bold">
                  {saveProgress}%
                </span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-700">
                <div
                  className="bg-indigo-500 h-full transition-all duration-200"
                  style={{ width: `${saveProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            {appliedSummary ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> Selected changes saved to Firestore.
              </span>
            ) : (
              <span>
                Writes only modified records in safe batches under 400 operations. Unchecked items are left untouched.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {appliedSummary ? 'Close' : 'Cancel'}
            </button>

            {!appliedSummary && (
              <button
                type="button"
                onClick={handleApplyCleanUp}
                disabled={isSaving || isRunning || !result || totalSelectedActions === 0}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Apply & Save Selected ({selectedCorrectionIds.size} Fixes, {selectedMergeIds.size} Merges)
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
