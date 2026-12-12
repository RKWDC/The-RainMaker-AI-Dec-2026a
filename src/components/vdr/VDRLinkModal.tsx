import React, { useState } from 'react';
import { 
  X, Link as LinkIcon, Shield, Lock, Download, Clock, 
  Copy, Check, UserCheck, Sparkles, Building2, Eye
} from 'lucide-react';
import { VDRDocument, VDRTrackableLink } from '../../types/vdr';
import { Investor } from '../../types';

interface Props {
  document: VDRDocument;
  companyId: string;
  investors?: Investor[];
  onClose: () => void;
  onSaveLink: (link: VDRTrackableLink) => void;
}

export default function VDRLinkModal({
  document,
  companyId,
  investors = [],
  onClose,
  onSaveLink
}: Props) {
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientFirm, setRecipientFirm] = useState('');
  const [selectedInvestorId, setSelectedInvestorId] = useState('');
  
  // Controls
  const [requireEmail, setRequireEmail] = useState(true);
  const [enablePasscode, setEnablePasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [allowDownload, setAllowDownload] = useState(false);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [customWatermark, setCustomWatermark] = useState('');
  const [expirationHours, setExpirationHours] = useState<number>(168); // 7 days default
  
  const [generatedLink, setGeneratedLink] = useState<VDRTrackableLink | null>(null);
  const [copied, setCopied] = useState(false);

  // Auto-populate when an investor from CRM is selected
  const handleSelectInvestor = (invId: string) => {
    setSelectedInvestorId(invId);
    if (!invId) return;

    const match = investors.find(i => i.id === invId);
    if (match) {
      setRecipientFirm(match.canonicalName);
      if (match.partners && match.partners.length > 0) {
        setRecipientName(match.partners[0].name);
        setRecipientEmail(match.partners[0].email || '');
      }
      setCustomWatermark(`CONFIDENTIAL — PREPARED FOR ${match.canonicalName.toUpperCase()}`);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();

    const slug = `${(recipientFirm || 'investor').toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
    const linkName = recipientName && recipientFirm 
      ? `${recipientName} @ ${recipientFirm}`
      : recipientFirm 
        ? `${recipientFirm} Deal Team` 
        : recipientName 
          ? recipientName 
          : 'General Investor Link';

    const newLink: VDRTrackableLink = {
      id: `vdr-link-${Date.now()}`,
      documentId: document.id,
      documentTitle: document.title,
      companyId,
      name: linkName,
      recipientName: recipientName || undefined,
      recipientEmail: recipientEmail || undefined,
      recipientFirm: recipientFirm || undefined,
      associatedInvestorId: selectedInvestorId || undefined,
      slug,
      createdAt: new Date().toISOString(),
      isActive: true,
      requireEmail,
      passcode: enablePasscode && passcode ? passcode : undefined,
      allowDownload,
      watermarkEnabled,
      customWatermarkText: watermarkEnabled ? (customWatermark || `CONFIDENTIAL — PREPARED FOR ${recipientFirm || 'INVESTOR'}`) : undefined,
      expirationHours: expirationHours > 0 ? expirationHours : undefined,
      totalViews: 0,
      uniqueViewers: 0,
      totalTimeSpentSeconds: 0,
      averageCompletionPercentage: 0,
      forwardingDetected: false
    };

    onSaveLink(newLink);
    setGeneratedLink(newLink);
  };

  const fullUrl = generatedLink 
    ? `${window.location.origin}/view/${generatedLink.id}`
    : '';

  const handleCopy = () => {
    if (!fullUrl) return;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full text-slate-100 shadow-2xl overflow-hidden my-8">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Create Trackable Access Link</h3>
              <p className="text-xs text-slate-400 truncate max-w-sm">{document.title}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {generatedLink ? (
            <div className="space-y-6 animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-emerald-950/40 border border-emerald-800/60 p-4 rounded-xl text-center">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                  <Check className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-emerald-200">Trackable Link Ready!</h4>
                <p className="text-xs text-slate-300 mt-1">
                  Share this secure link with {generatedLink.name}. Every second spent on each slide will be recorded in real-time.
                </p>
              </div>

              {/* Link Box */}
              <div className="bg-slate-850 p-3.5 rounded-xl border border-slate-700 flex items-center justify-between gap-3">
                <div className="truncate font-mono text-xs text-blue-300 select-all">
                  {fullUrl}
                </div>
                <button
                  onClick={handleCopy}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>

              {/* Security Summary Card */}
              <div className="bg-slate-850/60 rounded-xl p-4 border border-slate-800 space-y-2 text-xs text-slate-300">
                <div className="font-semibold text-slate-200 uppercase tracking-wider text-[11px] mb-2">
                  Active Link Safeguards
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <UserCheck className="w-3.5 h-3.5 text-blue-400" /> Email Gate:
                  </span>
                  <span className="font-semibold text-white">{generatedLink.requireEmail ? 'Required' : 'Disabled'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Shield className="w-3.5 h-3.5 text-indigo-400" /> Dynamic Watermark:
                  </span>
                  <span className="font-semibold text-white">{generatedLink.watermarkEnabled ? 'Active' : 'Off'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Download className="w-3.5 h-3.5 text-slate-400" /> PDF Download:
                  </span>
                  <span className="font-semibold text-white">{generatedLink.allowDownload ? 'Allowed' : 'Blocked (View Only)'}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={onClose}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="space-y-4">
              
              {/* Optional CRM Fast Link */}
              {investors.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Target Investor in CRM (Optional)
                  </label>
                  <select
                    value={selectedInvestorId}
                    onChange={e => handleSelectInvestor(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  >
                    <option value="">-- Choose from your Shortlist / CRM --</option>
                    {investors.map(inv => (
                      <option key={inv.id} value={inv.id}>
                        {inv.canonicalName} ({inv.headquarters || 'VC'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Recipient Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Partner / Recipient Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sarah Chen"
                    value={recipientName}
                    onChange={e => setRecipientName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    VC Firm / Organization
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sequoia Capital"
                    value={recipientFirm}
                    onChange={e => setRecipientFirm(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Recipient Email (Optional pre-fill)
                </label>
                <input
                  type="email"
                  placeholder="e.g. partner@sequoiacap.com"
                  value={recipientEmail}
                  onChange={e => setRecipientEmail(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden placeholder:text-slate-500"
                />
              </div>

              {/* Security Toggles */}
              <div className="pt-2 border-t border-slate-800 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Access & Telemetry Settings
                </div>

                {/* Require Email */}
                <label className="flex items-center justify-between bg-slate-850 p-3 rounded-xl border border-slate-800 opacity-80 cursor-not-allowed">
                  <div className="flex items-center gap-2.5">
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white block">Require Email Verification</span>
                        <span className="text-[9px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded font-bold uppercase">Enforced</span>
                      </div>
                      <span className="text-[11px] text-slate-400">Viewer must enter their email before opening slides</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={true}
                    disabled
                    onChange={e => setRequireEmail(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded bg-slate-700 border-slate-600 focus:ring-emerald-500 cursor-not-allowed"
                  />
                </label>

                {/* Dynamic Watermark */}
                <label className="flex items-center justify-between bg-slate-850 p-3 rounded-xl border border-slate-800 opacity-80 cursor-not-allowed">
                  <div className="flex items-center gap-2.5">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white block">Dynamic Watermark Protection</span>
                        <span className="text-[9px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded font-bold uppercase">Enforced</span>
                      </div>
                      <span className="text-[11px] text-slate-400">Stamps viewer email & timestamp across all slides</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={true}
                    disabled
                    onChange={e => setWatermarkEnabled(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded bg-slate-700 border-slate-600 focus:ring-emerald-500 cursor-not-allowed"
                  />
                </label>

                {/* Allow Download */}
                <label className="flex items-center justify-between bg-slate-850 p-3 rounded-xl border border-slate-800 cursor-pointer hover:bg-slate-800/80 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-emerald-400" />
                    <div>
                      <span className="text-xs font-semibold text-white block">Allow PDF Download</span>
                      <span className="text-[11px] text-slate-400">Uncheck to enforce view-only browser experience</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowDownload}
                    onChange={e => setAllowDownload(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded bg-slate-700 border-slate-600 focus:ring-emerald-500"
                  />
                </label>

                {/* Expiration Hours */}
                <div className="flex items-center justify-between bg-slate-850 p-3 rounded-xl border border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <div>
                      <span className="text-xs font-semibold text-white block">Link Expiration</span>
                      <span className="text-[11px] text-slate-400">Auto-locks after time window</span>
                    </div>
                  </div>
                  <select
                    value={expirationHours}
                    onChange={e => setExpirationHours(Number(e.target.value))}
                    className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                  >
                    <option value={24}>24 Hours</option>
                    <option value={72}>3 Days</option>
                    <option value={168}>7 Days</option>
                    <option value={720}>30 Days</option>
                    <option value={0}>Never Expire</option>
                  </select>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-5 py-2 rounded-xl flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>Generate Link</span>
                </button>
              </div>

            </form>
          )}
        </div>

      </div>
    </div>
  );
}
