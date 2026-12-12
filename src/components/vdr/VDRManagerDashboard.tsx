import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Link as LinkIcon,
  BarChart3,
  Plus,
  Eye,
  Upload,
  ExternalLink,
  Copy,
  Check,
  Layers,
  Flame,
  Brain,
  Calendar,
  Download,
  Loader2,
  FileSpreadsheet,
  Award,
  ChevronDown,
  Sparkles,
  Play,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useCompany } from '../../lib/companyContext';
import { VDRDocument, VDRTrackableLink, VDRViewingSession } from '../../types/vdr';
import { Investor } from '../../types';
import {
  loadCompanyVDRDocuments,
  saveCompanyVDRDocument,
  loadCompanyVDRLinks,
  saveCompanyVDRLink,
  loadCompanyVDRSessions,
  recordViewingSessionTelemetry,
} from '../../lib/vdrStorage';
import VDRDocumentViewer from './VDRDocumentViewer';
import VDRLinkModal from './VDRLinkModal';
import VDRAnalyticsDrawer from './VDRAnalyticsDrawer';
import VDRDeckUploaderModal from './VDRDeckUploaderModal';
import VDRLiveViewerSimulator from './VDRLiveViewerSimulator';
import VDRAuditModal from './VDRAuditModal';
import PitchDeckCreatorModal from './PitchDeckCreatorModal';
import { exportDeckToPowerPoint } from '../../lib/pptxExporter';
import { useWorkspaceMode } from '../../lib/workspaceModeContext';
import CapabilityStatementModal from '../government/CapabilityStatementModal';

interface Props {
  companyId?: string;
  investors?: Investor[];
}

