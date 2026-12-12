import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck, ShieldAlert, CheckCircle2, XCircle,
  RefreshCw, Copy, Check, ExternalLink, Mail,
  Server, Lock, AlertTriangle, Clock, X, Info,
  Globe, Sparkles, ChevronDown, ChevronUp, Search, UserCheck
} from 'lucide-react';
import { SmtpVerificationResult } from '../../types';

interface DeepEmailCandidate {
  email: string;
  reason: string;
  isPubliclyListed: boolean;
  matchesPattern: boolean;
  verification: SmtpVerificationResult;
}

interface DeepEmailSearchResult {
  foundBetterEmail: boolean;
  bestEmail: string | null;
  bestVerification: SmtpVerificationResult | null;
  candidates: DeepEmailCandidate[];
  verifiedExecutiveName: string | null;
  verifiedExecutiveTitle: string | null;
  verifiedLinkedIn: string | null;
  executiveConfirmedAtCompany: boolean;
  executiveChanged: boolean;
  officialEmailDomain: string | null;
  detectedPattern: string | null;
  summary: string;
  sources: { title: string; url: string }[];
  latencyMs?: number;
}

interface SmtpHandshakeModalProps {
  isOpen: boolean;
  onClose: () => void;
  email: string;
  contactName?: string;
  contactTitle?: string;
  companyName?: string;
  domain?: string;
  initialResult?: SmtpVerificationResult | null;
  autoStartDeepSearch?: boolean;
  onVerified?: (email: string, result: SmtpVerificationResult) => void;
  onApplySuggestedEmail?: (newEmail: string) => void | Promise<void>;
  onUpdateContact?: (updates: {
    email?: string;
    name?: string;
    title?: string;
    linkedIn?: string;
  }) => void | Promise<void>;
}

