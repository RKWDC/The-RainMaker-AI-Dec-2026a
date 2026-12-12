import { useState, useEffect, useMemo, useRef, ChangeEvent } from 'react';
import { 
  Wand2, Copy, CheckCircle2, X, Users, UserCheck, Sparkles, 
  Upload, Search, FileSpreadsheet, ChevronDown, Check, HelpCircle, Info,
  Mail, Send, ExternalLink, Clock, Target, Shield, Zap, Briefcase, 
  Calendar, ChevronRight, RefreshCw, Layers, Building2, Globe, ArrowRight,
  Loader2, Calculator, Bookmark, Plus, ArrowUpRight, MailCheck
} from 'lucide-react';
import { useCompany } from '../lib/companyContext';
import { useAuth, getAccessToken } from '../lib/auth';
import { useOnboarding } from '../lib/onboardingContext';
import { db } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, arrayUnion } from 'firebase/firestore';
import { Investor, InvestorPartner, LinkedInConnection } from '../types';
import LinkedInNetworkManager from '../components/LinkedInNetworkManager';
import TeamNetworkModal from '../components/TeamNetworkModal';
import TermSheetModelerModal from '../components/TermSheetModelerModal';
import ManageCompaniesModal from '../components/ManageCompaniesModal';
import { 
  loadUserLinkedInConnections, 
  parseLinkedInCSVText, 
  persistLinkedInConnections, 
  categorizeInvestorConnections,
  SectorMatchResult
} from '../lib/linkedInUtils';
import { safeJsonParse } from '../lib/jsonUtils';
import { Link, useSearchParams } from 'react-router';
import { DEMO_INVESTORS } from '../lib/demoData';
import { mergeInvestorCatalogs, getLocalCachedInvestors, saveLocalCachedInvestors } from '../lib/investorStorage';
import { formatCurrency } from '../lib/currencyUtils';

import CustomerSalesPipeline from '../components/customer/CustomerSalesPipeline';
import GovernmentCapturePipeline from '../components/government/GovernmentCapturePipeline';
import PipelineAnalyticsView from '../components/PipelineAnalyticsView';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { CapitalConnectionCopilot } from '../components/capital/CapitalConnectionCopilot';
import InvestorDraftReviewDrawer, { getInvestorDraftStatus } from '../components/capital/InvestorDraftReviewDrawer';

function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}

