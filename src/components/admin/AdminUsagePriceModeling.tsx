import React, { useState, useEffect, useMemo } from 'react';
import { 
  DollarSign, TrendingUp, Users, Cpu, Search, Sparkles, 
  BarChart3, RefreshCw, Download, ArrowUpRight, ArrowDownRight, 
  AlertTriangle, ShieldCheck, CheckCircle2, Sliders, ExternalLink,
  Zap, Clock, Mail, FileText, ChevronRight, Filter, Info, Eye,
  HelpCircle, PieChart, Layers, Settings2, Save, UserPlus, Trash2, X, Check, Copy
} from 'lucide-react';
import { 
  fetchPlatformUsageSummary, 
  updatePlatformPricingModel,
  exportUsageToCsv,
  calculateUserEconomicsUnderTier,
  syncRealUsersWithServer,
  registerBetaTester,
  clearMockUsersFromServer,
  MOCK_PERSONA_EMAILS,
  isMockPersonaEmail,
  PlatformUsageOverview, 
  UserUsageSummary, 
  PricingTier, 
  PricingModelConfig 
} from '../../lib/usageTracker';
import { useAuth } from '../../lib/auth';
import { db } from '../../lib/firebase';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';

export default function AdminUsagePriceModeling() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [overview, setOverview] = useState<PlatformUsageOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Active view tab
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'features' | 'pricing' | 'timeline'>('users');

  // Search & Filter state in Users Table
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'system_admin' | 'admin' | 'founder' | 'guest'>('all');
  const [sortBy, setSortBy] = useState<'cost' | 'tokens' | 'requests' | 'searches'>('cost');

  // User Drilldown Modal State
  const [selectedUser, setSelectedUser] = useState<UserUsageSummary | null>(null);

  // Beta Tester Registration Modal State
  const [showAddTesterModal, setShowAddTesterModal] = useState(false);
  const [testerEmail, setTesterEmail] = useState('');
  const [testerName, setTesterName] = useState('');
  const [testerCompany, setTesterCompany] = useState('');
  const [testerRole, setTesterRole] = useState<'founder' | 'admin' | 'viewer'>('founder');
  const [addingTester, setAddingTester] = useState(false);
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);
  const [clearingMock, setClearingMock] = useState(false);

  // Beta Tester Conversion Proposal Modal State
  const [conversionUser, setConversionUser] = useState<UserUsageSummary | null>(null);
  const [selectedConversionOffer, setSelectedConversionOffer] = useState<'charter' | 'annual' | 'growth'>('charter');
  const [copiedProposal, setCopiedProposal] = useState(false);

  // Price Modeling Sandbox State (editable copies)
  const [targetMargin, setTargetMargin] = useState<number>(85);
  const [fixedOverhead, setFixedOverhead] = useState<number>(45);
  const [tierPricing, setTierPricing] = useState<Record<string, number>>({
    starter: 79,
    growth: 199,
    scale: 499,
    enterprise: 1499
  });
  const [searchOveragePrice, setSearchOveragePrice] = useState<number>(0.07);
  const [token1MOveragePrice, setToken1MOveragePrice] = useState<number>(1.20);
  const [savingPricing, setSavingPricing] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  const loadData = async (days: number = periodDays) => {
    setRefreshing(true);
    setError(null);
    try {
      // 1. Fetch real users from Server Disk, Local Cache, and Firestore
      const realUsersMap = new Map<string, { id: string; email: string; displayName?: string; role?: string; companyName?: string }>();

      // 1a. Server disk
      try {
        const srvRes = await fetch('/api/admin/users');
        if (srvRes.ok) {
          const srvData = await srvRes.json();
          if (srvData?.users && Array.isArray(srvData.users)) {
            srvData.users.forEach((u: any) => {
              if (u && u.email && !MOCK_PERSONA_EMAILS.has(u.email.toLowerCase().trim())) {
                realUsersMap.set(u.email.toLowerCase().trim(), {
                  id: u.id,
                  email: u.email,
                  displayName: u.displayName || u.name,
                  role: u.role || 'founder',
                  companyName: u.companyName || u.company || 'Client Workspace'
                });
              }
            });
          }
        }
      } catch (err) {
        console.warn("Could not read /api/admin/users in price modeling:", err);
      }

      // 1b. Local storage
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem('rm_platform_users');
          if (raw) {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
              list.forEach((u: any) => {
                if (u && u.email && !MOCK_PERSONA_EMAILS.has(u.email.toLowerCase().trim())) {
                  const key = u.email.toLowerCase().trim();
                  if (!realUsersMap.has(key)) {
                    realUsersMap.set(key, {
                      id: u.id,
                      email: u.email,
                      displayName: u.displayName || u.name,
                      role: u.role || 'founder',
                      companyName: u.companyName || u.company || 'Client Workspace'
                    });
                  }
                }
              });
            }
          }
        } catch {
          // ignore
        }
      }

      // 1c. Firestore
      try {
        const userSnaps = await getDocs(collection(db, 'users'));
        userSnaps.forEach(snap => {
          const d = snap.data();
          if (d.email && !MOCK_PERSONA_EMAILS.has(d.email.toLowerCase().trim())) {
            const key = d.email.toLowerCase().trim();
            realUsersMap.set(key, {
              id: snap.id,
              email: d.email,
              displayName: d.displayName || d.name,
              role: d.role || 'founder',
              companyName: d.companyName || d.company || 'Client Workspace'
            });
          }
        });
      } catch (e) {
        console.warn("Could not read users collection from Firestore:", e);
      }

      const realUsers = Array.from(realUsersMap.values());

      // Ensure root super admin Robert Williams is always present
      if (!realUsers.some(u => u.email.toLowerCase() === 'robertkwilliams.dc@gmail.com')) {
        realUsers.unshift({
          id: 'super_admin_robert',
          email: 'RobertKWilliams.DC@gmail.com',
          displayName: 'Robert Williams',
          role: 'system_admin',
          companyName: 'RainMaker AI Platform'
        });
      }

      // Ensure Jenni is seeded if not present
      if (!realUsers.some(u => u.email.toLowerCase() === 'jenni@explorewhatif.com')) {
        realUsers.push({
          id: 'user_jenni_explorewhatif',
          email: 'jenni@explorewhatif.com',
          displayName: 'Jenni',
          role: 'founder',
          companyName: 'Explore What If'
        });
      }

      // Sync real users with server telemetry
      await syncRealUsersWithServer(realUsers);

      // 2. Fetch usage summary from telemetry server
      const data = await fetchPlatformUsageSummary(days);
      
      // Strict client-side filter to guarantee zero mock personas ever appear
      data.users = data.users.filter(u => !isMockPersonaEmail(u.userEmail));
      
      // Accurately recalculate platform burn from real users only
      data.totalCostUsd = Number(data.users.reduce((acc, u) => acc + (u.totalCostUsd || 0), 0).toFixed(2));
      data.totalTokens = data.users.reduce((acc, u) => acc + (u.totalTokens || 0), 0);
      data.totalPromptTokens = data.users.reduce((acc, u) => acc + (u.promptTokens || 0), 0);
      data.totalCompletionTokens = data.users.reduce((acc, u) => acc + (u.completionTokens || 0), 0);
      data.totalSearchGroundingQueries = data.users.reduce((acc, u) => acc + (u.searchGroundingQueries || 0), 0);
      data.totalAudioMinutes = Number(data.users.reduce((acc, u) => acc + (u.audioMinutes || 0), 0).toFixed(1));
      data.totalSmtpChecks = data.users.reduce((acc, u) => acc + (u.smtpChecks || 0), 0);
      data.totalRequests = data.users.reduce((acc, u) => acc + (u.requestCount || 0), 0);
      const activeRealUsers = data.users.filter(u => u.requestCount > 0);
      data.activeUserCount = activeRealUsers.length;
      data.averageCostPerUserUsd = activeRealUsers.length > 0 ? Number((data.totalCostUsd / activeRealUsers.length).toFixed(2)) : 0;

      setOverview(data);

      if (data.pricingModel) {
        setTargetMargin(data.pricingModel.targetGrossMarginPercent || 85);
        setFixedOverhead(data.pricingModel.baseInfrastructureFixedCostMonthly || 45);
        const map: Record<string, number> = {};
        for (const t of data.pricingModel.tiers) {
          map[t.id] = t.monthlyPrice;
        }
        setTierPricing(map);
      }
    } catch (err: any) {
      console.error("Failed to load usage summary:", err);
      setError(err.message || "Failed to load usage summary data");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(periodDays);
  }, [periodDays]);

  const handleRegisterBetaTester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testerEmail.trim()) return;

    setAddingTester(true);
    try {
      const cleanEmail = testerEmail.trim().toLowerCase();
      const cleanName = testerName.trim() || cleanEmail.split('@')[0];
      const cleanCompany = testerCompany.trim() || 'Beta Workspace';

      await registerBetaTester({
        userEmail: cleanEmail,
        userName: cleanName,
        companyName: cleanCompany,
        userRole: testerRole
      });

      // Also persist to Firestore users collection
      try {
        const uid = `beta_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
        await setDoc(doc(db, 'users', uid), {
          email: cleanEmail,
          displayName: cleanName,
          companyName: cleanCompany,
          role: testerRole,
          createdAt: new Date().toISOString(),
          isBetaTester: true
        }, { merge: true });
      } catch (err) {
        console.warn("Could not write beta tester to Firestore:", err);
      }

      setActionSuccessNotice(`Beta tester ${cleanName} (${cleanEmail}) registered successfully.`);
      setShowAddTesterModal(false);
      setTesterEmail('');
      setTesterName('');
      setTesterCompany('');
      await loadData();
      setTimeout(() => setActionSuccessNotice(null), 5000);
    } catch (err: any) {
      alert(err.message || "Failed to register beta tester");
    } finally {
      setAddingTester(false);
    }
  };

  const handleClearMockData = async () => {
    setClearingMock(true);
    try {
      await clearMockUsersFromServer();
      setActionSuccessNotice("Mock user data purged. Reporting exclusively verified real users.");
      await loadData();
      setTimeout(() => setActionSuccessNotice(null), 5000);
    } catch (err: any) {
      alert("Failed to clear mock data");
    } finally {
      setClearingMock(false);
    }
  };

  // Filtered and sorted users
  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    return overview.users.filter(u => {
      const matchesSearch = 
        u.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.companyName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === 'all' || u.userRole === roleFilter;
      return matchesSearch && matchesRole;
    }).sort((a, b) => {
      if (sortBy === 'cost') return b.totalCostUsd - a.totalCostUsd;
      if (sortBy === 'tokens') return b.totalTokens - a.totalTokens;
      if (sortBy === 'requests') return b.requestCount - a.requestCount;
      if (sortBy === 'searches') return b.searchGroundingQueries - a.searchGroundingQueries;
      return 0;
    });
  }, [overview, searchQuery, roleFilter, sortBy]);

  // Projected Cohort Revenue & Gross Margin under currently modeled prices
  const modeledFinancials = useMemo(() => {
    if (!overview) {
      return {
        projectedMonthlyRevenue: 0,
        platformCogs: 0,
        grossProfit: 0,
        grossMarginPercent: 0,
        netProfit: 0,
        breakEvenUsers: 0,
        userMargins: []
      };
    }

    const tierMap = new Map<string, PricingTier>();
    for (const t of overview.pricingModel.tiers) {
      tierMap.set(t.id, {
        ...t,
        monthlyPrice: tierPricing[t.id] ?? t.monthlyPrice
      });
    }

    let totalProjectedRevenue = 0;
    const userMargins = overview.users.map(u => {
      // Find matching tier
      const tier = tierMap.get(u.suggestedTier) || tierMap.get('starter')!;
      const econ = calculateUserEconomicsUnderTier(u, tier, overview.pricingModel.unitCostRates);
      totalProjectedRevenue += econ.totalBilledToUser;
      return {
        user: u,
        tier,
        ...econ
      };
    });

    const platformCogs = overview.totalCostUsd;
    const grossProfit = totalProjectedRevenue - platformCogs;
    const grossMarginPercent = totalProjectedRevenue > 0 ? (grossProfit / totalProjectedRevenue) * 100 : 0;
    const netProfit = grossProfit - fixedOverhead;
    const avgUserBilled = overview.activeUserCount > 0 ? totalProjectedRevenue / overview.activeUserCount : 199;
    const avgUserCogs = overview.averageCostPerUserUsd;
    const contributionPerUser = Math.max(10, avgUserBilled - avgUserCogs);
    const breakEvenUsers = Math.ceil(fixedOverhead / contributionPerUser);

    return {
      projectedMonthlyRevenue: Number(totalProjectedRevenue.toFixed(2)),
      platformCogs: Number(platformCogs.toFixed(2)),
      grossProfit: Number(grossProfit.toFixed(2)),
      grossMarginPercent: Number(grossMarginPercent.toFixed(1)),
      netProfit: Number(netProfit.toFixed(2)),
      breakEvenUsers,
      userMargins
    };
  }, [overview, tierPricing, fixedOverhead]);

  const handleSavePricingModel = async () => {
    if (!overview) return;
    setSavingPricing(true);
    setSaveSuccessNotice(false);
    try {
      const updatedTiers = overview.pricingModel.tiers.map(t => ({
        ...t,
        monthlyPrice: tierPricing[t.id] ?? t.monthlyPrice,
        overagePerSearch: searchOveragePrice,
        overagePer1MTokens: token1MOveragePrice
      }));

      await updatePlatformPricingModel({
        targetGrossMarginPercent: targetMargin,
        baseInfrastructureFixedCostMonthly: fixedOverhead,
        tiers: updatedTiers
      }, user?.email || 'admin');

      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 3000);
      loadData(periodDays);
    } catch (err: any) {
      alert("Failed to save pricing model: " + err.message);
    } finally {
      setSavingPricing(false);
    }
  };

  const handleExportCsv = () => {
    if (!overview) return;
    exportUsageToCsv(overview.users, overview.pricingModel.tiers);
  };

  if (loading && !overview) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
        <h4 className="text-base font-semibold text-slate-800">Calculating Platform Usage & Unit Economics...</h4>
        <p className="text-xs text-slate-500 mt-1">Aggregating token meters, Google Search grounding logs, and live audio minutes.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {actionSuccessNotice && (
        <div className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl shadow-lg flex items-center justify-between border border-slate-700 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{actionSuccessNotice}</span>
          </div>
          <button onClick={() => setActionSuccessNotice(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Banner / Period Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                User Usage Telemetry & Price Modeling
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Unit Economics Suite
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Track live platform burn, user-level compute consumption, and simulate subscription gross margins.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Period selector */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => setPeriodDays(7)}
              className={`px-3 py-1.5 font-medium rounded-lg transition-all ${
                periodDays === 7 ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setPeriodDays(14)}
              className={`px-3 py-1.5 font-medium rounded-lg transition-all ${
                periodDays === 14 ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              14 Days
            </button>
            <button
              onClick={() => setPeriodDays(30)}
              className={`px-3 py-1.5 font-medium rounded-lg transition-all ${
                periodDays === 30 ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setPeriodDays(90)}
              className={`px-3 py-1.5 font-medium rounded-lg transition-all ${
                periodDays === 90 ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              90 Days
            </button>
          </div>

          <button
            onClick={() => loadData(periodDays)}
            disabled={refreshing}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors"
            title="Refresh Metrics"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          <button
            onClick={handleExportCsv}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-800 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <div>
            <p className="font-semibold">Failed to fetch live usage data</p>
            <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* KPI METRIC CARDS */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {/* Card 1: Total COGS */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-medium">Total COGS Burn</span>
              <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-[10px]">
                $
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              ${overview.totalCostUsd.toFixed(2)}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1">
              <span>Past {periodDays} days</span>
              <span className="text-slate-400">•</span>
              <span className="font-medium text-slate-700">${(overview.totalCostUsd * (30 / periodDays)).toFixed(0)}/mo run</span>
            </div>
          </div>

          {/* Card 2: Total LLM Tokens */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-medium">Total LLM Tokens</span>
              <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-[10px]">
                <Cpu className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {(overview.totalTokens / 1000000).toFixed(2)}M
            </div>
            <div className="text-[11px] text-slate-500 mt-1 truncate">
              {(overview.totalPromptTokens / 1000000).toFixed(1)}M in • {(overview.totalCompletionTokens / 1000000).toFixed(1)}M out
            </div>
          </div>

          {/* Card 3: Google Search Grounding */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-medium">Search Grounding</span>
              <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-[10px]">
                <Search className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {overview.totalSearchGroundingQueries.toLocaleString()}
            </div>
            <div className="text-[11px] text-amber-700 font-medium mt-1">
              ${(overview.totalSearchGroundingQueries * 0.035).toFixed(2)} cost ($0.035/q)
            </div>
          </div>

          {/* Card 4: Live Audio Minutes */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-medium">Live Voice Stream</span>
              <span className="w-6 h-6 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-[10px]">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {overview.totalAudioMinutes.toFixed(1)}m
            </div>
            <div className="text-[11px] text-purple-700 font-medium mt-1">
              ${(overview.totalAudioMinutes * 0.014).toFixed(2)} audio cost
            </div>
          </div>

          {/* Card 5: Cost Per Active User */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-medium">Avg Cost / User</span>
              <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-[10px]">
                <Users className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              ${overview.averageCostPerUserUsd.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Across {overview.activeUserCount} active seats
            </div>
          </div>

          {/* Card 6: Modeled Margin % */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
              <span className="font-medium">Projected Margin</span>
              <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px]">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-emerald-400">
              {modeledFinancials.grossMarginPercent}%
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              ${modeledFinancials.grossProfit.toFixed(0)} gross profit / mo
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB NAVIGATION */}
      <div className="border-b border-slate-200">
        <div className="flex items-center gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab('users')}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'users'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>User-by-User Breakdown & Economics</span>
            {overview && (
              <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px]">
                {overview.activeUserCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('pricing')}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'pricing'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Interactive Price Modeling & Packaging</span>
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
              Simulator
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('features')}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'features'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <PieChart className="w-4 h-4" />
            <span>Feature Cost Drivers</span>
          </button>

          <button
            onClick={() => setActiveSubTab('timeline')}
            className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'timeline'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Daily Burn Timeline</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: USERS BREAKDOWN & UNIT ECONOMICS */}
      {activeSubTab === 'users' && overview && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search user by name, email, or company workspace..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Filter className="w-3.5 h-3.5" />
                <span>Role:</span>
              </div>
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Roles</option>
                <option value="system_admin">System Admin</option>
                <option value="admin">Platform Admin</option>
                <option value="founder">Founder / Exec</option>
                <option value="guest">Guest</option>
              </select>

              <div className="flex items-center gap-1.5 text-slate-500 ml-1">
                <span>Sort by:</span>
              </div>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cost">Highest Cost ($ COGS)</option>
                <option value="tokens">Total Tokens</option>
                <option value="searches">Search Grounding Queries</option>
                <option value="requests">Request Count</option>
              </select>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setShowAddTesterModal(true)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Register Beta Tester</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearMockData}
                  disabled={clearingMock}
                  className="px-2.5 py-1.5 border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-slate-600 hover:text-rose-700 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                  title="Remove any legacy synthetic mock users"
                >
                  <Trash2 className="w-3 h-3 text-slate-400" />
                  <span>{clearingMock ? "Purging..." : "Purge Mock"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Verified Real Telemetry Status Banner */}
          <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900">Verified Production Telemetry: </span>
                <span className="text-slate-600">
                  Exclusively tracking real authenticated platform accounts and provisioned beta testers. All synthetic mock personas have been removed.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 bg-white border border-blue-200 rounded-lg font-mono font-bold text-blue-700 text-[11px]">
                {overview.users.length} Real Users Registered
              </span>
            </div>
          </div>

          {/* User Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-4">User & Workspace</th>
                    <th className="py-3 px-3 text-right">Total COGS ($)</th>
                    <th className="py-3 px-3 text-right">Tokens Consumed</th>
                    <th className="py-3 px-3 text-right">Grounding Searches</th>
                    <th className="py-3 px-3 text-right">Live Audio</th>
                    <th className="py-3 px-3 text-right">SMTP Checks</th>
                    <th className="py-3 px-3">Top Feature Used</th>
                    <th className="py-3 px-3 text-center">Suggested Tier</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        No users match the search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u, i) => {
                      const tier = overview.pricingModel.tiers.find(t => t.id === u.suggestedTier) || overview.pricingModel.tiers[0];
                      const econ = calculateUserEconomicsUnderTier(u, tier, overview.pricingModel.unitCostRates);

                      return (
                        <tr key={u.userEmail} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                                {u.userName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 flex items-center gap-1.5 truncate">
                                  <span>{u.userName}</span>
                                  {u.userRole === 'system_admin' && (
                                    <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-purple-100 text-purple-700">
                                      Super
                                    </span>
                                  )}
                                  {u.userRole === 'admin' && (
                                    <span className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded bg-blue-100 text-blue-700">
                                      Admin
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono truncate">{u.userEmail}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{u.companyName}</div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right">
                            <div className="font-bold text-slate-900 font-mono text-sm">
                              ${u.totalCostUsd.toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {u.requestCount} requests
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right">
                            <span className="font-semibold text-slate-800 font-mono">
                              {(u.totalTokens / 1000).toLocaleString()}k
                            </span>
                            <div className="text-[10px] text-slate-400">
                              {((u.promptTokens / u.totalTokens) * 100 || 0).toFixed(0)}% in
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right font-mono font-medium text-amber-700">
                            {u.searchGroundingQueries}
                            <div className="text-[10px] text-slate-400">
                              ${(u.searchGroundingQueries * 0.035).toFixed(2)}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right font-mono text-purple-700">
                            {u.audioMinutes > 0 ? `${u.audioMinutes.toFixed(1)}m` : '—'}
                          </td>

                          <td className="py-3.5 px-3 text-right font-mono text-slate-700">
                            {u.smtpChecks > 0 ? u.smtpChecks : '—'}
                          </td>

                          <td className="py-3.5 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 truncate max-w-[170px]" title={u.topFeature}>
                              {u.topFeature}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              u.suggestedTier === 'scale' 
                                ? 'bg-purple-100 text-purple-800 border border-purple-200' 
                                : u.suggestedTier === 'growth' 
                                ? 'bg-blue-100 text-blue-800 border border-blue-200' 
                                : 'bg-slate-100 text-slate-800 border border-slate-200'
                            }`}>
                              {tier.name}
                            </span>
                            <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                              {econ.grossMarginPercent}% margin
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setSelectedUser(u)}
                                className="px-2.5 py-1 text-slate-700 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Drilldown
                              </button>
                              <button
                                onClick={() => {
                                  setConversionUser(u);
                                  setSelectedConversionOffer('charter');
                                  setCopiedProposal(false);
                                }}
                                className="px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors shadow-2xs"
                                title="Draft a high-converting proposal to transition this beta tester to a paying subscriber"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                                Convert to Paid
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Percentile Stats Footer */}
            <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-4">
                <span className="font-semibold text-slate-800">Cost Distribution Benchmarks:</span>
                <span>p50 (Median): <strong className="text-slate-900 font-mono">${overview.percentiles.p50.toFixed(2)}</strong></span>
                <span>p75: <strong className="text-slate-900 font-mono">${overview.percentiles.p75.toFixed(2)}</strong></span>
                <span>p90 (Power): <strong className="text-slate-900 font-mono">${overview.percentiles.p90.toFixed(2)}</strong></span>
                <span>p99 (Max): <strong className="text-slate-900 font-mono">${overview.percentiles.p99.toFixed(2)}</strong></span>
              </div>
              <div className="text-slate-500 text-[11px]">
                Showing {filteredUsers.length} of {overview.activeUserCount} total users
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PRICE MODELING & PACKAGING SIMULATOR */}
      {activeSubTab === 'pricing' && overview && (
        <div className="space-y-6">
          {/* REAL INFRASTRUCTURE & UNIT ECONOMICS GUIDE */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Real RainMaker Infrastructure & AI Cost Truth</h3>
                  <p className="text-xs text-slate-500">Verified raw wholesale rates paid out of pocket to Google Cloud and Gemini API.</p>
                </div>
              </div>
              <span className="self-start sm:self-auto px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Wholesale Cost Guide
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-blue-600" />
                  Gemini 2.5 / 3.8 Flash
                </div>
                <div className="text-lg font-bold text-slate-900 font-mono">$0.075 <span className="text-[11px] font-normal text-slate-500">/ 1M tokens</span></div>
                <div className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                  $0.30 / 1M output tokens. 1,000 standard ICP or battlecard runs cost only <strong>~$0.45 total</strong>.
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-amber-600" />
                  Google Search Grounding
                </div>
                <div className="text-lg font-bold text-slate-900 font-mono">$0.035 <span className="text-[11px] font-normal text-slate-500">/ query</span></div>
                <div className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                  $35.00 / 1,000 live web queries. (Google provides 1,500 free queries/day promo). 100 investor dossier searches = $3.50.
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-purple-600" />
                  Gemini Live Audio
                </div>
                <div className="text-lg font-bold text-slate-900 font-mono">$0.014 <span className="text-[11px] font-normal text-slate-500">/ min</span></div>
                <div className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                  ~$0.84 per full hour of continuous interactive voice streaming with RainMaker advisor.
                </div>
              </div>

              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800 mb-1 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  Active Beta Tester COGS
                </div>
                <div className="text-lg font-bold text-emerald-900 font-mono">$3.50 – $8.00 <span className="text-[11px] font-normal text-emerald-700">/ mo</span></div>
                <div className="text-[10px] text-emerald-800 mt-1 font-medium leading-relaxed">
                  At <strong>$79/mo</strong> Founder Solo price, gross margin is <strong>94.3%</strong>. Just 1 paying user covers your entire server!
                </div>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="leading-relaxed">
                <strong>Recommended Pricing Strategy to Convert Beta Testers:</strong> Offer your current active beta testers an exclusive <strong>Charter Founder</strong> rate of <strong>$79/month</strong> (or $790/year with 2 months free). Because your real wholesale API cost per active user is under $8/month, you generate <strong>$71+ monthly gross profit per converted tester</strong> with 90%+ gross margin.
              </div>
            </div>
          </div>

          {/* Simulator Controls & Margin Projections */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Column 1: Financial Outcome Summary */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-6 shadow-md border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs uppercase font-bold tracking-wider text-slate-400">
                    Modeled Portfolio Unit Economics
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Live Calculation
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-slate-400 text-xs">Projected Monthly Revenue (MRR)</span>
                    <div className="text-3xl font-extrabold text-white mt-0.5">
                      ${modeledFinancials.projectedMonthlyRevenue.toLocaleString()}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400 text-[11px]">Variable Platform COGS</span>
                      <div className="text-lg font-bold text-rose-400 font-mono">
                        ${modeledFinancials.platformCogs.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[11px]">Target Gross Margin</span>
                      <div className="text-lg font-bold text-emerald-400 font-mono">
                        {modeledFinancials.grossMarginPercent}%
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400 text-[11px]">Gross Profit (MRR - COGS)</span>
                      <div className="text-lg font-bold text-white font-mono">
                        ${modeledFinancials.grossProfit.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[11px]">Net after ${fixedOverhead} Hosting</span>
                      <div className="text-lg font-bold text-emerald-300 font-mono">
                        ${modeledFinancials.netProfit.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 space-y-1.5">
                <div className="flex justify-between">
                  <span>Break-Even Users Needed:</span>
                  <span className="font-bold text-white">{modeledFinancials.breakEvenUsers} paying seats</span>
                </div>
                <div className="flex justify-between">
                  <span>Average Revenue Per Account (ARPU):</span>
                  <span className="font-bold text-white">
                    ${(modeledFinancials.projectedMonthlyRevenue / (overview.activeUserCount || 1)).toFixed(0)}/mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Average Gross Margin Per User:</span>
                  <span className="font-bold text-emerald-400">
                    ${(modeledFinancials.grossProfit / (overview.activeUserCount || 1)).toFixed(0)}/mo
                  </span>
                </div>
              </div>
            </div>

            {/* Column 2 & 3: Model Assumptions & Interactive Sliders */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Pricing Assumptions & Tier Editor</h3>
                  <p className="text-xs text-slate-500">Fine-tune tier prices and overage markups to achieve target margin.</p>
                </div>

                <div className="flex items-center gap-2">
                  {saveSuccessNotice && (
                    <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Model Saved!
                    </span>
                  )}
                  <button
                    onClick={handleSavePricingModel}
                    disabled={savingPricing}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingPricing ? "Saving..." : "Save Pricing Model"}
                  </button>
                </div>
              </div>

              {/* Sliders: Target Margin & Fixed Overhead */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                    <span>Target Gross Margin:</span>
                    <span className="font-bold text-blue-600">{targetMargin}%</span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="95"
                    step="1"
                    value={targetMargin}
                    onChange={e => setTargetMargin(parseInt(e.target.value, 10))}
                    className="w-full accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>50% (Break-even focus)</span>
                    <span>80% (SaaS Benchmark)</span>
                    <span>95% (High leverage)</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                    <span>Fixed Monthly Hosting Overhead:</span>
                    <span className="font-bold text-slate-900">${fixedOverhead}/mo</span>
                  </div>
                  <input
                    type="range"
                    min="100"
                    max="1500"
                    step="50"
                    value={fixedOverhead}
                    onChange={e => setFixedOverhead(parseInt(e.target.value, 10))}
                    className="w-full accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>$100/mo (Cloud Run)</span>
                    <span>$350/mo (Current)</span>
                    <span>$1,500/mo (Enterprise Cluster)</span>
                  </div>
                </div>
              </div>

              {/* Tier Prices Input Grid */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  Proposed Monthly Subscription Tiers
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {overview.pricingModel.tiers.map(t => (
                    <div key={t.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] font-bold text-slate-700 truncate" title={t.name}>
                        {t.name}
                      </div>
                      <div className="text-[10px] text-slate-400 mb-2 truncate">{t.targetSeats} seat{t.targetSeats > 1 ? 's' : ''}</div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 font-semibold">$</span>
                        <input
                          type="number"
                          value={tierPricing[t.id] ?? t.monthlyPrice}
                          onChange={e => setTierPricing({ ...tierPricing, [t.id]: parseFloat(e.target.value) || 0 })}
                          className="w-full pl-6 pr-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1.5">
                        Includes {(t.includedTokens / 1000000).toFixed(0)}M tokens, {t.includedSearches} searches
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overage Markup Rates */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-3">
                  Overage Unit Billing & Markup
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-slate-600 block mb-1">
                      Search Grounding Overage:
                      <span className="font-bold text-slate-900 ml-1.5">${searchOveragePrice.toFixed(3)} / search</span>
                      <span className="text-[10px] text-slate-400 ml-1">(Cost: $0.035)</span>
                    </label>
                    <input
                      type="number"
                      step="0.005"
                      value={searchOveragePrice}
                      onChange={e => setSearchOveragePrice(parseFloat(e.target.value) || 0.05)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 block mb-1">
                      Token Overage:
                      <span className="font-bold text-slate-900 ml-1.5">${token1MOveragePrice.toFixed(2)} / 1M tokens</span>
                      <span className="text-[10px] text-slate-400 ml-1">(Cost: $0.30)</span>
                    </label>
                    <input
                      type="number"
                      step="0.10"
                      value={token1MOveragePrice}
                      onChange={e => setToken1MOveragePrice(parseFloat(e.target.value) || 1.0)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Tier Detail Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {overview.pricingModel.tiers.map(t => {
              const modeledPrice = tierPricing[t.id] ?? t.monthlyPrice;
              // Calculate average cost of users assigned to this tier
              const assignedUsers = overview.users.filter(u => u.suggestedTier === t.id);
              const avgAssignedCogs = assignedUsers.length > 0 
                ? assignedUsers.reduce((acc, u) => acc + u.totalCostUsd, 0) / assignedUsers.length 
                : 25;
              const margin = modeledPrice > 0 ? ((modeledPrice - avgAssignedCogs) / modeledPrice) * 100 : 0;

              return (
                <div key={t.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-blue-400 transition-all">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs uppercase font-bold tracking-wider text-blue-600">
                        {t.name}
                      </span>
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                        {assignedUsers.length} users
                      </span>
                    </div>

                    <div className="text-2xl font-black text-slate-900 mb-1">
                      ${modeledPrice}
                      <span className="text-xs text-slate-400 font-normal">/mo</span>
                    </div>

                    <p className="text-[11px] text-slate-500 mb-4 leading-relaxed">
                      {t.description}
                    </p>

                    <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Included Tokens:</span>
                        <span className="font-semibold text-slate-800">{(t.includedTokens / 1000000).toFixed(0)}M tokens</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Included Searches:</span>
                        <span className="font-semibold text-slate-800">{t.includedSearches} Google queries</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Live Voice Minutes:</span>
                        <span className="font-semibold text-slate-800">{t.includedLiveMinutes} mins</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">SMTP Verifications:</span>
                        <span className="font-semibold text-slate-800">{t.includedSmtpChecks} mailboxes</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 bg-slate-50 -mx-5 -mb-5 p-4 rounded-b-2xl">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Avg User COGS:</span>
                      <span className="font-mono font-bold text-slate-800">${avgAssignedCogs.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs mt-1">
                      <span className="text-slate-500">Gross Margin:</span>
                      <span className="font-bold text-emerald-600">{margin.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: FEATURE COST ATTRIBUTION */}
      {activeSubTab === 'features' && overview && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Feature-Level Cost Attribution & Burn Drivers</h3>
            <p className="text-xs text-slate-500">Identify which tools, endpoints, and workflows drive the highest cloud and AI expense.</p>
          </div>

          <div className="space-y-4">
            {overview.features.map(f => {
              const costSharePercent = overview.totalCostUsd > 0 ? (f.costUsd / overview.totalCostUsd) * 100 : 0;
              return (
                <div key={f.feature} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div>
                      <span className="font-bold text-xs text-slate-900">{f.feature}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        {f.category}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-bold font-mono text-xs text-slate-900">${f.costUsd.toFixed(2)}</span>
                      <span className="text-slate-400 text-[10px] ml-2">({costSharePercent.toFixed(1)}% of total burn)</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mb-2">
                    <div 
                      className="h-full bg-blue-600 rounded-full transition-all" 
                      style={{ width: `${Math.min(100, Math.max(3, costSharePercent))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{f.calls} total invocations</span>
                    <span>{(f.tokens / 1000).toFixed(0)}k tokens consumed</span>
                    <span>{f.searchQueries} Google Search grounding calls</span>
                    <span className="font-medium text-slate-700">${(f.costUsd / (f.calls || 1)).toFixed(3)} avg / call</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: DAILY BURN TIMELINE */}
      {activeSubTab === 'timeline' && overview && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Daily Platform Compute & Search Burn</h3>
            <p className="text-xs text-slate-500">Chronological history of API calls, token velocity, and cost progression.</p>
          </div>

          <div className="divide-y divide-slate-100">
            {overview.daily.map(d => (
              <div key={d.date} className="py-3 flex items-center justify-between text-xs hover:bg-slate-50 px-2 rounded-lg transition-colors">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-slate-800">{d.date}</span>
                  <span className="text-[11px] text-slate-500">{d.requests} requests logged</span>
                </div>

                <div className="flex items-center gap-6 font-mono">
                  <span className="text-slate-600">{(d.tokens / 1000).toFixed(0)}k tokens</span>
                  <span className="text-amber-700">{d.searchQueries} searches</span>
                  <span className="font-bold text-slate-900 text-sm">${d.costUsd.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* USER DETAIL MODAL */}
      {selectedUser && overview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-5 animate-scale-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                  {selectedUser.userName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    {selectedUser.userName}
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {selectedUser.userRole}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">{selectedUser.userEmail} • {selectedUser.companyName}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                ✕
              </button>
            </div>

            {/* User Economics Grid */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[11px] text-slate-500 block">Total Incurred COGS</span>
                <span className="text-xl font-bold text-slate-900 font-mono">${selectedUser.totalCostUsd.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[11px] text-slate-500 block">Tokens Consumed</span>
                <span className="text-xl font-bold text-blue-600 font-mono">{(selectedUser.totalTokens / 1000).toLocaleString()}k</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[11px] text-slate-500 block">Grounding Searches</span>
                <span className="text-xl font-bold text-amber-600 font-mono">{selectedUser.searchGroundingQueries}</span>
              </div>
            </div>

            {/* Tier Margin Assessment for this User */}
            <div className="bg-slate-900 text-white rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Recommended Subscription Packaging:</span>
                <span className="text-emerald-400 font-bold uppercase">{selectedUser.suggestedTier} Tier</span>
              </div>
              {(() => {
                const tier = overview.pricingModel.tiers.find(t => t.id === selectedUser.suggestedTier) || overview.pricingModel.tiers[0];
                const econ = calculateUserEconomicsUnderTier(selectedUser, tier, overview.pricingModel.unitCostRates);
                return (
                  <div className="grid grid-cols-3 gap-2 text-center text-xs pt-2 border-t border-slate-800">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Monthly Price Billed</span>
                      <span className="font-bold text-white font-mono">${econ.totalBilledToUser.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Platform COGS Cost</span>
                      <span className="font-bold text-rose-400 font-mono">${econ.actualPlatformCogs.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Net Gross Margin</span>
                      <span className="font-bold text-emerald-400 font-mono">{econ.grossMarginPercent}%</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Feature Usage Breakdown for this User */}
            <div>
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">
                Features Invoked by this User
              </span>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {Object.entries(selectedUser.featuresUsed).map(([feat, count]) => (
                  <div key={feat} className="flex justify-between text-xs py-1.5 px-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-700 font-medium">{feat}</span>
                    <span className="text-slate-500 font-mono">{count} calls</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold"
              >
                Close Drilldown
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Beta Tester Conversion Proposal Engine */}
      {conversionUser && overview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-emerald-900 via-slate-900 to-slate-950 text-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                  <ArrowUpRight className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Beta Tester Conversion Proposal</h3>
                  <p className="text-xs text-slate-300">Generate a personalized offer email to convert this tester to a paying subscriber</p>
                </div>
              </div>
              <button 
                onClick={() => setConversionUser(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Target User Info & Metrics Audit */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">Beta Tester Target</div>
                  <div className="text-sm font-bold text-slate-900">{conversionUser.userName}</div>
                  <div className="text-xs text-slate-600 font-mono">{conversionUser.userEmail} • {conversionUser.companyName}</div>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg">
                    <span className="block text-[10px] text-slate-500">Wholesale COGS</span>
                    <span className="font-bold text-rose-600 font-mono text-xs">${conversionUser.totalCostUsd.toFixed(2)}</span>
                  </div>
                  <div className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg">
                    <span className="block text-[10px] text-slate-500">App Requests</span>
                    <span className="font-bold text-slate-900 font-mono text-xs">{conversionUser.requestCount}</span>
                  </div>
                  <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <span className="block text-[10px] text-emerald-700 font-medium">Estimated Value</span>
                    <span className="font-bold text-emerald-700 text-xs">$850+/mo</span>
                  </div>
                </div>
              </div>

              {/* Offer Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2 uppercase tracking-wider">
                  Select Conversion Package to Pitch
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedConversionOffer('charter')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedConversionOffer === 'charter'
                        ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Charter Founder</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">Top Pick</span>
                    </div>
                    <div className="text-lg font-bold text-emerald-700 mt-1">$79<span className="text-xs font-normal text-slate-500">/mo</span></div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      Lifetime locked beta price. 94% gross margin. Fast conversion.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedConversionOffer('annual')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedConversionOffer === 'annual'
                        ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Annual Upfront</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">Cashflow</span>
                    </div>
                    <div className="text-lg font-bold text-blue-700 mt-1">$790<span className="text-xs font-normal text-slate-500">/yr</span></div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      2 months free. Gives you immediate $790 upfront cashflow to cover hosting.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedConversionOffer('growth')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedConversionOffer === 'growth'
                        ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Growth Syndicate</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold">Team</span>
                    </div>
                    <div className="text-lg font-bold text-purple-700 mt-1">$199<span className="text-xs font-normal text-slate-500">/mo</span></div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      Includes 3 workspace seats & high volume investor discovery.
                    </p>
                  </button>
                </div>
              </div>

              {/* Ready-to-Send Email Pitch Draft */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    Personalized Conversion Email Pitch
                  </label>
                  <span className="text-[11px] text-slate-500">Ready to copy and send</span>
                </div>
                <div className="bg-slate-900 rounded-xl p-4 font-mono text-xs text-slate-200 border border-slate-800 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto select-all">
{`Subject: Your RainMaker Charter Founder Invitation (${conversionUser.companyName || 'Your Workspace'})

Hi ${conversionUser.userName.split(' ')[0] || 'there'},

Thank you for being part of the RainMaker private beta over the past few weeks!

You've put the platform to great use—logging ${conversionUser.requestCount || 10} sessions, exploring verified investor syndicates, and running automated intelligence for ${conversionUser.companyName || 'your fundraise'}.

We are wrapping up the closed beta and preparing for general commercial launch. Before we transition to standard enterprise rates next week, I want to extend an exclusive Charter Founder offer to lock in preferential pricing for the lifetime of your account:

${selectedConversionOffer === 'charter' ? `• Tier: Charter Founder Solo Plan
• Price: $79 / month (locked in for life, standard rate will be $199/mo)
• Includes: Unlimited investor matching, live Google-grounded deep research dossiers, competitive battlecards, and sales outreach copilot.` : selectedConversionOffer === 'annual' ? `• Tier: Charter Founder Annual Upfront
• Price: $790 / year (includes 2 full months free)
• Includes: Unlimited investor matching, live Google-grounded deep research dossiers, competitive battlecards, and priority GTM support.` : `• Tier: Growth Syndicate & Sales Team
• Price: $199 / month (up to 3 team seats)
• Includes: Full syndication engine, customer account prospecting, LinkedIn verification, and unlimited battlecards.`}

Would you like me to reserve your Charter account? I can send over the activation link right away.

Best regards,

Robert Williams
Founder, RainMaker AI Platform
robertkwilliams.dc@gmail.com`}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Wholesale cost to service this user: <strong className="text-slate-800 font-mono">${conversionUser.totalCostUsd.toFixed(2)}/mo</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConversionUser(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = `Subject: Your RainMaker Charter Founder Invitation (${conversionUser.companyName || 'Your Workspace'})

Hi ${conversionUser.userName.split(' ')[0] || 'there'},

Thank you for being part of the RainMaker private beta over the past few weeks!

You've put the platform to great use—logging ${conversionUser.requestCount || 10} sessions, exploring verified investor syndicates, and running automated intelligence for ${conversionUser.companyName || 'your fundraise'}.

We are wrapping up the closed beta and preparing for general commercial launch. Before we transition to standard enterprise rates next week, I want to extend an exclusive Charter Founder offer to lock in preferential pricing for the lifetime of your account:

${selectedConversionOffer === 'charter' ? `• Tier: Charter Founder Solo Plan
• Price: $79 / month (locked in for life, standard rate will be $199/mo)
• Includes: Unlimited investor matching, live Google-grounded deep research dossiers, competitive battlecards, and sales outreach copilot.` : selectedConversionOffer === 'annual' ? `• Tier: Charter Founder Annual Upfront
• Price: $790 / year (includes 2 full months free)
• Includes: Unlimited investor matching, live Google-grounded deep research dossiers, competitive battlecards, and priority GTM support.` : `• Tier: Growth Syndicate & Sales Team
• Price: $199 / month (up to 3 team seats)
• Includes: Full syndication engine, customer account prospecting, LinkedIn verification, and unlimited battlecards.`}

Would you like me to reserve your Charter account? I can send over the activation link right away.

Best regards,

Robert Williams
Founder, RainMaker AI Platform
robertkwilliams.dc@gmail.com`;
                    navigator.clipboard.writeText(text);
                    setCopiedProposal(true);
                    setTimeout(() => setCopiedProposal(false), 3000);
                  }}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  {copiedProposal ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedProposal ? 'Proposal Copied!' : 'Copy Proposal Email'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Register / Invite Beta Tester */}
      {showAddTesterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-sm">Register Real Beta Tester</h3>
              </div>
              <button 
                onClick={() => setShowAddTesterModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterBetaTester} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="founder@company.com"
                  value={testerEmail}
                  onChange={e => setTesterEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Jane Doe"
                  value={testerName}
                  onChange={e => setTesterName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company / Workspace Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acme AI"
                  value={testerCompany}
                  onChange={e => setTesterCompany(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role
                </label>
                <select
                  value={testerRole}
                  onChange={e => setTesterRole(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="founder">Founder / Executive</option>
                  <option value="admin">Platform Admin</option>
                  <option value="viewer">Viewer / Guest</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddTesterModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingTester || !testerEmail.trim()}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs disabled:opacity-50"
                >
                  {addingTester ? "Registering..." : "Add to Telemetry & Pricing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
