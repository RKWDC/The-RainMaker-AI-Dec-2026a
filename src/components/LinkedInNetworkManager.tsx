import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, FileSpreadsheet, ShieldCheck, HelpCircle, 
  CheckCircle2, Search, Trash2, ArrowRight, ExternalLink, Sparkles, 
  AlertTriangle, Users, User, UserCheck, UserPlus, Tag, Filter, Edit3, Check, X,
  Download, Briefcase, ChevronRight, RefreshCw, Layers
} from 'lucide-react';
import { Link } from 'react-router';
import { LinkedInConnection } from '../types';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { collection, getDocs, writeBatch } from 'firebase/firestore';
import { 
  parseLinkedInCSVText, 
  persistLinkedInConnections, 
  loadUserLinkedInConnections,
  getColleaguesSummary,
  deleteColleagueConnections,
  updateColleagueAttribution,
  exportConnectionsToCSV
} from '../lib/linkedInUtils';

export function LinkedInIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}

interface Props {
  onConnectionsUpdated?: (connections: LinkedInConnection[]) => void;
  onUploadSuccess?: () => void;
  standalone?: boolean;
}

interface LinkedInProfile {
  id: string;
  name: string;
  headline?: string;
  email?: string;
  picture?: string;
  verifiedAt: string;
  isDemo?: boolean;
}

