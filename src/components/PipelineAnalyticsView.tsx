import React, { useState, useEffect, useMemo } from 'react';
import { useCompany } from '../lib/companyContext';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { Investor, CustomerAccount } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { 
  TrendingUp, Target, DollarSign, Users, Activity, 
  BarChart3, ArrowUpRight, CheckCircle2, ShieldAlert,
  Briefcase, Plus
} from 'lucide-react';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { DEMO_INVESTORS } from '../lib/demoData';
import { getStoredCompanyAccounts } from '../lib/customerAccountStorage';
import { Link } from 'react-router';

const FUNDRAISING_STAGES = [
  { id: 'researching', label: 'Researching' },
  { id: 'contacted', label: 'Intro Requested' },
  { id: 'first_meeting', label: 'First Meeting' },
  { id: 'diligence', label: 'Diligence' },
  { id: 'term_sheet', label: 'Term Sheet' },
  { id: 'passed', label: 'Passed' }
];

const CUSTOMER_STAGES = [
  { id: 'Lead', label: 'Lead' },
  { id: 'Discovery Scheduled', label: 'Discovery' },
  { id: 'Demo Completed', label: 'Demo' },
  { id: 'POC / Trial', label: 'POC / Trial' },
  { id: 'Contract Sent', label: 'Contract Sent' },
  { id: 'Closed Won', label: 'Closed Won' },
  { id: 'Disqualified', label: 'Disqualified' }
];

const STAGE_COLORS = ['#94a3b8', '#60a5fa', '#3b82f6', '#8b5cf6', '#a855f7', '#10b981', '#f43f5e'];

