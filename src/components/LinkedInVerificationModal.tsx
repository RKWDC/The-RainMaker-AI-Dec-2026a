import React, { useState } from 'react';
import { 
  X, CheckCircle2, AlertTriangle, ExternalLink, Search, 
  Sparkles, Loader2, Save, Link2, ShieldCheck, Copy, Check 
} from 'lucide-react';
import { CustomerContact } from '../types';

function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}

interface LinkedInVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  contact: CustomerContact;
  companyName: string;
  onSaveContact: (updatedContact: CustomerContact) => void;
}

export default function LinkedInVerificationModal({
  isOpen,
  onClose,
  contact,
  companyName,
  onSaveContact
}: LinkedInVerificationModalProps) {
  const [urlInput, setUrlInput] = useState(contact.linkedIn || '');
  const [isSearching, setIsSearching] = useState(false);
  const [aiMatchResult, setAiMatchResult] = useState<{
    verifiedUrl: string;
    foundName?: string;
    foundTitle?: string;
    foundCompany?: string;
    confidence?: 'HIGH' | 'MEDIUM' | 'UNVERIFIED';
    summary?: string;
    searchUrl?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  if (!isOpen) return null;

  const directSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${contact.name} ${companyName}`.trim())}`;
  const isValidFormat = !urlInput || /^(https?:\/\/)?(www\.)?linkedin\.com\/(in|pub)\/[a-zA-Z0-9_-]+\/?$/i.test(urlInput.trim());

  const handleRunAiVerification = async () => {
    setIsSearching(true);
    try {
      const res = await fetch('/api/gemini/verify-linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: contact.name,
          contactTitle: contact.title,
          companyName: companyName,
          currentLinkedInUrl: urlInput
        })
      });

      const data = await res.json();
      if (data?.result) {
        setAiMatchResult(data.result);
        if (data.result.verifiedUrl && data.result.confidence !== 'UNVERIFIED') {
          setUrlInput(data.result.verifiedUrl);
        }
      }
    } catch (err) {
      console.error('LinkedIn verification error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleApplyUrl = (newUrl: string) => {
    setUrlInput(newUrl);
  };

  const handleSave = () => {
    let cleanUrl = urlInput.trim();
    if (cleanUrl && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    const updated: CustomerContact = {
      ...contact,
      linkedIn: cleanUrl,
      linkedInVerified: Boolean(cleanUrl),
      linkedInConfidence: aiMatchResult?.confidence || (cleanUrl ? 'HIGH' : 'UNVERIFIED')
    };

    onSaveContact(updated);
    setSaveToast(true);
    setTimeout(() => {
      setSaveToast(false);
      onClose();
    }, 900);
  };

  const handleCopySearch = () => {
    navigator.clipboard.writeText(`${contact.name} ${companyName}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <LinkedInIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">LinkedIn Profile Verification</h3>
                {contact.linkedInVerified && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect, live-search, and validate {contact.name}'s profile at {companyName}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target Profile Metadata Banner */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Target Executive</span>
            <div className="font-bold text-slate-900 text-sm mt-0.5">{contact.name}</div>
            <div className="text-slate-600">{contact.title} &bull; <span className="text-blue-700 font-semibold">{companyName}</span></div>
          </div>
          <button
            type="button"
            onClick={handleCopySearch}
            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-semibold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
            title="Copy Name & Company for search"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Query'}</span>
          </button>
        </div>

        {/* Live Search & AI Discovery Action */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* 1-Click Live LinkedIn Search */}
            <a
              href={directSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-900 transition-all flex flex-col justify-between group shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-blue-600" />
                  Live LinkedIn Search
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-blue-500 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <span className="text-[11px] text-blue-700 mt-1">
                Open live people search for "{contact.name} {companyName}" in a new tab.
              </span>
            </a>

            {/* 1-Click AI Search Grounding */}
            <button
              type="button"
              disabled={isSearching}
              onClick={handleRunAiVerification}
              className="p-3 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100/70 text-purple-900 transition-all flex flex-col justify-between text-left cursor-pointer disabled:opacity-50 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  AI Profile Finder
                </span>
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" /> : <ShieldCheck className="w-3.5 h-3.5 text-purple-500" />}
              </div>
              <span className="text-[11px] text-purple-700 mt-1">
                {isSearching ? 'Searching web index...' : 'Search Google/LinkedIn web index for authentic URL.'}
              </span>
            </button>
          </div>

          {/* AI Result Banner */}
          {aiMatchResult && (
            <div className={`p-3.5 rounded-xl border text-xs space-y-2 animate-in fade-in ${
              aiMatchResult.confidence === 'HIGH' ? 'bg-emerald-50 border-emerald-300 text-emerald-950' :
              aiMatchResult.confidence === 'MEDIUM' ? 'bg-blue-50 border-blue-300 text-blue-950' :
              'bg-amber-50 border-amber-300 text-amber-950'
            }`}>
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  {aiMatchResult.confidence === 'HIGH' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  Match Confidence: {aiMatchResult.confidence}
                </span>
                {aiMatchResult.verifiedUrl && (
                  <button
                    type="button"
                    onClick={() => handleApplyUrl(aiMatchResult.verifiedUrl)}
                    className="text-[11px] bg-white px-2 py-0.5 rounded border font-semibold shadow-2xs hover:bg-slate-50 cursor-pointer"
                  >
                    Apply URL
                  </button>
                )}
              </div>
              <p className="text-[11px] leading-relaxed">
                {aiMatchResult.summary || `Found match for ${aiMatchResult.foundName || contact.name} at ${aiMatchResult.foundCompany || companyName}.`}
              </p>
            </div>
          )}
        </div>

        {/* Editable LinkedIn URL Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
            <span>Verified LinkedIn Profile URL:</span>
            {urlInput && !isValidFormat && (
              <span className="text-rose-600 text-[11px] font-medium flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Format check: Expected https://www.linkedin.com/in/...
              </span>
            )}
          </label>
          <div className="relative">
            <input
              type="text"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://www.linkedin.com/in/username"
              className="w-full pl-3 pr-10 py-2.5 text-xs font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
            />
            {urlInput && (
              <a
                href={urlInput.startsWith('http') ? urlInput : `https://${urlInput}`}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-blue-600 hover:text-blue-800"
                title="Open link in new tab to test"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            You can paste any custom or verified LinkedIn profile URL directly to update this contact permanently.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {saveToast && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved!
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save & Verify Profile</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
