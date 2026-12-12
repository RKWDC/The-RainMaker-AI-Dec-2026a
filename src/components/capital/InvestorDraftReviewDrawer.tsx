import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  MailCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Copy,
  Check,
  Mail,
  Phone,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Save,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Building2,
  User,
  FileText,
  ExternalLink,
  AlertCircle,
  Wand2,
  Users,
} from 'lucide-react';
import { Company, Investor, InvestorPartner, LinkedInConnection } from '../../types';
import { safeJsonParse } from '../../lib/jsonUtils';

interface InvestorDraftReviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  investors: Investor[];
  company: Company | null;
  connections: LinkedInConnection[];
  initialInvestorId?: string | null;
  onUpdateInvestor: (updatedInvestor: Investor) => void;
  onUpdateAllInvestors: (updatedInvestors: Investor[]) => void;
  onOpenCopilot?: (investor: Investor) => void;
}

type QueueFilter = 'all' | 'needs_review' | 'approved' | 'no_draft';

interface TouchDraft {
  channel?: string;
  timing?: string;
  subject?: string;
  body?: string;
  croRationale?: string;
}

export function normalizeInvestorCampaign(rawCampaign: any, investor?: Investor, company?: Company | null): any {
  if (!rawCampaign || typeof rawCampaign !== 'object') return null;
  const normalized = JSON.parse(JSON.stringify(rawCampaign));

  const hasStandardTouch = Object.keys(normalized).some(
    (k) => /^touch\d+$/i.test(k) && normalized[k] && typeof normalized[k] === 'object' && normalized[k].body
  );

  if (!hasStandardTouch) {
    if (normalized.coldSequence?.touch1Body || normalized.coldEmail) {
      normalized.touch1 = {
        channel: 'Email',
        timing: 'Day 1',
        subject:
          normalized.coldSequence?.touch1Subject ||
          `${company?.name || 'Our Company'} (${company?.stage || 'Seed'}) — Institutional Pitch`,
        body: normalized.coldSequence?.touch1Body || normalized.coldEmail,
        croRationale: 'Thesis-aligned intro leading with traction, market wedge, and low-friction meeting ask.',
      };
    }
    if (normalized.coldSequence?.touch2Body) {
      normalized.touch2 = {
        channel: 'Email',
        timing: 'Day 4',
        subject: normalized.coldSequence.touch2Subject || `Re: ${normalized.touch1?.subject || 'Intro'}`,
        body: normalized.coldSequence.touch2Body,
        croRationale: 'Short velocity follow-up reinforcing execution momentum.',
      };
    }
    if (normalized.coldSequence?.touch3Body) {
      normalized.touch3 = {
        channel: 'Email',
        timing: 'Day 10',
        subject: normalized.coldSequence.touch3Subject || `Re: ${normalized.touch1?.subject || 'Traction'}`,
        body: normalized.coldSequence.touch3Body,
        croRationale: 'Quantitative proof points, retention, and customer velocity.',
      };
    }
    if (normalized.coldSequence?.linkedInNote || normalized.linkedInDM) {
      normalized.touch4 = {
        channel: 'LinkedIn',
        timing: 'Day 14',
        subject: `${company?.name || 'Our Company'} <> ${investor?.canonicalName || 'Investor'}`,
        body: normalized.coldSequence?.linkedInNote || normalized.linkedInDM,
        croRationale: 'Concise multi-channel touchpoint on LinkedIn.',
      };
    }
  }

  return normalized;
}

export function getInvestorDraftStatus(investor: Investor): 'approved' | 'needs_review' | 'no_draft' {
  const camp = (investor as any)?.savedCampaign;
  if (!camp || typeof camp !== 'object') return 'no_draft';
  const normalized = normalizeInvestorCampaign(camp, investor);
  const hasTouches = Object.keys(normalized || {}).some((k) => /^touch\d+$/i.test(k) && normalized[k]?.body);
  if (!hasTouches) return 'no_draft';
  if (camp.sentStatus === 'approved_for_send') return 'approved';
  return 'needs_review';
}

function getTouchKeys(campaign: any): string[] {
  if (!campaign || typeof campaign !== 'object') return [];
  return Object.keys(campaign)
    .filter((k) => /^touch\d+$/i.test(k) && campaign[k] && typeof campaign[k] === 'object')
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });
}

function countWords(text?: string): number {
  if (!text || !text.trim()) return 0;
  return text.trim().split(/\s+/).length;
}

