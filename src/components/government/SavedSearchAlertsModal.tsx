import React, { useState, useEffect } from 'react';
import { 
  X, Bell, BellRing, Search, RefreshCw, Loader2, Plus, 
  Check, CheckCircle2, Copy, ExternalLink, Calendar, 
  Building2, DollarSign, Filter, Trash2, ArrowRight, 
  ShieldCheck, AlertCircle, Layers, Sparkles, SlidersHorizontal
} from 'lucide-react';
import { GovernmentOpportunity, SamGovSavedSearch, GovernmentProfile } from '../../types/government';
import { 
  loadSavedSearches, 
  saveSavedSearches, 
  runSavedSearchScan, 
  markSavedSearchAsSeen, 
  addOpportunityToPipeline,
  getSamGovSearchUrl,
  getOfficialAgencyPortalUrl,
  saveStoredGovernmentOpportunities,
  loadStoredGovernmentOpportunities
} from '../../lib/governmentData';
import OpportunityDetailModal from './OpportunityDetailModal';

interface SavedSearchAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId?: string | null;
  company?: any;
  govProfile?: GovernmentProfile;
  onSelectOpportunity?: (opp: GovernmentOpportunity) => void;
  onPipelineUpdated?: () => void;
}

const PRESET_MONITORS = [
  {
    name: 'Defense Innovation & OTA Open Calls (DIU / DARPA)',
    keyword: 'Commercial Solutions Opening Prototype OTA',
    agencies: ['Defense Innovation Unit (DIU)', 'DARPA', 'Department of the Air Force'],
    naicsCodes: ['541512', '541715'],
    setAside: 'all',
    frequency: 'daily' as const
  },
  {
    name: 'Small Business & 8(a) / HUBZone Defense Set-Asides',
    keyword: 'Software Autonomous Cyber Cloud',
    agencies: ['Department of Defense', 'Department of the Air Force', 'Department of the Army'],
    naicsCodes: ['541512', '541511'],
    setAside: 'Total Small Business',
    frequency: 'daily' as const
  },
  {
    name: 'Cybersecurity, Zero Trust & C4ISR Solicitations',
    keyword: 'Zero Trust DevSecOps Identity Management NIST',
    agencies: ['Defense Information Systems Agency (DISA)', 'Department of Homeland Security', 'Department of the Navy'],
    naicsCodes: ['541512', '518210'],
    setAside: 'all',
    frequency: 'daily' as const
  },
  {
    name: 'SBIR / STTR Phase I & II Innovation Topics',
    keyword: 'SBIR STTR Dual-Use AI Sensor Robotics',
    agencies: ['Department of the Air Force (AFWERX)', 'Department of Energy', 'NASA'],
    naicsCodes: ['541715'],
    setAside: 'Small Business',
    frequency: 'daily' as const
  }
];

