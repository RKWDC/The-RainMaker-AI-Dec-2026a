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
} from 'lucide-react';
import { Company, CustomerAccount, CustomerContact } from '../../types';
import { safeJsonParse } from '../../lib/jsonUtils';

interface OutreachDraftReviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: CustomerAccount[];
  company: Company | null;
  initialAccountId?: string | null;
  onUpdateAccount: (updatedAccount: CustomerAccount) => void;
  onUpdateAllAccounts: (updatedAccounts: CustomerAccount[]) => void;
}

type QueueFilter = 'all' | 'needs_review' | 'approved' | 'no_draft';

interface TouchDraft {
  channel?: string;
  timing?: string;
  subject?: string;
  body?: string;
  croRationale?: string;
}

function getDraftStatus(account: CustomerAccount): 'approved' | 'needs_review' | 'no_draft' {
  const camp = (account as any)?.savedCampaign;
  if (!camp || typeof camp !== 'object') return 'no_draft';
  const hasTouches = Object.keys(camp).some((k) => /^touch\d+$/i.test(k) && camp[k]?.body);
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

export default function OutreachDraftReviewDrawer({
  isOpen,
  onClose,
  accounts,
  company,
  initialAccountId,
  onUpdateAccount,
  onUpdateAllAccounts,
}: OutreachDraftReviewDrawerProps) {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [activeTouchKey, setActiveTouchKey] = useState<string>('touch1');
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [draftCampaign, setDraftCampaign] = useState<any>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [showBriefContext, setShowBriefContext] = useState(false);

  // Queue counts
  const counts = useMemo(() => {
    let needsReview = 0;
    let approved = 0;
    let noDraft = 0;
    accounts.forEach((acc) => {
      const st = getDraftStatus(acc);
      if (st === 'approved') approved++;
      else if (st === 'needs_review') needsReview++;
      else noDraft++;
    });
    return { total: accounts.length, needsReview, approved, noDraft };
  }, [accounts]);

  // Sorted queue: Needs Review first, then Approved, then No Draft
  const sortedFilteredAccounts = useMemo(() => {
    const priority: Record<'needs_review' | 'approved' | 'no_draft', number> = {
      needs_review: 0,
      approved: 1,
      no_draft: 2,
    };
    return [...accounts]
      .filter((acc) => {
        if (filter === 'all') return true;
        return getDraftStatus(acc) === filter;
      })
      .sort((a, b) => priority[getDraftStatus(a)] - priority[getDraftStatus(b)]);
  }, [accounts, filter]);

  // Initialize selected account when drawer opens
  useEffect(() => {
    if (!isOpen) return;
    setGenerateError(null);
    setStatusNotice(null);

    if (initialAccountId && accounts.some((a) => a.id === initialAccountId)) {
      setFilter('all');
      setSelectedAccountId(initialAccountId);
      return;
    }

    // Default to first unapproved draft, else first drafted account, else first account
    const firstNeedsReview = accounts.find((a) => getDraftStatus(a) === 'needs_review');
    const firstApproved = accounts.find((a) => getDraftStatus(a) === 'approved');
    setSelectedAccountId(firstNeedsReview?.id || firstApproved?.id || accounts[0]?.id || null);
  }, [isOpen, initialAccountId]);

  // Keep selectedAccountId valid if filter changes
  useEffect(() => {
    if (!isOpen) return;
    if (sortedFilteredAccounts.length === 0) {
      setSelectedAccountId(null);
      return;
    }
    if (!selectedAccountId || !sortedFilteredAccounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(sortedFilteredAccounts[0].id);
    }
  }, [filter, sortedFilteredAccounts.length]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  // Sync local editable campaign when selected account changes
  useEffect(() => {
    if (!selectedAccount) {
      setDraftCampaign(null);
      setIsDirty(false);
      setSelectedContactId('');
      return;
    }
    const existingCampaign = (selectedAccount as any).savedCampaign || null;
    setDraftCampaign(existingCampaign ? JSON.parse(JSON.stringify(existingCampaign)) : null);
    setIsDirty(false);
    setGenerateError(null);

    const keys = getTouchKeys(existingCampaign);
    setActiveTouchKey(keys[0] || 'touch1');

    const contacts: CustomerContact[] = (selectedAccount as any).contacts || [];
    const savedRecipientId = existingCampaign?.targetContactId;
    if (savedRecipientId && contacts.some((c) => c.id === savedRecipientId)) {
      setSelectedContactId(savedRecipientId);
    } else {
      setSelectedContactId(contacts[0]?.id || '');
    }
  }, [selectedAccount?.id, (selectedAccount as any)?.savedCampaign?.generatedAt]);

  // Escape key closes drawer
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
  const activeTouch: TouchDraft | null =
    draftCampaign && activeTouchKey && draftCampaign[activeTouchKey]
      ? draftCampaign[activeTouchKey]
      : null;

  const contacts: CustomerContact[] = ((selectedAccount as any)?.contacts || []) as CustomerContact[];
  const activeContact = contacts.find((c) => c.id === selectedContactId) || contacts[0] || null;
  const currentStatus = selectedAccount ? getDraftStatus(selectedAccount) : 'no_draft';
  const currentIndex = sortedFilteredAccounts.findIndex((a) => a.id === selectedAccount?.id);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleTouchChange = (field: 'subject' | 'body', value: string) => {
    setDraftCampaign((prev: any) => {
      if (!prev || !activeTouchKey) return prev;
      return {
        ...prev,
        [activeTouchKey]: {
          ...(prev[activeTouchKey] || {}),
          [field]: value,
        },
      };
    });
    setIsDirty(true);
  };

  const persistCurrentCampaign = (overrides?: Record<string, any>): CustomerAccount | null => {
    if (!selectedAccount || !draftCampaign) return null;
    const nextCampaign = {
      ...draftCampaign,
      targetContactId: activeContact?.id || selectedContactId || undefined,
      targetContactName: activeContact?.name || undefined,
      targetContactEmail: activeContact?.email || undefined,
      lastEditedAt: new Date().toISOString(),
      ...(overrides || {}),
    };
    const updatedAccount: CustomerAccount = {
      ...selectedAccount,
      savedCampaign: nextCampaign,
    } as CustomerAccount;

    setDraftCampaign(nextCampaign);
    setIsDirty(false);
    onUpdateAccount(updatedAccount);
    return updatedAccount;
  };

  const handleSaveEdits = () => {
    const saved = persistCurrentCampaign();
    if (saved) {
      flashNotice(`Saved edits to ${saved.name}'s outreach sequence.`);
    }
  };

  const handleToggleApprove = (advanceToNext: boolean = false) => {
    if (!selectedAccount || !draftCampaign) return;
    const nextApproved = currentStatus !== 'approved';
    const saved = persistCurrentCampaign({
      sentStatus: nextApproved ? 'approved_for_send' : 'draft_ready_for_review',
      approvedAt: nextApproved ? new Date().toISOString() : undefined,
    });
    if (!saved) return;

    flashNotice(
      nextApproved
        ? `Approved ${saved.name}'s outreach sequence (staged, 0 messages sent).`
        : `Moved ${saved.name} back to Needs Review.`
    );

    if (advanceToNext && nextApproved) {
      const nextUnapproved = sortedFilteredAccounts.find(
        (a) => a.id !== saved.id && getDraftStatus(a) === 'needs_review'
      );
      if (nextUnapproved) {
        setSelectedAccountId(nextUnapproved.id);
      }
    }
  };

  const handleApproveAllDrafts = () => {
    const nowIso = new Date().toISOString();
    let newlyApproved = 0;
    const updatedAll = accounts.map((acc) => {
      if (getDraftStatus(acc) === 'needs_review') {
        newlyApproved++;
        return {
          ...acc,
          savedCampaign: {
            ...(acc as any).savedCampaign,
            sentStatus: 'approved_for_send',
            approvedAt: nowIso,
          },
        } as CustomerAccount;
      }
      return acc;
    });

    if (newlyApproved > 0) {
      onUpdateAllAccounts(updatedAll);
      if (selectedAccount && getDraftStatus(selectedAccount) === 'needs_review') {
        setDraftCampaign((prev: any) =>
          prev ? { ...prev, sentStatus: 'approved_for_send', approvedAt: nowIso } : prev
        );
      }
      flashNotice(`Approved ${newlyApproved} staged outreach ${newlyApproved === 1 ? 'draft' : 'drafts'} (0 messages sent).`);
    }
  };

  const handleGenerateDraftForAccount = async () => {
    if (!selectedAccount) return;
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const resp = await fetch('/api/gemini/sales-outreach-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gtmModel: company?.icp?.gtmModel === 'B2C' ? 'B2C' : 'B2B',
          targetEntity: selectedAccount,
          companyValueProp: company?.icp?.coreValueProposition || company?.oneLineDescription || '',
          myCompany: company?.name || 'Our Company',
          outreachMode: 'cold',
          targetContact: activeContact || undefined,
          companyIcp: company?.icp,
          activeCompany: company,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not draft outreach sequence.');
      }
      const parsed = typeof data.result === 'string' ? safeJsonParse(data.result, null) : data.result;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('AI returned an empty campaign draft. Please try again.');
      }

      const newCampaign = {
        ...parsed,
        generatedAt: new Date().toISOString(),
        autoPrepared: false,
        sentStatus: 'draft_ready_for_review',
        targetContactId: activeContact?.id || undefined,
        targetContactName: activeContact?.name || undefined,
        targetContactEmail: activeContact?.email || undefined,
      };

      const updatedAccount: CustomerAccount = {
        ...selectedAccount,
        savedCampaign: newCampaign,
      } as CustomerAccount;

      onUpdateAccount(updatedAccount);
      setDraftCampaign(newCampaign);
      const keys = getTouchKeys(newCampaign);
      setActiveTouchKey(keys[0] || 'touch1');
      setIsDirty(false);
      flashNotice(`Drafted 5-touch outreach sequence for ${selectedAccount.name} (0 messages sent).`);
    } catch (err: any) {
      setGenerateError(err?.message || 'Failed to generate outreach draft.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyTouch = () => {
    if (!activeTouch) return;
    const text = activeTouch.subject
      ? `Subject: ${activeTouch.subject}\n\n${activeTouch.body || ''}`
      : activeTouch.body || '';
    navigator.clipboard.writeText(text);
    setCopiedKey(activeTouchKey);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getChannelIcon = (channel?: string) => {
    const lower = (channel || '').toLowerCase();
    if (lower.includes('linkedin')) return <MessageSquare className="w-3.5 h-3.5 text-blue-600" />;
    if (lower.includes('phone') || lower.includes('voice') || lower.includes('call')) {
      return <Phone className="w-3.5 h-3.5 text-purple-600" />;
    }
    return <Mail className="w-3.5 h-3.5 text-emerald-600" />;
  };

  const isEmailTouch = !activeTouch?.channel || activeTouch.channel.toLowerCase().includes('email');
  const mailtoHref =
    isEmailTouch && activeContact?.email && activeTouch
      ? `mailto:${encodeURIComponent(activeContact.email)}?subject=${encodeURIComponent(
          activeTouch.subject || ''
        )}&body=${encodeURIComponent(activeTouch.body || '')}`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Outreach Draft Review Queue"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex flex-col gap-3 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                  Outreach Draft Review Queue
                </h2>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
                  0 Auto-Sent
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Inspect, refine, and approve staged multi-touch outreach sequences across your Sales Pipeline before sending.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {counts.needsReview > 1 && (
                <button
                  type="button"
                  onClick={handleApproveAllDrafts}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve All ({counts.needsReview})</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close review queue"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Segmented Filter Strip */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl w-fit">
            {(
              [
                { id: 'all', label: 'All Accounts', count: counts.total },
                { id: 'needs_review', label: 'Needs Review', count: counts.needsReview },
                { id: 'approved', label: 'Approved', count: counts.approved },
                { id: 'no_draft', label: 'No Draft Yet', count: counts.noDraft },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Status Toast */}
        {statusNotice && (
          <div className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Split Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Queue List */}
          <div className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 overflow-y-auto max-h-52 md:max-h-none shrink-0 divide-y divide-slate-200/70">
            {sortedFilteredAccounts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No accounts match this filter.
              </div>
            ) : (
              sortedFilteredAccounts.map((acc) => {
                const status = getDraftStatus(acc);
                const isSelected = acc.id === selectedAccount?.id;
                const leadContact = ((acc as any).contacts || [])[0];
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-white shadow-2xs ring-1 ring-inset ring-slate-200'
                        : 'hover:bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs truncate ${isSelected ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                        {acc.name}
                      </span>
                      {status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Approved
                        </span>
                      ) : status === 'needs_review' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 shrink-0">
                          <Clock className="w-3 h-3" />
                          Review
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400 shrink-0">
                          No draft
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">
                        {leadContact ? `${leadContact.name} · ${leadContact.title}` : (acc as any).industry || 'Target Account'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>{acc.pipelineStage || 'Lead'}</span>
                      <span>${Math.round(((acc as any).estimatedACV || 0) / 1000)}k ACV</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Editor & Approval Pane */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white">
            {!selectedAccount ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
                <MailCheck className="w-8 h-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">Select an account to review</p>
                <p className="text-xs max-w-sm">
                  Choose any account from the queue on the left to inspect, edit, or approve its drafted outreach sequence.
                </p>
              </div>
            ) : (
              <>
                {/* Account & Recipient Bar */}
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/50 space-y-2.5 shrink-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                        {selectedAccount.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {selectedAccount.name}
                          </h3>
                          <span className="text-[11px] text-slate-500 truncate">
                            {(selectedAccount as any).domain || (selectedAccount as any).industry}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          <User className="w-3 h-3 text-slate-400 shrink-0" />
                          {contacts.length > 1 ? (
                            <select
                              value={activeContact?.id || ''}
                              onChange={(e) => {
                                setSelectedContactId(e.target.value);
                                setIsDirty(true);
                              }}
                              className="text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            >
                              {contacts.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} — {c.title} ({c.email})
                                </option>
                              ))}
                            </select>
                          ) : activeContact ? (
                            <span className="truncate">
                              <strong className="text-slate-700">{activeContact.name}</strong> · {activeContact.title} ({activeContact.email})
                            </span>
                          ) : (
                            <span>No aligned contact yet</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(selectedAccount.aiGtmBrief || selectedAccount.aiPitchAngle) && (
                        <button
                          type="button"
                          onClick={() => setShowBriefContext((v) => !v)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{showBriefContext ? 'Hide Brief' : 'View AI Brief'}</span>
                        </button>
                      )}
                      {touchKeys.length > 0 && (
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={handleGenerateDraftForAccount}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          title="Regenerate this account's 5-touch outreach sequence using its latest aligned persona and research brief"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Collapsible AI Brief & Pitch Angle Context */}
                  {showBriefContext && (selectedAccount.aiGtmBrief || selectedAccount.aiPitchAngle) && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1.5">
                      {selectedAccount.aiGtmBrief && (
                        <p className="text-slate-700 leading-relaxed">
                          <span className="font-bold text-slate-900">Strategic Brief: </span>
                          {selectedAccount.aiGtmBrief}
                        </p>
                      )}
                      {selectedAccount.aiPitchAngle && (
                        <p className="text-emerald-900 leading-relaxed italic">
                          <span className="font-bold not-italic text-emerald-800">Pitch Hook: </span>
                          "{selectedAccount.aiPitchAngle}"
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Editor Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {generateError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{generateError}</span>
                    </div>
                  )}

                  {touchKeys.length === 0 ? (
                    <div className="py-12 px-6 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 space-y-4 max-w-lg mx-auto">
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">
                          No outreach sequence drafted for {selectedAccount.name} yet
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Generate a tailored 5-touch sequence using {selectedAccount.name}'s aligned buyer persona and AI research brief. It will be staged here as an editable draft with zero messages sent.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={handleGenerateDraftForAccount}
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Drafting 5-Touch Sequence...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>Generate 5-Touch Outreach Draft</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Touch Switcher Bar — Wrapping, Zero Scrollbar */}
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
                        {touchKeys.map((key, idx) => {
                          const touch = draftCampaign[key] as TouchDraft;
                          const isActive = key === activeTouchKey;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setActiveTouchKey(key)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer border ${
                                isActive
                                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
                              }`}
                            >
                              {getChannelIcon(touch?.channel)}
                              <span>Touch {idx + 1}</span>
                              {touch?.channel && (
                                <span
                                  className={`text-[10px] font-normal ${
                                    isActive ? 'text-slate-300' : 'text-slate-400'
                                  }`}
                                >
                                  · {touch.channel.replace(' Script / Voicemail', '').replace(' Message', '')}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {activeTouch && (
                        <div className="space-y-4">
                          {/* Touch Meta + Quick Utilities */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-slate-600">
                              {getChannelIcon(activeTouch.channel)}
                              <span className="font-semibold text-slate-900">
                                {activeTouch.channel || 'Email'}
                              </span>
                              {activeTouch.timing && (
                                <>
                                  <span className="text-slate-300">·</span>
                                  <span className="text-slate-500">{activeTouch.timing}</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleCopyTouch}
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {copiedKey === activeTouchKey ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-emerald-700">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy Touch</span>
                                  </>
                                )}
                              </button>

                              {mailtoHref && (
                                <a
                                  href={mailtoHref}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors inline-flex items-center gap-1.5"
                                  title="Open this draft in your default email client to send manually"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Open in Mail App</span>
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Subject Line Editor (for Email touches) */}
                          {isEmailTouch && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-700">
                                  Subject Line
                                </label>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  {countWords(activeTouch.subject)} words
                                </span>
                              </div>
                              <input
                                type="text"
                                value={activeTouch.subject || ''}
                                onChange={(e) => handleTouchChange('subject', e.target.value)}
                                placeholder="Enter email subject line..."
                                className="w-full px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                              />
                            </div>
                          )}

                          {/* Body Copy Editor */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-semibold text-slate-700">
                                {isEmailTouch ? 'Email Copy' : `${activeTouch.channel || 'Message'} Script`}
                              </label>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {countWords(activeTouch.body)} words
                              </span>
                            </div>
                            <textarea
                              rows={10}
                              value={activeTouch.body || ''}
                              onChange={(e) => handleTouchChange('body', e.target.value)}
                              className="w-full px-3.5 py-3 text-sm text-slate-800 leading-relaxed bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-y"
                            />
                          </div>

                          {/* CRO Rationale */}
                          {activeTouch.croRationale && (
                            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold text-slate-800">CRO Strategy Note: </span>
                                {activeTouch.croRationale}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Sticky Review & Approval Footer */}
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentIndex <= 0}
                      onClick={() => {
                        if (currentIndex > 0) {
                          setSelectedAccountId(sortedFilteredAccounts[currentIndex - 1].id);
                        }
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {currentIndex >= 0 ? `${currentIndex + 1} / ${sortedFilteredAccounts.length}` : '0 / 0'}
                    </span>
                    <button
                      type="button"
                      disabled={currentIndex < 0 || currentIndex >= sortedFilteredAccounts.length - 1}
                      onClick={() => {
                        if (currentIndex >= 0 && currentIndex < sortedFilteredAccounts.length - 1) {
                          setSelectedAccountId(sortedFilteredAccounts[currentIndex + 1].id);
                        }
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {touchKeys.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {isDirty && (
                        <button
                          type="button"
                          onClick={handleSaveEdits}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Edits</span>
                        </button>
                      )}

                      {currentStatus === 'approved' ? (
                        <button
                          type="button"
                          onClick={() => handleToggleApprove(false)}
                          className="px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Approved (Undo)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleApprove(true)}
                          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isDirty ? 'Save & Approve Draft' : 'Approve & Next'}</span>
                        </button>
                      )}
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
