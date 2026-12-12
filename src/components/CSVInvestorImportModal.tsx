import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  Download,
  ChevronDown,
  ChevronRight,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  GitMerge,
  FileDown,
  Users,
  Building2,
  Link2,
} from 'lucide-react';
import { writeBatch, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Investor } from '../types';
import { useAuth } from '../lib/auth';
import { logAuditEvent } from '../lib/auditLogger';
import { saveLocalCachedInvestors } from '../lib/investorStorage';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import {
  autoMapInvestorHeaders,
  autoMapPartnerHeaders,
  buildPartnerCommitInvestors,
  downloadInvestorImportTemplateCSV,
  downloadPartnerImportTemplateCSV,
  DuplicateStrategy,
  exportPartnerVerificationIssuesCSV,
  exportVerificationIssuesCSV,
  getSampleValuesForHeader,
  INVESTOR_FIELD_DEFINITIONS,
  INVESTOR_FIELD_GROUPS,
  InvestorFieldGroup,
  InvestorFieldKey,
  MappingConfidence,
  parseInvestorUploadFile,
  PARTNER_FIELD_DEFINITIONS,
  PARTNER_FIELD_GROUPS,
  PartnerDuplicateStrategy,
  PartnerFieldGroup,
  PartnerFieldKey,
  stripUndefinedDeep,
  UnmatchedFirmPolicy,
  VerifiedInvestorRow,
  VerifiedPartnerRow,
  verifyMappedInvestorRows,
  verifyMappedPartnerRows,
} from '../lib/investorExportImport';

interface CSVInvestorImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (newInvestors: Investor[]) => void;
  existingInvestorsCount: number;
  existingInvestors?: Investor[];
  initialMode?: 'firms' | 'partners';
}

type ImportMode = 'firms' | 'partners';
type WizardStep = 'upload' | 'map' | 'verify' | 'importing' | 'done';
type VerifyFilter = 'all' | 'new' | 'updates' | 'unmatched' | 'warnings' | 'errors';

const STEP_LABELS: { id: WizardStep; num: number; label: string }[] = [
  { id: 'upload', num: 1, label: 'Upload File' },
  { id: 'map', num: 2, label: 'Map Fields' },
  { id: 'verify', num: 3, label: 'Verify Data' },
  { id: 'done', num: 4, label: 'Import' },
];