export default function PipelineAnalyticsView() {
  const { user } = useAuth();
  const { activeCompany: company } = useCompany();
  const { isCustomerMode } = useWorkspaceMode();
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [customerAccounts, setCustomerAccounts] = useState<CustomerAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Load fundraising investors safely
  useEffect(() => {
    async function loadFundraisingData() {
      if (!user) {
        setLoading(false);
        return;
      }

      const shortlisted = company?.shortlistedInvestors || [];

      try {
        if (user.uid.startsWith('demo-')) {
          const matched = DEMO_INVESTORS.filter(inv => shortlisted.includes(inv.id));
          setInvestors(matched.length > 0 ? matched : DEMO_INVESTORS.slice(0, 5));
        } else {
          const querySnapshot = await getDocs(collection(db, 'investors'));
          const loaded: Investor[] = [];
          querySnapshot.forEach((docSnap) => {
            if (shortlisted.includes(docSnap.id)) {
              loaded.push({ id: docSnap.id, ...docSnap.data() } as Investor);
            }
          });

          if (loaded.length === 0 && shortlisted.length > 0) {
            const demoMatches = DEMO_INVESTORS.filter(inv => shortlisted.includes(inv.id));
            setInvestors(demoMatches);
          } else {
            setInvestors(loaded);
          }
        }
      } catch (e) {
        console.warn("Using baseline investor catalog for analytics:", e);
        const demoMatches = DEMO_INVESTORS.filter(inv => shortlisted.includes(inv.id));
        setInvestors(demoMatches);
      } finally {
        setLoading(false);
      }
    }

    if (!isCustomerMode) {
      loadFundraisingData();
    }
  }, [user, company, isCustomerMode]);

  // Load customer accounts for sales pipeline mode
  useEffect(() => {
    if (isCustomerMode) {
      const accounts = getStoredCompanyAccounts(company?.id, company?.name);
      setCustomerAccounts(accounts);
      setLoading(false);

      const handleAccountsChanged = () => {
        const updated = getStoredCompanyAccounts(company?.id, company?.name);
        setCustomerAccounts(updated);
      };

      window.addEventListener('rm_customer_accounts_changed', handleAccountsChanged);
      return () => {
        window.removeEventListener('rm_customer_accounts_changed', handleAccountsChanged);
      };
    }
  }, [isCustomerMode, company?.id, company?.name]);

  const pipelineStages = company?.pipelineStages || {};

  // Fundraising Stats Calculation
  const fundraisingStats = useMemo(() => {
    const targetRound = company?.currentRoundTarget || 0;
    
    let activeValue = 0;
    let committedValue = 0;
    let totalMeetings = 0;

    const stageCounts: Record<string, number> = {
      researching: 0,
      contacted: 0,
      first_meeting: 0,
      diligence: 0,
      term_sheet: 0,
      passed: 0
    };

    const stageValue: Record<string, number> = {
      researching: 0,
      contacted: 0,
      first_meeting: 0,
      diligence: 0,
      term_sheet: 0,
      passed: 0
    };

    investors.forEach(inv => {
      const stage = pipelineStages[inv.id] || 'researching';
      if (stageCounts[stage] !== undefined) {
        stageCounts[stage]++;
      } else {
        stageCounts['researching']++;
      }

      const estCheck = inv.initialCheckMax || inv.initialCheckMin || 0;

      if (stage !== 'passed' && stage !== 'researching') {
        activeValue += estCheck;
      }
      if (stage === 'term_sheet') {
        committedValue += estCheck;
      }
      if (stage === 'first_meeting' || stage === 'diligence' || stage === 'term_sheet') {
        totalMeetings++;
      }

      if (stageValue[stage] !== undefined) {
        stageValue[stage] += estCheck;
      }
    });

    const funnelData = FUNDRAISING_STAGES.map((s, idx) => ({
      name: s.label,
      count: stageCounts[s.id] || 0,
      value: stageValue[s.id] || 0,
      color: STAGE_COLORS[idx % STAGE_COLORS.length]
    }));

    const totalShortlisted = investors.length;
    const conversionRate = totalShortlisted > 0 ? ((totalMeetings / totalShortlisted) * 100).toFixed(1) : "0.0";
    const momentumScore = totalMeetings * 10 + (stageCounts['diligence'] * 20) + (stageCounts['term_sheet'] * 50);

    return {
      targetRound,
      activeValue,
      committedValue,
      totalMeetings,
      funnelData,
      totalShortlisted,
      conversionRate,
      momentumScore
    };
  }, [investors, pipelineStages, company]);

  // Customer Sales Pipeline Stats Calculation
  const customerStats = useMemo(() => {
    let totalPipelineACV = 0;
    let closedWonACV = 0;
    let activeDealsCount = 0;
    let closedWonCount = 0;

    const stageCounts: Record<string, number> = {
      'Lead': 0,
      'Discovery Scheduled': 0,
      'Demo Completed': 0,
      'POC / Trial': 0,
      'Contract Sent': 0,
      'Closed Won': 0,
      'Disqualified': 0
    };

    const stageACV: Record<string, number> = {
      'Lead': 0,
      'Discovery Scheduled': 0,
      'Demo Completed': 0,
      'POC / Trial': 0,
      'Contract Sent': 0,
      'Closed Won': 0,
      'Disqualified': 0
    };

    customerAccounts.forEach(acc => {
      const stage = acc.pipelineStage || 'Lead';
      const acv = (acc as any).estimatedACV || (acc as any).targetAOV || 0;

      if (stageCounts[stage] !== undefined) {
        stageCounts[stage]++;
      } else {
        stageCounts['Lead']++;
      }

      if (stageACV[stage] !== undefined) {
        stageACV[stage] += acv;
      }

      if (stage !== 'Disqualified' && stage !== 'Lead') {
        totalPipelineACV += acv;
        activeDealsCount++;
      }
      if (stage === 'Closed Won') {
        closedWonACV += acv;
        closedWonCount++;
      }
    });

    const funnelData = CUSTOMER_STAGES.map((s, idx) => ({
      name: s.label,
      count: stageCounts[s.id] || 0,
      value: stageACV[s.id] || 0,
      color: STAGE_COLORS[idx % STAGE_COLORS.length]
    }));

    const totalAccounts = customerAccounts.length;
    const winRate = totalAccounts > 0 ? ((closedWonCount / totalAccounts) * 100).toFixed(1) : "0.0";
    const avgACV = totalAccounts > 0 ? Math.round((totalPipelineACV + closedWonACV) / Math.max(1, activeDealsCount + closedWonCount)) : 0;

    return {
      totalPipelineACV,
      closedWonACV,
      activeDealsCount,
      closedWonCount,
      funnelData,
      totalAccounts,
      winRate,
      avgACV
    };
  }, [customerAccounts]);

  const formatCurrency = (val: number) => {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}K`;
    return `$${val.toLocaleString()}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Render Customer Pipeline Analytics
  if (isCustomerMode) {
    if (customerAccounts.length === 0) {
      return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm max-w-xl mx-auto space-y-4">
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
              <BarChart3 className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">No Pipeline Accounts Yet</h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              Add target accounts to your Customer Database or launch the AI Prospector to generate actionable sales analytics.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link 
                to="/customers"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Customer Database
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
        {/* Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <DollarSign className="w-16 h-16" />
            </div>
            <div className="flex items-center gap-2 text-slate-500 mb-2">
              <Activity className="w-4 h-4" />
              <h3 className="text-sm font-medium">Active Pipeline ACV</h3>
            </div>
            <div className="text-3xl font-bold text-slate-900">{formatCurrency(customerStats.totalPipelineACV)}</div>
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3 text-emerald-500" /> {customerStats.activeDealsCount} active sales opportunities
            </p>
          </div>

          <div className="bg-emerald-600 p-5 rounded-2xl shadow-sm border border-emerald-500 relative overflow-hidden text-white">
            <div className="absolute top-0 right-0 p-4 opacity-20">
              <CheckCircle2 className="w-16 h-16 text-white" />
            </div>
            <div className="flex items-center gap-2 text-emerald-100 mb-2">
              <ShieldAlert className="w-4 h-4" />
              <h3 className="text-sm font-medium">Closed Won Revenue</h3>
            </div>
            <div className="text-3xl font-bold text-white">{formatCurrency(customerStats.closedWonACV)}</div>
            <p className="text-[11px] text-emerald-100 mt-3 font-medium">
              {customerStats.closedWonCount} contracts successfully closed
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-2 text-slate-500 mb-2">
              <Users className="w-4 h-4" />
              <h3 className="text-sm font-medium">Win Rate</h3>
            </div>
            <div className="text-3xl font-bold text-slate-900">{customerStats.winRate}%</div>
            <p className="text-xs text-slate-500 mt-2">
              {customerStats.closedWonCount} won from {customerStats.totalAccounts} accounts
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-2 text-slate-500 mb-2">
              <TrendingUp className="w-4 h-4" />
              <h3 className="text-sm font-medium">Average Deal Size</h3>
            </div>
            <div className="text-3xl font-bold text-indigo-600">{formatCurrency(customerStats.avgACV)}</div>
            <p className="text-xs text-slate-500 mt-2">
              Weighted average contract value
            </p>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Stage Funnel Distribution</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customerStats.funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                  <RechartsTooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {customerStats.funnelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-6">ACV by Stage</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={customerStats.funnelData.filter(d => d.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {customerStats.funnelData.filter(d => d.value > 0).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 space-y-2 max-h-36 overflow-y-auto">
              {customerStats.funnelData.filter(d => d.value > 0).map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                    <span className="text-slate-600">{entry.name}</span>
                  </div>
                  <span className="font-semibold text-slate-900">{formatCurrency(entry.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Fundraising Analytics
  const progressPercent = fundraisingStats.targetRound > 0 ? Math.min(100, (fundraisingStats.committedValue / fundraisingStats.targetRound) * 100) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <DollarSign className="w-16 h-16" />
          </div>
          <div className="flex items-center gap-2 text-slate-500 mb-2">
            <Activity className="w-4 h-4" />
            <h3 className="text-sm font-medium">Active Pipeline</h3>
          </div>
          <div className="text-3xl font-bold text-slate-900">{formatCurrency(fundraisingStats.activeValue)}</div>
          <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3 text-emerald-500" /> In active discussions
          </p>
        </div>

        <div className="bg-emerald-600 p-5 rounded-2xl shadow-sm border border-emerald-500 relative overflow-hidden text-white">
          <div className="absolute top-0 right-0 p-4 opacity-20">
            <CheckCircle2 className="w-16 h-16 text-white" />
          </div>
          <div className="flex items-center gap-2 text-emerald-100 mb-2">
            <ShieldAlert className="w-4 h-4" />
            <h3 className="text-sm font-medium">Committed Capital</h3>
          </div>
          <div className="text-3xl font-bold text-white">{formatCurrency(fundraisingStats.committedValue)}</div>
          <div className="mt-3 w-full bg-emerald-900/50 rounded-full h-1.5 overflow-hidden">
            <div className="bg-white h-full" style={{ width: `${progressPercent}%` }}></div>
          </div>
          <p className="text-[10px] text-emerald-100 mt-2 uppercase tracking-wider font-semibold">
            {progressPercent.toFixed(0)}% of Round Target
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 text-slate-500 mb-2">
            <Users className="w-4 h-4" />
            <h3 className="text-sm font-medium">Meeting Conversion</h3>
          </div>
          <div className="text-3xl font-bold text-slate-900">{fundraisingStats.conversionRate}%</div>
          <p className="text-xs text-slate-500 mt-2">
            {fundraisingStats.totalMeetings} meetings from {fundraisingStats.totalShortlisted} shortlists
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 text-slate-500 mb-2">
            <TrendingUp className="w-4 h-4" />
            <h3 className="text-sm font-medium">Momentum Score</h3>
          </div>
          <div className="text-3xl font-bold text-indigo-600">{fundraisingStats.momentumScore}</div>
          <p className="text-xs text-slate-500 mt-2">
            Based on funnel depth & velocity
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Funnel Distribution</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fundraisingStats.funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                <RechartsTooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {fundraisingStats.funnelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Pipeline Value</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={fundraisingStats.funnelData.filter(d => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {fundraisingStats.funnelData.filter(d => d.value > 0).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {fundraisingStats.funnelData.filter(d => d.value > 0).map((entry, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-slate-600">{entry.name}</span>
                </div>
                <span className="font-semibold text-slate-900">{formatCurrency(entry.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
