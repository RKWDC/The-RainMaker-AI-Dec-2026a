import React, { useState } from 'react';
import { 
  X, Mail, Send, CheckCircle2, AlertCircle, Copy, Check, Download, 
  ExternalLink, Loader2, Sparkles, Database, Globe, RefreshCw, ArrowRight, ShieldCheck 
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { 
  createGmailDraft, 
  syncSequenceToGmailDrafts, 
  formatCrmPayload, 
  dispatchCrmWebhook, 
  downloadCrmFile, 
  CrmExportData, 
  GmailDraftResult,
  SequenceTouchExport
} from '../lib/workspaceSync';

interface CrmWorkspaceSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  exportData: CrmExportData;
  activeTouch?: SequenceTouchExport;
}

export function CrmWorkspaceSyncModal({
  isOpen,
  onClose,
  exportData,
  activeTouch
}: CrmWorkspaceSyncModalProps) {
  const { user, connectGmail } = useAuth();
  const [activeTab, setActiveTab] = useState<'gmail' | 'crm'>('gmail');
  
  // Gmail Draft state
  const [isSyncingGmail, setIsSyncingGmail] = useState(false);
  const [gmailResults, setGmailResults] = useState<GmailDraftResult[]>([]);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [hasCreatedDrafts, setHasCreatedDrafts] = useState(false);

  // CRM Webhook state
  const [selectedCrm, setSelectedCrm] = useState<'hubspot' | 'salesforce' | 'close'>('hubspot');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const targetEmail = exportData.targetContactEmail || 
    `${exportData.targetContactName.split(' ')[0].toLowerCase()}@${exportData.organizationDomain || 'example.com'}`;

  // 1-Click Sync Active Touch Draft
  const handleCreateActiveDraft = async () => {
    if (!activeTouch) return;
    
    const confirmMessage = `Create draft in your Gmail account for ${exportData.targetContactName} (${targetEmail})?\n\nSubject: ${activeTouch.subject}`;
    if (!window.confirm(confirmMessage)) return;

    setIsSyncingGmail(true);
    setGmailError(null);
    try {
      let token = typeof window !== 'undefined' ? localStorage.getItem('rm_gmail_token') : null;
      if (!token) {
        token = await connectGmail();
      }
      if (!token) {
        throw new Error('Could not connect to Gmail. Please authenticate with Google Workspace.');
      }

      const draft = await createGmailDraft(token, {
        to: targetEmail,
        subject: activeTouch.subject,
        body: activeTouch.body
      });

      setGmailResults(prev => [draft, ...prev]);
      setHasCreatedDrafts(true);
    } catch (err: any) {
      console.error('Error creating Gmail draft:', err);
      setGmailError(err.message || 'Failed to create draft in Gmail');
    } finally {
      setIsSyncingGmail(false);
    }
  };

  // Sync Full Multi-Touch Sequence Drafts
  const handleCreateFullSequenceDrafts = async () => {
    const activeTouches = exportData.touches.filter(t => !t.isSuppressed);
    const confirmMessage = `Create ${activeTouches.length} email drafts in your Gmail account for ${exportData.organizationName} (${targetEmail})?\n\nThis will add Touches 1–${activeTouches.length} directly to your Gmail Drafts folder ready for founder review.`;
    if (!window.confirm(confirmMessage)) return;

    setIsSyncingGmail(true);
    setGmailError(null);
    try {
      let token = typeof window !== 'undefined' ? localStorage.getItem('rm_gmail_token') : null;
      if (!token) {
        token = await connectGmail();
      }
      if (!token) {
        throw new Error('Could not connect to Gmail. Please authenticate with Google Workspace.');
      }

      const { successfulDrafts, failedCount } = await syncSequenceToGmailDrafts(
        token,
        targetEmail,
        exportData.touches
      );

      if (failedCount > 0 && successfulDrafts.length === 0) {
        throw new Error('Failed to create drafts in Gmail. Please re-authenticate your Google account.');
      }

      setGmailResults(prev => [...successfulDrafts, ...prev]);
      setHasCreatedDrafts(true);
    } catch (err: any) {
      console.error('Error syncing sequence drafts:', err);
      setGmailError(err.message || 'Failed to create sequence drafts in Gmail');
    } finally {
      setIsSyncingGmail(false);
    }
  };

  // Dispatch Webhook
  const handleDispatchWebhook = async () => {
    if (!webhookUrl.trim()) {
      setWebhookStatus({
        success: false,
        message: 'Please enter a webhook URL first.'
      });
      return;
    }

    setIsDispatching(true);
    setWebhookStatus(null);
    try {
      const payload = formatCrmPayload(selectedCrm, exportData);
      const res = await dispatchCrmWebhook(webhookUrl, payload);
      setWebhookStatus(res);
    } catch (err: any) {
      setWebhookStatus({
        success: false,
        message: err.message || 'Network error dispatching webhook'
      });
    } finally {
      setIsDispatching(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const currentCrmPayload = formatCrmPayload(selectedCrm, exportData);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400 shadow-xs">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">
                  CRM & Workspace Export Integration
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                  1-Click Sync
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Export sequence for <span className="font-semibold text-white">{exportData.organizationName}</span> to Gmail or external CRM.
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-2 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('gmail')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'gmail'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Google Workspace (Gmail Drafts)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('crm')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'crm'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>CRM Webhook & File Exporter</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'gmail' ? (
            <div className="space-y-6">
              {/* Workspace Explanation Card */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-950 space-y-1">
                  <span className="font-bold uppercase tracking-wider text-[11px] text-blue-900 block">
                    Zero-Risk Founder Review Workflow
                  </span>
                  <p className="leading-relaxed">
                    Syncing to Gmail places outbound messages into your <span className="font-bold">Gmail Drafts</span> folder without sending. You retain full control to review, customize personal details, and hit send when ready.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Step Only</span>
                    <h4 className="text-sm font-bold text-slate-900">
                      Sync Current Draft to Gmail
                    </h4>
                    <p className="text-xs text-slate-600">
                      Creates a single draft for Touch {activeTouch?.touchNumber || 1} addressed to {targetEmail}.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncingGmail}
                    onClick={handleCreateActiveDraft}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSyncingGmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    <span>Sync Active Touch Draft</span>
                  </button>
                </div>

                <div className="p-4 bg-gradient-to-br from-indigo-50/80 to-blue-50/80 border border-indigo-200 rounded-xl space-y-3 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Full Cadence</span>
                      <span className="text-[10px] bg-indigo-200/80 text-indigo-900 font-bold px-2 py-0.5 rounded">
                        {exportData.touches.filter(t => !t.isSuppressed).length} Touches
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-indigo-950">
                      Sync Full 5-Touch Cadence
                    </h4>
                    <p className="text-xs text-indigo-900/80">
                      Populates your Gmail Drafts folder with all unsuppressed sequence touches formatted and ready.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncingGmail}
                    onClick={handleCreateFullSequenceDrafts}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSyncingGmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>Sync All Touches to Gmail</span>
                  </button>
                </div>
              </div>

              {/* Error Message */}
              {gmailError && (
                <div className="p-3 bg-rose-50 border border-rose-300 text-rose-900 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{gmailError}</span>
                </div>
              )}

              {/* Success Result Panel */}
              {hasCreatedDrafts && (
                <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span className="text-xs font-bold text-emerald-950">
                        {gmailResults.length} Draft{gmailResults.length > 1 ? 's' : ''} Created in Gmail!
                      </span>
                    </div>
                    <a
                      href="https://mail.google.com/mail/u/0/#drafts"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                    >
                      <span>Open Gmail Drafts</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="space-y-1.5 divide-y divide-emerald-200/60 max-h-40 overflow-y-auto">
                    {gmailResults.map((res, idx) => (
                      <div key={idx} className="pt-1.5 first:pt-0 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-emerald-950 truncate max-w-sm">
                          {res.subject}
                        </span>
                        <span className="text-emerald-700 font-mono text-[10px]">
                          Draft ID: {res.id.slice(0, 8)}...
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* CRM Format Pills */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Select CRM Target Format:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'hubspot', label: 'HubSpot CRM', desc: 'Contact + Engagement Notes' },
                    { id: 'salesforce', label: 'Salesforce', desc: 'Lead + Cadence Tasks' },
                    { id: 'close', label: 'Close CRM', desc: 'Lead + Sequence Activities' }
                  ].map(crm => (
                    <button
                      key={crm.id}
                      type="button"
                      onClick={() => setSelectedCrm(crm.id as any)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selectedCrm === crm.id
                          ? 'bg-blue-50/80 border-blue-500 ring-1 ring-blue-500'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-bold text-xs text-slate-900 block">{crm.label}</span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">{crm.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Webhook Dispatch Section */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Live Webhook Dispatcher:
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={e => setWebhookUrl(e.target.value)}
                    placeholder="https://hooks.zapier.com/hooks/catch/... or CRM endpoint"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <button
                    type="button"
                    disabled={isDispatching}
                    onClick={handleDispatchWebhook}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {isDispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                    <span>Dispatch Payload</span>
                  </button>
                </div>

                {webhookStatus && (
                  <div className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                    webhookStatus.success ? 'bg-emerald-50 border border-emerald-300 text-emerald-900' : 'bg-rose-50 border border-rose-300 text-rose-900'
                  }`}>
                    {webhookStatus.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    <span>{webhookStatus.message}</span>
                  </div>
                )}
              </div>

              {/* File Export Actions */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(JSON.stringify(currentCrmPayload, null, 2), 'copy-crm')}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    {copiedKey === 'copy-crm' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copiedKey === 'copy-crm' ? 'Copied JSON' : 'Copy JSON'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadCrmFile('json', currentCrmPayload, `${exportData.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-crm-export`)}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Download JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadCrmFile('csv', exportData, `${exportData.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sequence`)}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Download CSV</span>
                  </button>
                </div>
              </div>

              {/* Live JSON Payload Inspector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    Formatted {selectedCrm.toUpperCase()} Payload Preview:
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {exportData.touches.length} Sequence Touches Included
                  </span>
                </div>
                <pre className="p-3.5 bg-slate-900 text-slate-200 rounded-xl text-[11px] font-mono max-h-56 overflow-y-auto overflow-x-auto border border-slate-800 custom-scrollbar">
                  {JSON.stringify(currentCrmPayload, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">
            {exportData.organizationName} &bull; {targetEmail}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