function FundraisingCRM() {
  const { user } = useAuth();
  const { activeCompany: company, updateCompany } = useCompany();
  const { openTour } = useOnboarding();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'analytics' ? 'analytics' : (searchParams.get('tab') === 'network' ? 'network' : (searchParams.get('tab') === 'table' ? 'table' : 'kanban'));
  const [activeTab, setActiveTab] = useState<'kanban' | 'table' | 'analytics' | 'network'>(initialTab);
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [pipelineStages, setPipelineStages] = useState<Record<string, string>>({});
  const [connections, setConnections] = useState<LinkedInConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [showManageModal, setShowManageModal] = useState(false);
  const [isAddingQuickMatches, setIsAddingQuickMatches] = useState(false);
  
  const [activeCopilotInvestor, setActiveCopilotInvestor] = useState<Investor | null>(null);
  const [activeTermSheetInvestor, setActiveTermSheetInvestor] = useState<Investor | null>(null);
  const [showDraftReview, setShowDraftReview] = useState(false);
  const [draftReviewInvestorId, setDraftReviewInvestorId] = useState<string | null>(null);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showActionsMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setShowActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowActionsMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showActionsMenu]);

  const draftStats = useMemo(() => {
    let needsReview = 0;
    let approved = 0;
    investors.forEach((inv) => {
      const st = getInvestorDraftStatus(inv);
      if (st === 'approved') approved++;
      else if (st === 'needs_review') needsReview++;
    });
    return { needsReview, approved, totalDrafted: needsReview + approved };
  }, [investors]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'analytics' || tab === 'network' || tab === 'table' || tab === 'kanban') {
      setActiveTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    async function loadData() {
      if (!user) {
        setLoading(false);
        return;
      }
      if (!company) {
        setInvestors([]);
        setLoading(false);
        return;
      }
      if (company.pipelineStages) {
        setPipelineStages(company.pipelineStages);
      }
      try {
        const shortlistedIds = new Set<string>((company.shortlistedInvestors || []).map(String));

        // 1. Fetch live from Firestore investors collection
        const firestoreDocs: Investor[] = [];
        try {
          const querySnapshot = await getDocs(collection(db, 'investors'));
          querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            let investorTypes = data.investorTypes || [];
            let needsUpdate = false;
            if (investorTypes.includes('VC') || investorTypes.includes('vc')) {
              investorTypes = Array.from(new Set(investorTypes.map((t: string) => (t === 'VC' || t === 'vc') ? 'Venture Capital' : t)));
              needsUpdate = true;
            }
            firestoreDocs.push({ id: docSnap.id, ...data, investorTypes } as Investor);
            if (needsUpdate) {
              setDoc(docSnap.ref, { investorTypes }, { merge: true }).catch(console.error);
            }
          });
        } catch (dbErr) {
          console.warn("Could not query Firestore investors directly:", dbErr);
        }

        // 2. Fetch local storage cached investors
        let localDocs: Investor[] = [];
        try {
          const localSaved = localStorage.getItem('cc_saved_investors') || localStorage.getItem('rm_saved_investors');
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed)) localDocs = parsed;
          }
        } catch (e) {
          console.warn("Could not read local investors:", e);
        }

        // 3. Combine into master lookup map using unified merge
        const unifiedMaster = mergeInvestorCatalogs(firestoreDocs, localDocs);
        const masterMap = new Map<string, Investor>();
        unifiedMaster.forEach(inv => masterMap.set(inv.id, inv));

        // 4. Resolve all shortlisted investors across the master pool
        const loaded: Investor[] = [];
        const missingInFirestore: Investor[] = [];

        shortlistedIds.forEach(id => {
          const found = masterMap.get(id);
          if (found) {
            loaded.push(found);
            const inFirestore = firestoreDocs.some(fd => fd.id === id);
            if (!inFirestore) {
              missingInFirestore.push(found);
            }
          }
        });

        // 5. Asynchronously persist any missing shortlisted docs to Firestore
        if (missingInFirestore.length > 0) {
          Promise.allSettled(
            missingInFirestore.map(inv => setDoc(doc(db, 'investors', inv.id), inv, { merge: true }))
          ).catch(e => console.warn("Auto-syncing shortlisted investors to Firestore error:", e));
        }

        setInvestors(loaded);

        // 6. Load connections with user-scoped persistence and effective email for master network
        const effectiveEmail = user?.email || localStorage.getItem('rm_user_email') || 'robertkwilliams.dc@gmail.com';
        const loadedConn = await loadUserLinkedInConnections(user.uid, effectiveEmail);
        setConnections(loadedConn);
      } catch (error) {
        console.warn("Error loading CRM pipeline:", error);
        setInvestors([]);
        setConnections([]);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user, company, company?.shortlistedInvestors]);

  const handleConnectionsUpdated = (updated: LinkedInConnection[]) => {
    setConnections(updated);
  };

  const syncInvestorsToStorageAndFirestore = (changedInvestors: Investor[]) => {
    if (changedInvestors.length === 0) return;
    try {
      const existingList = getLocalCachedInvestors();
      const map = new Map<string, Investor>();
      existingList.forEach((i) => map.set(i.id, i));
      changedInvestors.forEach((i) => map.set(i.id, i));
      saveLocalCachedInvestors(Array.from(map.values()));
    } catch {
      // ignore localStorage quota errors
    }

    Promise.allSettled(
      changedInvestors.map((inv) =>
        setDoc(doc(db, 'investors', inv.id), { savedCampaign: (inv as any).savedCampaign || null }, { merge: true })
      )
    ).catch(() => {
      // non-blocking
    });
  };

  const handleUpdateInvestorRecord = (updated: Investor) => {
    setInvestors((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
    setActiveCopilotInvestor((prev) => (prev && prev.id === updated.id ? updated : prev));
    syncInvestorsToStorageAndFirestore([updated]);
  };

  const handleUpdateAllInvestorRecords = (updatedList: Investor[]) => {
    setInvestors(updatedList);
    syncInvestorsToStorageAndFirestore(updatedList);
  };

  const handleOpenDraftReview = (investorId?: string) => {
    setDraftReviewInvestorId(investorId || null);
    setShowDraftReview(true);
  };

  const handleDropInvestor = async (investorId: string, stageId: string) => {
    if (!company) return;
    const newStages = { ...pipelineStages, [investorId]: stageId };
    setPipelineStages(newStages);
    
    try {
      await updateCompany(company.id, {
        pipelineStages: newStages
      });
    } catch (error) {
      console.error('Error updating pipeline stage:', error);
    }
  };

  const handleQuickAddSampleMatches = async () => {
    if (!company) return;
    setIsAddingQuickMatches(true);
    try {
      const topSamples = DEMO_INVESTORS.slice(0, 4);
      const newIds = topSamples.map(s => s.id);
      const mergedShortlist = Array.from(new Set([...(company.shortlistedInvestors || []), ...newIds]));

      await updateCompany(company.id, {
        shortlistedInvestors: mergedShortlist
      });

      await Promise.allSettled(
        topSamples.map(inv => setDoc(doc(db, 'investors', inv.id), inv, { merge: true }))
      );

      setInvestors(prev => {
        const map = new Map(prev.map(i => [i.id, i]));
        topSamples.forEach(i => map.set(i.id, i));
        return Array.from(map.values());
      });
    } catch (err) {
      console.error("Error adding quick sample matches:", err);
    } finally {
      setIsAddingQuickMatches(false);
    }
  };

  const getInvestorsForStage = (stageId: string) => {
    if (stageId === 'researching') {
      return investors.filter(inv => !pipelineStages[inv.id] || pipelineStages[inv.id] === 'researching');
    }
    return investors.filter(inv => pipelineStages[inv.id] === stageId);
  };

  return (
    <div className="space-y-6 relative h-full">
      {/* Clean Top Header */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-serif font-medium tracking-tight text-slate-900">Fundraising CRM</h2>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
              {company ? (
                <>
                  <span className="font-medium text-slate-700">{company.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{company.stage || 'Seed'} Stage</span>
                  {company.currentRoundTarget ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatCurrency(company.currentRoundTarget)} target</span>
                    </>
                  ) : null}
                  <span aria-hidden="true">·</span>
                  <span>{investors.length} tracked</span>
                </>
              ) : (
                <span>Track pipeline progression, warm intros, and LinkedIn connections.</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {draftStats.needsReview > 0 ? (
              <button
                type="button"
                onClick={() => handleOpenDraftReview()}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <MailCheck className="w-3.5 h-3.5" />
                <span>Review Drafts ({draftStats.needsReview})</span>
              </button>
            ) : (
              <Link
                to="/discovery"
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find Investors</span>
              </Link>
            )}

            <div className="relative" ref={actionsMenuRef}>
              <button
                type="button"
                onClick={() => setShowActionsMenu(prev => !prev)}
                aria-expanded={showActionsMenu}
                aria-haspopup="menu"
                className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>Actions</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showActionsMenu ? 'rotate-180' : ''}`} />
              </button>

              {showActionsMenu && (
                <div role="menu" className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      handleOpenDraftReview();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <MailCheck className="w-3.5 h-3.5 text-slate-400" />
                      <span>Review Outreach Drafts</span>
                    </span>
                    {draftStats.totalDrafted > 0 && (
                      <span className="text-[11px] text-slate-400 tabular-nums">{draftStats.totalDrafted}</span>
                    )}
                  </button>

                  <Link
                    to="/discovery"
                    onClick={() => setShowActionsMenu(false)}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <span>Find Investors in Discovery</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      setActiveTab('network');
                      setSearchParams({ tab: 'network' });
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-400" />
                    <span>Upload Network CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      setShowManageModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Switch Company Profile</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      openTour(3);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                    <span>CRM Walkthrough</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Underline View Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
          <button 
            type="button"
            onClick={() => {
              setActiveTab('kanban');
              setSearchParams({});
            }}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              activeTab === 'kanban'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Kanban Pipeline
          </button>
          <button 
            type="button"
            onClick={() => {
              setActiveTab('table');
              setSearchParams({ tab: 'table' });
            }}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              activeTab === 'table'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            List View
          </button>
          <button 
            type="button"
            onClick={() => {
              setActiveTab('analytics');
              setSearchParams({ tab: 'analytics' });
            }}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Analytics
          </button>
          <button 
            type="button"
            onClick={() => {
              setActiveTab('network');
              setSearchParams({ tab: 'network' });
            }}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'network'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            <span>LinkedIn Network</span>
            {connections.length > 0 && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                ({connections.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'analytics' ? (
        <div className="pt-2">
          <PipelineAnalyticsView />
        </div>
      ) : activeTab === 'network' ? (
        <LinkedInNetworkManager 
          standalone={true} 
          onConnectionsUpdated={handleConnectionsUpdated} 
        />
      ) : loading ? (
        <div className="py-16 text-center text-slate-500 space-y-3">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600">Loading your fundraising pipeline & connections...</p>
        </div>
      ) : !company ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="font-bold text-slate-900 text-base">No Company Profile Active</h3>
            <p className="text-xs text-slate-500">
              Create or select a company profile in Profile Setup to manage its dedicated fundraising CRM and investor pipeline.
            </p>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
          >
            <span>Set Up Company Profile</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : activeTab === 'kanban' ? (
        <div className="space-y-4">
          {/* Empty Pipeline Guidance Card */}
          {investors.length === 0 && (
            <div className="bg-gradient-to-r from-blue-50 via-indigo-50/50 to-purple-50 border border-blue-200 rounded-xl p-5 shadow-2xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Bookmark className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      Your Fundraising Pipeline is Ready for Targets
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Save investors from <strong>Investor Discovery</strong> (or <strong>Investor Database</strong>) to automatically populate them into your interactive Kanban board and track warm intro outreach.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to="/discovery"
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Go to Investor Discovery</span>
                  </Link>
                  <button
                    type="button"
                    disabled={isAddingQuickMatches}
                    onClick={handleQuickAddSampleMatches}
                    className="px-3.5 py-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isAddingQuickMatches ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-600" />}
                    <span>Quick-Populate 4 Top Matches</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-4 overflow-x-auto pb-4 h-[calc(100vh-270px)] custom-scrollbar">
            <Column 
              onDropInvestor={handleDropInvestor}  
              title="Researching & Strategy" 
              id="researching"
              investors={getInvestorsForStage('researching')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
            <Column 
              onDropInvestor={handleDropInvestor} 
              id="contacted" 
              title="Intro Requested" 
              investors={getInvestorsForStage('contacted')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
            <Column 
              onDropInvestor={handleDropInvestor} 
              id="first_meeting" 
              title="First Meeting" 
              investors={getInvestorsForStage('first_meeting')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
            <Column 
              onDropInvestor={handleDropInvestor} 
              id="diligence" 
              title="Diligence" 
              investors={getInvestorsForStage('diligence')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
            <Column 
              onDropInvestor={handleDropInvestor} 
              id="term_sheet" 
              title="Term Sheet" 
              investors={getInvestorsForStage('term_sheet')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor} 
              onOpenTermSheet={setActiveTermSheetInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
            <Column 
              onDropInvestor={handleDropInvestor} 
              id="passed" 
              title="Passed" 
              investors={getInvestorsForStage('passed')} 
              connections={connections}
              onOpenCopilot={setActiveCopilotInvestor}
              onReviewDraft={(inv) => handleOpenDraftReview(inv.id)}
            />
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-xs">
              <tr>
                <th className="px-6 py-3.5">Investor Name</th>
                <th className="px-6 py-3.5">Stage & Pipeline Status</th>
                <th className="px-6 py-3.5">Headquarters</th>
                <th className="px-6 py-3.5">Deployment</th>
                <th className="px-6 py-3.5">Warm Intro Contacts</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
              {investors.map(inv => {
                const stage = pipelineStages[inv.id] || 'researching';
                const warmMatchCount = connections.filter(c => 
                  (c.company || '').toLowerCase().includes((inv.canonicalName || '').toLowerCase().trim())
                ).length;

                return (
                  <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 text-sm">{inv.canonicalName}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">{inv.description}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="bg-blue-50 text-blue-700 text-xs font-semibold px-2.5 py-1 rounded-full border border-blue-200 capitalize">
                        {stage.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4">{inv.headquarters || 'United States'}</td>
                    <td className="px-6 py-4">
                      <span className="bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                        {inv.activeDeploymentClassification || 'Active'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {warmMatchCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          🤝 {warmMatchCount} connector{warmMatchCount === 1 ? '' : 's'}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">No direct matches</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(() => {
                          const dStatus = getInvestorDraftStatus(inv);
                          if (dStatus === 'no_draft') return null;
                          return (
                            <button
                              type="button"
                              onClick={() => handleOpenDraftReview(inv.id)}
                              className={`text-[11px] font-semibold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                                dStatus === 'approved'
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                              }`}
                            >
                              <MailCheck className="w-3 h-3" />
                              <span>{dStatus === 'approved' ? 'Approved' : 'Draft Ready'}</span>
                            </button>
                          );
                        })()}
                        <button 
                          onClick={() => setActiveCopilotInvestor(inv)}
                          className="text-blue-600 hover:text-blue-700 font-semibold text-xs inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Connection Copilot</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {investors.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 space-y-2">
                    <p className="italic">No investors shortlisted in CRM yet for {company.name}.</p>
                    <Link
                      to="/discovery"
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
                    >
                      <span>Browse Investor Discovery to add targets →</span>
                    </Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Capital Connection Copilot Modal */}
      {activeCopilotInvestor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <CapitalConnectionCopilot 
              investor={activeCopilotInvestor} 
              userConnections={connections}
              onConnectionsUpdated={handleConnectionsUpdated}
              onClose={() => setActiveCopilotInvestor(null)} 
              onUpdateStage={(investorId, stage) => {
                handleDropInvestor(investorId, stage);
              }}
              onUpdateInvestor={(updated) => {
                handleUpdateInvestorRecord(updated);
              }}
            />
          </div>
        </div>
      )}

      {/* Fundraising Outreach Draft Review Queue Drawer */}
      <InvestorDraftReviewDrawer
        isOpen={showDraftReview}
        onClose={() => setShowDraftReview(false)}
        investors={investors}
        company={company}
        connections={connections}
        initialInvestorId={draftReviewInvestorId}
        onUpdateInvestor={handleUpdateInvestorRecord}
        onUpdateAllInvestors={handleUpdateAllInvestorRecords}
        onOpenCopilot={(inv) => setActiveCopilotInvestor(inv)}
      />

      {/* Term Sheet Modeler Modal */}
      {activeTermSheetInvestor && (
        <TermSheetModelerModal 
          investor={activeTermSheetInvestor}
          onClose={() => setActiveTermSheetInvestor(null)}
        />
      )}

      {/* Manage Companies Switcher Modal */}
      {showManageModal && (
        <ManageCompaniesModal
          isOpen={showManageModal}
          onClose={() => setShowManageModal(false)}
        />
      )}
    </div>
  );
}

function Column({ 
  title, 
  id,
  investors, 
  connections,
  onOpenCopilot,
  onDropInvestor,
  onOpenTermSheet,
  onReviewDraft
}: { 
  title: string; 
  id: string;
  investors: Investor[]; 
  connections: LinkedInConnection[];
  onOpenCopilot: (inv: Investor) => void;
  onDropInvestor: (investorId: string, stageId: string) => void;
  onOpenTermSheet?: (inv: Investor) => void;
  onReviewDraft?: (inv: Investor) => void;
}) {
  return (
    <div 
      className="w-80 shrink-0 flex flex-col bg-slate-50 rounded-xl border border-slate-200 h-full"
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
      onDrop={(e) => {
        e.preventDefault();
        const investorId = e.dataTransfer.getData('text/plain');
        if (investorId) {
          onDropInvestor(investorId, id);
        }
      }}
    >
      <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white rounded-t-xl">
        <h3 className="font-semibold text-slate-700 text-xs uppercase tracking-wider">{title}</h3>
        <span className="bg-slate-100 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">{investors.length}</span>
      </div>
      <div className="p-3 space-y-3 overflow-y-auto flex-1">
        {investors.map(inv => {
          const warmMatchCount = connections.filter(c => 
            (c.company || '').toLowerCase().includes((inv.canonicalName || '').toLowerCase().trim())
          ).length;

          return (
            <div 
              key={inv.id}
              draggable
              onDragStart={(e) => { e.dataTransfer.setData('text/plain', inv.id); }}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs cursor-grab active:cursor-grabbing hover:border-blue-400 hover:shadow-xs transition-all group space-y-2.5"
            >
              <div onClick={() => onOpenCopilot(inv)} className="cursor-pointer">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-bold text-slate-900 text-sm group-hover:text-blue-600 transition-colors">
                    {inv.canonicalName}
                  </h4>
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0 ${
                    inv.activeDeploymentClassification === 'Active' 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {inv.activeDeploymentClassification || 'Active'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">{inv.description || inv.headquarters}</p>
              </div>

              {/* Check Range & Stages */}
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                <span className="font-medium">
                  {inv.initialCheckMin || inv.initialCheckMax ? (
                    `Check: ${inv.initialCheckMin ? `$${(inv.initialCheckMin / 1000000).toFixed(inv.initialCheckMin % 1000000 === 0 ? 0 : 1)}M` : ''}${inv.initialCheckMin && inv.initialCheckMax ? ' – ' : ''}${inv.initialCheckMax ? `$${(inv.initialCheckMax / 1000000).toFixed(inv.initialCheckMax % 1000000 === 0 ? 0 : 1)}M` : ''}`
                  ) : (
                    inv.headquarters || 'USA'
                  )}
                </span>
                {warmMatchCount > 0 && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                    🤝 {warmMatchCount} warm
                  </span>
                )}
              </div>
              
              <div className="pt-2 border-t border-slate-100 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <button 
                    onClick={(e) => { e.stopPropagation(); onOpenCopilot(inv); }} 
                    className="flex items-center text-blue-600 hover:text-blue-700 text-xs font-semibold py-1 transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5 mr-1.5" />
                    Connection Copilot
                  </button>
                  {(() => {
                    const draftStatus = getInvestorDraftStatus(inv);
                    if (draftStatus === 'no_draft' || !onReviewDraft) return null;
                    return (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReviewDraft(inv);
                        }}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer shrink-0 ${
                          draftStatus === 'approved'
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                        title="Open Fundraising Draft Review Queue"
                      >
                        <MailCheck className="w-2.5 h-2.5" />
                        <span>{draftStatus === 'approved' ? 'Approved' : 'Draft Ready'}</span>
                      </button>
                    );
                  })()}
                </div>
                {id === 'term_sheet' && onOpenTermSheet && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); onOpenTermSheet(inv); }}
                    className="flex items-center justify-center text-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold px-2 py-1.5 rounded-lg transition-colors w-full cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                    Model Term Sheet
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {investors.length === 0 && (
          <div className="text-center p-6 text-xs text-slate-400 italic border-2 border-dashed border-slate-200 rounded-xl m-1">
            Drop cards here
          </div>
        )}
      </div>
    </div>
  );
}

export default function CRM() {
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  if (isGovernmentMode) {
    return <GovernmentCapturePipeline />;
  }
  return isCustomerMode ? <CustomerSalesPipeline /> : <FundraisingCRM />;
}
