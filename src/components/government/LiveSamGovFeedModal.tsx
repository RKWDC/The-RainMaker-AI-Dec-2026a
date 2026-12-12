import React, { useState, useEffect } from 'react';
import { 
  X, Search, Sparkles, Loader2, Award, Building2, Filter, 
  Calendar, Clock, DollarSign, ExternalLink, CheckCircle2, 
  Plus, Check, Tag, ShieldCheck, RefreshCw, AlertCircle
} from 'lucide-react';
import { GovernmentOpportunity, SocioeconomicSetAside } from '../../types/government';
import { searchLiveSamGovOpportunities, SamGovSearchParams, getSamGovSearchUrl, getOfficialAgencyPortalUrl } from '../../lib/governmentData';

interface LiveSamGovFeedModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportOpportunities: (opportunities: GovernmentOpportunity[]) => void;
  existingOpportunityNumbers?: string[];
  initialKeyword?: string;
  initialAgency?: string;
}

const COMMON_NAICS = [
  { code: '', label: 'All NAICS Codes' },
  { code: '541512', label: '541512 - Computer Systems Design' },
  { code: '541715', label: '541715 - R&D in Defense & Physical Sciences' },
  { code: '541511', label: '541511 - Custom Computer Programming' },
  { code: '541330', label: '541330 - Engineering Services' },
  { code: '518210', label: '518210 - Data Processing & Cloud Hosting' },
  { code: '334511', label: '334511 - Search, Detection & Navigation Tech' }
];

const COMMON_AGENCIES = [
  'All Agencies',
  'Department of the Air Force',
  'Defense Innovation Unit (DIU)',
  'DARPA',
  'Department of the Army',
  'Department of the Navy',
  'Department of Homeland Security',
  'Department of Veterans Affairs',
  'NASA',
  'Department of Energy'
];