export default function LinkedInNetworkManager({ onConnectionsUpdated, onUploadSuccess, standalone = false }: Props) {
  const { user } = useAuth();

  const prefix = user ? user.uid : 'guest';
  const PROFILE_KEY = `linkedin_profile_${prefix}`;
  const OAUTH_KEY = `linkedin_oauth_connected_${prefix}`;
  const CONNECTIONS_KEY = `linkedInConnections_${prefix}`;

  const [connections, setConnections] = useState<LinkedInConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedOwnerFilter, setSelectedOwnerFilter] = useState<string>('ALL');
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [showOAuthModal, setShowOAuthModal] = useState(false);
  const [isLinkedInConnected, setIsLinkedInConnected] = useState(false);
  const [verifiedProfile, setVerifiedProfile] = useState<LinkedInProfile | null>(null);
  const [oauthConfig, setOauthConfig] = useState<{ configured: boolean; url?: string; callbackUrl: string; demoUrl?: string } | null>(null);
  const [authenticating, setAuthenticating] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<{ message: string; actionText?: string; actionLink?: string } | null>(null);

  // Colleague Upload Modal / Panel State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const defaultUserOwner = user?.displayName || (user?.email ? user.email.split('@')[0] : 'Me (Founder)');
  const [modalOwnerName, setModalOwnerName] = useState<string>(defaultUserOwner);
  const [modalOwnerRole, setModalOwnerRole] = useState<string>('Founder & CEO');
  const [modalOwnerEmail, setModalOwnerEmail] = useState<string>(user?.email || '');
  const [overwriteMode, setOverwriteMode] = useState<boolean>(false);
  
  // Reassign Modal State
  const [reassigningConnection, setReassigningConnection] = useState<LinkedInConnection | null>(null);
  const [newReassignOwner, setNewReassignOwner] = useState<string>('');
  const [newReassignRole, setNewReassignRole] = useState<string>('');

  // Edit Colleague Info Modal State
  const [editingColleague, setEditingColleague] = useState<{ oldName: string; name: string; role: string; email: string } | null>(null);

  // Delete Colleague Confirmation State
  const [deletingColleagueName, setDeletingColleagueName] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadConnections();
    const storedProfile = localStorage.getItem(PROFILE_KEY);
    if (storedProfile) {
      try {
        const parsed = JSON.parse(storedProfile);
        setVerifiedProfile(parsed);
        setIsLinkedInConnected(true);
        if (parsed.name && !modalOwnerName) {
          setModalOwnerName(parsed.name);
        }
      } catch (e) {
        console.error("Failed to parse stored linkedin_profile", e);
      }
    } else if (localStorage.getItem(OAUTH_KEY) === 'true') {
      setIsLinkedInConnected(true);
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'LINKEDIN_OAUTH_SUCCESS' && event.data?.profile) {
        const profile = event.data.profile as LinkedInProfile;
        setVerifiedProfile(profile);
        setIsLinkedInConnected(true);
        try {
          localStorage.setItem(OAUTH_KEY, 'true');
          localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        } catch (e) {
          console.warn('LocalStorage error', e);
        }
        if (profile.name) {
          setModalOwnerName(profile.name);
        }
        setShowOAuthModal(false);
        setAuthenticating(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [user]);

  const handleOpenOAuthModal = async () => {
    setShowOAuthModal(true);
    try {
      const res = await fetch('/api/auth/linkedin/url');
      if (res.ok) {
        const data = await res.json();
        setOauthConfig(data);
      }
    } catch (err) {
      console.error('Failed to fetch LinkedIn OAuth config', err);
    }
  };

  const handleConnectOAuth = () => {
    setAuthenticating(true);
    const targetUrl = oauthConfig?.configured && oauthConfig.url 
      ? oauthConfig.url 
      : (oauthConfig?.demoUrl || '/api/auth/linkedin/callback?demo=true');
      
    const width = 600;
    const height = 700;
    const left = window.screenX + (window.innerWidth - width) / 2;
    const top = window.screenY + (window.innerHeight - height) / 2;

    const popup = window.open(
      targetUrl,
      'linkedin_oauth_window',
      `width=${width},height=${height},top=${top},left=${left}`
    );

    if (!popup) {
      setErrorBanner({ message: 'Please allow popups for this browser tab to complete LinkedIn verification.' });
      setAuthenticating(false);
    }
  };

  const handleDisconnectLinkedIn = () => {
    setIsLinkedInConnected(false);
    setVerifiedProfile(null);
    localStorage.removeItem(OAUTH_KEY);
    localStorage.removeItem(PROFILE_KEY);
  };

  const loadConnections = async () => {
    setLoading(true);
    try {
      const loaded = await loadUserLinkedInConnections(user?.uid);
      setConnections(loaded);
      if (onConnectionsUpdated) onConnectionsUpdated(loaded);
    } catch (e) {
      console.error("Failed to load LinkedIn connections", e);
    } finally {
      setLoading(false);
    }
  };

  const parseAndSaveCSV = async (csvText: string, fileName?: string) => {
    const finalOwner = modalOwnerName.trim() || defaultUserOwner;
    const finalRole = modalOwnerRole.trim() || undefined;
    const finalEmail = modalOwnerEmail.trim() || undefined;

    setUploadStatus(`Parsing CSV file for ${finalOwner}...`);
    try {
      const parsed = parseLinkedInCSVText(csvText, {
        ownerName: finalOwner,
        ownerRole: finalRole,
        ownerEmail: finalEmail,
        sourceFileName: fileName
      });

      setUploadStatus(`Saving ${parsed.length} connections belonging to ${finalOwner}...`);
      
      let baseList = connections;
      if (overwriteMode) {
        // If replacing previous CSV for this colleague, remove existing connections for them first
        baseList = connections.filter(c => (c.ownerName || '').trim() !== finalOwner);
      }

      const merged = [...baseList, ...parsed];
      // De-duplicate by name + company
      const seen = new Set<string>();
      const unique = merged.filter(c => {
        const key = `${c.fullName.toLowerCase()}_${c.company.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setConnections(unique);
      await persistLinkedInConnections(user?.uid, unique);
      if (onConnectionsUpdated) onConnectionsUpdated(unique);
      if (onUploadSuccess) onUploadSuccess();
      
      setUploadStatus(null);
      setShowUploadModal(false);
      setSuccessBanner(`Successfully imported ${parsed.length} LinkedIn connections for ${finalOwner}${finalRole ? ` (${finalRole})` : ''}!`);
      setTimeout(() => setSuccessBanner(null), 6000);
    } catch (err: any) {
      console.error(err);
      const isInvestorLike = /firm|fund|investor|check size|checksize|stage|seed|series a|thesis/i.test(csvText.slice(0, 1000));
      if (isInvestorLike) {
        setErrorBanner({
          message: 'It looks like you uploaded an Investor / Fund directory instead of a LinkedIn Connections archive. To import institutional funds into your database, use the Investor Database CSV Importer.',
          actionText: 'Open Investor Database CSV Importer',
          actionLink: '/database?action=import'
        });
      } else {
        setErrorBanner({
          message: err.message || "Failed to parse CSV file. Please verify this is LinkedIn's official Connections.csv export."
        });
      }
      setUploadStatus(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        parseAndSaveCSV(text, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Pre-fill modal for a specific colleague and open
  const openUploadForColleague = (name: string, role?: string, email?: string) => {
    setModalOwnerName(name);
    setModalOwnerRole(role || '');
    setModalOwnerEmail(email || '');
    setOverwriteMode(false);
    setShowUploadModal(true);
  };

  const handleDeleteColleague = async () => {
    if (!deletingColleagueName) return;
    const remaining = await deleteColleagueConnections(user?.uid, deletingColleagueName, connections);
    setConnections(remaining);
    if (onConnectionsUpdated) onConnectionsUpdated(remaining);
    if (selectedOwnerFilter === deletingColleagueName) {
      setSelectedOwnerFilter('ALL');
    }
    setDeletingColleagueName(null);
  };

  const handleSaveColleagueEdit = async () => {
    if (!editingColleague || !editingColleague.name.trim()) return;
    const updated = await updateColleagueAttribution(
      user?.uid,
      editingColleague.oldName,
      editingColleague.name.trim(),
      editingColleague.role.trim() || undefined,
      editingColleague.email.trim() || undefined,
      connections
    );
    setConnections(updated);
    if (onConnectionsUpdated) onConnectionsUpdated(updated);
    if (selectedOwnerFilter === editingColleague.oldName) {
      setSelectedOwnerFilter(editingColleague.name.trim());
    }
    setEditingColleague(null);
  };

  const handleClearAll = async () => {
    if (!confirm('Are you sure you want to remove all imported LinkedIn connections across all team members?')) return;
    setConnections([]);
    localStorage.removeItem(CONNECTIONS_KEY);

    if (user) {
      try {
        const snap = await getDocs(collection(db, 'users', user.uid, 'linkedInConnections'));
        const batch = writeBatch(db);
        snap.forEach(d => batch.delete(d.ref));
        await batch.commit();
      } catch (e) {
        console.error("Failed to delete firestore docs", e);
      }
    }

    if (onConnectionsUpdated) onConnectionsUpdated([]);
  };

  // Reassign single connection owner
  const handleSaveReassign = async () => {
    if (!reassigningConnection) return;
    const targetOwner = newReassignOwner.trim() || defaultUserOwner;
    const targetRole = newReassignRole.trim() || undefined;

    const updated = connections.map(c => {
      if (c.id === reassigningConnection.id) {
        return {
          ...c,
          ownerName: targetOwner,
          ownerRole: targetRole
        };
      }
      return c;
    });

    setConnections(updated);
    await persistLinkedInConnections(user?.uid, updated);
    if (onConnectionsUpdated) onConnectionsUpdated(updated);
    setReassigningConnection(null);
  };

  // Delete single connection
  const handleDeleteSingleConnection = async (id: string) => {
    const updated = connections.filter(c => c.id !== id);
    setConnections(updated);
    await persistLinkedInConnections(user?.uid, updated);
    if (onConnectionsUpdated) onConnectionsUpdated(updated);
  };

  // Export connections to CSV
  const handleExportCSV = () => {
    const targetList = filtered.length > 0 ? filtered : connections;
    if (targetList.length === 0) {
      alert('No connections to export.');
      return;
    }
    const csvContent = exportConnectionsToCSV(targetList);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `team_linkedin_network_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Extract colleagues summary
  const colleagues = getColleaguesSummary(connections);
  const unassignedCount = connections.filter(c => !c.ownerName || c.ownerName.trim() === '').length;

  const filtered = connections.filter(c => {
    // Owner filter
    if (selectedOwnerFilter !== 'ALL') {
      if (selectedOwnerFilter === '__UNASSIGNED__') {
        if (c.ownerName && c.ownerName.trim() !== '') return false;
      } else if ((c.ownerName || '').trim() !== selectedOwnerFilter) {
        return false;
      }
    }

    // Search filter
    if (!search) return true;
    const s = search.toLowerCase();
    return c.fullName.toLowerCase().includes(s) ||
           c.company.toLowerCase().includes(s) ||
           c.position.toLowerCase().includes(s) ||
           (c.ownerName && c.ownerName.toLowerCase().includes(s)) ||
           (c.ownerRole && c.ownerRole.toLowerCase().includes(s));
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Multi-Colleague Explanation */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-md border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <LinkedInIcon className="w-48 h-48 text-blue-400" />
        </div>
        
        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-2 text-blue-400 font-semibold text-sm uppercase tracking-wider mb-2">
            <Users className="w-5 h-5 text-blue-400" />
            Multi-Colleague LinkedIn Network Importer & Tracking
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
            Upload & Attribute Team Connections for Warm Intros
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-4">
            Import LinkedIn <code className="font-mono bg-slate-800 text-blue-300 px-1.5 py-0.5 rounded text-xs">Connections.csv</code> files from your co-founders, board advisors, executives, and partners. Every contact is permanently tagged with its colleague owner so your CRM clearly indicates who holds the relationship.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => openUploadForColleague(defaultUserOwner, 'Founder & CEO')}
              className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Colleague CSV
            </button>

            <button
              onClick={() => setShowWalkthrough(true)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm font-medium px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              How Colleagues Export LinkedIn CSV
            </button>

            {connections.length > 0 && (
              <button
                onClick={handleExportCSV}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm font-medium px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                title="Export aggregated team network to CSV"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Export Team CSV ({connections.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successBanner && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-4 rounded-xl flex items-center justify-between gap-3 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button onClick={() => setSuccessBanner(null)} className="text-emerald-700 hover:text-emerald-900 text-xs font-bold">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Notification Banner */}
      {errorBanner && (
        <div className="bg-rose-50 border border-rose-300 text-rose-950 p-4 rounded-xl flex items-start justify-between gap-3 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-start gap-2.5 text-xs font-semibold">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <span className="leading-relaxed">{errorBanner.message}</span>
              {errorBanner.actionLink && errorBanner.actionText && (
                <div>
                  <Link
                    to={errorBanner.actionLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
                  >
                    <span>{errorBanner.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
          <button onClick={() => setErrorBanner(null)} className="text-rose-700 hover:text-rose-900 text-xs font-bold p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SECTION 1: COLLEAGUE ROSTER / NETWORK CONTRIBUTION CARDS */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Colleagues & Team Network Roster
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage uploaded networks for each colleague. Click any colleague to filter their contacts below or upload an updated CSV.
            </p>
          </div>

          <button
            onClick={() => openUploadForColleague('', 'Co-Founder & CTO')}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors shrink-0 shadow-xs cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-blue-400" />
            + Add Another Colleague Network
          </button>
        </div>

        {/* Colleague Grid */}
        {colleagues.length === 0 ? (
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-8 text-center">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h4 className="font-bold text-slate-800 text-sm mb-1">No Colleague Networks Uploaded Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
              Get started by uploading your own LinkedIn export or an export from your co-founder or advisor.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => openUploadForColleague(defaultUserOwner, 'Founder & CEO')}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload First CSV
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {colleagues.map((colleague, idx) => {
              const isSelected = selectedOwnerFilter === colleague.name;
              return (
                <div 
                  key={idx}
                  className={`rounded-xl border p-4.5 transition-all relative flex flex-col justify-between ${
                    isSelected 
                      ? 'bg-blue-50/70 border-blue-500 shadow-md ring-1 ring-blue-400' 
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div>
                    {/* Header: Avatar, Name & Role */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow-xs shrink-0">
                          {colleague.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 text-sm truncate flex items-center gap-1.5" title={colleague.name}>
                            {colleague.name}
                            {isSelected && (
                              <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.2 rounded font-semibold">Active Filter</span>
                            )}
                          </h4>
                          <div className="text-xs text-slate-500 font-medium truncate">
                            {colleague.role || 'Team Member'}
                          </div>
                          {colleague.email && (
                            <div className="text-[11px] text-slate-400 font-mono truncate">
                              {colleague.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stats & Network Scope */}
                    <div className="bg-slate-50 rounded-lg p-2.5 mb-3 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block">Imported Contacts</span>
                        <span className="font-black text-slate-900 text-base">{colleague.count.toLocaleString()}</span>
                      </div>
                      {colleague.lastUploadedAt && (
                        <div className="text-right">
                          <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block">Last Upload</span>
                          <span className="text-slate-600 text-[11px] font-medium">
                            {new Date(colleague.lastUploadedAt).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {colleague.sampleCompanies.length > 0 && (
                      <div className="mb-3">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Top Network Firms</span>
                        <div className="flex flex-wrap gap-1">
                          {colleague.sampleCompanies.map((comp, cIdx) => (
                            <span key={cIdx} className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200/60 truncate max-w-[140px]">
                              {comp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedOwnerFilter(isSelected ? 'ALL' : colleague.name)}
                      className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        isSelected 
                          ? 'bg-blue-600 text-white hover:bg-blue-700' 
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      <Filter className="w-3 h-3" />
                      {isSelected ? 'Viewing' : 'View Contacts'}
                    </button>

                    {colleague.name === 'Robert Williams' ? (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-200 flex items-center gap-1">
                        <span>👑</span> Admin Master Network
                      </span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openUploadForColleague(colleague.name, colleague.role, colleague.email)}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Upload new/updated CSV for this colleague"
                        >
                          <Upload className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingColleague({
                            oldName: colleague.name,
                            name: colleague.name,
                            role: colleague.role || '',
                            email: colleague.email || ''
                          })}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit colleague name & title"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingColleagueName(colleague.name)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title={`Delete ${colleague.name}'s network`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: NETWORK OVERVIEW SUMMARY STATS */}
      {connections.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Total Team 1st-Degree Network
            </span>
            <div className="text-2xl font-black text-slate-900">
              {connections.length.toLocaleString()} <span className="text-xs font-normal text-slate-500">connections</span>
            </div>
          </div>

          <div className="bg-white p-4.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Active Colleagues / Network Owners
            </span>
            <div className="text-2xl font-black text-blue-600">
              {colleagues.length} <span className="text-xs font-normal text-slate-500">colleagues</span>
            </div>
          </div>

          <div className="bg-white p-4.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Companies Covered
            </span>
            <div className="text-2xl font-black text-indigo-600">
              {new Set(connections.map(c => (c.company || '').toLowerCase()).filter(Boolean)).size.toLocaleString()} <span className="text-xs font-normal text-slate-500">unique companies</span>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: NETWORK CONNECTIONS DATABASE TABLE WITH OWNER ATTRIBUTION */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col gap-4 bg-slate-50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                Aggregated Team Connection Database ({filtered.length}{filtered.length !== connections.length ? ` of ${connections.length}` : ''})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every contact explicitly displays which colleague holds the relationship.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-72">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Search contact, firm, title, or colleague..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              {connections.length > 0 && (
                <button 
                  onClick={handleClearAll}
                  className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors flex items-center gap-1 font-medium cursor-pointer"
                  title="Remove all connections across all colleagues"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Filter by Colleague Chips Bar */}
          {colleagues.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                Filter By Colleague:
              </span>
              
              <button
                type="button"
                onClick={() => setSelectedOwnerFilter('ALL')}
                className={`text-xs px-3 py-1 rounded-full font-medium transition-all cursor-pointer ${
                  selectedOwnerFilter === 'ALL'
                    ? 'bg-slate-900 text-white font-bold shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                }`}
              >
                All Colleagues ({connections.length})
              </button>

              {colleagues.map((member, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedOwnerFilter(member.name)}
                  className={`text-xs px-3 py-1 rounded-full font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                    selectedOwnerFilter === member.name
                      ? 'bg-blue-600 text-white font-bold shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <User className="w-3 h-3 text-blue-500" />
                  <span>{member.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    selectedOwnerFilter === member.name ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {member.count}
                  </span>
                </button>
              ))}

              {unassignedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedOwnerFilter('__UNASSIGNED__')}
                  className={`text-xs px-3 py-1 rounded-full font-medium transition-all cursor-pointer ${
                    selectedOwnerFilter === '__UNASSIGNED__'
                      ? 'bg-amber-600 text-white font-bold shadow-xs'
                      : 'bg-white text-amber-700 border border-amber-200 hover:border-amber-300'
                  }`}
                >
                  Unassigned ({unassignedCount})
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-400 text-xs">Loading team connections...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-700 font-bold text-sm">
              {search || selectedOwnerFilter !== 'ALL' ? 'No connections match the selected filter' : 'No connections imported yet'}
            </p>
            <p className="text-slate-400 text-xs max-w-sm mx-auto mt-1 mb-4">
              {search || selectedOwnerFilter !== 'ALL'
                ? 'Try clearing the search query or clicking "All Colleagues".'
                : 'Upload a LinkedIn Connections.csv from any colleague to start matching warm intros.'}
            </p>
            {selectedOwnerFilter !== 'ALL' && (
              <button 
                onClick={() => { setSelectedOwnerFilter('ALL'); setSearch(''); }}
                className="text-xs text-blue-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 font-semibold sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Contact Name</th>
                  <th className="px-4 py-3">Company / Firm</th>
                  <th className="px-4 py-3">Position</th>
                  <th className="px-4 py-3">
                    <span className="flex items-center gap-1.5 text-blue-700 font-bold">
                      <UserCheck className="w-3.5 h-3.5" />
                      Belongs To (Colleague)
                    </span>
                  </th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">LinkedIn Profile</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-blue-50/50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {c.fullName}
                    </td>
                    <td className="px-4 py-3">
                      <span className="bg-slate-100 text-slate-800 font-medium px-2 py-0.5 rounded text-xs">
                        {c.company}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate" title={c.position}>
                      {c.position}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {c.ownerName ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 shadow-2xs">
                          <User className="w-3 h-3 text-indigo-500 shrink-0" />
                          <span>{c.ownerName}</span>
                          {c.ownerRole && (
                            <span className="text-[10px] text-indigo-600 font-normal">
                              ({c.ownerRole})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">{c.email || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {c.url ? (
                        <a 
                          href={c.url.startsWith('http') ? c.url : `https://${c.url}`} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-blue-600 hover:underline flex items-center gap-1 font-medium"
                        >
                          Profile <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReassigningConnection(c);
                            setNewReassignOwner(c.ownerName || modalOwnerName || defaultUserOwner);
                            setNewReassignRole(c.ownerRole || modalOwnerRole || '');
                          }}
                          className="text-xs text-slate-600 hover:text-blue-600 hover:bg-blue-50 px-2 py-1 rounded transition-colors font-medium inline-flex items-center gap-1 cursor-pointer"
                          title="Reassign to another colleague"
                        >
                          <Edit3 className="w-3 h-3" />
                          Reassign
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSingleConnection(c.id)}
                          className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1 rounded transition-colors cursor-pointer"
                          title="Delete connection"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MODALS ================= */}

      {/* 1. Dedicated Colleague CSV Uploader Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-base">Upload Colleague's LinkedIn CSV</h3>
              </div>
              <button onClick={() => setShowUploadModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-2.5 text-blue-900">
                <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <strong>Colleague Attribution Guarantee:</strong> All contacts imported in this batch will be tagged as belonging to this specific colleague. Your CRM and Warm Intro Copilot will display their name when routing introductions.
                </div>
              </div>

              {/* Colleague Details */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-800 text-xs uppercase tracking-wider block">
                  1. Colleague Identity
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Colleague Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Elena Rostova or John Smith"
                      value={modalOwnerName}
                      onChange={e => setModalOwnerName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Role / Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Co-Founder & CTO, Board Advisor"
                      value={modalOwnerRole}
                      onChange={e => setModalOwnerRole(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Colleague Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. elena@startup.ai"
                    value={modalOwnerEmail}
                    onChange={e => setModalOwnerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Overwrite mode checkbox */}
                {colleagues.some(c => c.name.toLowerCase() === modalOwnerName.trim().toLowerCase()) && (
                  <label className="flex items-center gap-2 pt-1 text-slate-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={overwriteMode}
                      onChange={e => setOverwriteMode(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Replace previous CSV data for {modalOwnerName} (clears prior uploads for this colleague)</span>
                  </label>
                )}
              </div>

              {/* Upload Dropzone */}
              <div className="space-y-2">
                <span className="font-bold text-slate-800 text-xs uppercase tracking-wider block">
                  2. Select Colleague's Connections.csv
                </span>

                <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 text-center transition-colors relative flex flex-col items-center justify-center min-h-[140px] group bg-white">
                  <input 
                    type="file" 
                    accept=".csv"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  />
                  
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>

                  <h4 className="font-bold text-slate-800 text-sm mb-1">
                    Click to browse or drop <span className="font-mono text-blue-600">Connections.csv</span> here
                  </h4>
                  <p className="text-slate-500 text-[11px] max-w-sm">
                    Will attribute all parsed contacts to: <strong className="text-slate-800">{modalOwnerName || 'Colleague'}</strong>
                  </p>

                  {uploadStatus && (
                    <div className="mt-3 flex items-center gap-2 text-blue-600 font-bold animate-pulse text-xs">
                      <Sparkles className="w-4 h-4" />
                      {uploadStatus}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setShowWalkthrough(true)}
                  className="text-blue-600 hover:underline text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  How colleague gets their CSV
                </button>

                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Edit Colleague Info Modal */}
      {editingColleague && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-400" />
                <h3 className="font-bold text-sm">Edit Colleague Details</h3>
              </div>
              <button onClick={() => setEditingColleague(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-500">
                Updating these fields will update all contacts tagged with <strong className="text-slate-800">{editingColleague.oldName}</strong> across your database.
              </p>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Colleague Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editingColleague.name}
                  onChange={e => setEditingColleague({ ...editingColleague, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Role / Title
                </label>
                <input
                  type="text"
                  value={editingColleague.role}
                  onChange={e => setEditingColleague({ ...editingColleague, role: e.target.value })}
                  placeholder="e.g. Co-Founder & CTO"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editingColleague.email}
                  onChange={e => setEditingColleague({ ...editingColleague, email: e.target.value })}
                  placeholder="e.g. colleague@company.ai"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingColleague(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveColleagueEdit}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Delete Colleague Confirmation Modal */}
      {deletingColleagueName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-red-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-white" />
                <h3 className="font-bold text-sm">Delete Colleague Network</h3>
              </div>
              <button onClick={() => setDeletingColleagueName(null)} className="text-white/80 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">
                Are you sure you want to remove all contacts belonging to <strong className="text-slate-900 font-bold">{deletingColleagueName}</strong>?
              </p>
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-lg text-[11px]">
                This will delete {connections.filter(c => (c.ownerName || '').trim() === deletingColleagueName).length} contacts attributed to {deletingColleagueName} from both your local workspace and cloud database.
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingColleagueName(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteColleague}
                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Confirm Deletion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Reassign Team Member Modal */}
      {reassigningConnection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-sm">Reassign Contact Ownership</h3>
              </div>
              <button onClick={() => setReassigningConnection(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <div className="font-bold text-slate-900 text-sm">{reassigningConnection.fullName}</div>
                <div className="text-slate-500">{reassigningConnection.position} @ {reassigningConnection.company}</div>
                <div className="mt-2 text-slate-400 text-[11px]">
                  Current owner: <strong className="text-slate-700">{reassigningConnection.ownerName || 'None'}</strong>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Assign To Colleague:
                  </label>
                  <input
                    type="text"
                    value={newReassignOwner}
                    onChange={e => setNewReassignOwner(e.target.value)}
                    placeholder="e.g. Elena Rostova or Me (Founder)"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Role / Title:
                  </label>
                  <input
                    type="text"
                    value={newReassignRole}
                    onChange={e => setNewReassignRole(e.target.value)}
                    placeholder="e.g. Co-Founder & CTO"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReassigningConnection(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveReassign}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Reassignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Step-by-step Walkthrough Modal */}
      {showWalkthrough && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <LinkedInIcon className="w-6 h-6 text-blue-400" />
                <h3 className="font-bold text-lg">How Any Colleague Can Export Their Connections CSV</h3>
              </div>
              <button 
                onClick={() => setShowWalkthrough(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-700">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3 items-start">
                <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900">
                  <strong>Safe & Terms-Compliant:</strong> LinkedIn provides this official self-service export tool under Data Privacy regulations. Downloading data breaks no rules and keeps all accounts completely safe!
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex gap-4 items-start">
                  <div className="w-7 h-7 bg-blue-600 text-white font-bold rounded-full flex items-center justify-center shrink-0 text-xs">
                    1
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Colleague goes to LinkedIn Data Export Settings</h4>
                    <p className="text-xs text-slate-500 mt-0.5 mb-2">
                      Click your profile picture icon at the top of LinkedIn, select <strong>Settings & Privacy</strong>, then navigate to <strong>Data Privacy</strong> on the left.
                    </p>
                    <a 
                      href="https://www.linkedin.com/mypreferences/d/download-my-data" 
                      target="_blank" 
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200"
                    >
                      Open LinkedIn Data Privacy Settings <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-7 h-7 bg-blue-600 text-white font-bold rounded-full flex items-center justify-center shrink-0 text-xs">
                    2
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Select "Get a copy of your data"</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Under "How LinkedIn uses your data", click <strong>Get a copy of your data</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-7 h-7 bg-blue-600 text-white font-bold rounded-full flex items-center justify-center shrink-0 text-xs">
                    3
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Select "Connections"</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose <strong>Want something in particular? Export specific data files</strong>, and check the box for <strong>Connections</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-7 h-7 bg-blue-600 text-white font-bold rounded-full flex items-center justify-center shrink-0 text-xs">
                    4
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Click "Request Archive"</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      LinkedIn will prepare the archive (usually ready in 2-10 minutes) and send a download link via email or notification.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-7 h-7 bg-emerald-600 text-white font-bold rounded-full flex items-center justify-center shrink-0 text-xs">
                    5
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Upload Under the Colleague's Name</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Once downloaded, click <strong>Upload Colleague CSV</strong> on this page, enter your colleague's name, and drop their <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-800">Connections.csv</code>!
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end">
                <button
                  onClick={() => setShowWalkthrough(false)}
                  className="bg-blue-600 text-white font-semibold text-xs px-5 py-2.5 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Got It!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Official LinkedIn OAuth Connect Modal */}
      {showOAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-200 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <LinkedInIcon className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-base">LinkedIn OAuth Authentication</h3>
              </div>
              <button onClick={() => setShowOAuthModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-600">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg flex items-start gap-2 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Official API Scope Notice:</strong> LinkedIn's official OAuth API (OpenID Connect) provides identity verification (Name, Email, Profile Picture). To access full 1st-degree contact lists without violating Terms of Service, LinkedIn requires uploading official self-service <strong>Connections.csv</strong> archives.
                </div>
              </div>

              {oauthConfig?.callbackUrl && (
                <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                    LinkedIn Developer App Callback URL:
                  </div>
                  <code className="text-[11px] text-blue-700 font-mono select-all break-all block bg-white p-2 rounded-lg border border-slate-200">
                    {oauthConfig.callbackUrl}
                  </code>
                  <p className="text-[11px] text-slate-500">
                    Set this as your Authorized Redirect URL in your LinkedIn Developer App settings (<a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">linkedin.com/developers</a>).
                  </p>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Verified Founder Identity Badge
                </div>
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Zero Account Risk (Compliant with ToS §8.2)
                </div>
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Combines with CSV Export for full warm intro matching
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  onClick={handleConnectOAuth}
                  disabled={authenticating}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LinkedInIcon className="w-4 h-4" />
                  {authenticating ? 'Waiting for popup authentication...' : 'Authenticate Account'}
                </button>
                <button
                  onClick={() => setShowOAuthModal(false)}
                  className="px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
