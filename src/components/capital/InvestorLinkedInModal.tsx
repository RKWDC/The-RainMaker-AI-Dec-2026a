import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, CheckCircle2, 
  RefreshCw, Copy, Check, ExternalLink, 
  Search, Edit3, Sparkles, Building2, Briefcase, ArrowRight, X, Info, AlertTriangle
} from 'lucide-react';
import { InvestorPartner } from '../../types';

export function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}

interface InvestorLinkedInModalProps {
  isOpen: boolean;
  onClose: () => void;
  partner: InvestorPartner;
  investorName: string;
  website?: string;
  onSavePartner?: (updatedPartner: InvestorPartner) => void;
}

export default function InvestorLinkedInModal({
  isOpen,
  onClose,
  partner,
  investorName,
  website,
  onSavePartner
}: InvestorLinkedInModalProps) {
  const [loading, setLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editableUrl, setEditableUrl] = useState(partner.linkedInUrl || '');
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEditableUrl(partner.linkedInUrl || '');
      setSaveSuccess(null);
      setError(null);
      runVerification(partner.linkedInUrl || '');
    } else {
      setVerificationResult(null);
    }
  }, [isOpen, partner.name, partner.linkedInUrl]);

  const runVerification = async (urlToCheck?: string) => {
    if (!partner.name) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/gemini/verify-linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: partner.name,
          contactTitle: partner.title || 'Partner',
          companyName: investorName,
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
    const updated: InvestorPartner = {
      ...partner,
      linkedInUrl: finalUrl.trim(),
      linkedInVerified: true,
      linkedInConfidence: confidence as any
    };

    if (onSavePartner) {
      onSavePartner(updated);
    }
    setSaveSuccess('✨ LinkedIn profile URL applied and saved to Investor Record!');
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

    const updated: InvestorPartner = {
      ...partner,
      linkedInUrl: cleanUrl,
      linkedInVerified: true,
      linkedInConfidence: 'MEDIUM'
    };

    if (onSavePartner) {
      onSavePartner(updated);
    }
    setSaveSuccess('✨ Manual LinkedIn profile URL saved to Investor Record!');
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  const searchKeywords = `${partner.name} ${investorName} LinkedIn`.trim();
  const directSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(searchKeywords)}`;

  const isVerifiedHigh = verificationResult?.confidence === 'HIGH';
  const isVerifiedMedium = verificationResult?.confidence === 'MEDIUM';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-t-2xl relative">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300 shadow-inner">
                <LinkedInIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white tracking-tight">Investor LinkedIn Profile Validation</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/30 text-blue-200 border border-blue-400/30">
                    Live Web
                  </span>
                </div>
                <p className="text-xs text-blue-200/80 mt-0.5">
                  Verify authentic partner profile and ensure warm intro and outreach accuracy.
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/60 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Partner & Fund Badges */}
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-white bg-white/10 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              {partner.name}
            </span>
            <span className="text-blue-200 font-medium bg-white/5 px-2 py-1 rounded-lg flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5 text-blue-300" />
              {partner.title || 'Investment Partner'}
            </span>
            <span className="text-blue-200 font-medium bg-white/5 px-2 py-1 rounded-lg flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-blue-300" />
              {investorName}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Verification Warning</span>
              </div>
              <p className="text-[11px] text-rose-700">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
              <div>
                <p className="text-sm font-bold text-slate-800">Searching Live Web & LinkedIn Index...</p>
                <p className="text-xs text-slate-500 mt-0.5">Validating headline, firm affiliation, and canonical profile slug for {partner.name}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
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
                          ? 'Authentic Partner Profile Verified (High Confidence)' 
                          : isVerifiedMedium 
                          ? 'Candidate Match Found' 
                          : 'Unverified / Manual Confirmation Recommended'}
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
                        <span className="text-slate-500">Headline:</span>
                        <span className="font-semibold text-slate-800 truncate max-w-[260px]" title={verificationResult.foundTitle}>
                          {verificationResult.foundTitle}
                        </span>
                      </div>
                    )}
                    {verificationResult.foundCompany && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Firm / Venture Fund:</span>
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
                      <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-slate-200">
                        <div className="flex items-center gap-2 truncate text-xs font-mono font-semibold text-blue-700">
                          <LinkedInIcon className="w-4 h-4 shrink-0 text-blue-600" />
                          <span className="truncate">{verificationResult.verifiedUrl}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(verificationResult.verifiedUrl)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            title="Copy verified URL"
                          >
                            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <a
                            href={verificationResult.verifiedUrl.startsWith('http') ? verificationResult.verifiedUrl : `https://${verificationResult.verifiedUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-bold flex items-center gap-1 transition-colors shadow-2xs"
                          >
                            <span>Open Profile</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleApplyVerifiedUrl}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Apply & Save Verified LinkedIn to Investor</span>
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
                    <span>Direct LinkedIn Profile URL</span>
                  </label>
                  <a
                    href={directSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 hover:underline"
                  >
                    <span>Search LinkedIn Manually</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={editableUrl}
                      onChange={(e) => setEditableUrl(e.target.value)}
                      placeholder="https://www.linkedin.com/in/partner-profile"
                      className="w-full pl-3 pr-8 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-slate-800"
                    />
                    {editableUrl && (
                      <button
                        type="button"
                        onClick={() => setEditableUrl('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveCustomUrl}
                    disabled={!editableUrl.trim()}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    Save URL
                  </button>
                </div>
              </div>

              {/* Action Re-run Button */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => runVerification(editableUrl)}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Re-run AI Web Verification</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
