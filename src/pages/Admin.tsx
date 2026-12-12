import React, { useState } from 'react';
import { 
  Activity, Database, Users, Terminal, ShieldAlert, 
  Sliders, ShieldCheck, Cpu, Sparkles, ExternalLink,
  Lock, ArrowLeft, Send, CheckCircle2, DollarSign
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../lib/auth';
import { logAuditEvent } from '../lib/auditLogger';
import AdminSystemHealth from '../components/admin/AdminSystemHealth';
import AdminInvestorManager from '../components/admin/AdminInvestorManager';
import AdminUserWorkspaceManager from '../components/admin/AdminUserWorkspaceManager';
import AdminUsagePriceModeling from '../components/admin/AdminUsagePriceModeling';
import AdminAiDiagnostics from '../components/admin/AdminAiDiagnostics';
import AdminAuditLogs from '../components/admin/AdminAuditLogs';
import AdminPlatformSettings from '../components/admin/AdminPlatformSettings';

type AdminTab = 'health' | 'investors' | 'users' | 'usage' | 'ai' | 'audit' | 'settings';

export default function Admin() {
  const { user, isAdmin, isSuperAdmin, userRole } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('health');
  const [elevationRequested, setElevationRequested] = useState(false);
  const [requestReason, setRequestReason] = useState('');

  const handleRequestElevation = () => {
    if (!user) return;
    logAuditEvent({
      actorUid: user.uid,
      actorEmail: user.email || 'user',
      category: 'SECURITY',
      action: 'Admin Elevation Requested',
      details: `User ${user.email} requested admin elevation with reason: ${requestReason || 'Platform Administration'}`,
      status: 'info'
    });
    setElevationRequested(true);
  };

  // Security Access Guard
  if (!isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-lg w-full shadow-sm text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mx-auto mb-5">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Platform Admin Restricted</h2>
          <p className="text-slate-600 text-sm mb-4 leading-relaxed">
            The RainMaker Administration Console is restricted to designated administrators.
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left mb-6 space-y-2">
            <div className="text-xs text-slate-500 font-medium">Current Account</div>
            <div className="text-xs font-mono font-semibold text-slate-800 break-all">{user?.email}</div>
            <div className="flex items-center gap-2 pt-1 text-xs">
              <span className="text-slate-500">Current Role:</span>
              <span className="font-semibold text-slate-800 capitalize">{userRole}</span>
            </div>
            <div className="text-xs text-slate-500 pt-1.5 border-t border-slate-200">
              Primary Super Admin: <span className="font-semibold text-slate-700">Robert Williams (RobertKWilliams.DC@gmail.com)</span>
            </div>
          </div>

          {elevationRequested ? (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 text-xs flex items-center gap-3 mb-6 text-left">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-semibold">Elevation Request Logged</p>
                <p className="text-emerald-700 text-xs mt-0.5">
                  The Platform Super Admin has been notified via the audit log and can update your role in Users &amp; Access.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 mb-6">
              <input
                type="text"
                placeholder="Reason for requesting admin access (optional)..."
                value={requestReason}
                onChange={e => setRequestReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleRequestElevation}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 rounded-lg text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Submit Elevation Request
              </button>
            </div>
          )}

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16 space-y-6">
      {/* Clean Admin Header & Underline Navigation */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Platform Administration</h1>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-medium text-slate-700">{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
              <span aria-hidden="true">·</span>
              <span>{user?.email || 'robertkwilliams.dc@gmail.com'}</span>
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar">
          {[
            { id: 'health' as AdminTab, label: 'System Health' },
            { id: 'investors' as AdminTab, label: 'Investor Curation' },
            { id: 'users' as AdminTab, label: 'Users & Access' },
            { id: 'usage' as AdminTab, label: 'Usage & Pricing' },
            { id: 'ai' as AdminTab, label: 'AI Diagnostics' },
            { id: 'audit' as AdminTab, label: 'Security Stream' },
            { id: 'settings' as AdminTab, label: 'Settings' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Tab Content View */}
      <main>
        {activeTab === 'health' && <AdminSystemHealth />}
        {activeTab === 'investors' && <AdminInvestorManager />}
        {activeTab === 'users' && <AdminUserWorkspaceManager onNavigateToUsage={() => setActiveTab('usage')} />}
        {activeTab === 'usage' && <AdminUsagePriceModeling />}
        {activeTab === 'ai' && <AdminAiDiagnostics />}
        {activeTab === 'audit' && <AdminAuditLogs />}
        {activeTab === 'settings' && <AdminPlatformSettings />}
      </main>
    </div>
  );
}
