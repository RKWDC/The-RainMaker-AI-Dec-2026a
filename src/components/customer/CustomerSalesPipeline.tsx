import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, Users, Target, Search, Plus, Filter, Sparkles, ChevronRight,
  MapPin, Clock, DollarSign, CheckCircle2, AlertTriangle, Zap, LayoutGrid,
  TrendingUp, Download, Eye, TableIcon, Wand2, Layers, MailCheck, Trash2, X
} from 'lucide-react';
import { CustomerAccount, CustomerMatchScore } from '../../types';
import { calculateCustomerMatchScore } from '../../lib/customerScoring';
import { useCompany } from '../../lib/companyContext';
import { Link } from 'react-router';
import { useAuth } from '../../lib/auth';
import { loadUserLinkedInConnections } from '../../lib/linkedInUtils';
import { LinkedInConnection } from '../../types';
import LinkedInNetworkManager, { LinkedInIcon } from '../LinkedInNetworkManager';
import { CustomerSalesCopilot } from './CustomerSalesCopilot';
import OutreachDraftReviewDrawer from './OutreachDraftReviewDrawer';
import PipelineAnalyticsView from '../PipelineAnalyticsView';
import { 
  getStoredCompanyAccounts, 
  saveStoredCompanyAccounts, 
  seedDemoAccountsForCompany 
} from '../../lib/customerAccountStorage';
import { exportCustomerAccountsToCSV, exportCustomerAccountsToJSON } from '../../lib/customerExport';
import { useSearchParams } from 'react-router';

