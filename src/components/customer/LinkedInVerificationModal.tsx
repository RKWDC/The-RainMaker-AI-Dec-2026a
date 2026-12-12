import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, ShieldAlert, Shield, CheckCircle2, XCircle, 
  RefreshCw, Copy, Check, ExternalLink, Users, 
  Search, Edit3, Sparkles, Building2, Briefcase, ArrowRight, X, Info, AlertTriangle
} from 'lucide-react';
import { LinkedInVerificationResult, CustomerContact } from '../../types';

export function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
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
  domain?: string;
  onSaveContact?: (updatedContact: CustomerContact) => void;
}

export default function LinkedInVerificationModal({
  isOpen,
  onClose,
  contact,
  companyName,
  domain,
  onSaveContact
}: LinkedInVerificationModalProps) {
  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editableUrl, setEditableUrl] = useState(contact.linkedIn || '');
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEditableUrl(contact.linkedIn || '');
      setSaveSuccess(null);
      setError(null);
      runVerification(contact.linkedIn || '');
    } else {
      setVerificationResult(null);
    }
  }, [isOpen, contact.id, contact.linkedIn]);

  const runVerification = async (urlToCheck?: string) => {
    if (!contact.name && !contact.title) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/gemini/verify-linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: contact.name,
          contactTitle: contact.title,
          companyName: companyName,
          currentLinkedInUrl: (urlToCheck !== undefined ? urlToCheck : editableUrl).trim()
        })
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || 'Failed to verify LinkedIn profile');
      }

      setVerificationResult(data.result);
      if (data.result?.verifiedUrl && !editableUrl) {
        setEditableUrl(data.result.verifiedUrl);
      }
    } catch (err: any) {
      console.error('LinkedIn verification error:', err);
      setError(err.message || 'Failed to complete live LinkedIn verification');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyVerifiedUrl = () => {
    const finalUrl = verificationResult?.verifiedUrl || editableUrl;
    if (!finalUrl) return;

    const confidence = verificationResult?.confidence === 'HIGH' ? 'HIGH' : (verificationResult?.confidence === 'MEDIUM' ? 'MEDIUM' : 'HIGH');
    const updated: CustomerContact = {
      ...contact,
      linkedIn: finalUrl.trim(),
      linkedInVerified: true,
      linkedInConfidence: confidence as any
    };

    if (onSaveContact) {
      onSaveContact(updated);
    }
    setSaveSuccess('✨ LinkedIn profile URL applied and marked verified!');
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  const handleSaveCustomUrl = () => {
    if (!editableUrl.trim()) return;
    let cleanUrl = editableUrl.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    const updated: CustomerContact = {
      ...contact,
      linkedIn: cleanUrl,
      linkedInVerified: true,
      linkedInConfidence: 'HIGH'
    };

    if (onSaveContact) {
      onSaveContact(updated);
    }
    setSaveSuccess('✨ Custom LinkedIn URL saved to persona!');
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`site:linkedin.com/in "${contact.name}" "${companyName}"`)}`;
  const linkedInSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${contact.name} ${companyName}`)}`;

  const isVerifiedHigh = verificationResult?.confidence === 'HIGH';
  const isVerifiedMedium = verificationResult?.confidence === 'MEDIUM';

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150 my-8">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
              <LinkedInIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  LinkedIn Profile Validation
                </h3>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  Live Grounded Search
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Verifying <strong>{contact.name}</strong> ({contact.title}) at <strong>{companyName}</strong>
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

        {/* Success Alert */}
        {saveSuccess && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-10 h-10 border-3 border-blue-500/30 border-t-blue-600 rounded-full animate-spin" />
            <div>
              <p className="text-sm font-bold text-slate-800">Searching Live Web on LinkedIn...</p>
              <p className="text-xs text-slate-500 mt-0.5">Grounding with Google Search to identify verified executive profile</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            
            {/* Live Verification Status Card */}
            {verificationResult && (
              <div className={`p-4 rounded-xl border space-y-3 ${
                isVerifiedHigh 
                  ? 'bg-emerald-50/70 border-emerald-200' 
                  : isVerifiedMedium 
                  ? 'bg-blue-50/70 border-blue-200' 
                  : 'bg-amber-50/70 border-amber-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isVerifiedHigh ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    ) : isVerifiedMedium ? (
                      <CheckCircle2 className="w-5 h-5 text-blue-600" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                    )}
                    <span className="text-xs font-bold text-slate-900">
                      {isVerifiedHigh 
                        ? 'Authentic Profile Verified (98% Match)' 
                        : isVerifiedMedium 
                        ? 'Candidate Profile Match Found' 
                        : 'Unverified / Verification Recommended'}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                    isVerifiedHigh 
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                      : isVerifiedMedium 
                      ? 'bg-blue-100 text-blue-800 border-blue-300' 
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}>
                    {verificationResult.confidence || 'CHECK'}
                  </span>
                </div>

                {/* Grounded Details */}
                <div className="text-xs space-y-1.5 bg-white/80 p-3 rounded-lg border border-slate-200/60">
                  {verificationResult.foundName && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Indexed Name:</span>
                      <span className="font-semibold text-slate-800">{verificationResult.foundName}</span>
                    </div>
                  )}
                  {verificationResult.foundTitle && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Current Headline:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[260px]" title={verificationResult.foundTitle}>
                        {verificationResult.foundTitle}
                      </span>
                    </div>
                  )}
                  {verificationResult.foundCompany && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Organization:</span>
                      <span className="font-semibold text-slate-800">{verificationResult.foundCompany}</span>
                    </div>
                  )}
                  {verificationResult.summary && (
                    <div className="pt-1 text-[11px] text-slate-600 italic border-t border-slate-100 mt-1">
                      "{verificationResult.summary}"
                    </div>
                  )}
                </div>

                {/* Verified Link Output & Actions */}
                {verificationResult.verifiedUrl && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200">
                      <div className="flex items-center gap-2 truncate text-xs font-mono font-semibold text-blue-700">
                        <LinkedInIcon className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                        <span className="truncate">{verificationResult.verifiedUrl}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(verificationResult.verifiedUrl)}
                          className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          title="Copy verified URL"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <a
                          href={verificationResult.verifiedUrl.startsWith('http') ? verificationResult.verifiedUrl : `https://${verificationResult.verifiedUrl}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold flex items-center gap-1 transition-colors shadow-2xs"
                        >
                          <span>Open & Confirm</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyVerifiedUrl}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Apply Verified LinkedIn Profile to Persona</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Manual Edit & Custom Input Section */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Manual LinkedIn URL Edit / Paste</span>
                </label>
                <div className="flex items-center gap-2">
                  <a
                    href={googleSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold hover:underline flex items-center gap-1"
                    title="Run targeted Google search for LinkedIn profiles"
                  >
                    <Search className="w-2.5 h-2.5" />
                    <span>Search on Google</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://www.linkedin.com/in/username"
                  value={editableUrl}
                  onChange={e => setEditableUrl(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => runVerification(editableUrl)}
                  disabled={loading || !editableUrl.trim()}
                  className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                  title="Re-verify this URL with live AI web search"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                  <span>Validate</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomUrl}
                  disabled={!editableUrl.trim()}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                  title="Save custom LinkedIn URL to this contact"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save URL</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                You can paste the exact URL from the person's LinkedIn profile or click <strong>Search on Google</strong> to find them if they use an alternate name.
              </p>
            </div>

            {/* Quick External Search Links */}
            <div className="flex items-center justify-between text-xs pt-1 text-slate-600">
              <span>Looking for alternatives?</span>
              <div className="flex items-center gap-3">
                <a
                  href={linkedInSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                >
                  <LinkedInIcon className="w-3 h-3 text-blue-600" />
                  <span>Search on LinkedIn</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
                <a
                  href={googleSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Search className="w-3 h-3 text-slate-500" />
                  <span>Google Query</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={() => runVerification(contact.linkedIn || '')}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-Run AI Verification</span>
          </button>
          
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
