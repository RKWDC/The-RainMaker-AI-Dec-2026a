import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, Plus, ShieldCheck, Mail, CheckCircle2, 
  AlertTriangle, Copy, Check, ExternalLink, Sparkles, RefreshCw, 
  Edit3, Trash2, X, Star, Briefcase, Globe, Search, Loader2
} from 'lucide-react';
import { Investor, InvestorPartner, SmtpVerificationResult } from '../../types';
import InvestorLinkedInModal, { LinkedInIcon } from './InvestorLinkedInModal';
import SmtpHandshakeModal from '../customer/SmtpHandshakeModal';
import { db } from '../../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { safeJsonParse } from '../../lib/jsonUtils';

interface InvestorPartnerManagerProps {
  investor: Investor;
  onInvestorUpdated?: (updated: Investor) => void;
}

export default function InvestorPartnerManager({
  investor,
  onInvestorUpdated
}: InvestorPartnerManagerProps) {
  // Modal states for verification
  const [linkedInModalPartner, setLinkedInModalPartner] = useState<InvestorPartner | null>(null);
  const [smtpModalTarget, setSmtpModalTarget] = useState<{
    email: string;
    partnerName: string;
    partnerTitle?: string;
    autoStartDeepSearch?: boolean;
  } | null>(null);
  const [autoCheckingPartners, setAutoCheckingPartners] = useState(false);
  const autoCheckedInvestorRef = useRef<Set<string>>(new Set());

  // Add / Edit partner modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPartnerIdx, setEditingPartnerIdx] = useState<number | null>(null);
  const [partnerForm, setPartnerForm] = useState<Partial<InvestorPartner>>({
    name: '',
    title: 'General Partner',
    email: '',
    linkedInUrl: '',
    focusAreas: [],
    isLeadPartner: false,
    bio: ''
  });
  const [focusAreaInput, setFocusAreaInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Cached mailbox verifications
  const [verifiedMailboxes, setVerifiedMailboxes] = useState<Record<string, SmtpVerificationResult>>(() => {
    try {
      const raw = localStorage.getItem('rm_verified_mailboxes');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const partners = investor.partners || [];

  // Helper to extract domain from website
  const domain = investor.website
    ? investor.website.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
    : '';

  // Helper to predict an email if missing
  const getPredictedEmail = (partnerName: string) => {
    if (!domain) return '';
    const parts = partnerName.trim().toLowerCase().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return '';
    const first = parts[0].replace(/[^a-z]/g, '');
    const last = parts.length > 1 ? parts[parts.length - 1].replace(/[^a-z]/g, '') : '';

    if (investor.emailPattern) {
      const pattern = investor.emailPattern.toLowerCase();
      if (pattern.includes('{first}.{last}')) return `${first}.${last}@${domain}`;
      if (pattern.includes('{f}{last}')) return `${first.charAt(0)}${last}@${domain}`;
      if (pattern.includes('{first}')) return `${first}@${domain}`;
    }
    // Default standard venture syntax
    return `${first}@${domain}`;
  };

  // Save partners array to Firestore and notify parent
  const persistPartners = async (newPartners: InvestorPartner[]) => {
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'investors', investor.id), {
        partners: newPartners,
        lastCleanedUp: new Date().toISOString(),
        canonicalName: investor.canonicalName
      }, { merge: true });
      const updatedInv = { ...investor, partners: newPartners };
      if (onInvestorUpdated) {
        onInvestorUpdated(updatedInv);
      }
    } catch (err) {
      console.error('Failed to save partners:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Automatically check & enrich unverified partner emails when this investor card opens
  useEffect(() => {
    if (!investor?.id || partners.length === 0) return;
    if (autoCheckedInvestorRef.current.has(investor.id)) return;

    const contactsToCheck = partners.slice(0, 6).map((p, idx) => ({
      id: `p-${idx}`,
      name: p.name,
      title: p.title || '',
      email: (p.email || getPredictedEmail(p.name) || '').trim().toLowerCase(),
    }));

    const needsCheck = contactsToCheck.some((c) => !c.email || !verifiedMailboxes[c.email]);
    if (!needsCheck) {
      autoCheckedInvestorRef.current.add(investor.id);
      return;
    }

    autoCheckedInvestorRef.current.add(investor.id);
    let cancelled = false;
    setAutoCheckingPartners(true);

    (async () => {
      try {
        const res = await fetch('/api/contacts/auto-enrich-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: investor.canonicalName,
            domain,
            contacts: contactsToCheck,
          }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.success || !Array.isArray(data.results) || cancelled) return;

        const nextVerifications: Record<string, SmtpVerificationResult> = {};
        let anyPartnerUpgraded = false;
        const nextPartners = partners.map((p, idx) => {
          const item = data.results.find((r: any) => r.contactId === `p-${idx}`);
          if (!item) return p;
          if (item.finalEmail && item.verification) {
            nextVerifications[item.finalEmail.toLowerCase()] = item.verification;
          }
          if (item.autoUpdatedEmail && item.finalEmail && item.finalEmail !== p.email) {
            anyPartnerUpgraded = true;
            return {
              ...p,
              email: item.finalEmail,
              ...(!p.linkedInUrl && item.verifiedLinkedIn ? { linkedInUrl: item.verifiedLinkedIn } : {}),
            };
          }
          return p;
        });

        if (Object.keys(nextVerifications).length > 0 && !cancelled) {
          setVerifiedMailboxes((prev) => {
            const next = { ...prev, ...nextVerifications };
            try {
              localStorage.setItem('rm_verified_mailboxes', JSON.stringify(next));
            } catch {}
            return next;
          });
        }

        if (anyPartnerUpgraded && !cancelled) {
          await persistPartners(nextPartners);
        }
      } catch (err) {
        console.warn('Partner auto-enrichment skipped:', err);
      } finally {
        if (!cancelled) setAutoCheckingPartners(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [investor?.id, partners.length]);

  const handleOpenAdd = () => {
    setEditingPartnerIdx(null);
    setPartnerForm({
      name: '',
      title: 'General Partner',
      email: '',
      linkedInUrl: '',
      focusAreas: [],
      isLeadPartner: partners.length === 0,
      bio: ''
    });
    setFocusAreaInput('');
    setIsEditModalOpen(true);
  };

  const handleOpenEdit = (partner: InvestorPartner, idx: number) => {
    setEditingPartnerIdx(idx);
    setPartnerForm({ ...partner });
    setFocusAreaInput('');
    setIsEditModalOpen(true);
  };

  const handleDeletePartner = async (idx: number) => {
    const next = partners.filter((_, i) => i !== idx);
    await persistPartners(next);
  };

  const handleSavePartnerForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerForm.name?.trim()) return;

    let updatedList = [...partners];
    const newPartner: InvestorPartner = {
      name: partnerForm.name.trim(),
      title: partnerForm.title?.trim() || 'Investment Partner',
      email: partnerForm.email?.trim() || undefined,
      linkedInUrl: partnerForm.linkedInUrl?.trim() || undefined,
      linkedInVerified: partnerForm.linkedInVerified || false,
      linkedInConfidence: partnerForm.linkedInConfidence,
      focusAreas: partnerForm.focusAreas || [],
      isLeadPartner: !!partnerForm.isLeadPartner,
      bio: partnerForm.bio?.trim() || undefined
    };

    if (editingPartnerIdx !== null && editingPartnerIdx >= 0) {
      updatedList[editingPartnerIdx] = newPartner;
    } else {
      updatedList.push(newPartner);
    }

    await persistPartners(updatedList);
    setIsEditModalOpen(false);
  };

  const handleAddFocusArea = () => {
    if (!focusAreaInput.trim()) return;
    const areas = partnerForm.focusAreas || [];
    if (!areas.includes(focusAreaInput.trim())) {
      setPartnerForm({ ...partnerForm, focusAreas: [...areas, focusAreaInput.trim()] });
    }
    setFocusAreaInput('');
  };

  const handleRemoveFocusArea = (tag: string) => {
    const areas = partnerForm.focusAreas || [];
    setPartnerForm({ ...partnerForm, focusAreas: areas.filter(a => a !== tag) });
  };

  // AI Discover Partners
  const handleDiscoverPartnersWithAi = async () => {
    setIsDiscovering(true);
    try {
      const response = await fetch('/api/gemini/generate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Research real current active investment partners, general partners, or managing directors for the venture capital firm: "${investor.canonicalName}" (Website: "${investor.website || ''}", Headquarters: "${investor.headquarters}").
Find 2 to 4 real decision makers who lead deals at this firm.
Return ONLY valid JSON array of objects with keys:
- "name": string (real partner full name)
- "title": string (e.g. "Managing Partner", "General Partner", "Partner")
- "focusAreas": array of 2-3 sector strings (e.g. ["B2B SaaS", "AI"])
- "linkedInUrl": string (real LinkedIn profile URL if known, e.g. "https://www.linkedin.com/in/...")
- "isLeadPartner": boolean (true for the most prominent GP)
`
        })
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        console.warn('AI partner discovery returned error:', data.error || response.statusText);
        return;
      }
      const rawText = data.text || data.result || '';
      const parsed = safeJsonParse(rawText) || (rawText.match(/\[[\s\S]*\]/) ? safeJsonParse(rawText.match(/\[[\s\S]*\]/)![0]) : null);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const merged = [...partners];
          for (const item of parsed) {
            if (!merged.some(p => p.name.toLowerCase() === item.name.toLowerCase())) {
              const predictedEmail = getPredictedEmail(item.name);
              merged.push({
                name: item.name,
                title: item.title || 'General Partner',
                focusAreas: Array.isArray(item.focusAreas) ? item.focusAreas : ['Venture Capital'],
                linkedInUrl: item.linkedInUrl || undefined,
                email: predictedEmail || undefined,
                isLeadPartner: !!item.isLeadPartner
              });
            }
          }
        await persistPartners(merged);
      }
    } catch (err) {
      console.error('Failed to discover partners with AI:', err);
    } finally {
      setIsDiscovering(false);
    }
  };

  const handlePartnerLinkedInSaved = async (updated: InvestorPartner) => {
    const next = partners.map(p => p.name === updated.name ? updated : p);
    await persistPartners(next);
  };

  const handleCopyEmail = (emailStr: string) => {
    navigator.clipboard.writeText(emailStr);
    setCopiedEmail(emailStr);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  // Metrics
  const verifiedLinkedInCount = partners.filter(p => p.linkedInVerified || p.linkedInUrl).length;
  const verifiedMailboxesCount = partners.filter(p => {
    const em = p.email || getPredictedEmail(p.name);
    if (!em) return false;
    const v = verifiedMailboxes[em.toLowerCase()];
    return v?.status === 'DELIVERABLE' && v?.mailboxExists === true;
  }).length;

  return (
    <div className="space-y-6">
      {/* Top Banner / Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-5 text-white shadow-md border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-500/20 text-blue-300 rounded-xl border border-blue-400/30">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Key Decision Makers & Partners
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Verify authentic partner LinkedIn profiles and perform zero-send SMTP mailbox handshakes before sending outreach or warm intro requests.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDiscoverPartnersWithAi}
              disabled={isDiscovering}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
              title="Use AI to research active lead partners at this fund"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isDiscovering ? 'animate-spin' : 'text-blue-200'}`} />
              <span>{isDiscovering ? 'Researching Partners...' : 'AI Discover Partners'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-white/20 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Decision Maker</span>
            </button>
          </div>
        </div>

        {/* Status Metrics Strip */}
        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-3 gap-3 text-center">
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
            <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Decision Makers</span>
            <span className="text-base font-bold text-white font-mono">{partners.length}</span>
          </div>
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
            <span className="block text-[10px] uppercase tracking-wider text-blue-300 font-bold">LinkedIn On-File / Verified</span>
            <span className="text-base font-bold text-blue-300 font-mono">{verifiedLinkedInCount}</span>
          </div>
          <div className="bg-white/5 rounded-xl p-2.5 border border-white/5">
            <span className="block text-[10px] uppercase tracking-wider text-emerald-300 font-bold">Mailboxes Verified (250 OK)</span>
            <span className="text-base font-bold text-emerald-300 font-mono">{verifiedMailboxesCount}</span>
          </div>
        </div>
      </div>

      {/* Decision Makers List */}
      {partners.length === 0 ? (
        <div className="text-center py-12 px-4 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl space-y-3">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto border border-blue-200/60 shadow-2xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">No Decision Makers Indexed Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Add individual partners or click "AI Discover Partners" to automatically index GPs, Managing Directors, and lead partners for {investor.canonicalName}.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleDiscoverPartnersWithAi}
              disabled={isDiscovering}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-200" />
              <span>Discover Real Partners with AI</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Manually Add Partner</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {partners.map((partner, idx) => {
            const emailToTest = partner.email || getPredictedEmail(partner.name);
            const isPredictedEmail = !partner.email && !!emailToTest;
            const vResult = emailToTest ? verifiedMailboxes[emailToTest.toLowerCase()] : null;
            const initials = partner.name
              .split(/\s+/)
              .map(p => p[0])
              .join('')
              .toUpperCase()
              .slice(0, 2);

            return (
              <div
                key={partner.id || idx}
                className="bg-white rounded-2xl border border-slate-200/90 p-4.5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                {/* Partner Card Top Info */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold text-xs shadow-inner shrink-0">
                        {initials}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900">{partner.name}</h4>
                          {partner.isLeadPartner && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wide flex items-center gap-0.5">
                              <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                              Lead
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-medium">{partner.title || 'Investment Partner'}</p>
                      </div>
                    </div>

                    {/* Edit & Delete Controls */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(partner, idx)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                        title="Edit decision maker details"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePartner(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete decision maker"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Focus Areas */}
                  {partner.focusAreas && partner.focusAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {partner.focusAreas.map((area, aIdx) => (
                        <span
                          key={aIdx}
                          className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-medium rounded-md border border-slate-200"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Contact Channels: Email & LinkedIn Status */}
                  <div className="bg-slate-50/80 rounded-xl p-2.5 border border-slate-100 space-y-2 text-xs">
                    {/* Email display */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {emailToTest ? (
                          <span className="font-mono text-slate-700 truncate text-[11px]" title={emailToTest}>
                            {emailToTest}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">No email on file</span>
                        )}
                        {isPredictedEmail && (
                          <span className="text-[9px] bg-slate-200 text-slate-600 px-1 rounded uppercase font-semibold shrink-0">
                            Syntax Est.
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {emailToTest && (
                          <button
                            type="button"
                            onClick={() => handleCopyEmail(emailToTest)}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded transition-colors"
                            title="Copy email address"
                          >
                            {copiedEmail === emailToTest ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        {/* Deliverability Badge */}
                        {vResult && (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                            vResult.status === 'DELIVERABLE' || vResult.mailboxExists
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : vResult.status === 'INVALID' || vResult.mailboxExists === false
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}>
                            {vResult.status === 'DELIVERABLE' || vResult.mailboxExists ? (
                              <>
                                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                <span>250 OK</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
                                <span>550 Invalid</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* LinkedIn display */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/50">
                      <div className="flex items-center gap-1.5 truncate">
                        <LinkedInIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        {partner.linkedInUrl ? (
                          <a
                            href={partner.linkedInUrl.startsWith('http') ? partner.linkedInUrl : `https://${partner.linkedInUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline truncate text-[11px] font-mono flex items-center gap-1"
                          >
                            <span className="truncate">{partner.linkedInUrl.replace(/^https?:\/\/(www\.)?linkedin\.com\//, '')}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">No profile URL linked</span>
                        )}
                      </div>

                      {partner.linkedInVerified && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 shrink-0">
                          Verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Dual Verification Action Buttons: LinkedIn Validation & SMTP Mailbox Handshake */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setLinkedInModalPartner(partner)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                      partner.linkedInVerified
                        ? 'bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                    title="Search live web to find and verify the real LinkedIn profile URL for this partner"
                  >
                    <LinkedInIcon className="w-3.5 h-3.5 text-blue-400" />
                    <span>{partner.linkedInVerified ? 'Inspect LinkedIn' : 'Validate LinkedIn'}</span>
                  </button>

                  {emailToTest ? (() => {
                    const vTier = vResult?.intelligence?.confidenceTier;
                    const vScore = vResult?.intelligence?.confidenceScore;
                    const isHigh = vTier === 'HIGH' || (vResult?.status === 'DELIVERABLE' && vResult?.mailboxExists === true);
                    const isInvalid = vTier === 'INVALID' || vResult?.status === 'INVALID' || vResult?.mailboxExists === false;
                    const needsDeepSearch = Boolean(
                      vResult && !isHigh && (isInvalid || vTier === 'LOW' || (typeof vScore === 'number' && vScore < 75))
                    );

                    return (
                      <button
                        type="button"
                        onClick={() => setSmtpModalTarget({
                          email: emailToTest,
                          partnerName: partner.name,
                          partnerTitle: partner.title,
                          autoStartDeepSearch: needsDeepSearch,
                        })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                          isHigh
                            ? 'bg-emerald-100/70 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : needsDeepSearch
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                        title={needsDeepSearch ? 'Low confidence — click to search live web for the actual email' : 'Verify email deliverability & corporate pattern'}
                      >
                        {autoCheckingPartners && !vResult ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-300" />
                        ) : needsDeepSearch ? (
                          <Search className="w-3.5 h-3.5 text-indigo-100" />
                        ) : (
                          <ShieldCheck className={`w-3.5 h-3.5 ${isHigh ? 'text-emerald-600' : 'text-emerald-400'}`} />
                        )}
                        <span>
                          {autoCheckingPartners && !vResult
                            ? 'Checking Email...'
                            : isHigh
                            ? `Verified (${vScore ?? 96}%)`
                            : needsDeepSearch
                            ? 'Find Actual Email'
                            : 'Verify Email'}
                        </span>
                      </button>
                    );
                  })() : (
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(partner, idx)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                      <span>+ Add Email</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Partner Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold">
                  {editingPartnerIdx !== null ? 'Edit Decision Maker' : 'Add Decision Maker / Partner'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePartnerForm} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={partnerForm.name || ''}
                  onChange={e => setPartnerForm({ ...partnerForm, name: e.target.value })}
                  placeholder="e.g. Roelof Botha"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Title / Role
                </label>
                <input
                  type="text"
                  value={partnerForm.title || ''}
                  onChange={e => setPartnerForm({ ...partnerForm, title: e.target.value })}
                  placeholder="e.g. General Partner, Managing Director"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Direct Email Address
                </label>
                <input
                  type="email"
                  value={partnerForm.email || ''}
                  onChange={e => setPartnerForm({ ...partnerForm, email: e.target.value })}
                  placeholder={`e.g. partner@${domain || 'venturefund.com'}`}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  LinkedIn Profile URL
                </label>
                <input
                  type="text"
                  value={partnerForm.linkedInUrl || ''}
                  onChange={e => setPartnerForm({ ...partnerForm, linkedInUrl: e.target.value })}
                  placeholder="https://www.linkedin.com/in/partner-slug"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Focus Verticals & Sectors
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={focusAreaInput}
                    onChange={e => setFocusAreaInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddFocusArea(); } }}
                    placeholder="e.g. AI / ML, B2B SaaS"
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddFocusArea}
                    className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold"
                  >
                    Add
                  </button>
                </div>
                {partnerForm.focusAreas && partnerForm.focusAreas.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {partnerForm.focusAreas.map(tag => (
                      <span key={tag} className="bg-blue-50 border border-blue-200 text-blue-800 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium">
                        {tag}
                        <button type="button" onClick={() => handleRemoveFocusArea(tag)} className="hover:text-rose-600">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="leadPartnerCheck"
                  checked={!!partnerForm.isLeadPartner}
                  onChange={e => setPartnerForm({ ...partnerForm, isLeadPartner: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <label htmlFor="leadPartnerCheck" className="text-slate-800 font-medium">
                  Flag as Primary / Lead Partner for this fund
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold shadow-xs transition-colors"
                >
                  {isSaving ? 'Saving...' : 'Save Decision Maker'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LinkedIn Profile Live Verification Modal */}
      {linkedInModalPartner && (
        <InvestorLinkedInModal
          isOpen={!!linkedInModalPartner}
          onClose={() => setLinkedInModalPartner(null)}
          partner={linkedInModalPartner}
          investorName={investor.canonicalName}
          website={investor.website}
          onSavePartner={handlePartnerLinkedInSaved}
        />
      )}

      {/* SMTP Mailbox Verification Handshake Modal */}
      {smtpModalTarget && (
        <SmtpHandshakeModal
          isOpen={!!smtpModalTarget}
          onClose={() => setSmtpModalTarget(null)}
          email={smtpModalTarget.email}
          contactName={smtpModalTarget.partnerName}
          contactTitle={smtpModalTarget.partnerTitle}
          companyName={investor.canonicalName}
          domain={domain}
          initialResult={verifiedMailboxes[smtpModalTarget.email.toLowerCase()] || null}
          autoStartDeepSearch={Boolean(smtpModalTarget.autoStartDeepSearch)}
          onVerified={(verifiedEmail, verificationResult) => {
            setVerifiedMailboxes(prev => {
              const next = { ...prev, [verifiedEmail.toLowerCase()]: verificationResult };
              try {
                localStorage.setItem('rm_verified_mailboxes', JSON.stringify(next));
              } catch (e) {
                console.warn('Failed to save verified mailbox cache', e);
              }
              return next;
            });
          }}
          onApplySuggestedEmail={async (newEmail) => {
            const targetName = smtpModalTarget.partnerName;
            const next = partners.map(p =>
              p.name === targetName ? { ...p, email: newEmail } : p
            );
            await persistPartners(next);
            setSmtpModalTarget(prev => prev ? { ...prev, email: newEmail, autoStartDeepSearch: false } : null);
          }}
          onUpdateContact={async (updates) => {
            const targetName = smtpModalTarget.partnerName;
            const next = partners.map(p =>
              p.name === targetName
                ? {
                    ...p,
                    ...(updates.email ? { email: updates.email } : {}),
                    ...(updates.name ? { name: updates.name } : {}),
                    ...(updates.title ? { title: updates.title } : {}),
                    ...(updates.linkedIn ? { linkedInUrl: updates.linkedIn } : {}),
                  }
                : p
            );
            await persistPartners(next);
            setSmtpModalTarget(prev => prev ? {
              ...prev,
              email: updates.email || prev.email,
              partnerName: updates.name || prev.partnerName,
              partnerTitle: updates.title || prev.partnerTitle,
              autoStartDeepSearch: false,
            } : null);
          }}
        />
      )}
    </div>
  );
}
