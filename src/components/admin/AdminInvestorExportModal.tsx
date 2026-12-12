import React, { useMemo, useState } from 'react';
import {
  X,
  Download,
  FileSpreadsheet,
  FileJson,
  Users,
  CheckCircle2,
  Database,
  FileDown,
  ShieldCheck,
} from 'lucide-react';
import { Company, Investor } from '../../types';
import {
  downloadInvestorImportTemplateCSV,
  downloadPartnerImportTemplateCSV,
  exportAllInvestorsFullCSV,
  exportAllInvestorsFullJSON,
  exportInvestorPartnersCSV,
} from '../../lib/investorExportImport';
import { logAuditEvent } from '../../lib/auditLogger';
import { useAuth } from '../../lib/auth';

type ExportScope = 'all' | 'filtered' | 'selected';

interface AdminInvestorExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allInvestors: Investor[];
  filteredInvestors?: Investor[];
  selectedInvestors?: Investor[];
  activeCompany?: Company | null;
}

export default function AdminInvestorExportModal({
  isOpen,
  onClose,
  allInvestors,
  filteredInvestors,
  selectedInvestors,
  activeCompany,
}: AdminInvestorExportModalProps) {
  const { user } = useAuth();
  const hasFilteredSubset =
    Boolean(filteredInvestors) &&
    filteredInvestors!.length > 0 &&
    filteredInvestors!.length !== allInvestors.length;
  const hasSelectedSubset = Boolean(selectedInvestors) && selectedInvestors!.length > 0;

  const [scope, setScope] = useState<ExportScope>('all');
  const [lastExportBanner, setLastExportBanner] = useState<string | null>(null);

  const targetInvestors = useMemo(() => {
    if (scope === 'selected' && hasSelectedSubset) return selectedInvestors!;
    if (scope === 'filtered' && hasFilteredSubset) return filteredInvestors!;
    return allInvestors;
  }, [scope, allInvestors, filteredInvestors, selectedInvestors, hasFilteredSubset, hasSelectedSubset]);

  const stats = useMemo(() => {
    let partnerCount = 0;
    let dealsCount = 0;
    let withAiResearch = 0;
    let withNotes = 0;
    let withAnnouncements = 0;

    for (const inv of targetInvestors) {
      partnerCount += inv.partners?.length || 0;
      dealsCount += inv.historicalInvestments?.length || 0;
      if (inv.aiResearchSummary || (inv.aiResearchInsights && inv.aiResearchInsights.length > 0)) {
        withAiResearch++;
      }
      if (inv.notes && inv.notes.trim()) withNotes++;
      if (inv.latestAnnouncement && inv.latestAnnouncement.trim()) withAnnouncements++;
    }

    return {
      firms: targetInvestors.length,
      partnerCount,
      dealsCount,
      withAiResearch,
      withNotes,
      withAnnouncements,
    };
  }, [targetInvestors]);

  if (!isOpen) return null;

  const scopeLabel =
    scope === 'selected' ? 'selected' : scope === 'filtered' ? 'filtered' : 'all';

  const handleFullCSV = () => {
    if (targetInvestors.length === 0) return;
    const result = exportAllInvestorsFullCSV(targetInvestors, {
      activeCompany,
      exportedByEmail: user?.email,
      scopeLabel,
    });
    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Admin Full Investor Export (CSV)',
      details: `Exported ${result.recordCount} investors (all 54 platform fields) to ${result.filename}`,
      status: 'success',
    });
    setLastExportBanner(
      `Downloaded ${result.recordCount.toLocaleString()} complete investor records to ${result.filename}`
    );
  };

  const handleFullJSON = () => {
    if (targetInvestors.length === 0) return;
    const result = exportAllInvestorsFullJSON(targetInvestors, {
      activeCompany,
      exportedByEmail: user?.email,
      scopeLabel,
    });
    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Admin Full Investor Export (JSON)',
      details: `Exported ${result.recordCount} complete lossless investor records to ${result.filename}`,
      status: 'success',
    });
    setLastExportBanner(
      `Downloaded ${result.recordCount.toLocaleString()} lossless investor records to ${result.filename}`
    );
  };

  const handlePartnersCSV = () => {
    if (targetInvestors.length === 0) return;
    const result = exportInvestorPartnersCSV(targetInvestors, scopeLabel);
    logAuditEvent({
      actorUid: user?.uid || 'sys_admin',
      actorEmail: user?.email || 'admin@rainmaker.ai',
      category: 'DATA_CURATION',
      action: 'Admin Investor Partners Export (CSV)',
      details: `Exported ${result.partnerCount} partner contacts across ${targetInvestors.length} firms to ${result.filename}`,
      status: 'success',
    });
    setLastExportBanner(
      `Downloaded ${result.partnerCount.toLocaleString()} partner contacts to ${result.filename}`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                Export Investor Database
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Admin Full Schema
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Download every investor record including all associated contacts, deal history, AI briefs, notes, and audit metadata.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="Close export dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {lastExportBanner && (
            <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{lastExportBanner}</span>
            </div>
          )}

          {/* Scope Selector */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              1. Record Scope
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  scope === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">All Investors</div>
                <div className={`text-[11px] tabular-nums mt-0.5 ${scope === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
                  {allInvestors.length.toLocaleString()} total firms
                </div>
              </button>

              <button
                type="button"
                disabled={!hasFilteredSubset}
                onClick={() => setScope('filtered')}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                  !hasFilteredSubset
                    ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                    : scope === 'filtered'
                      ? 'border-slate-900 bg-slate-900 text-white cursor-pointer'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">Filtered View</div>
                <div className={`text-[11px] tabular-nums mt-0.5 ${scope === 'filtered' ? 'text-slate-300' : 'text-slate-500'}`}>
                  {hasFilteredSubset
                    ? `${filteredInvestors!.length.toLocaleString()} matching`
                    : 'No active filter'}
                </div>
              </button>

              <button
                type="button"
                disabled={!hasSelectedSubset}
                onClick={() => setScope('selected')}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                  !hasSelectedSubset
                    ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                    : scope === 'selected'
                      ? 'border-slate-900 bg-slate-900 text-white cursor-pointer'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">Selected Rows</div>
                <div className={`text-[11px] tabular-nums mt-0.5 ${scope === 'selected' ? 'text-slate-300' : 'text-slate-500'}`}>
                  {hasSelectedSubset
                    ? `${selectedInvestors!.length.toLocaleString()} selected`
                    : 'None selected'}
                </div>
              </button>
            </div>
          </div>

          {/* Live Data Coverage Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Included Platform Data Coverage
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {stats.firms.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">Investor Firms</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {stats.partnerCount.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">Partner Contacts</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {stats.dealsCount.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">Historical Deals</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {stats.withAiResearch.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">AI Briefs</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {stats.withAnnouncements.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">Recent News</div>
              </div>
            </div>
          </div>

          {/* Export Format Actions */}
          <div className="space-y-2.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              2. Choose Export Format
            </label>

            {/* Full CSV */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Full Directory CSV (All 54 Platform Fields)
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Excel-ready spreadsheet with every firm attribute, thesis, check range, AUM, portfolio, exits, AI research, notes, audit dates, partner summaries + lossless JSON columns, and active workspace pipeline status. Re-imports cleanly into RainMaker.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleFullCSV}
                disabled={targetInvestors.length === 0}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>

            {/* Full JSON */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <FileJson className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Complete Lossless Archive (JSON)
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Full nested object backup preserving all partner records, historical fund vintages, exit track records, co-investors, and saved outreach campaigns with schema metadata.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleFullJSON}
                disabled={targetInvestors.length === 0}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download JSON
              </button>
            </div>

            {/* Partners Relational CSV */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    All Investor Partner Contacts (Relational CSV)
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    One row per decision maker linked by Investor ID &amp; Firm Name—includes titles, direct emails, LinkedIn verification confidence, focus areas, and bios.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePartnersCSV}
                disabled={stats.partnerCount === 0}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Partners CSV ({stats.partnerCount.toLocaleString()})
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={downloadInvestorImportTemplateCSV}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Investor Template CSV
            </button>
            <button
              type="button"
              onClick={downloadPartnerImportTemplateCSV}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Partner Contacts Template CSV
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