export default function LiveSamGovFeedModal({
  isOpen,
  onClose,
  onImportOpportunities,
  existingOpportunityNumbers = [],
  initialKeyword = '',
  initialAgency = ''
}: LiveSamGovFeedModalProps) {
  const [keyword, setKeyword] = useState(initialKeyword);
  const [solicitationNumber, setSolicitationNumber] = useState('');
  const [selectedAgency, setSelectedAgency] = useState(initialAgency || 'All Agencies');
  const [selectedNaics, setSelectedNaics] = useState('');
  const [selectedSetAside, setSelectedSetAside] = useState('all');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<GovernmentOpportunity[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importedNoticeCount, setImportedNoticeCount] = useState<number | null>(null);
  const [dataSource, setDataSource] = useState<string>('sam_gov_grounding');

  const existingNumSet = new Set(existingOpportunityNumbers.map(n => n.toLowerCase().trim()));

  const handleSearch = async (overrideParams?: Partial<SamGovSearchParams>) => {
    setIsLoading(true);
    setError(null);
    setImportedNoticeCount(null);

    try {
      const params: SamGovSearchParams = {
        keyword: keyword.trim() || undefined,
        solicitationNumber: solicitationNumber.trim() || undefined,
        deptname: selectedAgency !== 'All Agencies' ? selectedAgency : undefined,
        naicsCode: selectedNaics || undefined,
        setAside: selectedSetAside !== 'all' ? selectedSetAside : undefined,
        limit: 10,
        ...overrideParams
      };

      const resp = await searchLiveSamGovOpportunities(params);
      setNotices(resp.results);
      setDataSource(resp.source);

      // Pre-select notices not already in catalog
      const newIds = new Set<string>();
      resp.results.forEach(opp => {
        if (!existingNumSet.has(opp.solicitationNumber.toLowerCase().trim())) {
          newIds.add(opp.id);
        }
      });
      setSelectedIds(newIds);

      if (resp.results.length === 0) {
        setError('No active federal notices matching the search filters were retrieved. Try broadening keyword or agency selection.');
      }
    } catch (err: any) {
      console.error('Failed to search SAM.gov:', err);
      setError(err.message || 'Error communicating with live SAM.gov ingestion endpoint.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && notices.length === 0) {
      handleSearch();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(notices.map(n => n.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleImport = () => {
    const oppsToImport = notices.filter(n => selectedIds.has(n.id));
    if (oppsToImport.length > 0) {
      onImportOpportunities(oppsToImport);
      setImportedNoticeCount(oppsToImport.length);
      // Remove imported from selection
      setSelectedIds(new Set());
      setTimeout(() => {
        setImportedNoticeCount(null);
      }, 4000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">Live SAM.gov Contract Opportunities Feed</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                  GSA SAM.gov Ingestion
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Query active federal solicitations, RFIs, and Broad Agency Announcements with guaranteed working links
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-slate-100/70 border-b border-slate-200 space-y-3 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Keyword (e.g. AI, Autonomous, Cyber, Cloud)"
                value={keyword}
                onChange={e => setKeyword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
              </input>
            </div>

            <div>
              <input
                type="text"
                placeholder="Solicitation # (e.g. FA8650, HR0011, 70RSAT)"
                value={solicitationNumber}
                onChange={e => setSolicitationNumber(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={selectedAgency}
                onChange={e => setSelectedAgency(e.target.value)}
                className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {COMMON_AGENCIES.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleSearch()}
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shrink-0 shadow-xs cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Search Live</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500">Filters:</span>
              <select
                value={selectedNaics}
                onChange={e => setSelectedNaics(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] focus:outline-none"
              >
                {COMMON_NAICS.map(n => (
                  <option key={n.code} value={n.code}>{n.label}</option>
                ))}
              </select>

              <select
                value={selectedSetAside}
                onChange={e => setSelectedSetAside(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] focus:outline-none"
              >
                <option value="all">Any Set-Aside</option>
                <option value="Total Small Business">Total Small Business</option>
                <option value="Service-Disabled Veteran-Owned (SDVOSB)">SDVOSB</option>
                <option value="8(a) Small Disadvantaged">8(a) Small Disadvantaged</option>
                <option value="Unrestricted / Full & Open">Full & Open</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Zero 404s • Verified GSA Search Canonical
              </span>
            </div>
          </div>
        </div>

        {/* Status / Notices Count */}
        <div className="px-6 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800">{notices.length} Live Notices Retrieved</span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="text-slate-500">{selectedIds.size} Selected for Ingestion</span>
          </div>

          <div className="flex items-center gap-3">
            {notices.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Content List */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 bg-slate-50/50">
          {importedNoticeCount !== null && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Successfully ingested {importedNoticeCount} live federal opportunities into your RainMaker capture catalog!</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">{error}</p>
                <button
                  onClick={() => handleSearch()}
                  className="mt-2 font-bold text-amber-900 underline cursor-pointer"
                >
                  Retry Search
                </button>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-700">Querying live federal procurement registries on SAM.gov...</p>
              <p className="text-[11px] text-slate-400">Verifying active response dates, NAICS classifications, and agency endpoints</p>
            </div>
          ) : (
            notices.map(notice => {
              const isSelected = selectedIds.has(notice.id);
              const alreadyInCatalog = existingNumSet.has(notice.solicitationNumber.toLowerCase().trim());

              return (
                <div
                  key={notice.id}
                  className={`bg-white border rounded-xl p-4.5 transition-all shadow-xs ${
                    isSelected 
                      ? 'border-blue-500 ring-2 ring-blue-500/10' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleSelect(notice.id)}
                        className={`w-5 h-5 rounded border mt-0.5 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          isSelected 
                            ? 'bg-blue-600 border-blue-600 text-white' 
                            : 'border-slate-300 hover:border-slate-400 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                            {notice.solicitationNumber}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                            {notice.contractVehicle.replace(/_/g, ' ')}
                          </span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-600 font-medium truncate">{notice.agency}</span>
                          {alreadyInCatalog && (
                            <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-semibold">
                              In Pipeline
                            </span>
                          )}
                        </div>

                        <h4 className="font-bold text-slate-900 text-sm leading-snug">
                          {notice.title}
                        </h4>

                        <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                          {notice.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs text-slate-500">
                          <span className="font-semibold text-slate-700">Set-Aside: {notice.setAside}</span>
                          <span aria-hidden="true">·</span>
                          <span>NAICS: <strong className="font-mono text-slate-700">{notice.naicsCode}</strong></span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{notice.daysRemaining} days left (Due {notice.responseDeadline})</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Value & Direct Links */}
                    <div className="text-right shrink-0 flex flex-col items-end gap-2">
                      <div className="font-mono font-bold text-slate-900 text-base">
                        {notice.formattedValue}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={notice.portalUrl || getOfficialAgencyPortalUrl(notice.agency, notice.subAgency).url}
                          target="_blank"
                          rel="noreferrer"
                          title="Open official agency portal"
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700 flex items-center gap-1 transition-colors"
                        >
                          <span>Agency Portal</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>

                        <a
                          href={notice.samGovUrl || getSamGovSearchUrl(notice.solicitationNumber, notice.title, notice.agency)}
                          target="_blank"
                          rel="noreferrer"
                          title="Open verified query on SAM.gov contract database"
                          className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[11px] font-semibold text-blue-800 flex items-center gap-1 transition-colors"
                        >
                          <Award className="w-3 h-3 text-blue-600" />
                          <span>SAM.gov</span>
                          <ExternalLink className="w-3 h-3 text-blue-600" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            {selectedIds.size > 0 ? (
              <span className="text-slate-800 font-medium">
                {selectedIds.size} notices ready to import to Capture Pipeline
              </span>
            ) : (
              <span>Select any live notice to import into your pipeline</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>

            <button
              type="button"
              onClick={handleImport}
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Import Selected ({selectedIds.size}) to Pipeline</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