// Standard B2B Pipeline Stages
const PIPELINE_STAGES = [
  { id: 'Lead', label: 'Inbound / Prospect', prob: 0.1, color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { id: 'Discovery Scheduled', label: 'Discovery / Qual', prob: 0.2, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { id: 'Demo Completed', label: 'Technical Demo', prob: 0.4, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'POC / Trial', label: 'POC / Evaluation', prob: 0.6, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { id: 'Contract Sent', label: 'Security & Legal', prob: 0.8, color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'Closed Won', label: 'Closed Won', prob: 1.0, color: 'bg-emerald-50 text-emerald-700 border-emerald-300' }
] as const;

type PipelineStageId = typeof PIPELINE_STAGES[number]['id'];

export default function CustomerSalesPipeline() {
  const { activeCompany: company } = useCompany();
  const [searchParams, setSearchParams] = useSearchParams();

  // Scoped Accounts State for the active Company / Division
  const [accounts, setAccounts] = useState<CustomerAccount[]>(() => {
    return getStoredCompanyAccounts(company?.id, company?.name);
  });

  // Re-sync accounts when company profile changes
  useEffect(() => {
    const loaded = getStoredCompanyAccounts(company?.id, company?.name);
    setAccounts(loaded);
  }, [company?.id, company?.name]);

  // Real-time synchronization
  useEffect(() => {
    const handleAccountsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ companyId: string | null; accounts: CustomerAccount[] }>;
      if (!customEvent.detail || customEvent.detail.companyId === (company?.id || null)) {
        if (customEvent.detail?.accounts) {
          setAccounts(customEvent.detail.accounts);
        } else {
          setAccounts(getStoredCompanyAccounts(company?.id, company?.name));
        }
      }
    };
    window.addEventListener('rm_customer_accounts_changed', handleAccountsChanged);
    return () => window.removeEventListener('rm_customer_accounts_changed', handleAccountsChanged);
  }, [company?.id, company?.name]);

  const { user } = useAuth();
  const initialTab = searchParams.get('tab') === 'analytics' ? 'analytics' : (searchParams.get('tab') === 'network' ? 'network' : 'board');
  const [activeTab, setActiveTab] = useState<'board' | 'analytics' | 'network'>(initialTab);
  const [connections, setConnections] = useState<LinkedInConnection[]>([]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'analytics' || tab === 'network') {
      setActiveTab(tab);
    } else if (!tab || tab === 'board') {
      setActiveTab('board');
    }
  }, [searchParams]);
  
  useEffect(() => {
    if (user?.uid) {
      loadUserLinkedInConnections(user.uid)
        .then(setConnections)
        .catch(err => console.warn("LinkedIn connections load note:", err));
    }
  }, [user]);

  const saveAccounts = (newAccounts: CustomerAccount[]) => {
    setAccounts(newAccounts);
    saveStoredCompanyAccounts(company?.id, newAccounts);
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [draggedAccountId, setDraggedAccountId] = useState<string | null>(null);
  const [copilotAccount, setCopilotAccount] = useState<CustomerAccount | null>(null);
  const [accountPendingDelete, setAccountPendingDelete] = useState<CustomerAccount | null>(null);

  const handleConfirmDeleteAccount = () => {
    if (!accountPendingDelete) return;
    const targetId = accountPendingDelete.id;
    const nextAccounts = accounts.filter((a) => a.id !== targetId);
    saveAccounts(nextAccounts);
    if (copilotAccount?.id === targetId) {
      setCopilotAccount(null);
    }
    setAccountPendingDelete(null);
  };

  // Scores
  const scoresMap = useMemo(() => {
    const map = new Map<string, CustomerMatchScore>();
    accounts.forEach(acc => {
      map.set(acc.id, calculateCustomerMatchScore(acc, company?.icp));
    });
    return map;
  }, [accounts, company?.icp]);

  // Filter accounts
  const filteredAccounts = useMemo(() => {
    if (!searchTerm) return accounts;
    const term = searchTerm.toLowerCase();
    return accounts.filter(a => 
      a.name.toLowerCase().includes(term) || 
      a.industry.toLowerCase().includes(term) ||
      a.domain.toLowerCase().includes(term)
    );
  }, [accounts, searchTerm]);

  // Pipeline Metrics
  const metrics = useMemo(() => {
    let totalACV = 0;
    let weightedPipeline = 0;
    let activeDeals = 0;
    let wonACV = 0;

    filteredAccounts.forEach(acc => {
      if (acc.pipelineStage === 'Disqualified') return;
      
      const stage = PIPELINE_STAGES.find(s => s.id === acc.pipelineStage) || PIPELINE_STAGES[0];
      const acv = acc.estimatedACV || 0;
      
      if (stage.id === 'Closed Won') {
        wonACV += acv;
      } else {
        totalACV += acv;
        weightedPipeline += (acv * stage.prob);
        activeDeals++;
      }
    });

    return { totalACV, weightedPipeline, activeDeals, wonACV };
  }, [filteredAccounts]);

  const [isReviewQueueOpen, setIsReviewQueueOpen] = useState(false);
  const [reviewQueueAccountId, setReviewQueueAccountId] = useState<string | null>(null);

  const outreachDraftStats = useMemo(() => {
    let needsReview = 0;
    let approved = 0;
    accounts.forEach((acc) => {
      const camp = (acc as any)?.savedCampaign;
      const hasTouches = camp && typeof camp === 'object' && Object.keys(camp).some((k) => /^touch\d+$/i.test(k) && camp[k]?.body);
      if (!hasTouches) return;
      if (camp.sentStatus === 'approved_for_send') approved++;
      else needsReview++;
    });
    return { needsReview, approved, totalDrafts: needsReview + approved };
  }, [accounts]);

  const openReviewQueueFor = (accountId?: string | null) => {
    setReviewQueueAccountId(accountId || null);
    setIsReviewQueueOpen(true);
  };

  // Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, accountId: string) => {
    setDraggedAccountId(accountId);
    // Setting effect allowed helps with browser compatibility
    e.dataTransfer.effectAllowed = 'move';
    // Firefox requires setting data to drag
    e.dataTransfer.setData('text/plain', accountId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetStage: PipelineStageId) => {
    e.preventDefault();
    if (!draggedAccountId) return;

    const updated = accounts.map(acc => {
      if (acc.id === draggedAccountId) {
        return { ...acc, pipelineStage: targetStage };
      }
      return acc;
    });

    saveAccounts(updated);
    setDraggedAccountId(null);
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner / Metrics */}
      <div className="bg-slate-900 text-white p-6 sm:p-7 rounded-2xl border border-slate-800 shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>Customer Mode · B2B Sales Pipeline</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Sales Pipeline
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Drag and drop accounts through your sales cycle. ARR is automatically probability-weighted by deal stage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            <Link
              to="/database"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap"
            >
              <TableIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Account Directory</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </Link>

            {outreachDraftStats.needsReview > 0 && (
              <button
                type="button"
                onClick={() => openReviewQueueFor(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap cursor-pointer shadow-xs"
              >
                <MailCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Review Drafts ({outreachDraftStats.needsReview})</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Metrics Strip */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-800/80">
          <div>
            <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Active Deals</div>
            <div className="text-2xl font-bold text-white tabular-nums mt-1">{metrics.activeDeals}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Gross Pipeline (ARR)</div>
            <div className="text-2xl font-bold text-blue-400 tabular-nums mt-1">
              ${(metrics.totalACV / 1000).toFixed(0)}k
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Weighted Pipeline</div>
            <div className="text-2xl font-bold text-purple-400 tabular-nums mt-1">
              ${(metrics.weightedPipeline / 1000).toFixed(0)}k
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Closed Won (ARR)</div>
            <div className="text-2xl font-bold text-emerald-400 tabular-nums mt-1">
              ${(metrics.wonACV / 1000).toFixed(0)}k
            </div>
          </div>
        </div>
      </div>

      {/* Primary View Navigation Tabs — Full-Width, Zero Scrollbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab('board');
            setSearchParams({});
          }}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'board'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span>Deal Board</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('analytics');
            setSearchParams({ tab: 'analytics' });
          }}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'analytics'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <TrendingUp className="w-4 h-4 shrink-0" />
          <span>Pipeline Analytics</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('network');
            setSearchParams({ tab: 'network' });
          }}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'network'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          <LinkedInIcon className="w-4 h-4 shrink-0" />
          <span>LinkedIn Network</span>
          {connections.length > 0 && (
            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">
              {connections.length}
            </span>
          )}
        </button>
      </div>

      {/* Toolbar / Content Switch */}
      {activeTab === 'analytics' ? (
        <div>
          <PipelineAnalyticsView />
        </div>
      ) : activeTab === 'network' ? (
        <div>
          <LinkedInNetworkManager onConnectionsUpdated={setConnections} />
        </div>
      ) : (
        <>
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search accounts or domains..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-sm"
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          {accounts.length > 0 && (
            <button
              type="button"
              onClick={() => openReviewQueueFor(null)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
              title="Inspect, edit, and approve staged multi-touch outreach drafts before sending"
            >
              <MailCheck className="w-4 h-4" />
              <span>Review Outreach Drafts</span>
              {outreachDraftStats.needsReview > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] font-mono font-bold">
                  {outreachDraftStats.needsReview} ready
                </span>
              ) : outreachDraftStats.approved > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-900/40 text-emerald-100 text-[10px] font-mono font-bold">
                  {outreachDraftStats.approved} approved
                </span>
              ) : null}
            </button>
          )}

          {filteredAccounts.length > 0 && (
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => exportCustomerAccountsToCSV({ accounts: filteredAccounts, company, scoresMap, connections, filePrefix: 'customer_pipeline_full_export' })}
                className="px-3.5 py-2 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Export pipeline accounts, calibrated ICP, all buyer persona contacts, buying signals, AI briefs & Sales Copilot campaigns to CSV"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export Data</span>
              </button>
              <button
                type="button"
                onClick={() => exportCustomerAccountsToJSON({ accounts: filteredAccounts, company, scoresMap, connections, filePrefix: 'customer_pipeline_complete' })}
                className="px-2.5 py-2 hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-[11px] font-mono font-bold border-l border-slate-200 transition-colors cursor-pointer"
                title="Export complete structured pipeline & ICP data as JSON"
              >
                JSON
              </button>
            </div>
          )}

          <Link 
            to="/database"
            className="px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Account</span>
          </Link>
        </div>
      </div>

      {/* Kanban Board */}
      {accounts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center max-w-2xl mx-auto my-6 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100">
            <Building2 className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1.5">No pipeline deals in {company?.name || 'this workspace'}</h3>
          <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto leading-relaxed">
            Target customer accounts created for <strong>{company?.name || 'your active profile'}</strong> will appear across these pipeline stages.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/database"
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Prospect & Add Accounts</span>
            </Link>
          </div>
        </div>
      ) : (
      <div className="flex gap-4 overflow-x-auto pb-4 snap-x hide-scrollbar" style={{ minHeight: '600px' }}>
        {PIPELINE_STAGES.map(stage => {
          const stageAccounts = filteredAccounts.filter(a => a.pipelineStage === stage.id || (!a.pipelineStage && stage.id === 'Lead'));
          
          const stageTotal = stageAccounts.reduce((sum, a) => sum + (a.estimatedACV || 0), 0);
          
          return (
            <div 
              key={stage.id} 
              className="flex-shrink-0 w-80 flex flex-col bg-slate-50/50 rounded-2xl border border-slate-200 snap-center"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.id)}
            >
              {/* Column Header */}
              <div className="p-3 border-b border-slate-200 bg-slate-100/50 rounded-t-2xl">
                <div className="flex items-center justify-between mb-2">
                  <div className={`px-2.5 py-1 rounded-md text-xs font-bold border ${stage.color}`}>
                    {stage.label}
                  </div>
                  <span className="text-xs font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">
                    {stageAccounts.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">Stage Probability: {stage.prob * 100}%</span>
                  <span className="font-bold text-slate-700">${(stageTotal / 1000).toFixed(0)}k ARR</span>
                </div>
              </div>

              {/* Column Body / Cards */}
              <div className="flex-1 p-2 space-y-2 overflow-y-auto">
                {stageAccounts.map(account => {
                  const score = scoresMap.get(account.id);
                  const isStrongFit = (score?.overallScore || 0) >= 80;

                  return (
                    <div
                      key={account.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, account.id)}
                      className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs cursor-grab hover:shadow-md hover:border-emerald-300 transition-all active:cursor-grabbing group relative"
                    >
                      {/* ICP Fit Badge */}
                      <div className={`absolute -top-2 -right-2 px-1.5 py-0.5 text-[9px] font-black uppercase rounded shadow-sm border ${
                        isStrongFit ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}>
                        {score?.overallScore || 0}% Fit
                      </div>

                      <div className="flex items-center gap-2.5 mb-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                          {account.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-slate-900 text-sm truncate pr-6">{account.name}</h4>
                          <p className="text-[10px] text-slate-500 truncate">{account.industry}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div className="bg-slate-50 p-1.5 rounded text-center border border-slate-100">
                          <span className="block text-[9px] text-slate-400 uppercase font-semibold">Target ACV</span>
                          <span className="block text-xs font-bold text-slate-800">${((account.estimatedACV || 0) / 1000).toFixed(0)}k</span>
                        </div>
                        <div className="bg-slate-50 p-1.5 rounded text-center border border-slate-100">
                          <span className="block text-[9px] text-slate-400 uppercase font-semibold">Headcount</span>
                          <span className="block text-xs font-bold text-slate-800">{account.employeeCount}</span>
                        </div>
                      </div>

                      {account.signals && account.signals.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-2.5 text-[10px] bg-amber-50 text-amber-800 p-1.5 rounded border border-amber-200 font-medium">
                          <Zap className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                          <span className="truncate">{account.signals[0].title}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-1.5">
                          {(() => {
                            const camp = (account as any)?.savedCampaign;
                            const hasDraft = camp && typeof camp === 'object' && Object.keys(camp).some((k) => /^touch\d+$/i.test(k) && camp[k]?.body);
                            if (hasDraft) {
                              const isApproved = camp.sentStatus === 'approved_for_send';
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openReviewQueueFor(account.id);
                                  }}
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                    isApproved
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                  }`}
                                  title="Open Outreach Draft Review Queue for this account"
                                >
                                  {isApproved ? (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <MailCheck className="w-3 h-3 text-amber-600" />
                                  )}
                                  <span>{isApproved ? 'Approved' : 'Draft Ready'}</span>
                                </button>
                              );
                            }
                            return (
                              <div className="flex -space-x-1">
                                {account.techStack?.slice(0, 3).map((t, i) => (
                                  <div key={i} className="w-5 h-5 rounded-full bg-slate-200 border border-white flex items-center justify-center text-[8px] font-bold text-slate-600" title={t}>
                                    {t.charAt(0)}
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCopilotAccount(account);
                            }}
                            className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                            title="Launch Sales Copilot (Mutual LinkedIn paths & 5-touch email cadence)"
                          >
                            <Wand2 className="w-3 h-3 text-emerald-600" />
                            <span>Copilot</span>
                          </button>

                          <Link
                            to="/database"
                            className="text-[10px] font-bold text-slate-500 hover:text-slate-800 flex items-center transition-colors"
                          >
                            View
                          </Link>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAccountPendingDelete(account);
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title={`Delete ${account.name}`}
                            aria-label={`Delete ${account.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                
                {stageAccounts.length === 0 && (
                  <div className="h-24 flex items-center justify-center border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-xs font-medium">
                    Drop accounts here
                  </div>
                )}
              </div>
            </div>
          );
        })}
        </div>
      )}
      </>
      )}

      {/* Sales Outreach Copilot Modal */}
      {copilotAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 relative">
            <CustomerSalesCopilot
              entity={copilotAccount}
              gtmModel={company?.icp?.gtmModel || 'B2B'}
              onClose={() => setCopilotAccount(null)}
              companyValueProp={company?.icp?.coreValueProposition || company?.oneLineDescription}
              myCompanyName={company?.name}
              onUpdateEntity={(updated) => {
                const nextAccounts = accounts.map(a => a.id === updated.id ? updated : a);
                saveAccounts(nextAccounts);
                setCopilotAccount(updated);
              }}
            />
          </div>
        </div>
      )}
      {/* Outreach Draft Review Queue Drawer */}
      <OutreachDraftReviewDrawer
        isOpen={isReviewQueueOpen}
        onClose={() => setIsReviewQueueOpen(false)}
        accounts={accounts}
        company={company}
        initialAccountId={reviewQueueAccountId}
        onUpdateAccount={(updated) => {
          const nextAccounts = accounts.map((a) => (a.id === updated.id ? updated : a));
          saveAccounts(nextAccounts);
        }}
        onUpdateAllAccounts={(updatedAll) => {
          saveAccounts(updatedAll);
        }}
      />

      {/* Delete Account Confirmation Modal */}
      {accountPendingDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">Delete Customer Account?</h3>
                  <button
                    type="button"
                    onClick={() => setAccountPendingDelete(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Cancel delete"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Are you sure you want to permanently remove{' '}
                  <span className="font-bold text-slate-900">{accountPendingDelete.name}</span>
                  {accountPendingDelete.domain ? ` (${accountPendingDelete.domain})` : ''}? This removes the entry from both your{' '}
                  <span className="font-semibold text-slate-800">Sales Pipeline</span> and{' '}
                  <span className="font-semibold text-slate-800">Customer Database</span>.
                </p>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccountPendingDelete(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAccount}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
