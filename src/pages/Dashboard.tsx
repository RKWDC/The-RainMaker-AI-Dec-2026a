import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  Settings,
  Upload,
  Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { Company, Investor, LinkedInConnection, CustomerAccount } from '../types';
import { Link } from 'react-router';
import { calculateMatchScore } from '../lib/scoring';
import { calculateCustomerMatchScore } from '../lib/customerScoring';
import { useCompany } from '../lib/companyContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { loadUserLinkedInConnections } from '../lib/linkedInUtils';
import { useOnboarding } from '../lib/onboardingContext';
import { mergeInvestorCatalogs } from '../lib/investorStorage';
import { getStoredCompanyAccounts } from '../lib/customerAccountStorage';
import { exportCustomerAccountsToCSV, exportCustomerAccountsToJSON } from '../lib/customerExport';
import ManageCompaniesModal from '../components/ManageCompaniesModal';
import GovernmentDashboard from '../components/government/GovernmentDashboard';
import { formatCurrency, formatCapitalRaised } from '../lib/currencyUtils';

export default function Dashboard() {
  const { user, isDemoMode } = useAuth();
  const { activeCompany: company, loading: companyLoading, companies } = useCompany();
  const { openTour } = useOnboarding();
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [connections, setConnections] = useState<LinkedInConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [dismissSetupStrip, setDismissSetupStrip] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  const [customerAccounts, setCustomerAccounts] = useState<CustomerAccount[]>(() =>
    getStoredCompanyAccounts(company?.id, company?.name)
  );

  useEffect(() => {
    setCustomerAccounts(getStoredCompanyAccounts(company?.id, company?.name));
  }, [company?.id, company?.name]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const handleAccountsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ companyId: string | null; accounts: CustomerAccount[] }>;
      if (!customEvent.detail || customEvent.detail.companyId === (company?.id || null)) {
        if (customEvent.detail?.accounts) {
          setCustomerAccounts(customEvent.detail.accounts);
        } else {
          setCustomerAccounts(getStoredCompanyAccounts(company?.id, company?.name));
        }
      }
    };
    window.addEventListener('rm_customer_accounts_changed', handleAccountsChanged);
    return () => window.removeEventListener('rm_customer_accounts_changed', handleAccountsChanged);
  }, [company?.id, company?.name]);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(
      collection(db, 'investors'),
      (snapshot) => {
        const loaded: Investor[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          let investorTypes = data.investorTypes || [];
          if (investorTypes.includes('VC') || investorTypes.includes('vc')) {
            investorTypes = Array.from(
              new Set(investorTypes.map((t: string) => (t === 'VC' || t === 'vc' ? 'Venture Capital' : t)))
            );
          }
          loaded.push({ id: docSnap.id, ...data, investorTypes } as Investor);
        });
        setInvestors(mergeInvestorCatalogs(loaded));
        setLoading(false);
      },
      (error) => {
        console.warn('Firestore onSnapshot note for investors:', error);
        setInvestors(mergeInvestorCatalogs());
        setLoading(false);
      }
    );

    loadUserLinkedInConnections(user.uid)
      .then((loaded) => setConnections(loaded))
      .catch((err) => console.warn('LinkedIn connections load note:', err));

    return () => unsubscribe();
  }, [user, isDemoMode]);

  const profileCompleteness = useMemo(() => {
    if (!company) return 0;
    const fields: Array<keyof Company> = [
      'name',
      'oneLineDescription',
      'fullDescription',
      'stage',
      'currentRoundTarget',
      'sectors',
      'headquarters',
    ];
    let filled = 0;
    for (const field of fields) {
      const val = company[field];
      if (val !== undefined && val !== null && val !== '') {
        if (Array.isArray(val) && val.length === 0) continue;
        filled++;
      }
    }
    return Math.round((filled / fields.length) * 100);
  }, [company]);

  const allScoredMatches = useMemo(() => {
    if (!company) return [];
    return investors.map((inv) => ({
      investor: inv,
      score: calculateMatchScore(company, inv),
      hasWarmIntro: connections.some((c) => {
        const invName = inv.canonicalName.toLowerCase();
        const comp = (c.company || '').toLowerCase();
        return comp.length > 1 && (comp.includes(invName) || invName.includes(comp));
      }),
    }));
  }, [investors, company, connections]);

  const highFitMatches = useMemo(() => {
    return allScoredMatches
      .filter((match) => match.score.likelihoodIndex >= 70 && match.score.hardDisqualifiers.length === 0)
      .sort((a, b) => b.score.likelihoodIndex - a.score.likelihoodIndex);
  }, [allScoredMatches]);

  const allScoredCustomerMatches = useMemo(() => {
    if (!company) return [];
    return customerAccounts
      .map((acc) => ({
        account: acc,
        score: calculateCustomerMatchScore(acc, company.icp),
      }))
      .sort((a, b) => b.score.overallScore - a.score.overallScore);
  }, [customerAccounts, company]);

  const highFitCustomerMatches = useMemo(
    () => allScoredCustomerMatches.filter((m) => m.score.overallScore >= 60 && !m.score.isDisqualified),
    [allScoredCustomerMatches]
  );

  const topCustomerMatches = highFitCustomerMatches.slice(0, 6);
  const topMatches = highFitMatches.slice(0, 6);
  const shortlistedCount = company?.shortlistedInvestors?.length || 0;

  if (loading || companyLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
        <p className="text-slate-500 text-sm">Loading workspace...</p>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="space-y-6 max-w-lg mx-auto py-16 text-center">
        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 mx-auto">
          <Building2 className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome to RainMaker</h1>
          <p className="text-slate-500 mt-2 text-sm leading-relaxed">
            Add your company domain or upload a pitch deck to calibrate investor and customer matching.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openTour(0)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2.5 px-5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-4 h-4" />
            <span>Guided Setup</span>
          </button>
          <Link
            to="/onboarding?new=true"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium py-2.5 px-5 rounded-lg transition-colors border border-slate-200 whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            <span>Manual Profile</span>
          </Link>
        </div>
      </div>
    );
  }

  if (isGovernmentMode) {
    return <GovernmentDashboard />;
  }

  const pipelineCols = isCustomerMode
    ? [
        { id: 'leads', title: 'Leads', stages: ['lead', 'contacted'] },
        { id: 'meeting', title: 'Discovery', stages: ['meeting'] },
        { id: 'proposal', title: 'Proposal', stages: ['proposal'] },
        { id: 'won', title: 'Customers', stages: ['customer'] },
      ]
    : [
        { id: 'identified', title: 'Identified', stages: ['researching', 'contacted'] },
        { id: 'first_meeting', title: 'First Meeting', stages: ['first_meeting'] },
        { id: 'diligence', title: 'Diligence', stages: ['diligence'] },
        { id: 'term_sheet', title: 'Term Sheet', stages: ['term_sheet'] },
      ];

  const activeSectors = isCustomerMode
    ? company.icp?.targetIndustries || company.sectors || []
    : company.sectors || [];

  return (
    <div className="space-y-8 pb-12">
      {/* Clean Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 truncate">
            {company.name}
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5 flex-wrap">
            <span>
              {isCustomerMode
                ? `${company.icp?.gtmModel || 'B2B'} Sales`
                : `${company.stage || 'Seed'} Stage`}
            </span>
            {company.headquarters && (
              <>
                <span aria-hidden="true">·</span>
                <span>{company.headquarters}</span>
              </>
            )}
            {activeSectors.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-md">{activeSectors.slice(0, 3).join(', ')}</span>
              </>
            )}
          </div>
        </div>

        {/* 1 Primary CTA + 1 Overflow Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={isCustomerMode ? '/database' : '/discovery'}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              isCustomerMode
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {isCustomerMode ? 'Explore Accounts' : 'Find Investors'}
          </Link>

          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setShowMoreMenu((v) => !v)}
              aria-expanded={showMoreMenu}
              aria-haspopup="menu"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showMoreMenu && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs"
              >
                <Link
                  to="/onboarding"
                  onClick={() => setShowMoreMenu(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Compass className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isCustomerMode ? 'Edit ICP Profile' : 'Edit Company Profile'}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    openTour(0);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Zap className="w-3.5 h-3.5 text-slate-400" />
                  <span>Quick-Start Setup</span>
                </button>
                <button
                  type="button"
                  id="dashboard-manage-companies-btn"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowManageModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" />
                  <span>Manage Profiles ({companies.length})</span>
                </button>

                <div className="my-1 border-t border-slate-100" />

                {isCustomerMode ? (
                  customerAccounts.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          exportCustomerAccountsToCSV({ accounts: customerAccounts, company, connections });
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-400" />
                        <span>Export Accounts (CSV)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          exportCustomerAccountsToJSON({ accounts: customerAccounts, company, connections });
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-400" />
                        <span>Export Accounts (JSON)</span>
                      </button>
                    </>
                  )
                ) : (
                  <Link
                    to="/database?action=import"
                    onClick={() => setShowMoreMenu(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-400" />
                    <span>Import Investors (CSV)</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Quiet Onboarding Strip — Only Shown When Profile Is Incomplete */}
      {!dismissSetupStrip && profileCompleteness < 80 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs">
          <div className="text-slate-600">
            <span className="font-semibold text-slate-900">Profile {profileCompleteness}% complete.</span>{' '}
            Add missing details to improve {isCustomerMode ? 'ICP account' : 'investor'} match accuracy.
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/onboarding"
              className="font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Finish profile
            </Link>
            <button
              type="button"
              onClick={() => setDismissSetupStrip(true)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Clean Single-Elevation KPI Strip */}
      <section className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {isCustomerMode ? 'Target Deal Size' : 'Target Raise'}
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {isCustomerMode
              ? company.icp?.targetACV
                ? formatCurrency(company.icp.targetACV)
                : '$35k – $75k'
              : formatCurrency(company.currentRoundTarget)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {isCustomerMode
              ? `${company.icp?.gtmModel || 'B2B'} model`
              : `${formatCapitalRaised(company.capitalRaised)} raised`}
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {isCustomerMode ? 'High-Fit Accounts' : 'High-Fit Investors'}
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {isCustomerMode ? highFitCustomerMatches.length.toLocaleString() : highFitMatches.length.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            of {isCustomerMode ? customerAccounts.length.toLocaleString() : investors.length.toLocaleString()} verified
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {isCustomerMode ? 'Active Pipeline' : 'Shortlisted Funds'}
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {isCustomerMode
              ? customerAccounts.filter((a) => a.stage && a.stage !== 'lead').length
              : shortlistedCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            <Link to="/crm" className="text-blue-600 hover:text-blue-700 font-medium">
              View pipeline
            </Link>
          </div>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            {isCustomerMode ? 'Profile Readiness' : 'Warm Network'}
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {isCustomerMode ? `${profileCompleteness}%` : connections.length.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {isCustomerMode
              ? profileCompleteness === 100
                ? 'Ready for outreach'
                : 'Profile incomplete'
              : connections.length > 0
              ? 'LinkedIn contacts synced'
              : 'No contacts synced'}
          </div>
        </div>
      </section>

      {/* Flat Pipeline Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {isCustomerMode ? 'Sales Pipeline' : 'Fundraising Pipeline'}
          </h2>
          <Link
            to="/crm"
            className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 transition-colors"
          >
            <span>Open CRM</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
          {pipelineCols.map((col) => {
            const items = isCustomerMode
              ? customerAccounts
                  .filter((acc) => col.stages.includes(acc.stage || 'lead') || (col.id === 'leads' && !acc.stage))
                  .map((acc) => ({ id: acc.id, name: acc.name, sub: acc.industry }))
              : investors
                  .filter(
                    (inv) =>
                      (company.pipelineStages && col.stages.includes(company.pipelineStages[inv.id])) ||
                      (col.id === 'identified' &&
                        (!company.pipelineStages || !company.pipelineStages[inv.id]) &&
                        company.shortlistedInvestors?.includes(inv.id))
                  )
                  .map((inv) => ({ id: inv.id, name: inv.canonicalName, sub: inv.headquarters }));

            return (
              <div key={col.id} className="bg-white p-4 flex flex-col">
                <div className="flex items-baseline justify-between mb-3">
                  <span className="text-xs font-medium text-slate-600">{col.title}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400">{items.length}</span>
                </div>
                {items.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {items.slice(0, 3).map((item) => (
                      <li key={item.id} className="truncate">
                        <div className="font-medium text-slate-900 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                      </li>
                    ))}
                    {items.length > 3 && (
                      <li className="text-[11px] text-slate-400 pt-0.5 tabular-nums">
                        +{items.length - 3} more
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400 py-3">None yet</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Top High-Fit Matches — Clean Unboxed Metadata */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {isCustomerMode ? 'Top Target Accounts' : 'Top Investor Matches'}
          </h2>
          <Link
            to={isCustomerMode ? '/database' : '/discovery'}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {isCustomerMode ? (
            topCustomerMatches.length > 0 ? (
              topCustomerMatches.map(({ account, score }) => (
                <div
                  key={account.id}
                  className="px-5 py-4 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{account.name}</div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                      <span className="font-mono tabular-nums font-medium text-emerald-700">
                        {score.overallScore}% fit
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{account.industry}</span>
                      <span aria-hidden="true">·</span>
                      <span>{account.location}</span>
                      {account.signals && account.signals.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{account.signals.length} signals</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Link
                    to="/database"
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <span>Review</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                No matching accounts yet. Update your target industry or ACV in Company Profile.
              </div>
            )
          ) : topMatches.length > 0 ? (
            topMatches.map(({ investor, score, hasWarmIntro }) => (
              <div
                key={investor.id}
                className="px-5 py-4 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {investor.canonicalName}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                    <span className="font-mono tabular-nums font-medium text-blue-700">
                      {score.likelihoodIndex}% fit
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{investor.headquarters}</span>
                    {investor.sectors && investor.sectors.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-xs">{investor.sectors.slice(0, 2).join(', ')}</span>
                      </>
                    )}
                    {hasWarmIntro && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 font-medium">Warm intro</span>
                      </>
                    )}
                  </div>
                </div>
                <Link
                  to="/discovery"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  <span>Review</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-slate-500 text-xs">
              No high-fit matches yet. Adjust target stages or sectors in Company Profile.
            </div>
          )}
        </div>
      </section>

      <ManageCompaniesModal
        isOpen={showManageModal}
        onClose={() => setShowManageModal(false)}
      />
    </div>
  );
}