export default function VDRManagerDashboard({
  companyId = 'company-apex-demo',
  investors = [],
}: Props) {
  const [documents, setDocuments] = useState<VDRDocument[]>([]);
  const [links, setLinks] = useState<VDRTrackableLink[]>([]);
  const [sessions, setSessions] = useState<VDRViewingSession[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'documents' | 'links' | 'sessions'>('documents');
  const [viewingDoc, setViewingDoc] = useState<VDRDocument | null>(null);
  const [linkModalDoc, setLinkModalDoc] = useState<VDRDocument | null>(null);
  const [analyticsDoc, setAnalyticsDoc] = useState<VDRDocument | null>(null);
  const [analyticsLink, setAnalyticsLink] = useState<VDRTrackableLink | null>(null);
  const [showUploaderModal, setShowUploaderModal] = useState(false);
  const [auditModalDoc, setAuditModalDoc] = useState<VDRDocument | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [showPitchDeckCreator, setShowPitchDeckCreator] = useState(false);
  const [showCapabilityModal, setShowCapabilityModal] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [downloadingDeckId, setDownloadingDeckId] = useState<string | null>(null);
  const [calConnecting, setCalConnecting] = useState(false);
  const [calConnected, setCalConnected] = useState(() => {
    if (typeof window === 'undefined') return true;
    return Boolean(localStorage.getItem('cc_gcal_token') || localStorage.getItem('cc_demo_mode') === 'true');
  });

  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const { activeCompany } = useCompany();
  const { connectGoogleCalendar } = useAuth();
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();

  useEffect(() => {
    if (!actionsMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionsMenuOpen]);

  const handleDownloadDoc = async (doc: VDRDocument, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDownloadingDeckId(doc.id);
    try {
      if (doc.fileType === 'slides') {
        await exportDeckToPowerPoint(doc, {
          author: activeCompany?.name || 'RainMaker',
        });
        return;
      }

      if (doc.fileDataUrl) {
        const a = window.document.createElement('a');
        a.href = doc.fileDataUrl;
        a.download = doc.fileName || `${doc.title}.${doc.fileType === 'spreadsheet' ? 'xlsx' : 'pdf'}`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        return;
      }

      if (doc.fileType === 'spreadsheet') {
        const sheet = doc.sheets?.[0] || {
          headers: ['Period', 'ARR', 'YoY Growth', 'Gross Margin', 'Net Retention'],
          rows: [
            ['Q1 2025', '$2,100,000', '+180%', '82%', '136%'],
            ['Q2 2025', '$2,650,000', '+210%', '84%', '138%'],
          ],
        };
        const csvContent = [sheet.headers.join(','), ...sheet.rows.map((r) => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = window.document.createElement('a');
        a.href = url;
        a.download = doc.fileName.endsWith('.csv') ? doc.fileName : `${doc.fileName.replace(/\.[^/.]+$/, '')}.csv`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        return;
      }

      let content = `${doc.title.toUpperCase()}\n`;
      content += `Confidentiality: ${doc.confidentialityLevel}\n`;
      content += `Version: ${doc.version}\n\n`;
      if (doc.documentContent) {
        content += doc.documentContent;
      } else if (doc.sections) {
        doc.sections.forEach((s) => {
          content += `\n\n--- ${s.title.toUpperCase()} ---\n${s.subtitle || ''}\n\n${s.content}\n\nKey Points:\n`;
          s.keyPoints?.forEach((kp) => {
            content += `- ${kp}\n`;
          });
        });
      }
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = `${doc.fileName.replace(/\.[^/.]+$/, '')}.txt`;
      window.document.body.appendChild(a);
      a.click();
      window.document.body.removeChild(a);
    } catch (err) {
      console.error('Document download error:', err);
    } finally {
      setDownloadingDeckId(null);
    }
  };

  const refreshData = async () => {
    setLoading(true);
    const [docs, lnks, sess] = await Promise.all([
      loadCompanyVDRDocuments(companyId),
      loadCompanyVDRLinks(companyId),
      loadCompanyVDRSessions(companyId),
    ]);
    setDocuments(docs);
    setLinks(lnks);
    setSessions(sess);
    setLoading(false);
  };

  useEffect(() => {
    refreshData();
  }, [companyId]);

  const totalViews = sessions.length;
  const uniqueReaders = new Set(sessions.map((s) => s.viewerEmail.toLowerCase())).size;
  const totalSeconds = sessions.reduce((acc, s) => acc + (s.totalDurationSeconds || 0), 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const forwardedCount = links.filter((l) => l.forwardingDetected).length;

  const handleCopyLink = (link: VDRTrackableLink) => {
    const url = `${window.location.origin}/view/${link.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLinkId(link.id);
    setTimeout(() => setCopiedLinkId(null), 2500);
  };

  const handleRevokeLink = async (linkId: string) => {
    const target = links.find((l) => l.id === linkId);
    if (!target) return;
    const updated = { ...target, isActive: false };
    await saveCompanyVDRLink(companyId, updated);
    setLinks(links.map((l) => (l.id === linkId ? updated : l)));
  };

  const handleSaveNewDoc = async (newDoc: VDRDocument) => {
    await saveCompanyVDRDocument(companyId, newDoc);
    await refreshData();
  };

  const handleSaveNewLink = async (newLink: VDRTrackableLink) => {
    await saveCompanyVDRLink(companyId, newLink);
    await refreshData();
  };

  const handleRecordSimulatedSession = async (newSession: VDRViewingSession) => {
    await recordViewingSessionTelemetry(companyId, newSession);
    await refreshData();
  };

  const handleConnectCalendar = async () => {
    if (calConnected) return;
    setCalConnecting(true);
    try {
      await connectGoogleCalendar();
      setCalConnected(true);
    } catch (e) {
      console.error(e);
    } finally {
      setCalConnecting(false);
    }
  };

  const pageTitle = isGovernmentMode
    ? 'Compliance Vault'
    : isCustomerMode
    ? 'Collateral Hub'
    : 'Virtual Data Room';

  const pageSubtitle = isGovernmentMode
    ? 'Manage capability statements, quad charts, and FAR/FedRAMP diligence packages with reader analytics.'
    : isCustomerMode
    ? 'Share trackable sales decks, one-pagers, and security briefs with per-slide dwell heatmaps.'
    : 'Share trackable pitch decks and diligence memos with per-slide dwell heatmaps and forwarding alerts.';

  const readerNoun = isGovernmentMode ? 'contracting readers' : isCustomerMode ? 'buyer emails' : 'investor emails';

  const formatCategory = (raw: string) =>
    raw
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="space-y-6 pb-8">
      {/* Editorial Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{pageTitle}</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">{pageSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={actionsMenuRef}>
            <button
              type="button"
              onClick={() => setActionsMenuOpen((v) => !v)}
              aria-expanded={actionsMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Actions</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${actionsMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {actionsMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
              >
                {documents.length > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setLinkModalDoc(documents[0]);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Create Trackable Link</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    setShowPitchDeckCreator(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Build Pitch Deck</span>
                </button>

                {isGovernmentMode && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setShowCapabilityModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Capability &amp; Quad Studio</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    handleConnectCalendar();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{calConnected ? 'Calendar Sync' : calConnecting ? 'Connecting Calendar...' : 'Connect Calendar'}</span>
                  </span>
                  {calConnected && <span className="text-[11px] font-medium text-emerald-700">Active</span>}
                </button>

                {documents.length > 0 && links.length > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      setShowSimulator((v) => !v);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{showSimulator ? 'Hide Activity Simulator' : 'Simulate Reader Session'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowUploaderModal(true)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              isGovernmentMode
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Document</span>
          </button>
        </div>
      </header>

      {/* Hairline KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Reader Views</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{totalViews}</div>
          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {uniqueReaders} verified {readerNoun}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Reading Dwell Time</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{totalMinutes} min</div>
          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {totalSeconds.toLocaleString()} total seconds
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Active Links</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{links.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">Watermarked and email-gated</div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Forwarding Signals</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{forwardedCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">Internal deal team shares</div>
        </div>
      </section>

      {/* On-Demand Reader Activity Simulator */}
      {showSimulator && documents.length > 0 && links.length > 0 && (
        <VDRLiveViewerSimulator
          document={documents[0]}
          links={links}
          onRecordSession={handleRecordSimulatedSession}
          onClose={() => setShowSimulator(false)}
        />
      )}

      {/* Clean Tab Navigation */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200">
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'documents'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Documents ({documents.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'links'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Trackable Links ({links.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'sessions'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Session Log ({sessions.length})
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse">
              <div className="h-3 w-32 bg-slate-100 rounded" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-3 w-full bg-slate-100 rounded" />
              <div className="h-9 w-full bg-slate-100 rounded-lg mt-4" />
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: DOCUMENTS */}
      {!loading && activeTab === 'documents' && (
        <>
          {documents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">No documents uploaded yet</h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload a pitch deck, sales brief, financial model, or capability statement to generate watermarked links and track slide engagement.
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploaderModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload First Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPitchDeckCreator(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                  <span>Build Pitch Deck</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map((doc) => {
                const docViews = sessions.filter((s) => s.documentId === doc.id).length;

                return (
                  <article
                    key={doc.id}
                    className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex flex-col justify-between transition-colors"
                  >
                    <div className="space-y-3">
                      {/* Quiet Unboxed Metadata */}
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="font-medium text-slate-700 truncate">
                            {formatCategory(doc.category)}
                          </span>
                          {doc.isPrimaryPitchDeck && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-indigo-700 shrink-0">Primary</span>
                            </>
                          )}
                        </div>
                        <span className="text-slate-500 shrink-0">{doc.confidentialityLevel}</span>
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 leading-snug">
                          {doc.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                          {doc.description}
                        </p>
                      </div>

                      {/* Document Specs */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums pt-0.5">
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          {doc.fileType === 'spreadsheet' ? (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          ) : doc.fileType === 'slides' ? (
                            <Layers className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-slate-500" />
                          )}
                          <span>
                            {doc.pageCount} {doc.fileType === 'spreadsheet' ? 'sheets' : doc.fileType === 'slides' ? 'slides' : 'pages'}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.fileSize}</span>
                        <span aria-hidden="true">·</span>
                        <span>{doc.version}</span>
                        {docViews > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{docViews} views</span>
                          </>
                        )}
                      </div>

                      {/* Optional AI Audit Summary Row */}
                      {doc.aiReview && (
                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-slate-500">Readiness Audit</span>
                          <span className="font-semibold text-emerald-700 tabular-nums">
                            {doc.aiReview.gradeScore}/100 · {doc.aiReview.ventureGrade.split(' ')[0]}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Row */}
                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingDoc(doc)}
                        className="flex-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{doc.fileType === 'slides' ? 'Present' : 'View'}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAuditModalDoc(doc)}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          title={doc.aiReview ? 'View AI Audit Results' : 'Run Document Audit'}
                          aria-label={doc.aiReview ? 'View AI Audit Results' : 'Run Document Audit'}
                        >
                          <Brain className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAnalyticsDoc(doc);
                            setAnalyticsLink(null);
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="View Heatmap & Dwell Analytics"
                          aria-label="View Heatmap & Dwell Analytics"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDownloadDoc(doc, e)}
                          disabled={downloadingDeckId === doc.id}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                          title={
                            doc.fileType === 'slides'
                              ? 'Download as PowerPoint (.pptx)'
                              : doc.fileType === 'spreadsheet'
                              ? 'Download spreadsheet'
                              : 'Download document'
                          }
                          aria-label="Download document"
                        >
                          {downloadingDeckId === doc.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setLinkModalDoc(doc)}
                          className="p-2 rounded-lg text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                          title="Create Trackable Link"
                          aria-label="Create Trackable Link"
                        >
                          <LinkIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: TRACKABLE LINKS */}
      {!loading && activeTab === 'links' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Active Trackable Links</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Monitor read completion, slide dwell hotspots, and forwarding activity per recipient.
              </p>
            </div>
            {documents.length > 0 && (
              <button
                type="button"
                onClick={() => setLinkModalDoc(documents[0])}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Link</span>
              </button>
            )}
          </div>

          {links.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No trackable links created yet</p>
              <p className="text-xs text-slate-500">
                Create a watermarked link from any document to start measuring reader engagement.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {links.map((link) => {
                const matchedDoc = documents.find((d) => d.id === link.documentId) || documents[0];

                return (
                  <div
                    key={link.id}
                    className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-900 text-sm">{link.name}</span>
                        {link.recipientFirm && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs font-medium text-slate-600">{link.recipientFirm}</span>
                          </>
                        )}
                        {link.forwardingDetected && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs font-semibold text-amber-700 tabular-nums">
                              Forwarded ({link.uniqueViewers} viewers)
                            </span>
                          </>
                        )}
                        {!link.isActive && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs font-semibold text-rose-700">Revoked</span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className="text-slate-700 truncate">{link.documentTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{link.requireEmail ? 'Email gate' : 'Open access'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{link.watermarkEnabled ? 'Watermarked' : 'No watermark'}</span>
                        {link.lastViewedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              Last read {new Date(link.lastViewedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 shrink-0">
                      <div className="flex items-center gap-5 tabular-nums">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{link.totalViews}</div>
                          <div className="text-[11px] text-slate-500">Views</div>
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-emerald-700">{link.averageCompletionPercentage}%</div>
                          <div className="text-[11px] text-slate-500">Completion</div>
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {Math.round(link.totalTimeSpentSeconds / 60)}m
                          </div>
                          <div className="text-[11px] text-slate-500">Dwell</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(link)}
                          className="bg-white hover:bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 whitespace-nowrap"
                          title="Copy trackable link URL"
                        >
                          {copiedLinkId === link.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>{copiedLinkId === link.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (matchedDoc) {
                              setAnalyticsDoc(matchedDoc);
                              setAnalyticsLink(link);
                            }
                          }}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          title="Inspect Slide Heatmap & Dwell Logs"
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                          <span>Heatmap</span>
                        </button>

                        <a
                          href={`/view/${link.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
                          title="Open reader view in new tab"
                          aria-label="Open reader view in new tab"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SESSION LOG */}
      {!loading && activeTab === 'sessions' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Reader Session Log</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Timestamped record of every reading session, completion rate, and per-slide dwell time.
            </p>
          </div>

          {sessions.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No reading sessions recorded yet</p>
              <p className="text-xs text-slate-500">
                Share a trackable link or run a sample session from the Actions menu to inspect reader engagement.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-slate-900 text-sm">
                        {session.viewerName || session.viewerEmail}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">{session.viewerEmail}</span>
                      {session.viewerFirm && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-slate-700">{session.viewerFirm}</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>{new Date(session.startedAt).toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.location || 'Remote'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.device || 'Desktop'}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold text-emerald-700">{session.completionPercentage}% read</div>
                      <div className="text-[11px] text-slate-500">{session.totalDurationSeconds}s spent</div>
                    </div>

                    <div className="flex items-center gap-1">
                      {Object.entries(session.slideDwellTimes || {}).map(([sNum, dwell]) => {
                        const dwellNum = Number(dwell) || 0;
                        return (
                          <div
                            key={sNum}
                            className={`w-5 h-6 rounded text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums ${
                              dwellNum > 45
                                ? 'bg-slate-900 text-white'
                                : dwellNum > 15
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                            title={`Slide ${sNum}: ${dwellNum}s`}
                          >
                            {sNum}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* FULL-SCREEN DOCUMENT PRESENTATION VIEWER */}
      {viewingDoc && (
        <VDRDocumentViewer
          document={viewingDoc}
          onClose={() => setViewingDoc(null)}
          onOpenShareModal={(doc) => {
            setViewingDoc(null);
            setLinkModalDoc(doc);
          }}
        />
      )}

      {/* CREATE LINK MODAL */}
      {linkModalDoc && (
        <VDRLinkModal
          document={linkModalDoc}
          companyId={companyId}
          investors={investors}
          onClose={() => setLinkModalDoc(null)}
          onSaveLink={handleSaveNewLink}
        />
      )}

      {/* ANALYTICS & SLIDE HEATMAP DRAWER */}
      {analyticsDoc && (
        <VDRAnalyticsDrawer
          document={analyticsDoc}
          link={analyticsLink}
          sessions={sessions}
          onClose={() => {
            setAnalyticsDoc(null);
            setAnalyticsLink(null);
          }}
          onRevokeLink={handleRevokeLink}
        />
      )}

      {/* UPLOAD DOCUMENT MODAL */}
      {showUploaderModal && (
        <VDRDeckUploaderModal
          companyId={companyId}
          onClose={() => setShowUploaderModal(false)}
          onSaveDocument={handleSaveNewDoc}
        />
      )}

      {/* AI PITCH DECK AUDITOR MODAL */}
      {auditModalDoc && (
        <VDRAuditModal
          document={auditModalDoc}
          onClose={() => setAuditModalDoc(null)}
          onDocumentUpdated={async () => {
            setAuditModalDoc(null);
            await refreshData();
          }}
        />
      )}

      {/* PITCH DECK CREATOR MODAL */}
      <PitchDeckCreatorModal
        isOpen={showPitchDeckCreator}
        onClose={() => setShowPitchDeckCreator(false)}
        activeCompany={activeCompany}
        onSaveDeck={handleSaveNewDoc}
        onPresentDeck={(deck) => setViewingDoc(deck)}
      />

      {/* FEDERAL CAPABILITY STATEMENT & QUAD CHART STUDIO */}
      {showCapabilityModal && (
        <CapabilityStatementModal onClose={() => setShowCapabilityModal(false)} />
      )}
    </div>
  );
}