export function CSVInvestorImportModal({
  isOpen,
  onClose,
  onImportComplete,
  existingInvestorsCount,
  existingInvestors = [],
  initialMode = 'firms',
}: CSVInvestorImportModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<ImportMode>(initialMode);
  const [step, setStep] = useState<WizardStep>('upload');
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState<'csv' | 'tsv' | 'json'>('csv');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [parseError, setParseError] = useState('');

  // Firm Mapping state
  const [firmMapping, setFirmMapping] = useState<Partial<Record<InvestorFieldKey, string>>>({});
  const [firmConfidence, setFirmConfidence] = useState<Partial<Record<InvestorFieldKey, MappingConfidence>>>({});
  const [activeFirmGroup, setActiveFirmGroup] = useState<'all' | InvestorFieldGroup>('all');

  // Partner Mapping state
  const [partnerMapping, setPartnerMapping] = useState<Partial<Record<PartnerFieldKey, string>>>({});
  const [partnerConfidence, setPartnerConfidence] = useState<Partial<Record<PartnerFieldKey, MappingConfidence>>>({});
  const [activePartnerGroup, setActivePartnerGroup] = useState<'all' | PartnerFieldGroup>('all');

  const [fieldSearch, setFieldSearch] = useState('');

  // Verification state
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('merge_fill_missing');
  const [partnerStrategy, setPartnerStrategy] = useState<PartnerDuplicateStrategy>('merge_fill_missing');
  const [unmatchedFirmPolicy, setUnmatchedFirmPolicy] = useState<UnmatchedFirmPolicy>('skip_unmatched');
  const [verifyFilter, setVerifyFilter] = useState<VerifyFilter>('all');
  const [verifySearch, setVerifySearch] = useState('');
  const [excludedRowIndexes, setExcludedRowIndexes] = useState<Set<number>>(new Set());
  const [expandedRowIndexes, setExpandedRowIndexes] = useState<Set<number>>(new Set());

  // Import progress & result state
  const [importProgress, setImportProgress] = useState(0);
  const [importTotal, setImportTotal] = useState(0);
  const [importResult, setImportResult] = useState<{
    mode: ImportMode;
    added: number;
    updated: number;
    skipped: number;
    firmsAffected?: number;
    newFirmsCreated?: number;
    firestoreWarning?: string;
  } | null>(null);

  const resetUploadState = () => {
    setStep('upload');
    setFileName('');
    setRawHeaders([]);
    setRawRows([]);
    setParseError('');
    setFirmMapping({});
    setFirmConfidence({});
    setPartnerMapping({});
    setPartnerConfidence({});
    setActiveFirmGroup('all');
    setActivePartnerGroup('all');
    setFieldSearch('');
    setDuplicateStrategy('merge_fill_missing');
    setPartnerStrategy('merge_fill_missing');
    setUnmatchedFirmPolicy('skip_unmatched');
    setVerifyFilter('all');
    setVerifySearch('');
    setExcludedRowIndexes(new Set());
    setExpandedRowIndexes(new Set());
    setImportProgress(0);
    setImportTotal(0);
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetUploadState();
    setMode(initialMode);
    onClose();
  };

  const handleSwitchMode = (nextMode: ImportMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    resetUploadState();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const processUploadedFile = async (file: File) => {
    setParseError('');
    try {
      const parsed = await parseInvestorUploadFile(file);
      setFileName(parsed.fileName);
      setFileFormat(parsed.fileFormat);
      setRawHeaders(parsed.headers);
      setRawRows(parsed.rows);

      if (mode === 'firms') {
        const auto = autoMapInvestorHeaders(parsed.headers, parsed.rows);
        setFirmMapping(auto.mapping);
        setFirmConfidence(auto.confidence);
      } else {
        const auto = autoMapPartnerHeaders(parsed.headers, parsed.rows);
        setPartnerMapping(auto.mapping);
        setPartnerConfidence(auto.confidence);
      }

      setExcludedRowIndexes(new Set());
      setExpandedRowIndexes(new Set());
      setVerifyFilter('all');
      setStep('map');
    } catch (err: any) {
      setParseError(err?.message || 'Unable to read the uploaded file.');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
  };

  const handleFirmMappingChange = (fieldKey: InvestorFieldKey, headerValue: string) => {
    setFirmMapping((prev) => {
      const next = { ...prev };
      if (!headerValue) delete next[fieldKey];
      else next[fieldKey] = headerValue;
      return next;
    });
    setFirmConfidence((prev) => ({
      ...prev,
      [fieldKey]: headerValue ? 'manual' : 'unmapped',
    }));
  };

  const handlePartnerMappingChange = (fieldKey: PartnerFieldKey, headerValue: string) => {
    setPartnerMapping((prev) => {
      const next = { ...prev };
      if (!headerValue) delete next[fieldKey];
      else next[fieldKey] = headerValue;
      return next;
    });
    setPartnerConfidence((prev) => ({
      ...prev,
      [fieldKey]: headerValue ? 'manual' : 'unmapped',
    }));
  };

  const handleResetAutoMap = () => {
    if (mode === 'firms') {
      const auto = autoMapInvestorHeaders(rawHeaders, rawRows);
      setFirmMapping(auto.mapping);
      setFirmConfidence(auto.confidence);
    } else {
      const auto = autoMapPartnerHeaders(rawHeaders, rawRows);
      setPartnerMapping(auto.mapping);
      setPartnerConfidence(auto.confidence);
    }
  };

  const mappedHeaderSet = useMemo(() => {
    const activeMap = mode === 'firms' ? firmMapping : partnerMapping;
    return new Set(Object.values(activeMap).filter(Boolean) as string[]);
  }, [mode, firmMapping, partnerMapping]);

  const unmappedHeaders = useMemo(() => {
    return rawHeaders.filter((h) => !mappedHeaderSet.has(h));
  }, [rawHeaders, mappedHeaderSet]);

  const mappedFieldCount = useMemo(() => {
    const activeMap = mode === 'firms' ? firmMapping : partnerMapping;
    return Object.values(activeMap).filter(Boolean).length;
  }, [mode, firmMapping, partnerMapping]);

  const filteredFirmFieldDefs = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    return INVESTOR_FIELD_DEFINITIONS.filter((def) => {
      if (activeFirmGroup !== 'all' && def.group !== activeFirmGroup) return false;
      if (!q) return true;
      return (
        def.label.toLowerCase().includes(q) ||
        def.key.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q)
      );
    });
  }, [activeFirmGroup, fieldSearch]);

  const filteredPartnerFieldDefs = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    return PARTNER_FIELD_DEFINITIONS.filter((def) => {
      if (activePartnerGroup !== 'all' && def.group !== activePartnerGroup) return false;
      if (!q) return true;
      return (
        def.label.toLowerCase().includes(q) ||
        def.key.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q)
      );
    });
  }, [activePartnerGroup, fieldSearch]);

  // Firm verification report
  const firmVerificationReport = useMemo(() => {
    if (mode !== 'firms' || (step !== 'verify' && step !== 'importing' && step !== 'done')) return null;
    return verifyMappedInvestorRows(rawRows, firmMapping, existingInvestors, duplicateStrategy);
  }, [mode, step, rawRows, firmMapping, existingInvestors, duplicateStrategy]);

  // Partner verification report
  const partnerVerificationReport = useMemo(() => {
    if (mode !== 'partners' || (step !== 'verify' && step !== 'importing' && step !== 'done')) return null;
    return verifyMappedPartnerRows(rawRows, partnerMapping, existingInvestors, {
      partnerStrategy,
      unmatchedFirmPolicy,
    });
  }, [mode, step, rawRows, partnerMapping, existingInvestors, partnerStrategy, unmatchedFirmPolicy]);

  const filteredFirmRows = useMemo(() => {
    if (!firmVerificationReport) return [];
    const q = verifySearch.trim().toLowerCase();
    return firmVerificationReport.rows.filter((r) => {
      if (verifyFilter === 'new' && r.matchStatus !== 'new') return false;
      if (verifyFilter === 'updates' && r.matchStatus !== 'update_existing') return false;
      if (verifyFilter === 'warnings' && r.status !== 'warning') return false;
      if (verifyFilter === 'errors' && r.status !== 'error') return false;
      if (!q) return true;
      return (
        r.normalized.canonicalName.toLowerCase().includes(q) ||
        (r.normalized.headquarters || '').toLowerCase().includes(q) ||
        (r.matchedExistingName || '').toLowerCase().includes(q) ||
        r.issues.some((i) => i.message.toLowerCase().includes(q))
      );
    });
  }, [firmVerificationReport, verifyFilter, verifySearch]);

  const filteredPartnerRows = useMemo(() => {
    if (!partnerVerificationReport) return [];
    const q = verifySearch.trim().toLowerCase();
    return partnerVerificationReport.rows.filter((r) => {
      if (verifyFilter === 'new' && r.matchStatus !== 'new_partner') return false;
      if (verifyFilter === 'updates' && r.matchStatus !== 'update_partner') return false;
      if (verifyFilter === 'unmatched' && r.matchStatus !== 'unmatched_firm') return false;
      if (verifyFilter === 'warnings' && r.status !== 'warning') return false;
      if (verifyFilter === 'errors' && r.status !== 'error') return false;
      if (!q) return true;
      return (
        r.partner.name.toLowerCase().includes(q) ||
        (r.partner.title || '').toLowerCase().includes(q) ||
        (r.partner.email || '').toLowerCase().includes(q) ||
        r.inputFirmName.toLowerCase().includes(q) ||
        (r.matchedFirmName || '').toLowerCase().includes(q) ||
        r.issues.some((i) => i.message.toLowerCase().includes(q))
      );
    });
  }, [partnerVerificationReport, verifyFilter, verifySearch]);

  const firmCommitCandidates = useMemo(() => {
    if (!firmVerificationReport) return [];
    return firmVerificationReport.rows.filter((r) => {
      if (r.status === 'error') return false;
      if (excludedRowIndexes.has(r.rowIndex)) return false;
      if (r.matchStatus === 'duplicate_in_file') return false;
      if (r.matchStatus === 'update_existing' && duplicateStrategy === 'skip_existing') return false;
      return true;
    });
  }, [firmVerificationReport, excludedRowIndexes, duplicateStrategy]);

  const partnerCommitCandidates = useMemo(() => {
    if (!partnerVerificationReport) return [];
    return partnerVerificationReport.rows.filter((r) => {
      if (r.status === 'error') return false;
      if (excludedRowIndexes.has(r.rowIndex)) return false;
      if (r.matchStatus === 'duplicate_in_file') return false;
      if (r.matchStatus === 'unmatched_firm' && unmatchedFirmPolicy === 'skip_unmatched') return false;
      if (r.matchStatus === 'update_partner' && partnerStrategy === 'skip_existing') return false;
      return true;
    });
  }, [partnerVerificationReport, excludedRowIndexes, unmatchedFirmPolicy, partnerStrategy]);

  const canProceedFromMap = useMemo(() => {
    if (mode === 'firms') {
      return Boolean(firmMapping.canonicalName);
    }
    const hasPartnerName = Boolean(partnerMapping.partnerName);
    const hasFirmLinker = Boolean(
      partnerMapping.firmName ||
        partnerMapping.investorId ||
        partnerMapping.firmWebsite ||
        partnerMapping.email
    );
    return hasPartnerName && hasFirmLinker;
  }, [mode, firmMapping, partnerMapping]);

  const toggleExcludeRow = (rowIndex: number) => {
    setExcludedRowIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const toggleExpandRow = (rowIndex: number) => {
    setExpandedRowIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const persistRecordsToFirestoreAndCache = async (
    recordsToCommit: Investor[]
  ): Promise<string | undefined> => {
    let firestoreWarning: string | undefined;
    const BATCH_SIZE = 400;
    try {
      for (let i = 0; i < recordsToCommit.length; i += BATCH_SIZE) {
        const chunk = recordsToCommit.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        for (const inv of chunk) {
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
        }
        try {
          await batch.commit();
        } catch (fbErr: any) {
          try {
            handleFirestoreError(fbErr, OperationType.WRITE, 'investors');
          } catch {
            // Structured error already logged via handleFirestoreError
          }
          firestoreWarning =
            fbErr?.message ||
            'Cloud Firestore sync encountered a permission or connectivity issue; records were saved to your local catalog.';
          break;
        }
        setImportProgress(Math.min(recordsToCommit.length, i + chunk.length));
      }
    } catch (err: any) {
      firestoreWarning = err?.message || 'Unexpected error during cloud persistence.';
    }

    try {
      const mergedMap = new Map<string, Investor>();
      existingInvestors.forEach((inv) => mergedMap.set(inv.id, inv));
      recordsToCommit.forEach((inv) => mergedMap.set(inv.id, inv));
      saveLocalCachedInvestors(Array.from(mergedMap.values()));
    } catch (e) {
      console.warn('[CSVInvestorImportModal] Local cache update warning:', e);
    }

    return firestoreWarning;
  };

  const handleCommitImport = async () => {
    if (mode === 'firms') {
      if (!firmVerificationReport || firmCommitCandidates.length === 0) return;

      setStep('importing');
      setImportTotal(firmCommitCandidates.length);
      setImportProgress(0);

      const recordsToCommit: Investor[] = firmCommitCandidates.map((r) =>
        stripUndefinedDeep(r.matchStatus === 'update_existing' ? r.mergedPreview : r.normalized)
      );
      const addedCount = firmCommitCandidates.filter((r) => r.matchStatus === 'new').length;
      const updatedCount = firmCommitCandidates.filter((r) => r.matchStatus === 'update_existing').length;
      const skippedCount = firmVerificationReport.rows.length - firmCommitCandidates.length;

      const firestoreWarning = await persistRecordsToFirestoreAndCache(recordsToCommit);

      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@rainmaker.ai',
        category: 'DATA_CURATION',
        action: 'Verified Investor Upload Committed',
        details: `Imported ${recordsToCommit.length} verified investors from ${fileName} (${addedCount} new, ${updatedCount} updated, ${skippedCount} skipped; strategy: ${duplicateStrategy})`,
        status: firestoreWarning ? 'warning' : 'success',
      });

      setImportProgress(recordsToCommit.length);
      setImportResult({
        mode: 'firms',
        added: addedCount,
        updated: updatedCount,
        skipped: skippedCount,
        firestoreWarning,
      });
      setStep('done');
      onImportComplete(recordsToCommit);
      return;
    }

    // Partner Contacts Commit Mode
    if (!partnerVerificationReport || partnerCommitCandidates.length === 0) return;

    const commitBuild = buildPartnerCommitInvestors(partnerCommitCandidates, existingInvestors, {
      partnerStrategy,
      unmatchedFirmPolicy,
    });

    if (commitBuild.updatedInvestors.length === 0) return;

    setStep('importing');
    setImportTotal(commitBuild.updatedInvestors.length);
    setImportProgress(0);

    const firestoreWarning = await persistRecordsToFirestoreAndCache(commitBuild.updatedInvestors);
    const skippedCount = partnerVerificationReport.rows.length - partnerCommitCandidates.length;

    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Verified Partner Contacts Upload Committed',
      details: `Attached ${commitBuild.partnersAdded} new and ${commitBuild.partnersUpdated} updated partner contacts across ${commitBuild.updatedInvestors.length} investor firms from ${fileName} (${commitBuild.newFirmsCreated} new firm stubs, ${skippedCount} skipped)`,
      status: firestoreWarning ? 'warning' : 'success',
    });

    setImportProgress(commitBuild.updatedInvestors.length);
    setImportResult({
      mode: 'partners',
      added: commitBuild.partnersAdded,
      updated: commitBuild.partnersUpdated,
      skipped: skippedCount,
      firmsAffected: commitBuild.updatedInvestors.length,
      newFirmsCreated: commitBuild.newFirmsCreated,
      firestoreWarning,
    });
    setStep('done');
    onImportComplete(commitBuild.updatedInvestors);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'importing') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step]);

  if (!isOpen) return null;

  const activeStepNum =
    step === 'upload' ? 1 : step === 'map' ? 2 : step === 'verify' ? 3 : 4;

  const readyCount = mode === 'firms' ? firmCommitCandidates.length : partnerCommitCandidates.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'partners'
          ? 'Upload and Verify Partner Contacts'
          : 'Upload and Verify Investor Data'
      }
      onClick={() => {
        if (step !== 'importing') handleClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Top Header + Stepper */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              {mode === 'partners' ? (
                <Users className="w-4 h-4" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {mode === 'partners'
                  ? 'Upload & Verify Partner Contacts'
                  : 'Upload & Verify Investor Data'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {mode === 'partners'
                  ? `Bulk-upload decision makers, verify emails & LinkedIn URLs, and attach them to matching firms across ${(existingInvestors.length || existingInvestorsCount).toLocaleString()} investors.`
                  : `Map columns across all platform fields, validate anomalies & duplicates against ${(existingInvestors.length || existingInvestorsCount).toLocaleString()} live investors before importing.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <ol className="hidden md:flex items-center gap-2 text-xs">
              {STEP_LABELS.map((s, idx) => {
                const isDone = activeStepNum > s.num;
                const isCurrent = activeStepNum === s.num;
                return (
                  <React.Fragment key={s.id}>
                    <li className="flex items-center gap-1.5">
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isCurrent
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isDone ? '✓' : s.num}
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          isCurrent ? 'text-slate-900' : isDone ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {s.label}
                      </span>
                    </li>
                    {idx < STEP_LABELS.length - 1 && (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </React.Fragment>
                );
              })}
            </ol>

            <button
              type="button"
              onClick={handleClose}
              disabled={step === 'importing'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 cursor-pointer"
              aria-label="Close import modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 1: UPLOAD */}
          {step === 'upload' && (
            <div className="max-w-2xl mx-auto space-y-5 py-2">
              {/* Segmented Mode Toggle: Investor Firms vs. Partner Contacts */}
              <div className="p-1 bg-slate-100 rounded-xl border border-slate-200 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('firms')}
                  className={`py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                    mode === 'firms'
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Investor Firms (Full Schema)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('partners')}
                  className={`py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                    mode === 'partners'
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Partner Contacts (Attach to Firms)</span>
                </button>
              </div>

              {parseError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-slate-900 hover:bg-slate-50/70 rounded-2xl p-10 text-center cursor-pointer transition-all"
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center mx-auto mb-4">
                  {mode === 'partners' ? <Users className="w-6 h-6" /> : <Upload className="w-6 h-6" />}
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {mode === 'partners'
                    ? 'Drop a Partner / Decision-Maker contacts file here, or click to browse'
                    : 'Drop an investor spreadsheet or JSON archive here, or click to browse'}
                </div>
                <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                  {mode === 'partners' ? (
                    <>
                      Supports <span className="font-semibold text-slate-700">.CSV</span>,{' '}
                      <span className="font-semibold text-slate-700">.TSV</span>, and{' '}
                      <span className="font-semibold text-slate-700">.JSON</span> — automatically links
                      each partner to existing RainMaker firms by{' '}
                      <span className="font-semibold text-slate-700">Investor ID</span>,{' '}
                      <span className="font-semibold text-slate-700">Firm Name</span>,{' '}
                      <span className="font-semibold text-slate-700">Website</span>, or{' '}
                      <span className="font-semibold text-slate-700">Corporate Email Domain</span>.
                    </>
                  ) : (
                    <>
                      Supports <span className="font-semibold text-slate-700">.CSV</span>,{' '}
                      <span className="font-semibold text-slate-700">.TSV</span>, and{' '}
                      <span className="font-semibold text-slate-700">.JSON</span> — including PitchBook,
                      Crunchbase, Excel lists, or RainMaker&apos;s own full directory exports.
                    </>
                  )}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  Select File
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {mode === 'partners'
                      ? 'Need a partner contacts spreadsheet template?'
                      : 'Need a clean starting spreadsheet?'}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {mode === 'partners'
                      ? 'Download a pre-formatted Partner Contacts CSV template matching RainMaker’s Partner Export schema.'
                      : 'Download a pre-formatted CSV template with all recommended RainMaker investor and partner columns.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={
                    mode === 'partners'
                      ? downloadPartnerImportTemplateCSV
                      : downloadInvestorImportTemplateCSV
                  }
                  className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  {mode === 'partners' ? 'Partner Template CSV' : 'Investor Template CSV'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: MAP FIELDS (BOTH MODES) */}
          {step === 'map' && (
            <div className="space-y-4">
              {/* Top File Summary + Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-700 space-y-0.5">
                  <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                    <span>{fileName}</span>
                    <span className="text-[11px] font-mono uppercase text-slate-500">
                      {mode === 'partners' ? 'Partner Contacts' : 'Investor Firms'} · {fileFormat} ·{' '}
                      {rawRows.length.toLocaleString()} rows · {rawHeaders.length} columns
                    </span>
                  </div>
                  <div className="text-slate-500">
                    <span className="font-semibold text-emerald-700 tabular-nums">{mappedFieldCount}</span>{' '}
                    fields mapped ·{' '}
                    <span className="font-semibold text-slate-700 tabular-nums">{unmappedHeaders.length}</span>{' '}
                    source column(s) unmapped. Verify each mapping using the live sample values below.
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetAutoMap}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                    Re-Run Auto-Map
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'firms') {
                        setFirmMapping({});
                        setFirmConfidence({});
                      } else {
                        setPartnerMapping({});
                        setPartnerConfidence({});
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-600 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Group Filter Tabs + Field Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {mode === 'firms' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveFirmGroup('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          activeFirmGroup === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        All Fields ({INVESTOR_FIELD_DEFINITIONS.length})
                      </button>
                      {INVESTOR_FIELD_GROUPS.map((grp) => {
                        const countInGroup = INVESTOR_FIELD_DEFINITIONS.filter(
                          (f) => f.group === grp.id && firmMapping[f.key]
                        ).length;
                        return (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => setActiveFirmGroup(grp.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                              activeFirmGroup === grp.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {grp.label}
                            {countInGroup > 0 ? ` (${countInGroup})` : ''}
                          </button>
                        );
                      })}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setActivePartnerGroup('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          activePartnerGroup === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        All Fields ({PARTNER_FIELD_DEFINITIONS.length})
                      </button>
                      {PARTNER_FIELD_GROUPS.map((grp) => {
                        const countInGroup = PARTNER_FIELD_DEFINITIONS.filter(
                          (f) => f.group === grp.id && partnerMapping[f.key]
                        ).length;
                        return (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => setActivePartnerGroup(grp.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                              activePartnerGroup === grp.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {grp.label}
                            {countInGroup > 0 ? ` (${countInGroup})` : ''}
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>

                <div className="relative w-full sm:w-56 shrink-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fieldSearch}
                    onChange={(e) => setFieldSearch(e.target.value)}
                    placeholder="Filter target fields..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              {!canProceedFromMap && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {mode === 'firms' ? (
                      <>
                        Map the required <strong>Firm Name</strong> column before continuing to data verification.
                      </>
                    ) : (
                      <>
                        Map <strong>Partner Full Name</strong> plus at least one firm-linking column (
                        <strong>Firm Name</strong>, <strong>Investor ID</strong>,{' '}
                        <strong>Firm Website</strong>, or <strong>Direct Email</strong>) before verifying.
                      </>
                    )}
                  </span>
                </div>
              )}

              {/* Field Mapping Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-2.5 px-3.5 w-[28%]">RainMaker Field</th>
                        <th className="py-2.5 px-3.5 w-[28%]">Uploaded Column</th>
                        <th className="py-2.5 px-3.5 w-[12%]">Match</th>
                        <th className="py-2.5 px-3.5 w-[32%]">Live Sample Values</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(mode === 'firms' ? filteredFirmFieldDefs : filteredPartnerFieldDefs).map((field) => {
                        const selectedCol =
                          mode === 'firms'
                            ? firmMapping[field.key as InvestorFieldKey] || ''
                            : partnerMapping[field.key as PartnerFieldKey] || '';
                        const conf =
                          mode === 'firms'
                            ? firmConfidence[field.key as InvestorFieldKey] || (selectedCol ? 'manual' : 'unmapped')
                            : partnerConfidence[field.key as PartnerFieldKey] || (selectedCol ? 'manual' : 'unmapped');
                        const samples = getSampleValuesForHeader(rawRows, selectedCol, 2);

                        return (
                          <tr key={field.key} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 px-3.5 align-top">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <span>{field.label}</span>
                                {field.required && (
                                  <span className="text-[11px] font-medium text-rose-600">Required</span>
                                )}
                                {!field.required && field.recommended && (
                                  <span className="text-[11px] font-medium text-slate-400">Recommended</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                {field.description}
                              </div>
                            </td>

                            <td className="py-2.5 px-3.5 align-top">
                              <select
                                value={selectedCol}
                                onChange={(e) =>
                                  mode === 'firms'
                                    ? handleFirmMappingChange(field.key as InvestorFieldKey, e.target.value)
                                    : handlePartnerMappingChange(field.key as PartnerFieldKey, e.target.value)
                                }
                                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/15 ${
                                  selectedCol
                                    ? 'border-slate-300 bg-white text-slate-900'
                                    : field.required
                                      ? 'border-rose-300 bg-rose-50/40 text-slate-600'
                                      : 'border-slate-200 bg-slate-50 text-slate-500'
                                }`}
                              >
                                <option value="">— Do not import —</option>
                                {rawHeaders.map((h) => {
                                  const usedElsewhere = mappedHeaderSet.has(h) && selectedCol !== h;
                                  return (
                                    <option key={h} value={h}>
                                      {h}
                                      {usedElsewhere ? ' (mapped)' : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            </td>

                            <td className="py-2.5 px-3.5 align-top">
                              {conf === 'exact' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Exact
                                </span>
                              )}
                              {conf === 'fuzzy' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                                  <Sparkles className="w-3.5 h-3.5" /> Auto
                                </span>
                              )}
                              {conf === 'manual' && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                  Manual
                                </span>
                              )}
                              {conf === 'unmapped' && (
                                <span className="text-[11px] text-slate-400">—</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3.5 align-top">
                              {samples.length > 0 ? (
                                <div className="space-y-1">
                                  {samples.map((s, idx) => (
                                    <div
                                      key={idx}
                                      className="font-mono text-[11px] text-slate-700 bg-slate-50 border border-slate-200/70 rounded px-2 py-0.5 truncate max-w-xs"
                                      title={s}
                                    >
                                      {s}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">
                                  {selectedCol ? 'No non-empty values in preview' : `e.g. ${field.example}`}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Unmapped Source Columns Transparency Strip */}
              {unmappedHeaders.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-700 mb-1">
                    Unmapped Source Columns ({unmappedHeaders.length}) — ignored unless mapped above:
                  </div>
                  <div className="text-[11px] text-slate-500 leading-relaxed">
                    {unmappedHeaders.join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3A: VERIFY INVESTOR FIRMS */}
          {step === 'verify' && mode === 'firms' && firmVerificationReport && (
            <div className="space-y-4">
              {/* Verification KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-500">Ready to commit</div>
                  <div className="text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                    {firmCommitCandidates.length.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    of {firmVerificationReport.summary.total.toLocaleString()} rows
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-emerald-700">Net-new firms</div>
                  <div className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {firmVerificationReport.summary.newFirms.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Will be created</div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-700">Existing matches</div>
                  <div className="text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                    {firmVerificationReport.summary.updates.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Matched by ID / Name / URL</div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-amber-700">Warnings / fixes</div>
                  <div className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">
                    {firmVerificationReport.summary.warning.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {firmVerificationReport.summary.autoFixesCount.toLocaleString()} auto-normalized
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-rose-700">Blocking errors</div>
                  <div className="text-xl font-semibold text-rose-700 tabular-nums mt-0.5">
                    {firmVerificationReport.summary.error.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Auto-excluded on import</div>
                </div>
              </div>

              {/* Duplicate / Merge Policy Selector */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <GitMerge className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Existing Investor Merge Policy
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Controls how RainMaker handles uploaded rows that match an existing investor in the database.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'merge_fill_missing', label: 'Fill Missing Fields (Safe)' },
                      { id: 'merge_overwrite_mapped', label: 'Overwrite Mapped Fields' },
                      { id: 'skip_existing', label: 'Skip Existing Firms' },
                    ] as { id: DuplicateStrategy; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDuplicateStrategy(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        duplicateStrategy === opt.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter Tabs + Search + Export Verification Report */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${firmVerificationReport.summary.total})` },
                      { id: 'new', label: `New (${firmVerificationReport.summary.newFirms})` },
                      { id: 'updates', label: `Updates (${firmVerificationReport.summary.updates})` },
                      { id: 'warnings', label: `Warnings (${firmVerificationReport.summary.warning})` },
                      { id: 'errors', label: `Errors (${firmVerificationReport.summary.error})` },
                    ] as { id: VerifyFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setVerifyFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        verifyFilter === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 md:w-52">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={verifySearch}
                      onChange={(e) => setVerifySearch(e.target.value)}
                      placeholder="Search verified rows..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => exportVerificationIssuesCSV(firmVerificationReport)}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Report CSV
                  </button>
                </div>
              </div>

              {/* Verified Firm Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3 w-8"></th>
                        <th className="py-2.5 px-3 w-12">Row</th>
                        <th className="py-2.5 px-3">Firm &amp; Normalized Profile</th>
                        <th className="py-2.5 px-3">Database Match</th>
                        <th className="py-2.5 px-3">Verification</th>
                        <th className="py-2.5 px-3 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredFirmRows.slice(0, 200).map((row: VerifiedInvestorRow) => {
                        const isBlocked =
                          row.status === 'error' ||
                          row.matchStatus === 'duplicate_in_file' ||
                          (row.matchStatus === 'update_existing' && duplicateStrategy === 'skip_existing');
                        const isIncluded = !isBlocked && !excludedRowIndexes.has(row.rowIndex);
                        const isExpanded = expandedRowIndexes.has(row.rowIndex);

                        return (
                          <React.Fragment key={row.rowIndex}>
                            <tr
                              className={`transition-colors ${
                                !isIncluded ? 'bg-slate-50/70 opacity-65' : 'hover:bg-slate-50/70'
                              }`}
                            >
                              <td className="py-2.5 px-3 align-top">
                                <input
                                  type="checkbox"
                                  checked={isIncluded}
                                  disabled={isBlocked}
                                  onChange={() => toggleExcludeRow(row.rowIndex)}
                                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                              <td className="py-2.5 px-3 align-top font-mono text-slate-500 tabular-nums">
                                #{row.rowIndex}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                <div className="font-bold text-slate-900">
                                  {row.normalized.canonicalName}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {[
                                    row.normalized.investorTypes?.join(', '),
                                    row.normalized.headquarters,
                                    row.normalized.stages?.slice(0, 3).join(', '),
                                    row.normalized.initialCheckMin || row.normalized.initialCheckMax
                                      ? `$${(row.normalized.initialCheckMin || 0).toLocaleString()}–$${(
                                          row.normalized.initialCheckMax || 0
                                        ).toLocaleString()}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {row.matchStatus === 'new' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> New Firm
                                  </span>
                                )}
                                {row.matchStatus === 'update_existing' && (
                                  <div>
                                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
                                      <RefreshCw className="w-3 h-3" />
                                      {duplicateStrategy === 'skip_existing'
                                        ? 'Skipped (Exists)'
                                        : `Update (${row.changedFields.length} field${
                                            row.changedFields.length === 1 ? '' : 's'
                                          })`}
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                      Matched {row.matchedExistingName} ({row.matchedBy})
                                    </div>
                                  </div>
                                )}
                                {row.matchStatus === 'duplicate_in_file' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Duplicate in File
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {row.status === 'valid' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Verified
                                    {row.autoFixes.length > 0 ? ` · ${row.autoFixes.length} auto-fixed` : ''}
                                  </span>
                                )}
                                {row.status === 'warning' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    {row.issues.filter((i) => i.severity === 'warning').length} Warning(s)
                                  </span>
                                )}
                                {row.status === 'error' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    {row.issues.filter((i) => i.severity === 'error').length} Error(s)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                <button
                                  type="button"
                                  onClick={() => toggleExpandRow(row.rowIndex)}
                                  className="p-1 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                                  title="Inspect field verification details"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-slate-50/90">
                                <td colSpan={6} className="px-4 py-3 text-[11px] space-y-2 border-t border-slate-100">
                                  {row.issues.length > 0 && (
                                    <div className="space-y-1">
                                      <div className="font-semibold text-slate-700 text-[11px]">
                                        Verification checks
                                      </div>
                                      {row.issues.map((iss, iIdx) => (
                                        <div
                                          key={iIdx}
                                          className={`flex items-start gap-1.5 ${
                                            iss.severity === 'error'
                                              ? 'text-rose-700 font-semibold'
                                              : iss.severity === 'warning'
                                                ? 'text-amber-800'
                                                : 'text-slate-600'
                                          }`}
                                        >
                                          <span className="font-mono text-[10px] shrink-0">
                                            [{iss.severity}]
                                          </span>
                                          <span>{iss.message}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {row.autoFixes.length > 0 && (
                                    <div className="space-y-0.5">
                                      <div className="font-semibold text-emerald-700 text-[11px]">
                                        Auto-normalizations applied
                                      </div>
                                      {row.autoFixes.map((fix, fIdx) => (
                                        <div key={fIdx} className="text-emerald-800">
                                          • {fix}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {row.matchStatus === 'update_existing' && (
                                    <div>
                                      <span className="font-semibold text-slate-800 text-[11px]">
                                        Fields to update on {row.matchedExistingName}:{' '}
                                      </span>
                                      <span className="text-slate-700 font-mono">
                                        {row.changedFields.length > 0
                                          ? row.changedFields.join(', ')
                                          : 'No field changes under current merge policy'}
                                      </span>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3B: VERIFY PARTNER CONTACTS */}
          {step === 'verify' && mode === 'partners' && partnerVerificationReport && (
            <div className="space-y-4">
              {/* Partner Verification KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-500">Ready to attach</div>
                  <div className="text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                    {partnerCommitCandidates.length.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    across {partnerVerificationReport.summary.matchedFirmsCount.toLocaleString()} firms
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-emerald-700">New partners</div>
                  <div className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {partnerVerificationReport.summary.newPartners.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Added to matched firms</div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-700">Partner updates</div>
                  <div className="text-xl font-semibold text-slate-900 tabular-nums mt-0.5">
                    {partnerVerificationReport.summary.updatedPartners.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Matched by email / name</div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-amber-700">Unmatched firms</div>
                  <div className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">
                    {partnerVerificationReport.summary.unmatchedFirms.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Not in RainMaker yet</div>
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-medium text-rose-700">Blocking errors</div>
                  <div className="text-xl font-semibold text-rose-700 tabular-nums mt-0.5">
                    {partnerVerificationReport.summary.error.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500">Auto-excluded on import</div>
                </div>
              </div>

              {/* Partner Policies: Unmatched Firms + Existing Partners */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2">
                    <Link2 className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">Unmatched Firm Policy</div>
                      <p className="text-[11px] text-slate-500">
                        Choose what happens when a partner&apos;s firm is not found in RainMaker.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'skip_unmatched', label: 'Skip Unmatched Firms (Safe)' },
                        { id: 'create_firm_stub', label: 'Create Firm Stub & Attach' },
                      ] as { id: UnmatchedFirmPolicy; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUnmatchedFirmPolicy(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          unmatchedFirmPolicy === opt.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200/80 pt-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2">
                    <GitMerge className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">Existing Partner Merge Policy</div>
                      <p className="text-[11px] text-slate-500">
                        Controls how matching partner contacts on the same firm are updated.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'merge_fill_missing', label: 'Fill Missing Fields (Safe)' },
                        { id: 'merge_overwrite_mapped', label: 'Overwrite Mapped Fields' },
                        { id: 'skip_existing', label: 'Skip Existing Partners' },
                      ] as { id: PartnerDuplicateStrategy; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPartnerStrategy(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          partnerStrategy === opt.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Filter Tabs + Search + Report Download */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${partnerVerificationReport.summary.total})` },
                      { id: 'new', label: `New (${partnerVerificationReport.summary.newPartners})` },
                      { id: 'updates', label: `Updates (${partnerVerificationReport.summary.updatedPartners})` },
                      { id: 'unmatched', label: `Unmatched (${partnerVerificationReport.summary.unmatchedFirms})` },
                      { id: 'warnings', label: `Warnings (${partnerVerificationReport.summary.warning})` },
                      { id: 'errors', label: `Errors (${partnerVerificationReport.summary.error})` },
                    ] as { id: VerifyFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setVerifyFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        verifyFilter === tab.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 md:w-52">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={verifySearch}
                      onChange={(e) => setVerifySearch(e.target.value)}
                      placeholder="Search contacts or firms..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => exportPartnerVerificationIssuesCSV(partnerVerificationReport)}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Report CSV
                  </button>
                </div>
              </div>

              {/* Verified Partner Contacts Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3 w-8"></th>
                        <th className="py-2.5 px-3 w-12">Row</th>
                        <th className="py-2.5 px-3">Partner Contact</th>
                        <th className="py-2.5 px-3">Target Investor Firm</th>
                        <th className="py-2.5 px-3">Verification</th>
                        <th className="py-2.5 px-3 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPartnerRows.slice(0, 200).map((row: VerifiedPartnerRow) => {
                        const isBlocked =
                          row.status === 'error' ||
                          row.matchStatus === 'duplicate_in_file' ||
                          (row.matchStatus === 'unmatched_firm' && unmatchedFirmPolicy === 'skip_unmatched') ||
                          (row.matchStatus === 'update_partner' && partnerStrategy === 'skip_existing');
                        const isIncluded = !isBlocked && !excludedRowIndexes.has(row.rowIndex);
                        const isExpanded = expandedRowIndexes.has(row.rowIndex);

                        return (
                          <React.Fragment key={row.rowIndex}>
                            <tr
                              className={`transition-colors ${
                                !isIncluded ? 'bg-slate-50/70 opacity-65' : 'hover:bg-slate-50/70'
                              }`}
                            >
                              <td className="py-2.5 px-3 align-top">
                                <input
                                  type="checkbox"
                                  checked={isIncluded}
                                  disabled={isBlocked}
                                  onChange={() => toggleExcludeRow(row.rowIndex)}
                                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer disabled:cursor-not-allowed"
                                />
                              </td>
                              <td className="py-2.5 px-3 align-top font-mono text-slate-500 tabular-nums">
                                #{row.rowIndex}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                <div className="font-bold text-slate-900">
                                  {row.partner.name}
                                  {row.partner.isLeadPartner ? ' · Lead' : ''}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {[row.partner.title, row.partner.email, row.partner.focusAreas?.slice(0, 2).join(', ')]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {row.matchedFirmName ? (
                                  <div>
                                    <div className="font-semibold text-slate-900 flex items-center gap-1">
                                      <Link2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                      <span>{row.matchedFirmName}</span>
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {row.matchStatus === 'update_partner'
                                        ? `Update partner (${row.changedFields.length} field${row.changedFields.length === 1 ? '' : 's'})`
                                        : 'Attach new partner'}{' '}
                                      · matched via {row.matchedFirmBy?.replace('_', ' ')}
                                    </div>
                                  </div>
                                ) : row.matchStatus === 'duplicate_in_file' ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Duplicate in File
                                  </span>
                                ) : (
                                  <div>
                                    <div className="font-semibold text-amber-800">
                                      {row.inputFirmName || 'No Firm Identified'}
                                    </div>
                                    <div className="text-[11px] text-amber-700">
                                      {unmatchedFirmPolicy === 'create_firm_stub'
                                        ? 'Will create new firm stub'
                                        : 'Unmatched (will skip)'}
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {row.status === 'valid' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Verified
                                    {row.autoFixes.length > 0 ? ` · ${row.autoFixes.length} auto-fixed` : ''}
                                  </span>
                                )}
                                {row.status === 'warning' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    {row.issues.filter((i) => i.severity === 'warning').length} Warning(s)
                                  </span>
                                )}
                                {row.status === 'error' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    {row.issues.filter((i) => i.severity === 'error').length} Error(s)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                <button
                                  type="button"
                                  onClick={() => toggleExpandRow(row.rowIndex)}
                                  className="p-1 rounded hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                                  title="Inspect contact verification details"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-slate-50/90">
                                <td colSpan={6} className="px-4 py-3 text-[11px] space-y-2 border-t border-slate-100">
                                  {row.issues.length > 0 && (
                                    <div className="space-y-1">
                                      <div className="font-semibold text-slate-700 text-[11px]">
                                        Verification checks
                                      </div>
                                      {row.issues.map((iss, iIdx) => (
                                        <div
                                          key={iIdx}
                                          className={`flex items-start gap-1.5 ${
                                            iss.severity === 'error'
                                              ? 'text-rose-700 font-semibold'
                                              : iss.severity === 'warning'
                                                ? 'text-amber-800'
                                                : 'text-slate-600'
                                          }`}
                                        >
                                          <span className="font-mono text-[10px] shrink-0">
                                            [{iss.severity}]
                                          </span>
                                          <span>{iss.message}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {row.autoFixes.length > 0 && (
                                    <div className="space-y-0.5">
                                      <div className="font-semibold text-emerald-700 text-[11px]">
                                        Auto-normalizations applied
                                      </div>
                                      {row.autoFixes.map((fix, fIdx) => (
                                        <div key={fIdx} className="text-emerald-800">
                                          • {fix}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-slate-600">
                                    <div>
                                      <span className="font-semibold text-slate-800">LinkedIn: </span>
                                      {row.partner.linkedInUrl || '—'}
                                    </div>
                                    <div>
                                      <span className="font-semibold text-slate-800">Stages: </span>
                                      {row.partner.stages?.join(', ') || '—'}
                                    </div>
                                    <div>
                                      <span className="font-semibold text-slate-800">Notable Deals: </span>
                                      {row.partner.notableInvestments?.join(', ') || '—'}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4A: IMPORTING */}
          {step === 'importing' && (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 className="w-10 h-10 text-slate-900 animate-spin" />
              <div>
                <div className="text-base font-bold text-slate-900">
                  {mode === 'partners'
                    ? 'Attaching Verified Partner Contacts...'
                    : 'Committing Verified Investor Records...'}
                </div>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Saved {importProgress.toLocaleString()} of {importTotal.toLocaleString()} investor
                  documents to RainMaker.
                </p>
              </div>
              <div className="w-72 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-slate-900 transition-all duration-200"
                  style={{
                    width: `${importTotal > 0 ? Math.round((importProgress / importTotal) * 100) : 10}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* STEP 4B: DONE */}
          {step === 'done' && importResult && (
            <div className="py-10 max-w-lg mx-auto text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {importResult.mode === 'partners'
                    ? 'Partner Contacts Verified & Attached'
                    : 'Investor Verification & Import Complete'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {importResult.mode === 'partners' ? (
                    <>
                      Updated{' '}
                      <span className="font-semibold text-slate-700 tabular-nums">
                        {(importResult.firmsAffected || 0).toLocaleString()}
                      </span>{' '}
                      investor firm(s) with verified decision makers from{' '}
                      <span className="font-semibold text-slate-700">{fileName}</span>.
                    </>
                  ) : (
                    <>
                      Your verified investor records from{' '}
                      <span className="font-semibold text-slate-700">{fileName}</span> have been
                      merged into RainMaker.
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200 overflow-hidden text-left">
                <div className="p-3.5">
                  <div className="text-xs font-medium text-emerald-700">
                    {importResult.mode === 'partners' ? 'Partners added' : 'New added'}
                  </div>
                  <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {importResult.added.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-700">
                    {importResult.mode === 'partners' ? 'Partners updated' : 'Updated'}
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
                    {importResult.updated.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-xs font-medium text-slate-500">Skipped</div>
                  <div className="text-2xl font-semibold text-slate-700 tabular-nums mt-0.5">
                    {importResult.skipped.toLocaleString()}
                  </div>
                </div>
              </div>

              {importResult.firestoreWarning && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs text-left flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{importResult.firestoreWarning}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div>
            {step === 'map' && (
              <button
                type="button"
                onClick={resetUploadState}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Choose Different File
              </button>
            )}
            {step === 'verify' && (
              <button
                type="button"
                onClick={() => setStep('map')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Field Mapping
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step !== 'importing' && step !== 'done' && (
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            )}

            {step === 'map' && (
              <button
                type="button"
                disabled={!canProceedFromMap}
                onClick={() => {
                  setVerifyFilter('all');
                  setStep('verify');
                }}
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>{mode === 'partners' ? 'Verify Partner Matches' : 'Verify Mapped Data'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 'verify' && (
              <button
                type="button"
                disabled={readyCount === 0}
                onClick={handleCommitImport}
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed tabular-nums"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {mode === 'partners'
                    ? `Attach ${readyCount.toLocaleString()} Verified Partner${readyCount === 1 ? '' : 's'}`
                    : `Import ${readyCount.toLocaleString()} Verified Investor${readyCount === 1 ? '' : 's'}`}
                </span>
              </button>
            )}

            {step === 'done' && (
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CSVInvestorImportModal;