export default function SmtpHandshakeModal({
  isOpen,
  onClose,
  email,
  contactName,
  contactTitle,
  companyName,
  domain,
  initialResult,
  autoStartDeepSearch = false,
  onVerified,
  onApplySuggestedEmail,
  onUpdateContact,
}: SmtpHandshakeModalProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SmtpVerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSuggestion, setCopiedSuggestion] = useState(false);
  const [applyingSuggestion, setApplyingSuggestion] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [showRawTranscript, setShowRawTranscript] = useState(false);

  // Deep "Find Actual Email" re-search state
  const [deepSearching, setDeepSearching] = useState(false);
  const [deepSearchResult, setDeepSearchResult] = useState<DeepEmailSearchResult | null>(null);
  const [deepSearchError, setDeepSearchError] = useState<string | null>(null);
  const [triedEmails, setTriedEmails] = useState<string[]>([]);
  const skipNextVerifyRef = useRef(false);
  const autoDeepTriggeredRef = useRef(false);

  const runVerification = async () => {
    if (!email) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/smtp/verify-mailbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          contactName: contactName || '',
          contactTitle: contactTitle || '',
          companyName: companyName || '',
        })
      });

      const data = await response.json();
      if (!data.success && !data.transcript) {
        throw new Error(data.error || 'Email verification failed');
      }

      setResult(data);
      if (onVerified) {
        onVerified(email, data);
      }
    } catch (err: any) {
      console.error('Email verification error:', err);
      setError(err.message || 'Failed to complete multi-signal email verification');
    } finally {
      setLoading(false);
    }
  };

  const runDeepEmailSearch = async (extraExcludes: string[] = []) => {
    setDeepSearching(true);
    setDeepSearchError(null);

    const excludes = Array.from(
      new Set(
        [
          ...triedEmails,
          ...extraExcludes,
          email?.trim().toLowerCase() || '',
        ].filter(Boolean)
      )
    );

    try {
      const response = await fetch('/api/smtp/find-actual-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: contactName || '',
          contactTitle: contactTitle || '',
          companyName: companyName || '',
          domain: domain || (email.includes('@') ? email.split('@')[1] : ''),
          currentEmail: email.trim(),
          excludeEmails: excludes,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Deep search for actual email failed');
      }

      setDeepSearchResult(data);
      const newlyTried = [
        ...excludes,
        ...(Array.isArray(data.candidates) ? data.candidates.map((c: DeepEmailCandidate) => c.email.toLowerCase()) : []),
      ];
      setTriedEmails(Array.from(new Set(newlyTried)));
    } catch (err: any) {
      console.error('Deep email search error:', err);
      setDeepSearchError(err.message || 'Failed to search for actual email');
    } finally {
      setDeepSearching(false);
    }
  };

  useEffect(() => {
    if (isOpen && email) {
      if (skipNextVerifyRef.current) {
        skipNextVerifyRef.current = false;
        return;
      }
      if (initialResult && initialResult.email?.toLowerCase() === email.trim().toLowerCase()) {
        setResult(initialResult);
        if (autoStartDeepSearch && !autoDeepTriggeredRef.current) {
          autoDeepTriggeredRef.current = true;
          runDeepEmailSearch();
        }
      } else {
        runVerification();
        if (autoStartDeepSearch && !autoDeepTriggeredRef.current) {
          autoDeepTriggeredRef.current = true;
          runDeepEmailSearch();
        }
      }
    } else if (!isOpen) {
      setResult(null);
      setError(null);
      setShowRawTranscript(false);
      setAppliedNotice(null);
      setApplyingSuggestion(false);
      setDeepSearching(false);
      setDeepSearchResult(null);
      setDeepSearchError(null);
      setTriedEmails([]);
      autoDeepTriggeredRef.current = false;
      skipNextVerifyRef.current = false;
    }
  }, [isOpen, email]);

  if (!isOpen) return null;

  const intel = result?.intelligence;
  const isLowOrNeedsSearch = Boolean(
    result && (
      (intel && (
        intel.confidenceTier === 'LOW' ||
        intel.confidenceTier === 'INVALID' ||
        (intel.confidenceTier === 'MEDIUM' && intel.confidenceScore < 75)
      )) ||
      (!intel && result.status !== 'DELIVERABLE')
    )
  );

  const copyTranscript = () => {
    if (!result?.transcript) return;
    const text = result.transcript.map(t => {
      if (t.command) return `> ${t.command} (${t.step})`;
      if (t.response) return `< ${t.response} [${t.code || ''}]`;
      return `* [${t.step}] ${t.description}`;
    }).join('\n');

    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copySuggestedEmail = (suggested: string) => {
    navigator.clipboard.writeText(suggested).catch(() => {});
    setCopiedSuggestion(true);
    setTimeout(() => setCopiedSuggestion(false), 2000);
  };

  const handleApplySuggested = async (
    suggested: string,
    preVerifiedResult?: SmtpVerificationResult | null,
    executiveUpdates?: { name?: string; title?: string; linkedIn?: string }
  ) => {
    if ((!onApplySuggestedEmail && !onUpdateContact) || applyingSuggestion) return;
    const clean = suggested.trim().toLowerCase();
    if (!clean) return;
    setApplyingSuggestion(true);
    setError(null);
    try {
      if (preVerifiedResult) {
        // Avoid redundant network re-verification when deep search already verified this candidate
        skipNextVerifyRef.current = true;
        setResult(preVerifiedResult);
        if (onVerified) {
          onVerified(clean, preVerifiedResult);
        }
      }

      if (onUpdateContact) {
        await onUpdateContact({
          email: clean,
          ...(executiveUpdates?.name ? { name: executiveUpdates.name } : {}),
          ...(executiveUpdates?.title ? { title: executiveUpdates.title } : {}),
          ...(executiveUpdates?.linkedIn ? { linkedIn: executiveUpdates.linkedIn } : {}),
        });
      } else if (onApplySuggestedEmail) {
        await onApplySuggestedEmail(clean);
      }

      setAppliedNotice(clean);
      setDeepSearchResult(null);
    } catch (err: any) {
      skipNextVerifyRef.current = false;
      setError(err?.message || 'Failed to save suggested email to contact record');
    } finally {
      setApplyingSuggestion(false);
    }
  };

  const getConfidenceBanner = () => {
    if (!result) return null;

    if (intel) {
      const score = intel.confidenceScore;
      const isHigh = intel.confidenceTier === 'HIGH';
      const isMedium = intel.confidenceTier === 'MEDIUM';
      const isInvalid = intel.confidenceTier === 'INVALID';

      const boxStyles = isInvalid
        ? 'bg-rose-50 border-rose-200 text-rose-900'
        : isHigh
        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
        : isMedium
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-slate-50 border-slate-300 text-slate-900';

      const barColor = isInvalid
        ? 'bg-rose-500'
        : isHigh
        ? 'bg-emerald-500'
        : isMedium
        ? 'bg-amber-500'
        : 'bg-slate-500';

      const tierPill = isInvalid
        ? 'bg-rose-100 text-rose-800 border-rose-300'
        : isHigh
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
        : isMedium
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : 'bg-slate-200 text-slate-700 border-slate-300';

      const methodLabel =
        intel.verificationMethod === 'SELF_HOSTED_SMTP'
          ? 'Self-Hosted Port-25 SMTP + Web Intel'
          : intel.verificationMethod === 'DIRECT_SMTP'
          ? 'Direct Port-25 SMTP + Web Intel'
          : 'DNS/MX + Live Web Intelligence';

      return (
        <div className={`p-4 rounded-xl border space-y-3 ${boxStyles}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {isInvalid ? (
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : isHigh ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm">
                    {isInvalid
                      ? 'High Bounce Risk / Invalid'
                      : isHigh
                      ? 'High Deliverability Confidence'
                      : isMedium
                      ? 'Moderate Deliverability Confidence'
                      : 'Low Confidence — Uncorroborated'}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${tierPill}`}>
                    {score}% Score
                  </span>
                </div>
                <p className="text-xs opacity-90 mt-1 leading-relaxed">{intel.summary}</p>
              </div>
            </div>

            <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/80 border border-current/15 text-[10px] font-semibold">
              {methodLabel}
            </span>
          </div>

          {/* Visual Confidence Bar */}
          <div className="w-full h-2 bg-black/10 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
            />
          </div>

          {/* Low / Invalid / Moderate Confidence Recovery CTA */}
          {isLowOrNeedsSearch && (
            <div className="pt-2 border-t border-current/10 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs opacity-90">
                Want RainMaker to run a deeper web search to locate the actual email and verify the current executive?
              </span>
              <button
                type="button"
                onClick={() => runDeepEmailSearch()}
                disabled={deepSearching || loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Search className={`w-3.5 h-3.5 ${deepSearching ? 'animate-pulse' : ''}`} />
                <span>{deepSearching ? 'Searching Live Web...' : 'Search for Actual Email'}</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    // Legacy fallback banner
    return (
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-2.5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="flex-1">
            <div className="font-bold text-xs">Domain Active • Individual Mailbox Unverified</div>
            <p className="text-[11px] text-amber-700 mt-0.5">{result.errorMessage}</p>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => runDeepEmailSearch()}
            disabled={deepSearching || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{deepSearching ? 'Searching Live Web...' : 'Search for Actual Email'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-200">

        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center ring-1 ring-emerald-500/30">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-white tracking-tight">RainMaker Email Intelligence Verifier</h3>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold uppercase border border-emerald-500/40">
                  Multi-Signal
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Live DNS/MX/SPF/DMARC + web-grounded corporate pattern & executive verification (zero emails sent)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close verifier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Zero Message Guarantee Strip */}
        <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Zero-Send Verification:</strong> Never transmits a message or triggers notifications to the recipient.
            </span>
          </div>
          {intel && (
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
              intel.selfHostedConfigured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-600 border-slate-300'
            }`}>
              {intel.selfHostedConfigured ? 'Port-25 Hook Active' : 'Cloud DNS + Web Intel'}
            </span>
          )}
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">

          {/* Target Prospect Info Card */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Target Address</div>
              <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-mono text-emerald-800 truncate">{email}</span>
              </div>
              {(contactName || companyName) && (
                <div className="text-xs text-slate-600 mt-0.5">
                  {contactName} {contactTitle ? `• ${contactTitle}` : ''} {companyName ? `at ${companyName}` : ''}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={runVerification}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Analyzing Signals...' : 'Re-verify'}</span>
            </button>
          </div>

          {/* Applied Confirmation Notice */}
          {appliedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Saved <span className="font-mono font-bold">{appliedNotice}</span> to contact record
                {loading ? ' — re-verifying new address...' : ' and verified.'}
              </span>
            </div>
          )}

          {/* Error notice */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>Verification Error:</strong> {error}
              </div>
            </div>
          )}

          {/* Loading indicator */}
          {loading && !result && (
            <div className="p-8 flex flex-col items-center justify-center gap-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-8 h-8 border-3 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin" />
              <div className="text-center">
                <div className="text-xs font-bold text-slate-800">Running Multi-Signal Verification</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Checking live DNS MX, SPF/DMARC, corporate email conventions, and public executive signals...
                </div>
              </div>
            </div>
          )}

          {/* Confidence Banner */}
          {getConfidenceBanner()}

          {/* Deep Search In-Progress Panel */}
          {deepSearching && (
            <div className="p-5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center gap-3 text-xs text-indigo-950">
              <div className="w-5 h-5 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin shrink-0" />
              <div>
                <div className="font-bold">Searching live web for the actual email address...</div>
                <div className="text-[11px] text-indigo-800 mt-0.5">
                  Checking official leadership pages, press releases, corporate email conventions, and testing alternative mail formats.
                </div>
              </div>
            </div>
          )}

          {/* Deep Search Error */}
          {deepSearchError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong>Deep Search Error:</strong> {deepSearchError}
              </div>
            </div>
          )}

          {/* Deep Search Results Panel */}
          {deepSearchResult && !deepSearching && (
            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-indigo-950 text-sm">
                      {deepSearchResult.foundBetterEmail
                        ? 'Actual Email Candidates Discovered'
                        : 'Deep Web Search Completed'}
                    </div>
                    <p className="text-indigo-900/90 mt-0.5 leading-relaxed">
                      {deepSearchResult.summary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => runDeepEmailSearch()}
                  disabled={deepSearching}
                  className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 underline shrink-0 cursor-pointer"
                  title="Exclude these addresses and search for another pattern"
                >
                  Try other formats
                </button>
              </div>

              {/* Notice if live search discovered a different current executive for this role */}
              {deepSearchResult.executiveChanged && deepSearchResult.verifiedExecutiveName && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2">
                  <UserCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <strong>Current Executive Found:</strong>{' '}
                    Live sources identify <strong>{deepSearchResult.verifiedExecutiveName}</strong>
                    {deepSearchResult.verifiedExecutiveTitle ? ` (${deepSearchResult.verifiedExecutiveTitle})` : ''} at {companyName || domain}.
                    Applying a candidate below will also update the contact name and title.
                  </div>
                </div>
              )}

              {/* Ranked Candidate Addresses */}
              {deepSearchResult.candidates.length > 0 ? (
                <div className="space-y-2">
                  {deepSearchResult.candidates.map((cand) => {
                    const cIntel = cand.verification.intelligence;
                    const cScore = cIntel?.confidenceScore ?? 0;
                    const cTier = cIntel?.confidenceTier || 'LOW';
                    const badgeStyle =
                      cTier === 'HIGH'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : cTier === 'MEDIUM'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-slate-200 text-slate-700 border-slate-300';

                    const execUpdates = deepSearchResult.executiveChanged && deepSearchResult.verifiedExecutiveName
                      ? {
                          name: deepSearchResult.verifiedExecutiveName,
                          title: deepSearchResult.verifiedExecutiveTitle || undefined,
                          linkedIn: deepSearchResult.verifiedLinkedIn || undefined,
                        }
                      : deepSearchResult.verifiedLinkedIn
                      ? { linkedIn: deepSearchResult.verifiedLinkedIn }
                      : undefined;

                    return (
                      <div
                        key={cand.email}
                        className="p-3 rounded-lg bg-white border border-indigo-200/80 flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-slate-900 break-all">
                              {cand.email}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${badgeStyle}`}>
                              {cScore}% {cTier}
                            </span>
                            {cand.isPubliclyListed && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Publicly Listed
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{cand.reason}</div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {(onUpdateContact || onApplySuggestedEmail) && (
                            <button
                              type="button"
                              onClick={() => handleApplySuggested(cand.email, cand.verification, execUpdates)}
                              disabled={applyingSuggestion}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {applyingSuggestion
                                  ? 'Saving...'
                                  : deepSearchResult.executiveChanged
                                  ? 'Update Contact & Email'
                                  : 'Use & Save'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => copySuggestedEmail(cand.email)}
                            className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            title="Copy email"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px]">
                  No verified alternative corporate email was publicly corroborated for this contact. You can edit the contact manually or check their LinkedIn profile.
                </div>
              )}

              {/* Sources from Deep Search */}
              {deepSearchResult.sources && deepSearchResult.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {deepSearchResult.sources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-indigo-200 text-[10px] text-indigo-800 hover:underline max-w-[220px]"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Suggested Better Corporate Pattern Callout (from initial verify) */}
          {!deepSearchResult && intel?.suggestedEmail && intel.suggestedEmail.toLowerCase() !== email.trim().toLowerCase() && (
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2.5 text-xs text-indigo-950">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-bold">Higher-Confidence Address Pattern Detected</div>
                  <div className="text-[11px] text-indigo-800 mt-0.5">
                    Public sources indicate this organization uses{' '}
                    <span className="font-mono font-bold">{intel.detectedPattern || 'this format'}</span>:{' '}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-indigo-200 break-all">
                      {intel.suggestedEmail}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {(onUpdateContact || onApplySuggestedEmail) && (
                  <button
                    type="button"
                    onClick={() => handleApplySuggested(intel.suggestedEmail!)}
                    disabled={applyingSuggestion || loading}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{applyingSuggestion ? 'Saving...' : 'Apply & Re-verify'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => copySuggestedEmail(intel.suggestedEmail!)}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {copiedSuggestion ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedSuggestion ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Mail Infrastructure Cards */}
          {result && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold uppercase">Primary MX Host</div>
                <div className="font-mono font-bold text-slate-800 truncate mt-0.5" title={result.primaryMx}>
                  {result.primaryMx || 'No MX Record'}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold uppercase">Mail Provider</div>
                <div className="font-bold text-slate-800 truncate mt-0.5">
                  {result.providerDetected || 'Standard SMTP'}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold uppercase">SPF & DMARC</div>
                <div className="font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                  <span className={`px-1.5 py-0.2 rounded text-[10px] ${result.spfConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    SPF: {result.spfConfigured ? 'Yes' : 'No'}
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] ${result.dmarcConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                    DMARC
                  </span>
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 font-semibold uppercase">Total Latency</div>
                <div className="font-mono font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  <span>{result.latencyMs}ms</span>
                </div>
              </div>
            </div>
          )}

          {/* Signal-by-Signal Evidence Breakdown */}
          {intel && intel.evidenceItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Signal-by-Signal Evidence
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {intel.evidenceItems.map((item, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                    {item.status === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : item.status === 'fail' ? (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : item.status === 'warn' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-slate-900">{item.label}: </span>
                      <span className="text-slate-600">{item.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Web Grounding Sources */}
          {intel?.sources && intel.sources.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-slate-400" />
                <span>Public Sources Checked</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {intel.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] text-slate-700 hover:text-blue-700 transition-colors max-w-[260px]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Collapsible Technical Verification Log */}
          {result && result.transcript && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowRawTranscript((v) => !v)}
                  className="text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  {showRawTranscript ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>Technical Protocol Log ({result.transcript.length} steps)</span>
                </button>
                <button
                  type="button"
                  onClick={copyTranscript}
                  className="text-[11px] text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer font-medium"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied Log' : 'Copy Log'}</span>
                </button>
              </div>

              {showRawTranscript && (
                <div className="bg-slate-950 text-slate-200 rounded-xl p-3.5 font-mono text-[11px] overflow-x-auto border border-slate-800 space-y-1.5 max-h-56">
                  {result.transcript.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-slate-500 shrink-0 select-none">[{step.step}]</span>
                      {step.command && <span className="text-cyan-300 font-semibold">&gt; {step.command}</span>}
                      {step.response && (
                        <span className={`${step.code === 250 || step.code === 220 ? 'text-emerald-400' : step.code === 550 ? 'text-rose-400 font-bold' : 'text-amber-300'}`}>
                          &lt; {step.response}
                        </span>
                      )}
                      {!step.command && !step.response && (
                        <span className={step.status === 'ok' ? 'text-emerald-300' : step.status === 'warn' ? 'text-amber-300' : step.status === 'error' ? 'text-rose-400' : 'text-slate-400'}>
                          * {step.description}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {intel?.selfHostedConfigured
                ? 'Connected to self-hosted RainMaker Port-25 Verifier'
                : 'Optional: connect your own port-25 VPS via RAINMAKER_VERIFIER_URL'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-slate-800 transition-colors cursor-pointer"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
}

