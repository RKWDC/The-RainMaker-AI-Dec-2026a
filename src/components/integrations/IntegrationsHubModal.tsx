import React, { useState, useEffect } from 'react';
import { 
  X, Mail, Calendar, Check, AlertCircle, RefreshCw, 
  ExternalLink, ShieldCheck, Server, Lock, Sparkles,
  CheckCircle2, ArrowRight, Settings, Radio, Copy, Terminal, Download
} from 'lucide-react';
import { useIntegrations } from '../../lib/integrationsContext';
import { SmtpConfiguration, OutlookConfiguration } from '../../types';

export default function IntegrationsHubModal() {
  const { 
    services, 
    isModalOpen, 
    modalTab, 
    closeModal,
    connectGmail,
    disconnectGmail,
    connectOutlook,
    disconnectOutlook,
    saveCustomSmtp,
    testCustomSmtp,
    setActiveEmailProvider,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    connectOutlookCalendar,
    disconnectOutlookCalendar,
    saveIcalFeed,
    disconnectIcalFeed,
    setActiveCalendarProvider
  } = useIntegrations();

  const [activeTab, setActiveTab] = useState<'email' | 'calendar'>(modalTab || 'email');
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [connectingGCal, setConnectingGCal] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [gcalError, setGcalError] = useState<string | null>(null);

  // Custom SMTP Form State
  const [smtpForm, setSmtpForm] = useState<SmtpConfiguration>({
    host: services.email.customSmtp.host || '',
    port: services.email.customSmtp.port || 587,
    secure: services.email.customSmtp.secure || false,
    user: services.email.customSmtp.user || '',
    pass: services.email.customSmtp.pass || '',
    fromName: services.email.customSmtp.fromName || 'RainMaker Outreach',
    fromEmail: services.email.customSmtp.fromEmail || '',
    replyTo: services.email.customSmtp.replyTo || ''
  });

  const [testingSmtp, setTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [savingSmtp, setSavingSmtp] = useState(false);

  // Outlook Form State
  const [outlookEmail, setOutlookEmail] = useState(services.email.outlook.email || '');

  // iCal Feed State
  const [icalUrl, setIcalUrl] = useState(services.calendar.icalFeed.feedUrl || '');
  const [icalSaved, setIcalSaved] = useState(false);

  // Self-Hosted Port-25 Verifier Live Status
  const [verifierStatus, setVerifierStatus] = useState<{
    configured: boolean;
    hasApiKey: boolean;
    reachable: boolean;
    host?: string;
    heloDomain?: string;
    latencyMs?: number;
    error?: string;
  } | null>(null);
  const [checkingVerifier, setCheckingVerifier] = useState(false);
  const [downloadingBundle, setDownloadingBundle] = useState(false);
  const [bundleDownloadError, setBundleDownloadError] = useState<string | null>(null);
  const [copiedDeployCmd, setCopiedDeployCmd] = useState<string | null>(null);
  const [vpsDomainInput, setVpsDomainInput] = useState('verify.yourdomain.com');
  const [vpsIpInput, setVpsIpInput] = useState('');

  const copyCommand = (id: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedDeployCmd(id);
    setTimeout(() => setCopiedDeployCmd(null), 2000);
  };

  const isValidZipBytes = (bytes: Uint8Array) =>
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  const handleDownloadVerifierBundle = async () => {
    if (downloadingBundle) return;
    setDownloadingBundle(true);
    setBundleDownloadError(null);
    try {
      let zipBytes: Uint8Array | null = null;

      // 1. Primary path: fetch raw binary ZIP buffer over authenticated same-origin fetch
      const binResp = await fetch('/api/smtp/verifier-bundle', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/zip, application/octet-stream' },
        cache: 'no-store',
      });

      if (binResp.ok) {
        const buf = await binResp.arrayBuffer();
        const candidate = new Uint8Array(buf);
        if (isValidZipBytes(candidate)) {
          zipBytes = candidate;
        }
      }

      // 2. Fallback path: if an intermediary proxy altered binary bytes, fetch verified base64 JSON and decode locally
      if (!zipBytes) {
        const b64Resp = await fetch('/api/smtp/verifier-bundle?format=base64', {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!b64Resp.ok) {
          throw new Error(`Server returned HTTP ${b64Resp.status} while packaging the VPS kit.`);
        }
        const payload = await b64Resp.json();
        if (!payload?.base64 || typeof payload.base64 !== 'string') {
          throw new Error(payload?.error || 'Server did not return a valid ZIP archive payload.');
        }
        const rawBinary = atob(payload.base64);
        const decoded = new Uint8Array(rawBinary.length);
        for (let i = 0; i < rawBinary.length; i++) {
          decoded[i] = rawBinary.charCodeAt(i);
        }
        if (!isValidZipBytes(decoded)) {
          throw new Error('Decoded archive did not match a valid ZIP file header.');
        }
        zipBytes = decoded;
      }

      const blob = new Blob([zipBytes], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'rainmaker-email-verifier.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err: any) {
      setBundleDownloadError(err?.message || 'Failed to download a valid .zip archive.');
    } finally {
      setDownloadingBundle(false);
    }
  };

  const checkVerifierStatus = async () => {
    setCheckingVerifier(true);
    try {
      const resp = await fetch('/api/smtp/verifier-status');
      const data = await resp.json();
      setVerifierStatus({
        configured: Boolean(data.configured),
        hasApiKey: Boolean(data.hasApiKey),
        reachable: Boolean(data.reachable),
        host: data.host,
        heloDomain: data.heloDomain,
        latencyMs: data.latencyMs,
        error: data.error,
      });
    } catch (e: any) {
      setVerifierStatus({
        configured: false,
        hasApiKey: false,
        reachable: false,
        error: e?.message || 'Unable to query verifier status',
      });
    } finally {
      setCheckingVerifier(false);
    }
  };

  useEffect(() => {
    if (isModalOpen) {
      checkVerifierStatus();
    }
  }, [isModalOpen]);

  if (!isModalOpen) return null;

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    setGmailError(null);
    try {
      await connectGmail();
    } catch (e: any) {
      setGmailError(e.message || 'Failed to authenticate with Google OAuth');
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleConnectGCal = async () => {
    setConnectingGCal(true);
    setGcalError(null);
    try {
      await connectGoogleCalendar();
    } catch (e: any) {
      setGcalError(e.message || 'Failed to authenticate with Google Calendar');
    } finally {
      setConnectingGCal(false);
    }
  };

  const handleTestSmtp = async () => {
    setTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const res = await testCustomSmtp(smtpForm);
      setSmtpTestResult(res);
    } catch (e: any) {
      setSmtpTestResult({ success: false, message: e.message || 'Test failed' });
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      await saveCustomSmtp(smtpForm);
      setSmtpTestResult({ success: true, message: 'SMTP settings saved and active.' });
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleConnectOutlook = () => {
    if (!outlookEmail) return;
    connectOutlook({
      email: outlookEmail,
      displayName: `${outlookEmail.split('@')[0]} (Microsoft 365)`
    });
  };

  const handleSaveIcal = () => {
    if (!icalUrl) return;
    saveIcalFeed(icalUrl, 'Corporate Diligence Calendar');
    setIcalSaved(true);
    setTimeout(() => setIcalSaved(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center ring-1 ring-blue-500/30">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">Email & Calendar Integrations</h3>
                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-mono font-bold uppercase border border-blue-500/30">
                  Multi-Provider Hub
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Connect Gmail, Google Calendar, Microsoft Outlook, and custom SMTP/CalDAV services
              </p>
            </div>
          </div>
          <button
            onClick={closeModal}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'email'
                ? 'border-blue-600 text-blue-800 bg-white rounded-t-lg border-t border-l border-r border-slate-200 -mb-px'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span>Email Services (Gmail, Outlook, Custom SMTP)</span>
            {services.email.gmail.connected && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'calendar'
                ? 'border-blue-600 text-blue-800 bg-white rounded-t-lg border-t border-l border-r border-slate-200 -mb-px'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Calendar Services (Google Calendar, Outlook, iCal)</span>
            {services.calendar.googleCalendar.connected && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          
          {/* ================= EMAIL SERVICES TAB ================= */}
          {activeTab === 'email' && (
            <div className="space-y-6">
              
              {/* Active Provider Selector */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-800">Active Outbound Email Sender:</span>
                  <p className="text-[11px] text-slate-500">
                    Determines which service sends your investor pitches and customer outreach
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(['gmail', 'outlook', 'smtp'] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setActiveEmailProvider(prov)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        services.email.activeProvider === prov
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {prov === 'smtp' ? 'Custom SMTP' : prov}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Google Workspace / Gmail */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center font-bold text-sm">
                      M
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">Google Workspace / Gmail</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          services.email.gmail.connected 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {services.email.gmail.connected ? 'Connected' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Native OAuth sending via Gmail API (scopes: <code className="font-mono text-[10px]">gmail.send</code>, <code className="font-mono text-[10px]">gmail.readonly</code>)
                      </p>
                    </div>
                  </div>

                  {services.email.gmail.connected ? (
                    <button
                      onClick={disconnectGmail}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : (
                    <button
                      onClick={handleConnectGmail}
                      disabled={connectingGmail}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${connectingGmail ? 'animate-spin' : ''}`} />
                      <span>{connectingGmail ? 'Authorizing Google...' : 'Connect Gmail Account'}</span>
                    </button>
                  )}
                </div>

                {gmailError && (
                  <div className="p-3 bg-rose-50 text-rose-800 text-xs rounded-xl border border-rose-200">
                    {gmailError}
                  </div>
                )}

                {services.email.gmail.connected && (
                  <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-900 font-medium">
                        Connected as: <strong className="font-mono">{services.email.gmail.email}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-700">OAuth Verified</span>
                  </div>
                )}
              </div>

              {/* 2. Microsoft Outlook / Office 365 */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center font-bold text-sm">
                      O
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">Microsoft Outlook & Office 365</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          services.email.outlook.connected 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {services.email.outlook.connected ? 'Connected' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Exchange Online and Microsoft 365 email routing for corporate accounts
                      </p>
                    </div>
                  </div>

                  {services.email.outlook.connected ? (
                    <button
                      onClick={disconnectOutlook}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : null}
                </div>

                {!services.email.outlook.connected ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="email"
                      value={outlookEmail}
                      onChange={(e) => setOutlookEmail(e.target.value)}
                      placeholder="e.g. founder@company.onmicrosoft.com"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleConnectOutlook}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Connect Outlook
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-slate-800 font-medium">
                        Active Account: <strong className="font-mono">{services.email.outlook.email}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">Microsoft Exchange Relay</span>
                  </div>
                )}
              </div>

              {/* 3. Custom SMTP / Private Mail Server Relay */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 border border-purple-200 flex items-center justify-center font-bold text-sm">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">Custom SMTP Relay Server</h4>
                        {(() => {
                          const hasHost = Boolean(services.email.customSmtp.host?.trim());
                          const isVerified = Boolean(services.email.customSmtp.verified && hasHost);
                          const badgeClass = isVerified
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : hasHost
                            ? 'bg-amber-50 text-amber-700 border-amber-300'
                            : 'bg-slate-100 text-slate-500 border-slate-200';
                          const badgeLabel = isVerified
                            ? 'Verified & Active'
                            : hasHost
                            ? 'Saved (Unverified)'
                            : 'Not Configured';
                          return (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${badgeClass}`}>
                              {badgeLabel}
                            </span>
                          );
                        })()}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Connect SendGrid, Postmark, AWS SES, Resend, or your private corporate SMTP server for sending outreach
                      </p>
                    </div>
                  </div>
                </div>

                {/* SMTP Credentials Form */}
                <form onSubmit={handleSaveSmtp} className="space-y-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        SMTP Host / Server
                      </label>
                      <input
                        type="text"
                        value={smtpForm.host}
                        onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                        placeholder="e.g. smtp.sendgrid.net or mail.yourcompany.com"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Port
                      </label>
                      <input
                        type="number"
                        value={smtpForm.port}
                        onChange={(e) => setSmtpForm({ ...smtpForm, port: parseInt(e.target.value, 10) || 587 })}
                        placeholder="587"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Username / API Key
                      </label>
                      <input
                        type="text"
                        value={smtpForm.user}
                        onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
                        placeholder="apikey or user@company.com"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Password / Secret Key
                      </label>
                      <input
                        type="password"
                        value={smtpForm.pass}
                        onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
                        placeholder="••••••••••••••••"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Sender From Name
                      </label>
                      <input
                        type="text"
                        value={smtpForm.fromName}
                        onChange={(e) => setSmtpForm({ ...smtpForm, fromName: e.target.value })}
                        placeholder="e.g. Alex Chen"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Sender From Email
                      </label>
                      <input
                        type="email"
                        value={smtpForm.fromEmail}
                        onChange={(e) => setSmtpForm({ ...smtpForm, fromEmail: e.target.value })}
                        placeholder="e.g. alex@apexai.tech"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* SSL Checkbox & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={smtpForm.secure}
                        onChange={(e) => setSmtpForm({ ...smtpForm, secure: e.target.checked })}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Enforce SSL/TLS (Port 465)</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestSmtp}
                        disabled={testingSmtp || !smtpForm.host}
                        className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {testingSmtp ? 'Testing Handshake...' : 'Test SMTP Handshake'}
                      </button>
                      <button
                        type="submit"
                        disabled={savingSmtp || !smtpForm.host}
                        className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Save SMTP Settings
                      </button>
                    </div>
                  </div>

                  {smtpTestResult && (
                    <div className={`p-3 rounded-xl text-xs border ${
                      smtpTestResult.success 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}>
                      <strong>{smtpTestResult.success ? 'Success: ' : 'Handshake Notice: '}</strong>
                      {smtpTestResult.message}
                    </div>
                  )}
                </form>
              </div>

              {/* 4. Self-Hosted Port-25 Email Verifier (Optional $5/mo VPS Hook) */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900">Self-Hosted Port-25 Email Verifier</h4>
                        {verifierStatus?.configured && verifierStatus?.reachable ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Connected &amp; Active
                          </span>
                        ) : verifierStatus?.configured ? (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Configured — Unreachable
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                            Optional Add-On (Cloud DNS + Web Intel Active)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Upgrade RainMaker&apos;s built-in DNS + Web Intelligence verifier with direct zero-send port-25 <code className="font-mono text-[11px]">RCPT TO</code> checks on your own $5/mo VPS — zero per-email API fees.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={handleDownloadVerifierBundle}
                      disabled={downloadingBundle}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {downloadingBundle ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{downloadingBundle ? 'Downloading .zip...' : 'Download VPS Kit (.zip)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={checkVerifierStatus}
                      disabled={checkingVerifier}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingVerifier ? 'animate-spin' : ''}`} />
                      <span>{checkingVerifier ? 'Checking...' : 'Check Connection'}</span>
                    </button>
                  </div>
                </div>

                {/* Bundle Download Error Notice */}
                {bundleDownloadError && (
                  <div className="p-3 rounded-xl text-xs border bg-rose-50 border-rose-200 text-rose-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      <strong>Download Failed:</strong> {bundleDownloadError}
                    </span>
                  </div>
                )}

                {/* Live Connection Readout */}
                {verifierStatus?.configured && (
                  <div className={`p-3 rounded-xl text-xs border ${
                    verifierStatus.reachable
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}>
                    {verifierStatus.reachable ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Live Port-25 Verifier Online:</strong>{' '}
                          <span className="font-mono">{verifierStatus.host}</span>
                          {verifierStatus.heloDomain ? ` (HELO ${verifierStatus.heloDomain})` : ''}
                          {!verifierStatus.hasApiKey ? ' — warning: RAINMAKER_VERIFIER_API_KEY is not set' : ''}
                        </span>
                        {typeof verifierStatus.latencyMs === 'number' && (
                          <span className="font-mono text-[11px] bg-white/80 px-2 py-0.5 rounded border border-emerald-200">
                            {verifierStatus.latencyMs}ms
                          </span>
                        )}
                      </div>
                    ) : (
                      <div>
                        <strong>Verifier Unreachable ({verifierStatus.host || 'invalid URL'}):</strong>{' '}
                        {verifierStatus.error || 'Could not reach /health endpoint.'} RainMaker automatically falls back to Multi-Signal DNS + Web Intelligence.
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Turnkey VPS Setup Checklist */}
                {(() => {
                  const cleanDomain = (vpsDomainInput.trim() || 'verify.yourdomain.com').replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
                  const cleanIp = vpsIpInput.trim() || '<VPS_IP>';
                  const uploadAndRunCmd = `scp rainmaker-email-verifier.zip root@${cleanIp}:~/ && ssh root@${cleanIp} "unzip -o rainmaker-email-verifier.zip && cd rainmaker-email-verifier && VERIFIER_DOMAIN=${cleanDomain} bash deploy.sh"`;
                  const spfRecord = `v=spf1 ip4:${cleanIp} -all`;
                  return (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs text-slate-700">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5 text-slate-600" />
                          <span>Interactive 3-Step VPS Deployment Helper</span>
                        </div>
                        <span className="text-[10px] text-slate-500">Auto-fills your DNS records &amp; deploy commands</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Verifier Subdomain
                          </label>
                          <input
                            type="text"
                            value={vpsDomainInput}
                            onChange={(e) => setVpsDomainInput(e.target.value)}
                            placeholder="verify.yourdomain.com"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            VPS Public IPv4 (Optional)
                          </label>
                          <input
                            type="text"
                            value={vpsIpInput}
                            onChange={(e) => setVpsIpInput(e.target.value)}
                            placeholder="e.g. 203.0.113.10"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 text-[11px] text-slate-600">
                        <div className="font-semibold text-slate-800">1. Configure these 3 DNS records for your VPS:</div>
                        <div className="grid grid-cols-1 gap-1 font-mono text-[11px] bg-white p-2.5 rounded-lg border border-slate-200">
                          <div><span className="text-slate-400">A Record:  </span> <span className="text-slate-900">{cleanDomain}</span> → <span className="text-emerald-700 font-semibold">{cleanIp}</span></div>
                          <div><span className="text-slate-400">PTR/rDNS:  </span> <span className="text-slate-900">{cleanIp}</span> → <span className="text-emerald-700 font-semibold">{cleanDomain}</span></div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate"><span className="text-slate-400">SPF TXT:   </span> <span className="text-slate-900">{cleanDomain}</span> → <span className="text-emerald-700 font-semibold">{spfRecord}</span></span>
                            <button
                              type="button"
                              onClick={() => copyCommand('spf', spfRecord)}
                              className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-sans font-semibold cursor-pointer shrink-0"
                            >
                              {copiedDeployCmd === 'spf' ? 'Copied' : 'Copy SPF'}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-[11px] text-slate-600">
                        <div className="font-semibold text-slate-800">2. Click &ldquo;Download VPS Kit (.zip)&rdquo; above, then upload &amp; launch with automatic HTTPS:</div>
                        <div className="flex items-center justify-between gap-2 bg-slate-900 text-emerald-300 font-mono text-[11px] px-3 py-2 rounded-lg">
                          <code className="truncate" title={uploadAndRunCmd}>{uploadAndRunCmd}</code>
                          <button
                            type="button"
                            onClick={() => copyCommand('deploy', uploadAndRunCmd)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-sans font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedDeployCmd === 'deploy' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedDeployCmd === 'deploy' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600">
                        <strong>3. Connect to RainMaker:</strong> Paste the printed <span className="font-mono text-slate-800">RAINMAKER_VERIFIER_URL=https://{cleanDomain}</span> and <span className="font-mono text-slate-800">RAINMAKER_VERIFIER_API_KEY</span> into your AI Studio <strong>Secrets</strong> panel, then click <strong>Check Connection</strong> above.
                      </p>
                    </div>
                  );
                })()}
              </div>

            </div>
          )}

          {/* ================= CALENDAR SERVICES TAB ================= */}
          {activeTab === 'calendar' && (
            <div className="space-y-6">

              {/* Active Provider Selector */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-800">Active Pitch & Diligence Calendar:</span>
                  <p className="text-[11px] text-slate-500">
                    Where meeting invites, investor pitch slots, and partner Q&A sessions are scheduled
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(['google', 'outlook', 'ical'] as const).map((cal) => (
                    <button
                      key={cal}
                      type="button"
                      onClick={() => setActiveCalendarProvider(cal)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        services.calendar.activeProvider === cal
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cal === 'google' ? 'Google Calendar' : cal === 'outlook' ? 'Outlook Calendar' : 'iCal Feed'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Google Calendar */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center font-bold text-sm">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">Google Calendar</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          services.calendar.googleCalendar.connected 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {services.calendar.googleCalendar.connected ? 'Connected' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Direct scheduling via Google Calendar API with automatic Google Meet video room creation
                      </p>
                    </div>
                  </div>

                  {services.calendar.googleCalendar.connected ? (
                    <button
                      onClick={disconnectGoogleCalendar}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : (
                    <button
                      onClick={handleConnectGCal}
                      disabled={connectingGCal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${connectingGCal ? 'animate-spin' : ''}`} />
                      <span>{connectingGCal ? 'Authorizing Calendar...' : 'Connect Google Calendar'}</span>
                    </button>
                  )}
                </div>

                {gcalError && (
                  <div className="p-3 bg-rose-50 text-rose-800 text-xs rounded-xl border border-rose-200">
                    {gcalError}
                  </div>
                )}

                {services.calendar.googleCalendar.connected && (
                  <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-900 font-medium">
                        Connected as: <strong className="font-mono">{services.calendar.googleCalendar.email}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-emerald-700">Google Meet Integrated</span>
                  </div>
                )}
              </div>

              {/* 2. Microsoft Outlook Calendar */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center font-bold text-sm">
                      O
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">Microsoft Outlook Calendar</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          services.calendar.outlookCalendar.connected 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {services.calendar.outlookCalendar.connected ? 'Connected' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Synchronize executive pitch slots with Microsoft 365 or Outlook.com calendars
                      </p>
                    </div>
                  </div>

                  {services.calendar.outlookCalendar.connected ? (
                    <button
                      onClick={disconnectOutlookCalendar}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Disconnect
                    </button>
                  ) : null}
                </div>

                {!services.calendar.outlookCalendar.connected ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="email"
                      value={outlookEmail}
                      onChange={(e) => setOutlookEmail(e.target.value)}
                      placeholder="e.g. founder@company.com"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => connectOutlookCalendar({ email: outlookEmail })}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Connect Outlook Calendar
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-slate-800 font-medium">
                        Synced with: <strong className="font-mono">{services.calendar.outlookCalendar.email}</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">Active Calendar</span>
                  </div>
                )}
              </div>

              {/* 3. Apple iCloud / CalDAV / iCalendar Feed (.ics) */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center font-bold text-sm">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">iCalendar Feed / CalDAV / Apple iCloud</h4>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          services.calendar.icalFeed.connected 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {services.calendar.icalFeed.connected ? 'Feed Active' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Subscribe to an external calendar feed (Apple Calendar, Calendly, SavvyCal, or CalDAV)
                      </p>
                    </div>
                  </div>

                  {services.calendar.icalFeed.connected && (
                    <button
                      onClick={disconnectIcalFeed}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Remove Feed
                    </button>
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={icalUrl}
                      onChange={(e) => setIcalUrl(e.target.value)}
                      placeholder="https://example.com/calendar.ics or webcal://..."
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleSaveIcal}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Save Feed
                    </button>
                  </div>
                  {icalSaved && (
                    <p className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Calendar feed URL saved and synchronized.
                    </p>
                  )}
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Encrypted credentials • Zero third-party telemetry</span>
          </div>

          <button
            onClick={closeModal}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
}