function formatCheckRange(inv: Investor): string {
  if (!inv.initialCheckMin && !inv.initialCheckMax) return inv.headquarters || 'Institutional Investor';
  const fmt = (n: number) => `$${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (inv.initialCheckMin && inv.initialCheckMax) return `${fmt(inv.initialCheckMin)} – ${fmt(inv.initialCheckMax)}`;
  return inv.initialCheckMin ? `Min ${fmt(inv.initialCheckMin)}` : `Up to ${fmt(inv.initialCheckMax!)}`;
}

export default function InvestorDraftReviewDrawer({
  isOpen,
  onClose,
  investors,
  company,
  connections,
  initialInvestorId,
  onUpdateInvestor,
  onUpdateAllInvestors,
  onOpenCopilot,
}: InvestorDraftReviewDrawerProps) {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [selectedInvestorId, setSelectedInvestorId] = useState<string | null>(null);
  const [activeTouchKey, setActiveTouchKey] = useState<string>('touch1');
  const [selectedPartnerName, setSelectedPartnerName] = useState<string>('');
  const [draftCampaign, setDraftCampaign] = useState<any>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [showThesisContext, setShowThesisContext] = useState(false);

  const counts = useMemo(() => {
    let needsReview = 0;
    let approved = 0;
    let noDraft = 0;
    investors.forEach((inv) => {
      const st = getInvestorDraftStatus(inv);
      if (st === 'approved') approved++;
      else if (st === 'needs_review') needsReview++;
      else noDraft++;
    });
    return { total: investors.length, needsReview, approved, noDraft };
  }, [investors]);

  const sortedFilteredInvestors = useMemo(() => {
    const priority: Record<'needs_review' | 'approved' | 'no_draft', number> = {
      needs_review: 0,
      approved: 1,
      no_draft: 2,
    };
    return [...investors]
      .filter((inv) => {
        if (filter === 'all') return true;
        return getInvestorDraftStatus(inv) === filter;
      })
      .sort((a, b) => priority[getInvestorDraftStatus(a)] - priority[getInvestorDraftStatus(b)]);
  }, [investors, filter]);

  useEffect(() => {
    if (!isOpen) return;
    setGenerateError(null);
    setStatusNotice(null);

    if (initialInvestorId && investors.some((i) => i.id === initialInvestorId)) {
      setFilter('all');
      setSelectedInvestorId(initialInvestorId);
      return;
    }

    const firstNeedsReview = investors.find((i) => getInvestorDraftStatus(i) === 'needs_review');
    const firstApproved = investors.find((i) => getInvestorDraftStatus(i) === 'approved');
    setSelectedInvestorId(firstNeedsReview?.id || firstApproved?.id || investors[0]?.id || null);
  }, [isOpen, initialInvestorId]);

  useEffect(() => {
    if (!isOpen) return;
    if (sortedFilteredInvestors.length === 0) {
      setSelectedInvestorId(null);
      return;
    }
    if (!selectedInvestorId || !sortedFilteredInvestors.some((i) => i.id === selectedInvestorId)) {
      setSelectedInvestorId(sortedFilteredInvestors[0].id);
    }
  }, [filter, sortedFilteredInvestors.length]);

  const selectedInvestor = useMemo(
    () => investors.find((i) => i.id === selectedInvestorId) || null,
    [investors, selectedInvestorId]
  );

  useEffect(() => {
    if (!selectedInvestor) {
      setDraftCampaign(null);
      setIsDirty(false);
      setSelectedPartnerName('');
      return;
    }
    const existingCampaign = normalizeInvestorCampaign((selectedInvestor as any).savedCampaign, selectedInvestor, company);
    setDraftCampaign(existingCampaign);
    setIsDirty(false);
    setGenerateError(null);

    const keys = getTouchKeys(existingCampaign);
    setActiveTouchKey(keys[0] || 'touch1');

    const partners: InvestorPartner[] = selectedInvestor.partners || [];
    const savedPartnerName = existingCampaign?.targetPartnerName;
    if (savedPartnerName && partners.some((p) => p.name === savedPartnerName)) {
      setSelectedPartnerName(savedPartnerName);
    } else {
      setSelectedPartnerName(partners[0]?.name || '');
    }
  }, [selectedInvestorId, isOpen]);

  const warmMatchesForSelected = useMemo(() => {
    if (!selectedInvestor) return [];
    const firmLower = (selectedInvestor.canonicalName || '').toLowerCase().trim();
    if (!firmLower) return [];
    return connections.filter((c) => (c.company || '').toLowerCase().includes(firmLower));
  }, [selectedInvestor, connections]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const touchKeys = getTouchKeys(draftCampaign);
  const currentTouch: TouchDraft | null = draftCampaign && activeTouchKey ? draftCampaign[activeTouchKey] || null : null;
  const partners: InvestorPartner[] = selectedInvestor?.partners || [];
  const selectedPartner: InvestorPartner | null =
    partners.find((p) => p.name === selectedPartnerName) || partners[0] || null;

  const currentIdx = sortedFilteredInvestors.findIndex((i) => i.id === selectedInvestorId);
  const currentStatus = selectedInvestor ? getInvestorDraftStatus(selectedInvestor) : 'no_draft';

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleTouchFieldChange = (field: 'subject' | 'body', value: string) => {
    if (!draftCampaign || !activeTouchKey) return;
    setDraftCampaign((prev: any) => ({
      ...prev,
      [activeTouchKey]: {
        ...(prev?.[activeTouchKey] || {}),
        [field]: value,
      },
    }));
    setIsDirty(true);
  };

  const persistCurrentDraft = (overrideStatus?: 'approved_for_send' | 'draft_ready_for_review') => {
    if (!selectedInvestor || !draftCampaign) return null;
    const nextCampaign = {
      ...draftCampaign,
      targetPartnerName: selectedPartner?.name || draftCampaign.targetPartnerName || 'Managing Partner',
      targetPartnerEmail: selectedPartner?.email || draftCampaign.targetPartnerEmail || '',
      lastReviewedAt: new Date().toISOString(),
      sentStatus: overrideStatus || draftCampaign.sentStatus || 'draft_ready_for_review',
      ...(overrideStatus === 'approved_for_send' ? { approvedAt: new Date().toISOString() } : {}),
    };
    const updatedInvestor: Investor = {
      ...selectedInvestor,
      savedCampaign: nextCampaign,
    };
    setDraftCampaign(nextCampaign);
    setIsDirty(false);
    onUpdateInvestor(updatedInvestor);
    return updatedInvestor;
  };

  const handleSaveEdits = () => {
    if (!persistCurrentDraft()) return;
    flashNotice('Edits saved to Fundraising CRM (0 messages sent).');
  };

  const handleToggleApprove = (advanceToNext = false) => {
    if (!selectedInvestor || !draftCampaign) return;
    const isCurrentlyApproved = draftCampaign.sentStatus === 'approved_for_send';
    const nextStatus = isCurrentlyApproved ? 'draft_ready_for_review' : 'approved_for_send';
    persistCurrentDraft(nextStatus);
    flashNotice(
      nextStatus === 'approved_for_send'
        ? `Approved ${selectedInvestor.canonicalName} outreach for sending.`
        : `Moved ${selectedInvestor.canonicalName} back to Needs Review.`
    );

    if (advanceToNext && nextStatus === 'approved_for_send') {
      const nextUnapproved = sortedFilteredInvestors.find(
        (i) => i.id !== selectedInvestor.id && getInvestorDraftStatus(i) === 'needs_review'
      );
      if (nextUnapproved) {
        setSelectedInvestorId(nextUnapproved.id);
      } else if (currentIdx >= 0 && currentIdx < sortedFilteredInvestors.length - 1) {
        setSelectedInvestorId(sortedFilteredInvestors[currentIdx + 1].id);
      }
    }
  };

  const handleApproveAllReady = () => {
    const now = new Date().toISOString();
    let approvedCount = 0;
    const updatedList = investors.map((inv) => {
      if (getInvestorDraftStatus(inv) === 'needs_review') {
        approvedCount++;
        const normalized = normalizeInvestorCampaign((inv as any).savedCampaign, inv, company);
        return {
          ...inv,
          savedCampaign: {
            ...normalized,
            sentStatus: 'approved_for_send',
            approvedAt: now,
            lastReviewedAt: now,
          },
        };
      }
      return inv;
    });
    if (approvedCount === 0) return;
    onUpdateAllInvestors(updatedList);
    if (selectedInvestor) {
      const updatedCurrent = updatedList.find((i) => i.id === selectedInvestor.id);
      if (updatedCurrent) {
        setDraftCampaign((updatedCurrent as any).savedCampaign || null);
        setIsDirty(false);
      }
    }
    flashNotice(`Approved ${approvedCount} investor campaign${approvedCount === 1 ? '' : 's'} — ready to send manually.`);
  };

  const handleGenerateDraftForInvestor = async () => {
    if (!selectedInvestor || isGenerating) return;
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const leadPartner = selectedPartner || { name: 'Managing Partner', title: 'Partner' };
      const resp = await fetch('/api/gemini/outreach-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorName: selectedInvestor.canonicalName,
          companyProfile: company,
          investorDetails: selectedInvestor,
          selectedPartner: leadPartner,
          matchedConnections: warmMatchesForSelected.slice(0, 5),
        }),
      });
      const raw = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(raw.error || `Request failed (${resp.status})`);
      }
      const parsed = typeof raw.result === 'string' ? safeJsonParse<any>(raw.result, null) : raw.result;
      const normalized = normalizeInvestorCampaign(parsed, selectedInvestor, company);
      if (!normalized || getTouchKeys(normalized).length === 0) {
        throw new Error('AI returned an empty investor outreach sequence. Please try again.');
      }

      const nextCampaign = {
        ...normalized,
        generatedAt: new Date().toISOString(),
        targetPartnerName: leadPartner.name,
        targetPartnerEmail: (leadPartner as InvestorPartner).email || '',
        sentStatus: 'draft_ready_for_review',
      };
      const updatedInvestor: Investor = {
        ...selectedInvestor,
        savedCampaign: nextCampaign,
      };
      setDraftCampaign(nextCampaign);
      setActiveTouchKey(getTouchKeys(nextCampaign)[0] || 'touch1');
      setIsDirty(false);
      onUpdateInvestor(updatedInvestor);
      flashNotice(`Generated fresh partner outreach for ${selectedInvestor.canonicalName}.`);
    } catch (err: any) {
      setGenerateError(err?.message || 'Could not generate investor outreach draft.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyTouch = () => {
    if (!currentTouch) return;
    const text = currentTouch.subject
      ? `Subject: ${currentTouch.subject}\n\n${currentTouch.body || ''}`
      : currentTouch.body || '';
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(activeTouchKey);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const buildMailtoHref = () => {
    const email = selectedPartner?.email || draftCampaign?.targetPartnerEmail || '';
    const subject = encodeURIComponent(currentTouch?.subject || '');
    const body = encodeURIComponent(currentTouch?.body || '');
    return `mailto:${email}?subject=${subject}&body=${body}`;
  };

  const getChannelIcon = (channel?: string) => {
    const ch = (channel || '').toLowerCase();
    if (ch.includes('phone') || ch.includes('call')) return <Phone className="w-3.5 h-3.5" />;
    if (ch.includes('linkedin') || ch.includes('dm') || ch.includes('inmail')) return <MessageSquare className="w-3.5 h-3.5" />;
    return <Mail className="w-3.5 h-3.5" />;
  };

  const isEmailTouch = !(currentTouch?.channel || '').toLowerCase().match(/linkedin|phone|call|dm/);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Fundraising Outreach Draft Queue"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-6xl h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Fundraising Outreach Draft Queue
              </h2>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
                0 Auto-Sent
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              Inspect, refine, and approve drafted investor partner pitches for {company?.name || 'your company'} before sending.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {counts.needsReview > 0 && (
              <button
                type="button"
                onClick={handleApproveAllReady}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve All Ready ({counts.needsReview})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close Fundraising Draft Review Queue"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast Strip */}
        {statusNotice && (
          <div className="px-5 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Queue Rail */}
          <div className="w-full md:w-80 lg:w-84 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 flex flex-col shrink-0 max-h-[34vh] md:max-h-none">
            {/* Filter Controls */}
            <div className="p-3 border-b border-slate-200 bg-white space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left flex items-center justify-between transition-colors cursor-pointer ${
                    filter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>All Investors</span>
                  <span className="font-mono text-[10px] opacity-80">{counts.total}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('needs_review')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left flex items-center justify-between transition-colors cursor-pointer ${
                    filter === 'needs_review' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <span>Needs Review</span>
                  <span className="font-mono text-[10px] opacity-90">{counts.needsReview}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('approved')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left flex items-center justify-between transition-colors cursor-pointer ${
                    filter === 'approved' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <span>Approved</span>
                  <span className="font-mono text-[10px] opacity-90">{counts.approved}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('no_draft')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-left flex items-center justify-between transition-colors cursor-pointer ${
                    filter === 'no_draft' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>No Draft Yet</span>
                  <span className="font-mono text-[10px] opacity-80">{counts.noDraft}</span>
                </button>
              </div>
            </div>

            {/* Investor Queue List */}
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {sortedFilteredInvestors.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No investors match this filter.
                </div>
              ) : (
                sortedFilteredInvestors.map((inv) => {
                  const st = getInvestorDraftStatus(inv);
                  const isSelected = inv.id === selectedInvestorId;
                  const normalized = normalizeInvestorCampaign((inv as any).savedCampaign, inv, company);
                  const tCount = getTouchKeys(normalized).length;
                  const warmCount = connections.filter((c) =>
                    (c.company || '').toLowerCase().includes((inv.canonicalName || '').toLowerCase().trim())
                  ).length;

                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => setSelectedInvestorId(inv.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white border-slate-900 ring-1 ring-slate-900/10 shadow-2xs'
                          : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-slate-900 truncate">{inv.canonicalName}</div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono tabular-nums">{formatCheckRange(inv)}</div>
                        </div>
                        {st === 'approved' ? (
                          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Approved
                          </span>
                        ) : st === 'needs_review' ? (
                          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <Clock className="w-3 h-3" />
                            Review
                          </span>
                        ) : (
                          <span className="shrink-0 text-[11px] font-medium text-slate-400">
                            No draft
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>{tCount > 0 ? `${tCount} drafted touch${tCount === 1 ? '' : 'es'}` : 'Ready to generate'}</span>
                        {warmCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <Users className="w-3 h-3" />
                            {warmCount} warm
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Focused Editor Pane */}
          <div className="flex-1 min-w-0 flex flex-col bg-white overflow-hidden">
            {!selectedInvestor ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
                <Building2 className="w-10 h-10 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">No investor selected</p>
                <p className="text-xs max-w-sm">
                  Shortlist target investors from Investor Discovery or switch filters on the left to inspect and approve outreach drafts.
                </p>
              </div>
            ) : (
              <>
                {/* Selected Investor Header */}
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 truncate">{selectedInvestor.canonicalName}</h3>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs font-mono text-slate-600 tabular-nums">
                        {formatCheckRange(selectedInvestor)}
                      </span>
                      {warmMatchesForSelected.length > 0 && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                            <Users className="w-3 h-3" />
                            {warmMatchesForSelected.length} Warm Connector{warmMatchesForSelected.length === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      {partners.length > 0 ? (
                        <label className="inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[11px] font-semibold text-slate-500">Partner:</span>
                          <select
                            value={selectedPartnerName}
                            onChange={(e) => {
                              setSelectedPartnerName(e.target.value);
                              setIsDirty(true);
                            }}
                            className="text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-md px-2 py-0.5 focus:outline-none focus:border-blue-500"
                          >
                            {partners.map((p, idx) => (
                              <option key={`${p.name}-${idx}`} value={p.name}>
                                {p.name}{p.title ? ` — ${p.title}` : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          Target: Managing Partner
                        </span>
                      )}
                      {selectedPartner?.email && (
                        <span className="text-[11px] font-mono text-slate-500">{selectedPartner.email}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowThesisContext((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        showThesisContext
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Thesis Context</span>
                    </button>
                    {onOpenCopilot && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCopilot(selectedInvestor);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Full Copilot</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={handleGenerateDraftForInvestor}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      <span>{touchKeys.length > 0 ? 'Regenerate' : 'Generate Draft'}</span>
                    </button>
                  </div>
                </div>

                {/* Optional Collapsible Thesis & Warm Intro Context */}
                {showThesisContext && (
                  <div className="px-5 py-3 bg-blue-50/60 border-b border-blue-100 text-xs text-slate-700 space-y-1.5 shrink-0">
                    {selectedInvestor.description && (
                      <p>
                        <span className="font-bold text-slate-900">Investment Thesis: </span>
                        {selectedInvestor.description}
                      </p>
                    )}
                    {(selectedInvestor.sectorFocus?.length || selectedInvestor.stageFocus?.length) ? (
                      <p className="text-[11px] text-slate-600">
                        {selectedInvestor.stageFocus?.length ? `Stages: ${selectedInvestor.stageFocus.join(', ')}` : ''}
                        {selectedInvestor.stageFocus?.length && selectedInvestor.sectorFocus?.length ? ' · ' : ''}
                        {selectedInvestor.sectorFocus?.length ? `Sectors: ${selectedInvestor.sectorFocus.slice(0, 6).join(', ')}` : ''}
                      </p>
                    ) : null}
                    {warmMatchesForSelected.length > 0 && (
                      <p className="text-[11px] text-emerald-800 font-medium">
                        Warm 1st-degree connectors:{' '}
                        {warmMatchesForSelected
                          .slice(0, 4)
                          .map((c) => `${c.firstName || ''} ${c.lastName || ''}`.trim() + (c.position ? ` (${c.position})` : ''))
                          .join(', ')}
                      </p>
                    )}
                  </div>
                )}

                {generateError && (
                  <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shrink-0">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{generateError}</span>
                  </div>
                )}

                {/* Draft Editor Area */}
                {touchKeys.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <h4 className="font-bold text-slate-900 text-sm">
                        No outreach sequence drafted yet for {selectedInvestor.canonicalName}
                      </h4>
                      <p className="text-xs text-slate-500">
                        Generate a personalized multi-touch institutional pitch sequence anchored to {company?.name || 'your company'}&apos;s traction and {selectedInvestor.canonicalName}&apos;s thesis. Nothing is sent automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={handleGenerateDraftForInvestor}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                    >
                      {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      <span>{isGenerating ? 'Drafting Partner Sequence...' : 'Generate Investor Outreach Sequence'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    {/* Touch Selector Tabs */}
                    <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
                      {touchKeys.map((key, idx) => {
                        const t: TouchDraft = draftCampaign[key] || {};
                        const active = key === activeTouchKey;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setActiveTouchKey(key)}
                            className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? 'border-blue-600 text-blue-700 bg-blue-50/40 rounded-t-lg'
                                : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
                            }`}
                          >
                            {getChannelIcon(t.channel)}
                            <span>Touch {idx + 1}</span>
                            {t.timing && <span className="text-[10px] font-normal opacity-75">· {t.timing}</span>}
                          </button>
                        );
                      })}
                    </div>

                    {/* Editable Fields */}
                    <div className="flex-1 overflow-y-auto p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <div className="flex items-center gap-2 text-slate-600">
                          {getChannelIcon(currentTouch?.channel)}
                          <span className="font-semibold text-slate-900">{currentTouch?.channel || 'Email'}</span>
                          {currentTouch?.timing && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-500">{currentTouch.timing}</span>
                            </>
                          )}
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {countWords(currentTouch?.body)} words
                        </span>
                      </div>

                      {isEmailTouch && (
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-700">
                            Subject Line
                          </label>
                          <input
                            type="text"
                            value={currentTouch?.subject || ''}
                            onChange={(e) => handleTouchFieldChange('subject', e.target.value)}
                            placeholder="Enter concise investor subject line..."
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-none text-sm font-semibold text-slate-900"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Message Body
                        </label>
                        <textarea
                          rows={12}
                          value={currentTouch?.body || ''}
                          onChange={(e) => handleTouchFieldChange('body', e.target.value)}
                          placeholder="Draft message body..."
                          className="w-full px-3.5 py-3 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-none text-sm text-slate-800 leading-relaxed resize-y"
                        />
                      </div>

                      {currentTouch?.croRationale && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                          <span className="font-bold text-slate-800">Strategy Note: </span>
                          {currentTouch.croRationale}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Bottom Action Footer */}
                <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentIdx <= 0}
                      onClick={() => currentIdx > 0 && setSelectedInvestorId(sortedFilteredInvestors[currentIdx - 1].id)}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                      title="Previous investor"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono text-slate-500 px-1.5">
                      {currentIdx >= 0 ? `${currentIdx + 1} / ${sortedFilteredInvestors.length}` : '0 / 0'}
                    </span>
                    <button
                      type="button"
                      disabled={currentIdx < 0 || currentIdx >= sortedFilteredInvestors.length - 1}
                      onClick={() =>
                        currentIdx >= 0 &&
                        currentIdx < sortedFilteredInvestors.length - 1 &&
                        setSelectedInvestorId(sortedFilteredInvestors[currentIdx + 1].id)
                      }
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                      title="Next investor"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {touchKeys.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyTouch}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedKey === activeTouchKey ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Touch</span>
                          </>
                        )}
                      </button>

                      {isEmailTouch && (
                        <a
                          href={buildMailtoHref()}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open in Mail App</span>
                        </a>
                      )}

                      {isDirty && (
                        <button
                          type="button"
                          onClick={handleSaveEdits}
                          className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Edits</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleApprove(currentStatus !== 'approved')}
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          currentStatus === 'approved'
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{currentStatus === 'approved' ? 'Approved (Undo)' : 'Approve & Next'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
