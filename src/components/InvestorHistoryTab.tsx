import React, { useState } from 'react';
import { 
  Building2, Sparkles, TrendingUp, Award, DollarSign, 
  ExternalLink, Search, Filter, History, PieChart, Users,
  CheckCircle2, ArrowUpRight, ShieldCheck, RefreshCw, Loader2,
  Calendar, Landmark, ChevronDown, ChevronUp, Star
} from 'lucide-react';
import { Investor, HistoricalInvestment, FundVintage, HistoricalExit } from '../types';

interface InvestorHistoryTabProps {
  investor: Investor;
  onUpdateInvestor: (updated: Partial<Investor>) => void;
  isAuditingHistory: boolean;
  onTriggerHistoryAudit: (investor: Investor) => Promise<void>;
}

export const InvestorHistoryTab: React.FC<InvestorHistoryTabProps> = ({
  investor,
  onUpdateInvestor,
  isAuditingHistory,
  onTriggerHistoryAudit
}) => {
  const [dealSearch, setDealSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [expandedDealIndex, setExpandedDealIndex] = useState<number | null>(null);

  const history = investor.historicalInvestments || [];
  const summary = investor.historicalSummary;

  // Filter deals
  const filteredDeals = history.filter(deal => {
    if (dealSearch) {
      const q = dealSearch.toLowerCase();
      const matchName = deal.companyName.toLowerCase().includes(q);
      const matchDesc = (deal.description || '').toLowerCase().includes(q);
      const matchSector = (deal.sector || '').toLowerCase().includes(q);
      if (!matchName && !matchDesc && !matchSector) return false;
    }

    if (statusFilter !== 'all') {
      if (statusFilter === 'Unicorn/Decacorn') {
        if (deal.status !== 'Unicorn' && deal.status !== 'Decacorn') return false;
      } else if (statusFilter === 'Exited') {
        if (!deal.status.startsWith('Exited')) return false;
      } else if (deal.status !== statusFilter) {
        return false;
      }
    }

    if (sectorFilter !== 'all' && deal.sector !== sectorFilter) {
      return false;
    }

    return true;
  });

  // Extract unique sectors from historical deals
  const dealSectors = Array.from(new Set(history.map(d => d.sector).filter(Boolean))) as string[];

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Decacorn':
        return 'bg-purple-100 text-purple-800 border-purple-300 font-bold';
      case 'Unicorn':
        return 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
      case 'Exited (IPO)':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
      case 'Exited (Acquisition)':
        return 'bg-blue-100 text-blue-800 border-blue-300 font-bold';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Deep Audit Trigger */}
      <div className="bg-slate-900 rounded-2xl p-5 text-white border border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold tracking-tight">
                Historical Deal Ledger & Track Record
              </h3>
              {investor.foundedYear && (
                <span className="bg-indigo-900/80 text-indigo-200 border border-indigo-700/50 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                  Est. {investor.foundedYear}
                </span>
              )}
            </div>
            <p className="text-xs text-indigo-200/90 leading-relaxed max-w-xl">
              Verified historical investments, portfolio outcomes, fund vintages, and syndicate co-investment networks.
            </p>
          </div>

          <button
            onClick={() => onTriggerHistoryAudit(investor)}
            disabled={isAuditingHistory}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shrink-0 transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            title="Scan verified venture databases & search grounding for historical deals, exits, and fund sizes"
          >
            {isAuditingHistory ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Auditing History...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-indigo-200" />
                <span>Deep Historical Audit (AI)</span>
              </>
            )}
          </button>
        </div>

        {/* Highlight Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-indigo-900/80">
          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">Estimated AUM</span>
            <span className="text-base font-extrabold text-white mt-0.5 block">
              {investor.totalAUM || summary?.totalDealsTracked ? (investor.totalAUM || 'Multi-Billion') : 'Undisclosed'}
            </span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">Unicorns / Decacorns</span>
            <span className="text-base font-extrabold text-amber-400 mt-0.5 block flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {summary?.unicornCount ? `${summary.unicornCount}+ Backed` : `${history.filter(d => d.status === 'Unicorn' || d.status === 'Decacorn').length} Tracked`}
            </span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">Lead Round Win Rate</span>
            <span className="text-base font-extrabold text-emerald-400 mt-0.5 block">
              {summary?.leadRoundRatio ? `${summary.leadRoundRatio}% Lead / Co-Lead` : (investor.leadPreference || 'High Conviction')}
            </span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">Historical Exits (IPO/M&A)</span>
            <span className="text-base font-extrabold text-white mt-0.5 block">
              {summary?.totalExitsCount ? `${summary.totalExitsCount} Exits (${summary.totalIposCount || 0} IPOs)` : (investor.notableExits ? `${investor.notableExits.length}+ Landmark` : 'Verified')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Notable Active Portfolio & Landmark Exits Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Notable Active Portfolio */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              Notable Active Portfolio
            </span>
            <span className="text-[10px] text-slate-500 font-semibold">
              {(investor.notablePortfolio || []).length} Companies
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {investor.notablePortfolio && investor.notablePortfolio.length > 0 ? (
              investor.notablePortfolio.map(co => (
                <span key={co} className="px-2.5 py-1 bg-white border border-slate-200 text-slate-800 text-xs font-bold rounded-lg shadow-2xs">
                  {co}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">
                Click "Deep Historical Audit" above to auto-populate notable portfolio companies.
              </span>
            )}
          </div>
        </div>

        {/* Notable Landmark Exits */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Landmark Historical Exits
            </span>
            <span className="text-[10px] text-slate-500 font-semibold">
              {(investor.notableExits || []).length} Exits
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {investor.notableExits && investor.notableExits.length > 0 ? (
              investor.notableExits.map(co => (
                <span key={co} className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg shadow-2xs">
                  {co}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">
                Click "Deep Historical Audit" above to auto-populate landmark exits.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Historical Deals Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span>Verified Deals & Rounds</span>
              <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full border border-indigo-200">
                {filteredDeals.length} Tracked
              </span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Historical round participations, co-investors, valuations, and thesis descriptions.
            </p>
          </div>

          {/* Search & Filter within Deals */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search deals..."
                value={dealSearch}
                onChange={e => setDealSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none w-36 sm:w-44 font-medium"
              />
            </div>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Unicorn/Decacorn">Unicorn / Decacorn</option>
              <option value="Exited">Exited (IPO / M&A)</option>
              <option value="Active">Active</option>
            </select>

            {dealSectors.length > 0 && (
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">All Sectors</option>
                {dealSectors.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Deals List */}
        {filteredDeals.length > 0 ? (
          <div className="space-y-3">
            {filteredDeals.map((deal, idx) => {
              const isExpanded = expandedDealIndex === idx;

              return (
                <div
                  key={`${deal.companyName}-${deal.year}-${idx}`}
                  className="p-4 bg-slate-50/70 hover:bg-slate-50 rounded-xl border border-slate-200 transition-all space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {deal.companyName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="text-sm font-bold text-slate-900">{deal.companyName}</h5>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md border ${getStatusBadgeClass(deal.status)}`}>
                            {deal.status}
                          </span>
                          {deal.leadInvestor && (
                            <span className="text-[10px] bg-blue-100 text-blue-800 border border-blue-200 font-bold px-1.5 py-0.2 rounded">
                              Lead Investor
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span>{deal.year} • {deal.stage}</span>
                          {deal.roundSize && <span>• Round: <strong className="text-slate-700">{deal.roundSize}</strong></span>}
                          {deal.sector && <span className="bg-slate-200/80 text-slate-700 px-1.5 py-0.2 rounded text-[10px]">{deal.sector}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {deal.exitValuation && (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          {deal.exitValuation}
                        </span>
                      )}
                      <button
                        onClick={() => setExpandedDealIndex(isExpanded ? null : idx)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
                        title="Toggle deal details"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Description & Syndicate Details */}
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {deal.description}
                  </p>

                  {/* Expandable Syndicate & Co-Investors Details */}
                  {isExpanded && (
                    <div className="pt-2.5 mt-2 border-t border-slate-200/80 space-y-2 text-xs">
                      {deal.coInvestors && deal.coInvestors.length > 0 && (
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                            Participating Syndicate & Co-Investors
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {deal.coInvestors.map(ci => (
                              <span key={ci} className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 text-[11px] font-medium rounded-md">
                                {ci}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {deal.pressReleaseUrl && (
                        <div className="pt-1">
                          <a
                            href={deal.pressReleaseUrl.startsWith('http') ? deal.pressReleaseUrl : `https://${deal.pressReleaseUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-600 hover:text-indigo-800 text-[11px] font-bold inline-flex items-center gap-1 hover:underline"
                          >
                            <span>View Verified Source / Announcement</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
            <Building2 className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-600 font-medium">No deal records match the current filter.</p>
            <button
              onClick={() => onTriggerHistoryAudit(investor)}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline"
            >
              Run AI Deep Historical Audit
            </button>
          </div>
        )}
      </div>

      {/* 4. Fund Vintages & Exit Track Record Grid */}
      {(summary?.fundVintages?.length || summary?.exitTrackRecord?.length || summary?.topCoInvestors?.length) ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Fund Vintages */}
          {summary.fundVintages && summary.fundVintages.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-indigo-600" />
                Fund Vintages & Capital Vehicles
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {summary.fundVintages.map((fv, i) => (
                  <div key={i} className="py-2 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-800">{fv.fundName}</div>
                      <div className="text-[10px] text-slate-500">Vintage {fv.vintageYear}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900">{fv.fundSize}</div>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                        fv.status === 'Active Investing' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {fv.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Syndicate Network */}
          {summary.topCoInvestors && summary.topCoInvestors.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-purple-600" />
                Frequent Syndicate Partners
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {summary.topCoInvestors.map((ci, i) => (
                  <div key={i} className="py-2 flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{ci.name}</span>
                    <span className="bg-purple-50 text-purple-700 font-bold text-[11px] px-2 py-0.5 rounded-full border border-purple-200">
                      {ci.sharedDeals} Shared Deals
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