export default function SavedSearchAlertsModal({
  isOpen,
  onClose,
  companyId,
  company,
  govProfile,
  onSelectOpportunity,
  onPipelineUpdated
}: SavedSearchAlertsModalProps) {
  const [searches, setSearches] = useState<SamGovSavedSearch[]>(() => 
    loadSavedSearches(companyId, company, govProfile)
  );
  const [activeTab, setActiveTab] = useState<'feed' | 'monitors' | 'new_monitor'>('feed');
  const [isScanning, setIsScanning] = useState(false);
  const [scanningSearchId, setScanningSearchId] = useState<string | null>(null);
  const [copiedNoticeId, setCopiedNoticeId] = useState<string | null>(null);
  const [pipelineAddedIds, setPipelineAddedIds] = useState<Set<string>>(new Set());
  const [filterMonitorId, setFilterMonitorId] = useState<string>('all');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [inspectedOpportunity, setInspectedOpportunity] = useState<GovernmentOpportunity | null>(null);

  // New Monitor Form State
  const [newName, setNewName] = useState('');
  const [newKeyword, setNewKeyword] = useState('');
  const [newNaics, setNewNaics] = useState(govProfile?.primaryNaics?.[0] || '541512');
  const [newAgency, setNewAgency] = useState('All Agencies');
  const [newSetAside, setNewSetAside] = useState('all');
  const [newFrequency, setNewFrequency] = useState<'daily' | 'realtime'>('daily');
  const [formError, setFormError] = useState<string | null>(null);

  // Re-sync on modal open or when storage updates
  useEffect(() => {
    if (isOpen) {
      setSearches(loadSavedSearches(companyId, company, govProfile));
    }
  }, [isOpen, companyId]);

  useEffect(() => {
    const handleUpdate = () => {
      setSearches(loadSavedSearches(companyId, company, govProfile));
    };
    window.addEventListener('rm_gov_saved_searches_updated', handleUpdate);
    return () => window.removeEventListener('rm_gov_saved_searches_updated', handleUpdate);
  }, [companyId]);

  if (!isOpen) return null;

  // Aggregate metrics
  const totalUnseen = searches.reduce((sum, s) => sum + (s.unseenCount || 0), 0);
  const activeMonitorsCount = searches.filter(s => s.enabled).length;

  // Aggregate all discovered notices across monitors
  const allNoticesWithMeta = searches.flatMap(s => {
    return (s.recentMatches || []).map(match => ({
      ...match,
      monitorId: s.id,
      monitorName: s.name,
      isUnseen: (s.seenNoticeIds || []).indexOf(match.solicitationNumber.toLowerCase().trim()) === -1
    }));
  });

  // Deduplicate by solicitation number
  const seenNoticeNumbers = new Set<string>();
  const uniqueNotices = allNoticesWithMeta.filter(item => {
    const key = item.solicitationNumber.toLowerCase().trim();
    if (seenNoticeNumbers.has(key)) return false;
    seenNoticeNumbers.add(key);
    return true;
  });

  // Filter notices
  const filteredNotices = uniqueNotices.filter(item => {
    if (filterMonitorId !== 'all' && item.monitorId !== filterMonitorId) return false;
    if (onlyUnread && !item.isUnseen) return false;
    return true;
  });

  // Action: Run All Scans
  const handleRunAllScans = async () => {
    setIsScanning(true);
    try {
      const { updatedSearches } = await runSavedSearchScan(companyId);
      setSearches(updatedSearches);
    } catch (err) {
      console.error('Scan error:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // Action: Run Single Monitor Scan
  const handleScanSingleMonitor = async (searchId: string) => {
    setScanningSearchId(searchId);
    try {
      const { updatedSearches } = await runSavedSearchScan(companyId, searchId);
      setSearches(updatedSearches);
    } catch (err) {
      console.error('Single scan error:', err);
    } finally {
      setScanningSearchId(null);
    }
  };

  // Action: Toggle Monitor Enable/Disable
  const handleToggleEnable = (searchId: string) => {
    const updated = searches.map(s => s.id === searchId ? { ...s, enabled: !s.enabled } : s);
    setSearches(updated);
    saveSavedSearches(companyId, updated);
  };

  // Action: Delete Monitor
  const handleDeleteMonitor = (searchId: string) => {
    const updated = searches.filter(s => s.id !== searchId);
    setSearches(updated);
    saveSavedSearches(companyId, updated);
  };

  // Action: Mark Notice Seen
  const handleMarkNoticeSeen = (solicitationNumber: string, monitorId: string) => {
    const updated = searches.map(s => {
      if (s.id === monitorId) {
        const seen = new Set(s.seenNoticeIds || []);
        seen.add(solicitationNumber.toLowerCase().trim());
        const newUnseen = Math.max(0, (s.unseenCount || 1) - 1);
        return {
          ...s,
          unseenCount: newUnseen,
          seenNoticeIds: Array.from(seen)
        };
      }
      return s;
    });
    setSearches(updated);
    saveSavedSearches(companyId, updated);
  };

  // Action: Mark All as Seen
  const handleMarkAllSeen = () => {
    markSavedSearchAsSeen(companyId);
    setSearches(loadSavedSearches(companyId, company, govProfile));
  };

  // Action: Import Notice to Capture Pipeline
  const handleAddToPipeline = (opp: GovernmentOpportunity) => {
    addOpportunityToPipeline(companyId, opp);
    
    // Also ensure it is saved in stored opportunities catalog
    const currentOpps = loadStoredGovernmentOpportunities(companyId);
    if (!currentOpps.some(o => o.solicitationNumber === opp.solicitationNumber)) {
      saveStoredGovernmentOpportunities(companyId, [opp, ...currentOpps]);
    }

    setPipelineAddedIds(prev => new Set(prev).add(opp.id));
    if (onPipelineUpdated) onPipelineUpdated();

    setTimeout(() => {
      setPipelineAddedIds(prev => {
        const next = new Set(prev);
        next.delete(opp.id);
        return next;
      });
    }, 3000);
  };

  // Action: Copy Solicitation Number
  const handleCopyNoticeId = (noticeId: string) => {
    navigator.clipboard.writeText(noticeId);
    setCopiedNoticeId(noticeId);
    setTimeout(() => setCopiedNoticeId(null), 2000);
  };

  // Action: Add Custom Monitor Form Submit
  const handleCreateCustomMonitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter a name for the saved search monitor.');
      return;
    }

    const newMonitor: SamGovSavedSearch = {
      id: `monitor-${Date.now()}`,
      name: newName.trim(),
      keyword: newKeyword.trim() || undefined,
      naicsCodes: newNaics ? [newNaics.trim()] : undefined,
      agencies: newAgency !== 'All Agencies' ? [newAgency] : undefined,
      setAside: newSetAside !== 'all' ? newSetAside : undefined,
      enabled: true,
      frequency: newFrequency,
      lastCheckedAt: new Date().toISOString(),
      lastFoundCount: 0,
      unseenCount: 0,
      seenNoticeIds: [],
      recentMatches: [],
      createdAt: new Date().toISOString()
    };

    const updated = [newMonitor, ...searches];
    setSearches(updated);
    saveSavedSearches(companyId, updated);

    // Reset form
    setNewName('');
    setNewKeyword('');
    setFormError(null);
    setActiveTab('monitors');

    // Trigger immediate initial scan for this new monitor
    handleScanSingleMonitor(newMonitor.id);
  };

  // Action: Add Preset Monitor
  const handleAddPreset = (preset: typeof PRESET_MONITORS[0]) => {
    const exists = searches.some(s => s.name === preset.name);
    if (exists) {
      alert('This monitor preset is already installed in your active monitors.');
      return;
    }

    const newMonitor: SamGovSavedSearch = {
      id: `monitor-preset-${Date.now()}`,
      name: preset.name,
      keyword: preset.keyword,
      naicsCodes: preset.naicsCodes,
      agencies: preset.agencies,
      setAside: preset.setAside,
      enabled: true,
      frequency: preset.frequency,
      lastCheckedAt: new Date().toISOString(),
      lastFoundCount: 0,
      unseenCount: 0,
      seenNoticeIds: [],
      recentMatches: [],
      createdAt: new Date().toISOString()
    };

    const updated = [newMonitor, ...searches];
    setSearches(updated);
    saveSavedSearches(companyId, updated);
    handleScanSingleMonitor(newMonitor.id);
  };

  // Format timestamp
  const formatTimeAgo = (isoString?: string) => {
    if (!isoString) return 'Never scanned';
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
        <div 
          className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
          onClick={e => e.stopPropagation()}
        >
          {/* Top Bar Header */}
          <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-600 shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    SAM.gov Daily Saved-Search Alerts
                  </h2>
                  {totalUnseen > 0 && (
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full font-mono tabular-nums">
                      {totalUnseen} New Notice{totalUnseen > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automated background scanner matching your NAICS codes and defense focus with verified SAM.gov notices
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunAllScans}
                disabled={isScanning}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                title="Query live SAM.gov ingestion endpoint for all active monitors"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Scanning SAM.gov...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Run All Scans Now</span>
                  </>
                )}
              </button>

              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Metric Overview Strip */}
          <div className="px-6 py-3 bg-slate-100/70 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block text-[11px]">Active Monitors</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {activeMonitorsCount} of {searches.length} Enabled
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Tracked Solicitations</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {uniqueNotices.length} Federal Notices
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Unread Alert Matches</span>
              <span className={`font-mono font-bold tabular-nums ${totalUnseen > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                {totalUnseen} New Solicitations
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Scan Frequency</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                Daily at 06:00 EST + Manual
              </span>
            </div>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="px-6 pt-3 border-b border-slate-200 bg-white flex items-center justify-between gap-4">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'feed'
                    ? 'border-amber-500 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Solicitation Alerts Feed</span>
                {totalUnseen > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('monitors')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'monitors'
                    ? 'border-amber-500 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Active Monitors ({searches.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('new_monitor')}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'new_monitor'
                    ? 'border-amber-500 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Custom Monitor</span>
              </button>
            </div>

            {activeTab === 'feed' && totalUnseen > 0 && (
              <button
                type="button"
                onClick={handleMarkAllSeen}
                className="text-xs text-amber-700 hover:text-amber-800 font-semibold cursor-pointer py-1"
              >
                Mark all as seen
              </button>
            )}
          </div>

          {/* Modal Body Viewport */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
            {/* VIEW 1: SOLICITATION ALERTS FEED */}
            {activeTab === 'feed' && (
              <div className="space-y-4">
                {/* Filter strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2">
                    <Filter className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-700">Filter Feed:</span>
                    <select
                      value={filterMonitorId}
                      onChange={e => setFilterMonitorId(e.target.value)}
                      className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="all">All Monitors ({uniqueNotices.length} notices)</option>
                      {searches.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={onlyUnread}
                        onChange={e => setOnlyUnread(e.target.checked)}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>Show Unread Only ({totalUnseen})</span>
                    </label>
                  </div>
                </div>

                {filteredNotices.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-xl border border-slate-200 p-8">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-slate-900">All Caught Up</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      {onlyUnread 
                        ? 'No unread solicitations match this filter. Toggle off "Show Unread Only" to view all tracked notices.'
                        : 'No solicitations found for this monitor yet. Click "Run All Scans Now" above to query live SAM.gov notices.'}
                    </p>
                    <button
                      type="button"
                      onClick={handleRunAllScans}
                      disabled={isScanning}
                      className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Scan SAM.gov Now</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredNotices.map(notice => {
                      const samSearchUrl = getSamGovSearchUrl(notice.solicitationNumber, notice.title, notice.agency);
                      const agencyPortal = getOfficialAgencyPortalUrl(notice.agency, notice.subAgency, notice.portalUrl);
                      const isAdded = pipelineAddedIds.has(notice.id);

                      return (
                        <div
                          key={`${notice.monitorId}-${notice.id}`}
                          className={`bg-white rounded-xl border p-4 transition-all relative ${
                            notice.isUnseen 
                              ? 'border-amber-300 shadow-xs ring-1 ring-amber-200/50' 
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {/* Notice Header Metadata */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              {notice.isUnseen && (
                                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded">
                                  NEW MATCH
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopyNoticeId(notice.solicitationNumber)}
                                className="font-mono font-bold text-slate-900 hover:text-amber-600 transition-colors flex items-center gap-1 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded cursor-pointer"
                                title="Click to copy authentic solicitation notice ID"
                              >
                                <span>{notice.solicitationNumber}</span>
                                {copiedNoticeId === notice.solicitationNumber ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3 text-slate-400" />
                                )}
                              </button>

                              <span className="text-slate-400" aria-hidden="true">·</span>
                              <span className="font-medium text-slate-700">{notice.agency}</span>
                              {notice.subAgency && (
                                <>
                                  <span className="text-slate-400" aria-hidden="true">/</span>
                                  <span className="text-slate-500">{notice.subAgency}</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              <span>Matched via: <strong className="text-slate-700">{notice.monitorName}</strong></span>
                              {notice.isUnseen && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkNoticeSeen(notice.solicitationNumber, notice.monitorId)}
                                  className="text-[11px] text-slate-400 hover:text-slate-700 underline cursor-pointer"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Notice Title */}
                          <h3 
                            onClick={() => setInspectedOpportunity(notice)}
                            className="text-sm font-bold text-slate-900 mt-2 hover:text-amber-600 transition-colors cursor-pointer line-clamp-2"
                            title="Click to view comprehensive solicitation brief and requirements"
                          >
                            {notice.title}
                          </h3>

                          {/* Description Brief */}
                          {notice.description && (
                            <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                              {notice.description}
                            </p>
                          )}

                          {/* Meta attributes (Zero-pill text separators) */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-600 font-medium">
                            <div className="flex items-center gap-1">
                              <DollarSign className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="font-mono font-bold text-slate-900 tabular-nums">
                                {notice.formattedValue || `$${(notice.estimatedValueUsd || 1000000).toLocaleString()}`}
                              </span>
                            </div>

                            <span className="text-slate-300" aria-hidden="true">·</span>

                            <div className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>Due: <strong className="text-slate-900">{notice.responseDeadline || 'Open Horizon'}</strong></span>
                            </div>

                            <span className="text-slate-300" aria-hidden="true">·</span>

                            <div>
                              <span>NAICS: <strong className="font-mono text-slate-900">{notice.naicsCode}</strong></span>
                            </div>

                            <span className="text-slate-300" aria-hidden="true">·</span>

                            <div>
                              <span>Set-Aside: <strong className="text-slate-900">{notice.setAside}</strong></span>
                            </div>

                            {notice.contractVehicle && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="capitalize">{notice.contractVehicle.replace(/_/g, ' ')}</span>
                              </>
                            )}
                          </div>

                          {/* Action Strip */}
                          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* SAM.gov Canonical Search Link */}
                              <a
                                href={samSearchUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Open verified search for this solicitation on official SAM.gov"
                              >
                                <ExternalLink className="w-3 h-3 text-slate-600" />
                                <span>Search on SAM.gov</span>
                              </a>

                              {/* Agency Portal Link */}
                              <a
                                href={agencyPortal.url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Open official agency procurement portal"
                              >
                                <Building2 className="w-3 h-3 text-slate-600" />
                                <span>{agencyPortal.label}</span>
                              </a>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setInspectedOpportunity(notice)}
                                className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                              >
                                Inspect Full Scope
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAddToPipeline(notice)}
                                disabled={isAdded}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer ${
                                  isAdded
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-xs'
                                }`}
                              >
                                {isAdded ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Added to Pipeline</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" />
                                    <span>Import to Pipeline</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: MONITORS & SAVED SEARCHES MANAGEMENT */}
            {activeTab === 'monitors' && (
              <div className="space-y-6">
                {/* Active Monitors List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Your Active Monitors ({searches.length})
                    </h3>
                    <span className="text-xs text-slate-400">
                      Background scan runs daily & on RainMaker launch
                    </span>
                  </div>

                  {searches.map(search => {
                    const isScanningThis = scanningSearchId === search.id;

                    return (
                      <div 
                        key={search.id}
                        className={`bg-white rounded-xl border p-4 transition-all ${
                          search.enabled ? 'border-slate-200' : 'border-slate-200 bg-slate-50 opacity-75'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            {/* Toggle switch */}
                            <button
                              type="button"
                              onClick={() => handleToggleEnable(search.id)}
                              className={`w-10 h-6 rounded-full p-1 transition-colors relative shrink-0 cursor-pointer ${
                                search.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                              title={search.enabled ? 'Click to pause monitor' : 'Click to enable monitor'}
                            >
                              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                search.enabled ? 'translate-x-4' : 'translate-x-0'
                              }`} />
                            </button>

                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-slate-900">
                                  {search.name}
                                </h4>
                                {!search.enabled && (
                                  <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                    Paused
                                  </span>
                                )}
                                {search.unseenCount > 0 && (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-mono tabular-nums">
                                    {search.unseenCount} unread
                                  </span>
                                )}
                              </div>

                              {/* Search parameters */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[11px] text-slate-500">
                                {search.keyword && (
                                  <span>Keywords: <strong className="text-slate-700">"{search.keyword}"</strong></span>
                                )}
                                {search.naicsCodes && search.naicsCodes.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>NAICS: <strong className="font-mono text-slate-700">{search.naicsCodes.join(', ')}</strong></span>
                                  </>
                                )}
                                {search.agencies && search.agencies.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Agencies: <strong className="text-slate-700">{search.agencies.join(', ')}</strong></span>
                                  </>
                                )}
                                {search.setAside && search.setAside !== 'all' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Set-Aside: <strong className="text-slate-700">{search.setAside}</strong></span>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                                <span>Checked: <strong className="text-slate-600 font-mono">{formatTimeAgo(search.lastCheckedAt)}</strong></span>
                                <span aria-hidden="true">·</span>
                                <span>Total Matches: <strong className="text-slate-600 font-mono">{search.lastFoundCount || 0}</strong></span>
                              </div>
                            </div>
                          </div>

                          {/* Monitor actions */}
                          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                            <button
                              type="button"
                              onClick={() => handleScanSingleMonitor(search.id)}
                              disabled={isScanningThis || !search.enabled}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              title="Query SAM.gov now for this specific monitor"
                            >
                              {isScanningThis ? (
                                <Loader2 className="w-3 h-3 animate-spin text-slate-600" />
                              ) : (
                                <RefreshCw className="w-3 h-3 text-slate-600" />
                              )}
                              <span>Scan Now</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteMonitor(search.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete monitor"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick-Add Presets */}
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <h3 className="text-xs font-bold text-slate-900">
                      Recommended Monitor Presets
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    1-click activate standard high-yield federal solicitation queries configured for defense contractors.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {PRESET_MONITORS.map(preset => {
                      const alreadyInstalled = searches.some(s => s.name === preset.name);

                      return (
                        <div 
                          key={preset.name}
                          className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-50 flex flex-col justify-between"
                        >
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">{preset.name}</h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Keywords: "{preset.keyword}" · NAICS: {preset.naicsCodes.join(', ')}
                            </p>
                          </div>

                          <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between">
                            <span className="text-[10px] text-slate-400 font-mono">Daily Scan</span>
                            {alreadyInstalled ? (
                              <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span>Installed</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddPreset(preset)}
                                className="text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Install Preset</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 3: CREATE CUSTOM MONITOR FORM */}
            {activeTab === 'new_monitor' && (
              <form onSubmit={handleCreateCustomMonitor} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Configure Custom Saved Search Monitor</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Define specific keyword, NAICS, agency, and set-aside filters to monitor on SAM.gov continuously.
                  </p>
                </div>

                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Monitor Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                      placeholder="e.g., Air Force Multi-Domain Command & Control"
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Keywords
                    </label>
                    <input
                      type="text"
                      value={newKeyword}
                      onChange={e => setNewKeyword(e.target.value)}
                      placeholder="e.g., Autonomous Edge AI Telemetry"
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Primary NAICS Code
                    </label>
                    <input
                      type="text"
                      value={newNaics}
                      onChange={e => setNewNaics(e.target.value)}
                      placeholder="e.g., 541512 or 541715"
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Agency / Department
                    </label>
                    <select
                      value={newAgency}
                      onChange={e => setNewAgency(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden bg-white"
                    >
                      <option value="All Agencies">All Federal Agencies</option>
                      <option value="Department of the Air Force">Department of the Air Force</option>
                      <option value="Defense Innovation Unit (DIU)">Defense Innovation Unit (DIU)</option>
                      <option value="DARPA">DARPA</option>
                      <option value="Department of the Army">Department of the Army</option>
                      <option value="Department of the Navy">Department of the Navy</option>
                      <option value="Department of Homeland Security">Department of Homeland Security</option>
                      <option value="Department of Veterans Affairs">Department of Veterans Affairs</option>
                      <option value="NASA">NASA</option>
                      <option value="Department of Energy">Department of Energy</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Socioeconomic Set-Aside
                    </label>
                    <select
                      value={newSetAside}
                      onChange={e => setNewSetAside(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden bg-white"
                    >
                      <option value="all">Any / Unrestricted</option>
                      <option value="Total Small Business">Total Small Business</option>
                      <option value="8(a) Sole Source / Competitive">8(a) Small Disadvantaged Business</option>
                      <option value="Service-Disabled Veteran-Owned (SDVOSB)">Service-Disabled Veteran-Owned (SDVOSB)</option>
                      <option value="HUBZone">HUBZone</option>
                      <option value="Women-Owned Small Business (WOSB)">Women-Owned Small Business (WOSB)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Scan Cadence
                    </label>
                    <select
                      value={newFrequency}
                      onChange={e => setNewFrequency(e.target.value as any)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden bg-white"
                    >
                      <option value="daily">Daily Automated Ingestion (06:00 EST)</option>
                      <option value="realtime">Continuous RainMaker Startup Ingestion</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveTab('monitors')}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create & Launch Monitor</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Zero-fabricated link guarantee: All notices resolve to authentic SAM.gov searches or verified agency portals.</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Full Detail Inspection Modal */}
      {inspectedOpportunity && (
        <OpportunityDetailModal
          isOpen={!!inspectedOpportunity}
          opportunity={inspectedOpportunity}
          onClose={() => setInspectedOpportunity(null)}
          onAddToPipeline={opp => {
            handleAddToPipeline(opp);
          }}
        />
      )}
    </>
  );
}
