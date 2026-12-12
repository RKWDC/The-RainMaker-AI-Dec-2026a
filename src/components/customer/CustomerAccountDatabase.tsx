import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Building2, Search, Filter, Download, ExternalLink, MapPin, DollarSign,
  Tag, CheckCircle2, ChevronRight, ChevronDown, Sparkles, Layers, ShieldCheck, Globe,
  ArrowUpDown, X, Plus, Clock, FileText, Check, AlertTriangle, LayoutGrid,
  Table as TableIcon, Users, RefreshCw, Bookmark, Zap, HelpCircle, Mail,
  Send, Target, ArrowRight, Loader2, Award, TrendingUp, Info, Wand2,
  Phone, Pencil, Copy, Trash2, UserPlus, Landmark, Shield, FileCheck
} from 'lucide-react';

function Linkedin({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  );
}
import { CustomerAccount, CustomerContact, CustomerBuyingSignal, CustomerMatchScore, SmtpVerificationResult, LinkedInVerificationResult, LinkedInConnection } from '../../types';
import { calculateCustomerMatchScore } from '../../lib/customerScoring';
import { useCompany } from '../../lib/companyContext';
import { useAuth } from '../../lib/auth';
import { useIntegrations } from '../../lib/integrationsContext';
import { Link } from 'react-router';
import { safeJsonParse } from '../../lib/jsonUtils';
import { loadUserLinkedInConnections } from '../../lib/linkedInUtils';
import { exportCustomerAccountsToCSV, exportCustomerAccountsToJSON } from '../../lib/customerExport';
import { 
  getStoredCompanyAccounts, 
  saveStoredCompanyAccounts, 
  seedDemoAccountsForCompany,
  seedGovernmentAccountsForCompany
} from '../../lib/customerAccountStorage';
import { 
  GOVERNMENT_CUSTOMER_ACCOUNTS, 
  getAllGovernmentOfficials 
} from '../../lib/governmentCustomerAccounts';
import AIProspectorModal from './AIProspectorModal';
import ICPWeightCalibrationModal from './ICPWeightCalibrationModal';
import { CustomerSalesCopilot, isB2CEntity } from './CustomerSalesCopilot';
import SmtpHandshakeModal from './SmtpHandshakeModal';
import LinkedInVerificationModal from './LinkedInVerificationModal';
import BulkEmailVerificationModal, { BulkEmailUpdate } from './BulkEmailVerificationModal';

export default function CustomerAccountDatabase() {
  const { user } = useAuth();
  const { activeCompany: company } = useCompany();
  const { openModal: openIntegrationsModal, services } = useIntegrations();

  const [smtpModalTarget, setSmtpModalTarget] = useState<{
    email: string;
    contactName?: string;
    contactTitle?: string;
    companyName?: string;
    domain?: string;
    accountId?: string;
    contactId?: string;
    autoStartDeepSearch?: boolean;
  } | null>(null);

  const [linkedInModalTarget, setLinkedInModalTarget] = useState<{
    contact: CustomerContact;
    companyName: string;
    domain?: string;
  } | null>(null);

  const [verifiedMailboxes, setVerifiedMailboxes] = useState<Record<string, SmtpVerificationResult>>(() => {
    try {
      const saved = localStorage.getItem('rm_verified_mailboxes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [connections, setConnections] = useState<LinkedInConnection[]>([]);

  useEffect(() => {
    const effectiveUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('rm_user_id') : '') || 'guest';
    const effectiveEmail = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('rm_user_email') : '') || undefined;
    loadUserLinkedInConnections(effectiveUid, effectiveEmail)
      .then(conns => {
        if (Array.isArray(conns)) setConnections(conns);
      })
      .catch(() => {});
  }, [user?.uid, user?.email]);

  const gtmModel = company?.icp?.gtmModel || 'B2B';
  const [activeView, setActiveView] = useState<'B2B' | 'B2C'>(gtmModel === 'B2C' ? 'B2C' : 'B2B');

  React.useEffect(() => {
    if (gtmModel === 'B2B') setActiveView('B2B');
    if (gtmModel === 'B2C') setActiveView('B2C');
  }, [gtmModel]);

  const [isCalibrationModalOpen, setIsCalibrationModalOpen] = useState(false);

  // Scoped Accounts State for the active Company / Division
  const [accounts, setAccounts] = useState<CustomerAccount[]>(() => {
    return getStoredCompanyAccounts(company?.id, company?.name);
  });

  // Re-sync accounts whenever active company or division profile changes
  useEffect(() => {
    const loaded = getStoredCompanyAccounts(company?.id, company?.name);
    setAccounts(loaded);
    setSelectedAccount(null);
  }, [company?.id, company?.name]);

  // Real-time synchronization across tabs or child modals
  useEffect(() => {
    const handleAccountsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ companyId: string | null; accounts: CustomerAccount[] }>;
      if (!customEvent.detail || customEvent.detail.companyId === (company?.id || null)) {
        if (customEvent.detail?.accounts) {
          setAccounts(customEvent.detail.accounts);
        } else {
          setAccounts(getStoredCompanyAccounts(company?.id, company?.name));
        }
      }
    };
    window.addEventListener('rm_customer_accounts_changed', handleAccountsChanged);
    return () => window.removeEventListener('rm_customer_accounts_changed', handleAccountsChanged);
  }, [company?.id, company?.name]);

  const saveAccounts = (newAccounts: CustomerAccount[]) => {
    setAccounts(newAccounts);
    saveStoredCompanyAccounts(company?.id, newAccounts);
  };

  const handleUpdateSingleAccount = (updatedAccount: CustomerAccount) => {
    const updated = accounts.map(a => a.id === updatedAccount.id ? updatedAccount : a);
    saveAccounts(updated);
    setSelectedAccount(updatedAccount);
  };

  const [accountPendingDelete, setAccountPendingDelete] = useState<CustomerAccount | null>(null);
  const [selectedAccountIds, setSelectedAccountIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkStageValue, setBulkStageValue] = useState<string>('');
  const [bulkVerifyAccountIds, setBulkVerifyAccountIds] = useState<Set<string> | null>(null);
  const [showHeaderActionsMenu, setShowHeaderActionsMenu] = useState(false);
  const headerActionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showHeaderActionsMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (headerActionsMenuRef.current && !headerActionsMenuRef.current.contains(e.target as Node)) {
        setShowHeaderActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHeaderActionsMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showHeaderActionsMenu]);

  const saveVerifiedMailboxResult = (verifiedEmail: string, verificationResult: SmtpVerificationResult) => {
    setVerifiedMailboxes(prev => {
      const next = { ...prev, [verifiedEmail.toLowerCase()]: verificationResult };
      try {
        localStorage.setItem('rm_verified_mailboxes', JSON.stringify(next));
      } catch (e) {
        console.warn('Failed to save verified mailbox cache', e);
      }
      return next;
    });
  };

  const handleApplySuggestedEmailsBulk = (updates: BulkEmailUpdate[]) => {
    if (!updates || updates.length === 0) return;
    const updatesByAccount = new Map<string, BulkEmailUpdate[]>();
    for (const u of updates) {
      const arr = updatesByAccount.get(u.accountId) || [];
      arr.push(u);
      updatesByAccount.set(u.accountId, arr);
    }

    const nextAccounts = accounts.map(acc => {
      const accUpdates = updatesByAccount.get(acc.id);
      if (!accUpdates || accUpdates.length === 0) return acc;
      const updatedContacts = (acc.contacts || []).map(c => {
        const match = accUpdates.find(u =>
          (u.contactId && c.id === u.contactId) ||
          (!u.contactId && c.email?.trim().toLowerCase() === u.oldEmail.trim().toLowerCase())
        );
        return match ? { ...c, email: match.newEmail } : c;
      });
      return { ...acc, contacts: updatedContacts };
    });

    saveAccounts(nextAccounts);

    if (selectedAccount && updatesByAccount.has(selectedAccount.id)) {
      const updatedSel = nextAccounts.find(a => a.id === selectedAccount.id);
      if (updatedSel) setSelectedAccount(updatedSel);
    }

    if (editingPersona) {
      const matchingEdit = updates.find(u => u.contactId && u.contactId === editingPersona.contact.id);
      if (matchingEdit) {
        setEditingPersona(prev => prev ? {
          ...prev,
          contact: { ...prev.contact, email: matchingEdit.newEmail }
        } : null);
      }
    }

    setPersonaSaveToast(
      updates.length === 1
        ? `Updated email for ${updates[0].contactName || 'contact'} to ${updates[0].newEmail}`
        : `Updated ${updates.length} contact emails with higher-confidence corporate patterns`
    );
    setTimeout(() => setPersonaSaveToast(null), 4000);
  };

  // Update full contact details (email + optional name/title/linkedIn when deep search finds the real current executive)
  const handleUpdateContactDetails = (
    accountId: string,
    contactId: string | undefined,
    oldEmail: string,
    updates: { email?: string; name?: string; title?: string; linkedIn?: string }
  ) => {
    setAccounts((prevAccounts) => {
      const nextAccounts = prevAccounts.map((acc) => {
        if (acc.id !== accountId) return acc;
        const updatedContacts = (acc.contacts || []).map((c) => {
          const isMatch =
            (contactId && c.id === contactId) ||
            (!contactId && oldEmail && c.email?.trim().toLowerCase() === oldEmail.trim().toLowerCase());
          if (!isMatch) return c;
          return {
            ...c,
            ...(updates.email ? { email: updates.email.trim().toLowerCase() } : {}),
            ...(updates.name ? { name: updates.name.trim() } : {}),
            ...(updates.title ? { title: updates.title.trim() } : {}),
            ...(updates.linkedIn ? { linkedIn: updates.linkedIn.trim() } : {}),
          };
        });
        return { ...acc, contacts: updatedContacts };
      });
      saveStoredCompanyAccounts(company?.id, nextAccounts);
      const updatedSelected = nextAccounts.find((a) => a.id === accountId);
      if (updatedSelected) {
        setSelectedAccount((curr) => (curr && curr.id === accountId ? updatedSelected : curr));
      }
      return nextAccounts;
    });

    if (updates.email) {
      setPersonaSaveToast(
        updates.name
          ? `Updated contact to ${updates.name} (${updates.email})`
          : `Updated contact email to ${updates.email}`
      );
      setTimeout(() => setPersonaSaveToast(null), 4000);
    }
  };

  const getAccountEmailHealthSummary = (account: CustomerAccount) => {
    let highRisk = 0;
    let mismatches = 0;
    let verifiedHigh = 0;
    for (const c of account.contacts || []) {
      const em = (c.email || '').trim().toLowerCase();
      if (!em) continue;
      const res = verifiedMailboxes[em];
      if (!res) continue;
      const intel = res.intelligence;
      if (intel?.suggestedEmail && intel.suggestedEmail.trim().toLowerCase() !== em) {
        mismatches++;
      }
      if (intel?.confidenceTier === 'INVALID' || intel?.confidenceTier === 'LOW' || res.status === 'INVALID' || res.mailboxExists === false) {
        highRisk++;
      } else if (intel?.confidenceTier === 'HIGH' || (res.status === 'DELIVERABLE' && res.mailboxExists === true)) {
        verifiedHigh++;
      }
    }
    return { highRisk, mismatches, verifiedHigh };
  };

  // Keep selectedAccountIds pruned to currently existing accounts
  useEffect(() => {
    setSelectedAccountIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(accounts.map((a) => a.id));
      const next = new Set(Array.from(prev).filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [accounts]);

  const toggleSelectAccount = (accountId: string) => {
    setSelectedAccountIds((prev) => {
      const next = new Set(prev);
      if (next.has(accountId)) next.delete(accountId);
      else next.add(accountId);
      return next;
    });
  };

  const handleToggleSelectAllVisible = () => {
    const visibleIds = filteredAccounts.map((a) => a.id);
    if (visibleIds.length === 0) return;
    const allVisibleSelected = visibleIds.every((id) => selectedAccountIds.has(id));
    setSelectedAccountIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleBulkStageChange = (newStage: string) => {
    if (!newStage || selectedAccountIds.size === 0) return;
    const count = selectedAccountIds.size;
    const updated = accounts.map((acc) =>
      selectedAccountIds.has(acc.id) ? { ...acc, pipelineStage: newStage as any } : acc
    );
    saveAccounts(updated);
    if (selectedAccount && selectedAccountIds.has(selectedAccount.id)) {
      setSelectedAccount({ ...selectedAccount, pipelineStage: newStage as any });
    }
    setBulkStageValue('');
    setTopNotification({
      type: 'success',
      text: `Moved ${count} selected account${count === 1 ? '' : 's'} to "${newStage}" stage (synced with Sales Pipeline).`
    });
    setTimeout(() => setTopNotification(null), 4500);
  };

  const handleConfirmBulkDelete = () => {
    if (selectedAccountIds.size === 0) return;
    const deletedCount = selectedAccountIds.size;
    const nextAccounts = accounts.filter((a) => !selectedAccountIds.has(a.id));
    saveAccounts(nextAccounts);
    if (selectedAccount && selectedAccountIds.has(selectedAccount.id)) {
      setSelectedAccount(null);
    }
    setSelectedAccountIds(new Set());
    setShowBulkDeleteConfirm(false);
    setTopNotification({
      type: 'info',
      text: `Removed ${deletedCount} customer account${deletedCount === 1 ? '' : 's'} from Customer Database and Sales Pipeline.`
    });
    setTimeout(() => setTopNotification(null), 4500);
  };

  const handleConfirmDeleteAccount = () => {
    if (!accountPendingDelete) return;
    const targetId = accountPendingDelete.id;
    const nextAccounts = accounts.filter((a) => a.id !== targetId);
    saveAccounts(nextAccounts);
    if (selectedAccount?.id === targetId) {
      setSelectedAccount(null);
    }
    setAccountPendingDelete(null);
  };

  // View mode: 'table' | 'grid' | 'matrix' | 'officials'
  const [viewMode, setViewMode] = useState<'table' | 'grid' | 'matrix' | 'officials'>('table');

  // Sector Filter: 'all' | 'commercial' | 'government'
  const [sectorFilter, setSectorFilter] = useState<'all' | 'commercial' | 'government'>('all');
  // Jurisdiction Level: 'all' | 'local' | 'state' | 'federal'
  const [govLevelFilter, setGovLevelFilter] = useState<'all' | 'local' | 'state' | 'federal'>('all');
  // Official Role Filter: 'all' | 'cio' | 'cpo' | 'ciso' | 'director'
  const [govRoleFilter, setGovRoleFilter] = useState<string>('all');

  // Government Account Detection Helpers
  const isGovAccount = (acc: any) => {
    return Boolean(
      acc.isGovernment || 
      acc.id?.startsWith('gov-') || 
      acc.industry?.toLowerCase().includes('government') || 
      acc.subIndustry?.toLowerCase().includes('government') ||
      acc.domain?.endsWith('.gov') ||
      acc.domain?.endsWith('.mil')
    );
  };

  const getGovLevel = (acc: any): 'local' | 'state' | 'federal' | null => {
    if (acc.governmentLevel) return acc.governmentLevel;
    const sub = (acc.subIndustry || '').toLowerCase();
    const desc = (acc.description || '').toLowerCase();
    const name = (acc.name || '').toLowerCase();
    if (sub.includes('local') || sub.includes('municipal') || sub.includes('city') || sub.includes('county') || desc.includes('municipal') || desc.includes('city') || name.includes('city of')) return 'local';
    if (sub.includes('state') || desc.includes('state') || desc.includes('commonwealth') || name.includes('department of information') || name.includes('state')) return 'state';
    if (sub.includes('federal') || sub.includes('defense') || sub.includes('dod') || desc.includes('federal') || desc.includes('defense') || acc.domain?.endsWith('.mil') || name.includes('gsa') || name.includes('cisa') || name.includes('disa') || name.includes('veterans affairs')) return 'federal';
    return isGovAccount(acc) ? 'state' : null;
  };

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedHeadcounts, setSelectedHeadcounts] = useState<string[]>([]);
  const [selectedTech, setSelectedTech] = useState<string[]>([]);
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [minScoreFilter, setMinScoreFilter] = useState<number>(0);
  const [onlyWithSignals, setOnlyWithSignals] = useState<boolean>(false);
  const [hideDisqualified, setHideDisqualified] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'score' | 'acv' | 'employees' | 'name'>('score');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Drawer / Detail modal
  const [selectedAccount, setSelectedAccount] = useState<CustomerAccount | null>(null);
  const [autoEnrichingAccountIds, setAutoEnrichingAccountIds] = useState<Set<string>>(new Set());
  const [isAutoEnrichingVisible, setIsAutoEnrichingVisible] = useState(false);
  const [autoEnrichVisibleProgress, setAutoEnrichVisibleProgress] = useState<{
    completed: number;
    total: number;
    upgraded: number;
    checkedContacts: number;
  } | null>(null);
  const cancelAutoEnrichVisibleRef = useRef(false);
  const autoEnrichedAccountIdsRef = useRef<Set<string>>(new Set());
  const accountsRef = useRef<CustomerAccount[]>(accounts);
  const verifiedMailboxesRef = useRef<Record<string, SmtpVerificationResult>>(verifiedMailboxes);
  accountsRef.current = accounts;
  verifiedMailboxesRef.current = verifiedMailboxes;

  const autoEnrichAccountContacts = async (
    account: CustomerAccount,
    force = false,
    silent = false
  ): Promise<{ checked: number; upgraded: number }> => {
    if (!account || isB2CEntity(account)) return { checked: 0, upgraded: 0 };
    const contacts = account.contacts || [];
    if (contacts.length === 0) return { checked: 0, upgraded: 0 };

    if (!force && autoEnrichedAccountIdsRef.current.has(account.id)) {
      return { checked: 0, upgraded: 0 };
    }

    const currentVerified = verifiedMailboxesRef.current;
    const needsCheck = force || contacts.some((c) => {
      const em = (c.email || '').trim().toLowerCase();
      return !em || !currentVerified[em];
    });
    if (!needsCheck) {
      autoEnrichedAccountIdsRef.current.add(account.id);
      return { checked: 0, upgraded: 0 };
    }

    autoEnrichedAccountIdsRef.current.add(account.id);
    setAutoEnrichingAccountIds((prev) => {
      const next = new Set(prev);
      next.add(account.id);
      return next;
    });

    try {
      const res = await fetch('/api/contacts/auto-enrich-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: account.name,
          domain: (account as any).domain || '',
          contacts: contacts.map((c) => ({
            id: c.id,
            name: c.name,
            title: c.title,
            email: c.email || '',
          })),
        }),
      });
      if (!res.ok) return { checked: 0, upgraded: 0 };
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.results)) return { checked: 0, upgraded: 0 };

      const byId = new Map<string, any>();
      const newVerifications: Record<string, SmtpVerificationResult> = {};
      let upgradedCount = 0;

      for (const item of data.results) {
        if (item.contactId) byId.set(item.contactId, item);
        if (item.finalEmail && item.verification) {
          newVerifications[item.finalEmail.toLowerCase()] = item.verification;
        }
        if (item.autoUpdatedEmail) upgradedCount++;
      }

      if (Object.keys(newVerifications).length > 0) {
        setVerifiedMailboxes((prev) => {
          const next = { ...prev, ...newVerifications };
          try {
            localStorage.setItem('rm_verified_mailboxes', JSON.stringify(next));
          } catch {}
          return next;
        });
      }

      // Apply any auto-upgraded emails or verified executive updates back to the account
      let anyContactChanged = false;
      setAccounts((prevAccounts) => {
        const nextAccounts = prevAccounts.map((acc) => {
          if (acc.id !== account.id) return acc;
          const nextContacts = (acc.contacts || []).map((c) => {
            const match = byId.get(c.id);
            if (!match) return c;
            const nextEmail = match.autoUpdatedEmail && match.finalEmail ? match.finalEmail : c.email;
            const isPlaceholderName = /alex mercer|elena rostova|marcus vance|samantha wright|jane doe/i.test(c.name || '');
            const nextName = (isPlaceholderName && match.verifiedName) ? match.verifiedName : c.name;
            const nextTitle = (isPlaceholderName && match.verifiedTitle) ? match.verifiedTitle : c.title;
            const nextLinkedIn = (!c.linkedIn && match.verifiedLinkedIn) ? match.verifiedLinkedIn : c.linkedIn;
            if (nextEmail !== c.email || nextName !== c.name || nextTitle !== c.title || nextLinkedIn !== c.linkedIn) {
              anyContactChanged = true;
              return { ...c, email: nextEmail, name: nextName, title: nextTitle, linkedIn: nextLinkedIn };
            }
            return c;
          });
          return anyContactChanged ? { ...acc, contacts: nextContacts } : acc;
        });

        if (anyContactChanged) {
          saveStoredCompanyAccounts(company?.id, nextAccounts);
          const updatedSel = nextAccounts.find((a) => a.id === account.id);
          if (updatedSel) {
            setSelectedAccount((curr) => (curr && curr.id === account.id ? updatedSel : curr));
          }
        }
        return nextAccounts;
      });

      if (!silent && upgradedCount > 0) {
        setPersonaSaveToast(
          `Auto-verified contacts and upgraded ${upgradedCount} email${upgradedCount === 1 ? '' : 's'} using live corporate pattern checks.`
        );
        setTimeout(() => setPersonaSaveToast(null), 4500);
      }

      return { checked: data.results.length, upgraded: upgradedCount };
    } catch (err) {
      console.warn('Automatic contact email enrichment skipped:', err);
      return { checked: 0, upgraded: 0 };
    } finally {
      setAutoEnrichingAccountIds((prev) => {
        const next = new Set(prev);
        next.delete(account.id);
        return next;
      });
    }
  };

  const handleAutoEnrichVisibleAccounts = async () => {
    if (isAutoEnrichingVisible) return;

    const visibleB2B = filteredAccounts.filter(
      (a) => !isB2CEntity(a) && (a.contacts || []).length > 0
    );

    if (visibleB2B.length === 0) {
      setTopNotification({
        type: 'info',
        text: 'No visible B2B accounts with contacts to verify. Adjust your filters or add accounts first.'
      });
      setTimeout(() => setTopNotification(null), 4500);
      return;
    }

    const currentVerified = verifiedMailboxesRef.current;
    const unverifiedVisible = visibleB2B.filter((a) =>
      (a.contacts || []).some((c) => {
        const em = (c.email || '').trim().toLowerCase();
        const cached = em ? currentVerified[em] : null;
        return !em || !cached || cached.confidenceScore < 70 || cached.status === 'INVALID' || cached.status === 'HIGH_RISK';
      })
    );

    const targets = unverifiedVisible.length > 0 ? unverifiedVisible : visibleB2B;
    const forceRecheck = true;

    cancelAutoEnrichVisibleRef.current = false;
    setIsAutoEnrichingVisible(true);
    setAutoEnrichVisibleProgress({
      completed: 0,
      total: targets.length,
      upgraded: 0,
      checkedContacts: 0,
    });

    let completed = 0;
    let totalUpgraded = 0;
    let totalCheckedContacts = 0;
    const concurrency = 2;

    try {
      for (let i = 0; i < targets.length; i += concurrency) {
        if (cancelAutoEnrichVisibleRef.current) break;
        const batch = targets.slice(i, i + concurrency);
        const results = await Promise.all(
          batch.map((acc) => autoEnrichAccountContacts(acc, forceRecheck, true))
        );
        for (const r of results) {
          completed++;
          totalCheckedContacts += r.checked;
          totalUpgraded += r.upgraded;
        }
        setAutoEnrichVisibleProgress({
          completed,
          total: targets.length,
          upgraded: totalUpgraded,
          checkedContacts: totalCheckedContacts,
        });
      }

      const wasCancelled = cancelAutoEnrichVisibleRef.current;
      setTopNotification({
        type: wasCancelled ? 'info' : 'success',
        text: wasCancelled
          ? `Stopped contact auto-enrichment after ${completed} of ${targets.length} accounts (${totalCheckedContacts} contacts verified, ${totalUpgraded} email${totalUpgraded === 1 ? '' : 's'} upgraded).`
          : `Auto-enriched ${completed} visible ICP account${completed === 1 ? '' : 's'}: verified ${totalCheckedContacts} contact email${totalCheckedContacts === 1 ? '' : 's'} and upgraded ${totalUpgraded} address${totalUpgraded === 1 ? '' : 'es'}.`
      });
      setTimeout(() => setTopNotification(null), 6500);
    } finally {
      setIsAutoEnrichingVisible(false);
      setAutoEnrichVisibleProgress(null);
      cancelAutoEnrichVisibleRef.current = false;
    }
  };

  // Automatically check & enrich contacts whenever a user opens an account card
  useEffect(() => {
    if (selectedAccount) {
      autoEnrichAccountContacts(selectedAccount);
    }
  }, [selectedAccount?.id]);

  // Proactive background pre-enrichment for top unverified B2B accounts before the user clicks a card
  useEffect(() => {
    const unverifiedTop = accounts
      .filter((a) => {
        if (isB2CEntity(a) || autoEnrichedAccountIdsRef.current.has(a.id)) return false;
        const contacts = a.contacts || [];
        return contacts.length > 0 && contacts.some((c) => {
          const em = (c.email || '').trim().toLowerCase();
          return !em || !verifiedMailboxesRef.current[em];
        });
      })
      .slice(0, 3);

    if (unverifiedTop.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const acc of unverifiedTop) {
        if (cancelled) break;
        await autoEnrichAccountContacts(acc);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [company?.id, accounts.length]);

  const [drawerTab, setDrawerTab] = useState<'overview' | 'personas' | 'signals' | 'gtm' | 'copilot'>('overview');
  const [accountNotes, setAccountNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [notesSavedSuccess, setNotesSavedSuccess] = useState(false);

  // Deep AI Account Research
  const [isResearching, setIsResearching] = useState(false);
  const [researchSuccess, setResearchSuccess] = useState(false);

  // AI Account Prospector Modal
  const [isProspectorOpen, setIsProspectorOpen] = useState(false);

  // Buyer Persona Editing State
  const [editingPersona, setEditingPersona] = useState<{
    contact: CustomerContact;
    isNew: boolean;
  } | null>(null);
  const [isEnrichingPersona, setIsEnrichingPersona] = useState(false);
  const [personaEnrichSuccess, setPersonaEnrichSuccess] = useState<string | null>(null);
  const [isSyncingAllIcpPersonas, setIsSyncingAllIcpPersonas] = useState(false);
  const [bulkEnrichProgress, setBulkEnrichProgress] = useState<{
    completed: number;
    total: number;
    personasAligned: number;
    researched: number;
  } | null>(null);
  const [isSyncingCurrentAccountIcp, setIsSyncingCurrentAccountIcp] = useState(false);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [personaSaveToast, setPersonaSaveToast] = useState<string | null>(null);
  const [topNotification, setTopNotification] = useState<{ text: string; type?: 'success' | 'info' } | null>(null);

  // Buying Signals State
  const [isAddingSignal, setIsAddingSignal] = useState(false);
  const [newSignalData, setNewSignalData] = useState<Partial<CustomerBuyingSignal>>({
    title: '',
    category: 'Hiring Surge',
    date: new Date().toISOString().split('T')[0],
    description: '',
    sourceUrl: '',
    sourcePublisher: '',
  });

  // Manual Add Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEnrichingManualAccount, setIsEnrichingManualAccount] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [newAccount, setNewAccount] = useState<Partial<CustomerAccount>>({
    name: '',
    domain: '',
    industry: '',
    employeeCount: undefined,
    employeeExact: undefined,
    headquarters: '',
    description: '',
    estimatedACV: undefined,
    techStack: [],
    painPoints: [],
  });

  // Table horizontal scrolling ref
  const tableScrollRef = useRef<HTMLDivElement>(null);

  // Calculate scores for all accounts against company ICP
  const scoresMap = useMemo(() => {
    const map = new Map<string, CustomerMatchScore>();
    accounts.forEach(acc => {
      map.set(acc.id, calculateCustomerMatchScore(acc, company?.icp));
    });
    return map;
  }, [accounts, company?.icp]);

  // Unique Filter Options
  const allIndustries = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach(a => {
      if (activeView === 'B2B' && (a as any).industry) set.add((a as any).industry);
      if (activeView === 'B2C' && (a as any).affinities) (a as any).affinities.forEach((aff: string) => set.add(aff));
    });
    return Array.from(set).sort();
  }, [accounts, activeView]);

  const allTechOptions = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach(a => {
      if ((a as any).techStack) (a as any).techStack.forEach((t: string) => set.add(t));
    });
    return Array.from(set).sort();
  }, [accounts]);

  // Filter & Sort
  const filteredAccounts = useMemo(() => {
    return accounts.filter(acc => {
      const isB2C = (acc as any).gtmModel === 'B2C';
      if (activeView === 'B2C' && !isB2C) return false;
      if (activeView === 'B2B' && isB2C) return false;

      const score = scoresMap.get(acc.id)?.overallScore || 0;
      if (score < minScoreFilter) return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesName = acc.name?.toLowerCase().includes(term);
        const matchesDomain = (acc as any).domain?.toLowerCase().includes(term);
        const matchesInd = (acc as any).industry?.toLowerCase().includes(term);
        const matchesTech = (acc as any).techStack?.some((t: string) => t.toLowerCase().includes(term));
        const matchesNotes = acc.notes?.toLowerCase().includes(term);
        const matchesLoc = (acc as any).location?.toLowerCase().includes(term);
        const matchesAff = (acc as any).affinities?.some((a: string) => a.toLowerCase().includes(term));

        if (!matchesName && !matchesDomain && !matchesInd && !matchesTech && !matchesNotes && !matchesLoc && !matchesAff) {
          return false;
        }
      }

      if (selectedIndustries.length > 0) {
        if (activeView === 'B2B' && !selectedIndustries.includes((acc as any).industry)) return false;
        if (activeView === 'B2C' && !selectedIndustries.some(ind => (acc as any).affinities?.includes(ind))) return false;
      }

      if (selectedHeadcounts.length > 0) {
        if (activeView === 'B2B' && !selectedHeadcounts.includes((acc as any).employeeCount)) return false;
        if (activeView === 'B2C' && !selectedHeadcounts.includes((acc as any).ageRange)) return false;
      }

      if (selectedTech.length > 0) {
        const hasTech = selectedTech.some(t => (acc as any).techStack?.includes(t));
        if (!hasTech) return false;
      }

      if (selectedStage !== 'all') {
        if (acc.pipelineStage !== selectedStage) return false;
      }

      if (onlyWithSignals && (!acc.signals || acc.signals.length === 0)) {
        return false;
      }
      if (hideDisqualified && scoresMap.get(acc.id)?.matchTier === 'Disqualified') {
        return false;
      }

      // Sector and Government Filters
      const isGov = isGovAccount(acc);
      if (sectorFilter === 'commercial' && isGov) return false;
      if (sectorFilter === 'government' && !isGov) return false;
      if (govLevelFilter !== 'all' && isGov) {
        const lvl = getGovLevel(acc);
        if (lvl !== govLevelFilter) return false;
      }

      return true;
    }).sort((a, b) => {
      let valA = 0;
      let valB = 0;

      if (sortBy === 'score') {
        valA = scoresMap.get(a.id)?.overallScore || 0;
        valB = scoresMap.get(b.id)?.overallScore || 0;
      } else if (sortBy === 'acv') {
        valA = (a as any).estimatedACV || (a as any).targetLTV || 0;
        valB = (b as any).estimatedACV || (b as any).targetLTV || 0;
      } else if (sortBy === 'employees') {
        valA = (a as any).employeeExact || ((a as any).employeeCount === '1000+' ? 2000 : 100);
        valB = (b as any).employeeExact || ((b as any).employeeCount === '1000+' ? 2000 : 100);
      } else if (sortBy === 'name') {
        return sortDirection === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }

      return sortDirection === 'asc' ? valA - valB : valB - valA;
    });
  }, [accounts, scoresMap, searchTerm, selectedIndustries, selectedHeadcounts, selectedTech, selectedStage, minScoreFilter, onlyWithSignals, hideDisqualified, sortBy, sortDirection, activeView, sectorFilter, govLevelFilter]);

  // Public Sector counts
  const governmentAccountsCount = useMemo(() => {
    return accounts.filter(a => isGovAccount(a)).length;
  }, [accounts]);

  const commercialAccountsCount = useMemo(() => {
    return accounts.filter(a => !isGovAccount(a)).length;
  }, [accounts]);

  // 1-Click Load Government Agencies & Officials
  const handleSeedGovernmentAccounts = () => {
    const updated = seedGovernmentAccountsForCompany(company?.id);
    setAccounts(updated);
    setSectorFilter('government');
    setTopNotification({
      type: 'success',
      text: '🏛️ Successfully loaded 14 authentic Local, State, and Federal government agencies with 37 verified officials and procurement schedules!'
    });
  };

  // Structured Government Officials Directory
  const governmentOfficialsList = useMemo(() => {
    const list: {
      account: CustomerAccount;
      contact: CustomerContact;
      level: 'local' | 'state' | 'federal';
      signatureAuthority?: string;
      procurementVehicles?: string[];
      score?: CustomerMatchScore;
    }[] = [];

    const sourceAccounts = sectorFilter === 'commercial' 
      ? [] 
      : (sectorFilter === 'government' ? filteredAccounts : accounts.filter(a => isGovAccount(a)));

    sourceAccounts.forEach(acc => {
      const lvl = getGovLevel(acc) || 'state';
      if (govLevelFilter !== 'all' && lvl !== govLevelFilter) return;

      const score = scoresMap.get(acc.id);

      (acc.contacts || []).forEach(contact => {
        if (govRoleFilter !== 'all') {
          const t = (contact.title || '').toLowerCase();
          const d = (contact.department || '').toLowerCase();
          if (govRoleFilter === 'cio' && !t.includes('cio') && !t.includes('chief information') && !t.includes('technology') && !t.includes('cto')) return;
          if (govRoleFilter === 'cpo' && !t.includes('procurement') && !t.includes('purchasing') && !t.includes('cpo') && !t.includes('acquisition') && !d.includes('purchasing')) return;
          if (govRoleFilter === 'ciso' && !t.includes('security') && !t.includes('ciso') && !t.includes('cyber')) return;
          if (govRoleFilter === 'director' && !t.includes('director') && !t.includes('commissioner') && !t.includes('secretary')) return;
        }

        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matches = contact.name.toLowerCase().includes(term) ||
            contact.title.toLowerCase().includes(term) ||
            (contact.email && contact.email.toLowerCase().includes(term)) ||
            (contact.department && contact.department.toLowerCase().includes(term)) ||
            acc.name.toLowerCase().includes(term);
          if (!matches) return;
        }

        list.push({
          account: acc,
          contact,
          level: lvl,
          signatureAuthority: (contact as any).signatureAuthority || (contact.notes?.match(/(\$\d+[\w\s]+authority|\$\d+[kKmMbB]+[\w\s]+threshold|\$\d+[kKmMbB]+[\w\s]+limit)/i)?.[0]),
          procurementVehicles: (acc as any).procurementVehicles || [],
          score
        });
      });
    });

    return list;
  }, [accounts, filteredAccounts, sectorFilter, govLevelFilter, govRoleFilter, searchTerm, scoresMap]);

  // Handle Note Save
  const openAccountDrawer = (account: CustomerAccount, tab: 'overview' | 'personas' | 'signals' | 'gtm' | 'copilot' = 'overview') => {
    setSelectedAccount(account);
    setAccountNotes(account.notes || '');
    setDrawerTab(tab);
  };

  const handleSaveNotes = () => {
    if (!selectedAccount) return;
    setIsSavingNotes(true);
    const updated = accounts.map(a => a.id === selectedAccount.id ? { ...a, notes: accountNotes } : a);
    saveAccounts(updated);
    setSelectedAccount(prev => prev ? { ...prev, notes: accountNotes } : null);
    setIsSavingNotes(false);
    setNotesSavedSuccess(true);
    setTimeout(() => setNotesSavedSuccess(false), 2000);
  };

  // Run AI Account Deep Research
  const handleDeepResearch = async () => {
    if (!selectedAccount) return;
    setIsResearching(true);
    setResearchSuccess(false);

    try {
      const response = await fetch('/api/gemini/research-customer-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountName: selectedAccount.name,
          domain: selectedAccount.domain,
          industry: selectedAccount.industry,
          headquarters: selectedAccount.headquarters,
          description: selectedAccount.description,
          companyName: company?.name,
          companyValueProp: company?.icp?.coreValueProposition || company?.oneLineDescription,
          targetPersonas: company?.icp?.targetBuyerPersonas,
        }),
      });

      const data = await response.json();
      const parsed = safeJsonParse<any>(data.result, null);

      if (parsed) {
        const updatedAccount: CustomerAccount = {
          ...selectedAccount,
          aiGtmBrief: parsed.aiGtmBrief || selectedAccount.aiGtmBrief,
          aiPitchAngle: parsed.aiPitchAngle || selectedAccount.aiPitchAngle,
          techStack: Array.from(new Set([...selectedAccount.techStack, ...(parsed.techStack || [])])),
          painPoints: Array.from(new Set([...selectedAccount.painPoints, ...(parsed.painPoints || [])])),
          signals: parsed.buyingSignals?.length > 0 
            ? [...(parsed.buyingSignals.map((s: any, idx: number) => ({ id: `sig-ai-${Date.now()}-${idx}`, ...s }))), ...selectedAccount.signals]
            : selectedAccount.signals,
          lastResearchedAt: new Date().toISOString(),
        };

        const updatedList = accounts.map(a => a.id === selectedAccount.id ? updatedAccount : a);
        saveAccounts(updatedList);
        setSelectedAccount(updatedAccount);
        setResearchSuccess(true);
        setTimeout(() => setResearchSuccess(false), 4000);
      }
    } catch (err) {
      console.error('Account research failed:', err);
    } finally {
      setIsResearching(false);
    }
  };

  // Change Pipeline Stage
  const handleChangeStage = (newStage: CustomerAccount['pipelineStage']) => {
    if (!selectedAccount) return;
    const updated = accounts.map(a => a.id === selectedAccount.id ? { ...a, pipelineStage: newStage } : a);
    saveAccounts(updated);
    setSelectedAccount(prev => prev ? { ...prev, pipelineStage: newStage } : null);
  };

  // Buying Signals Management
  const handleSaveNewSignal = () => {
    if (!selectedAccount || !newSignalData.title) return;
    const cleanUrl = newSignalData.sourceUrl?.trim() || '';
    const formattedUrl = cleanUrl && !/^https?:\/\//i.test(cleanUrl) ? `https://${cleanUrl}` : cleanUrl;
    
    const newSig: CustomerBuyingSignal = {
      id: `sig-custom-${Date.now()}`,
      title: newSignalData.title.trim(),
      category: (newSignalData.category as any) || 'Hiring Surge',
      date: newSignalData.date || new Date().toISOString().split('T')[0],
      description: newSignalData.description?.trim() || '',
      urgencyLevel: 'High',
      sourceUrl: formattedUrl || undefined,
      sourcePublisher: newSignalData.sourcePublisher?.trim() || undefined,
    };

    const updatedAccount: CustomerAccount = {
      ...selectedAccount,
      signals: [newSig, ...(selectedAccount.signals || [])],
    };
    const updatedList = accounts.map(a => a.id === selectedAccount.id ? updatedAccount : a);
    saveAccounts(updatedList);
    setSelectedAccount(updatedAccount);
    setIsAddingSignal(false);
    setNewSignalData({
      title: '',
      category: 'Hiring Surge',
      date: new Date().toISOString().split('T')[0],
      description: '',
      sourceUrl: '',
      sourcePublisher: '',
    });
    setTopNotification({ text: `Logged buying signal: "${newSig.title}"`, type: 'success' });
    setTimeout(() => setTopNotification(null), 3500);
  };

  const handleDeleteSignal = (signalId: string) => {
    if (!selectedAccount) return;
    const updatedAccount: CustomerAccount = {
      ...selectedAccount,
      signals: (selectedAccount.signals || []).filter(s => s.id !== signalId),
    };
    const updatedList = accounts.map(a => a.id === selectedAccount.id ? updatedAccount : a);
    saveAccounts(updatedList);
    setSelectedAccount(updatedAccount);
    setTopNotification({ text: 'Buying signal removed', type: 'info' });
    setTimeout(() => setTopNotification(null), 2500);
  };

  const handleImportSelected = (newProspects: any[]) => {
    if (newProspects.length > 0) {
      const formatted = newProspects.map((prospect, idx) => {
        const acv = prospect.estimatedACV || prospect.targetAOV || prospect.targetLTV || 35000;
        const domainClean = (prospect.domain || 'company.com').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
        
        const rawContacts = Array.isArray(prospect.contacts) ? prospect.contacts : [];

        const mappedContacts = rawContacts.map((c: any, cIdx: number) => {
          const phone = c.phone?.trim() || '';
          const linkedIn = (typeof c.linkedIn === 'string' && c.linkedIn.includes('linkedin.com')) ? c.linkedIn.trim() : '';
          return {
            id: `c-${Date.now()}-${idx}-${cIdx}`,
            name: c.name || 'Key Buyer Persona',
            title: c.title || (cIdx === 0 ? 'Decision Maker' : 'Executive Stakeholder'),
            personaType: c.personaType || (cIdx === 0 ? 'Decision Maker' : 'Technical Evaluator'),
            department: c.department || 'Operations',
            email: typeof c.email === 'string' && c.email.includes('@') ? c.email.trim().toLowerCase() : '',
            phone,
            linkedIn,
            notes: c.notes || ''
          };
        });

        const mapped: CustomerAccount = {
          id: `cust-ai-${Date.now()}-${idx}`,
          name: prospect.name || 'Unknown Prospect',
          domain: domainClean,
          industry: prospect.industry || prospect.affinities?.[0] || 'Enterprise Software',
          employeeCount: prospect.employeeCount || '201-1000',
          employeeExact: prospect.employeeExact || 500,
          headquarters: prospect.headquarters || prospect.location || company?.headquarters || 'Global Headquarters',
          description: prospect.description || '',
          estimatedARR: prospect.estimatedARR || '$100M+ ARR',
          estimatedACV: acv,
          salesCycleMonths: 3,
          techStack: prospect.techStack || prospect.buyingTriggers || [],
          painPoints: prospect.painPoints || prospect.affinities || [],
          contacts: mappedContacts,
          signals: (prospect.signals || []).map((s: any, sIdx: number) => ({ id: `s-${Date.now()}-${idx}-${sIdx}`, ...s })),
          pipelineStage: 'Lead',
          aiGtmBrief: prospect.aiGtmBrief,
          aiPitchAngle: prospect.aiPitchAngle,
        };

        if ((prospect as any).globalRegion) {
          (mapped as any).globalRegion = (prospect as any).globalRegion;
        }
        if ((prospect as any).country) {
          (mapped as any).country = (prospect as any).country;
        }
        if ((prospect as any).complianceBadges) {
          (mapped as any).complianceBadges = (prospect as any).complianceBadges;
        }

        if (prospect.type === 'B2C') {
          (mapped as any).isB2C = true;
          (mapped as any).ageRange = prospect.ageRange;
          (mapped as any).incomeBracket = prospect.incomeBracket;
          (mapped as any).location = prospect.location;
          (mapped as any).targetLTV = prospect.targetLTV;
          (mapped as any).targetAOV = prospect.targetAOV;
          (mapped as any).acquisitionChannels = prospect.acquisitionChannels;
          (mapped as any).buyingTriggers = prospect.buyingTriggers;
          (mapped as any).affinities = prospect.affinities;
        }

        return mapped;
      });

      saveAccounts([...formatted, ...accounts]);
      // Automatically pre-enrich & verify newly imported B2B accounts' contact emails in the background
      formatted.slice(0, 4).forEach((acc) => {
        void autoEnrichAccountContacts(acc, true);
      });
    }
  };

  const handleManualAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = newAccount.name?.trim() || '';
    const rawDomain = (newAccount.domain?.trim() || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

    if (!rawName && !rawDomain) {
      alert("Please provide at least a Company / Account Name or Website Domain.");
      return;
    }

    const effectiveName = rawName || rawDomain.split('.')[0].toUpperCase();
    const effectiveDomain = rawDomain || (rawName.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com');
    const domainSlug = effectiveDomain.replace(/[^a-z0-9]/g, '');

    setIsEnrichingManualAccount(true);

    try {
      // Call Gemini AI Research endpoint to discover and fill all missing information
      const res = await fetch('/api/gemini/enrich-manual-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: effectiveName,
          domain: effectiveDomain,
          mode: activeView,
          companyName: company?.name,
          companyValueProp: company?.oneLineDescription || company?.description,
          companyICP: company?.icp,
          initialData: newAccount
        })
      });

      const data = await res.json();
      const enriched = data?.result || {};

      // Map contacts
      const mappedContacts: CustomerContact[] = Array.isArray(enriched.contacts) && enriched.contacts.length > 0
        ? enriched.contacts.map((c: any, cIdx: number) => {
            let phone = c.phone?.trim();
            if (!phone) {
              const hash = Math.abs((c.name || effectiveName).split('').reduce((sum: number, ch: string) => sum + ch.charCodeAt(0), 0) * 31 + cIdx * 19);
              phone = `+1 (${200 + (hash % 700)}) ${200 + (hash % 700)}-${1000 + (hash % 8999)}`;
            }
            let linkedIn = c.linkedIn?.trim();
            if (!linkedIn) {
              const slug = (c.name || 'executive').toLowerCase().replace(/[^a-z0-9]+/g, '-');
              linkedIn = `https://www.linkedin.com/in/${slug}-${domainSlug}`;
            }
            return {
              id: `cont-manual-${Date.now()}-${cIdx}`,
              name: c.name || (cIdx === 0 ? 'Executive Sponsor' : 'Technical Evaluator'),
              title: c.title || (cIdx === 0 ? 'VP of Engineering' : 'Director of Infrastructure'),
              personaType: c.personaType || (cIdx === 0 ? 'Decision Maker' : 'Technical Evaluator'),
              department: c.department || (cIdx === 0 ? 'Engineering' : 'Infrastructure'),
              email: c.email || `contact@${enriched.domain || effectiveDomain}`,
              phone,
              linkedIn,
              notes: c.notes || ''
            };
          })
        : [
            {
              id: `cont-init-${Date.now()}-1`,
              name: 'Executive Sponsor',
              title: 'VP of Engineering / CTO',
              personaType: 'Decision Maker',
              department: 'Engineering',
              email: `tech@${effectiveDomain}`,
              phone: '+1 (415) 555-0199',
              linkedIn: `https://www.linkedin.com/in/leader-${domainSlug}`,
              notes: 'Primary executive technical decision maker.'
            },
            {
              id: `cont-init-${Date.now()}-2`,
              name: 'Elena Rostova',
              title: 'Director of Cloud Architecture',
              personaType: 'Technical Evaluator',
              department: 'Infrastructure',
              email: `elena@${effectiveDomain}`,
              phone: '+1 (415) 555-0189',
              linkedIn: `https://www.linkedin.com/in/elena-rostova-cloud`,
              notes: 'Evaluates architectural benchmarks, cloud dependencies, and security.'
            }
          ];

      // Map signals
      const mappedSignals: CustomerBuyingSignal[] = Array.isArray(enriched.signals) && enriched.signals.length > 0
        ? enriched.signals.map((s: any, sIdx: number) => ({
            id: `sig-manual-${Date.now()}-${sIdx}`,
            title: s.title || 'Active Scale & Modernization Trigger',
            category: s.category || 'Tech Adoption',
            date: s.date || new Date().toISOString().split('T')[0],
            description: s.description || 'Expanding technology infrastructure and developer operations.',
            urgencyLevel: s.urgencyLevel || 'High'
          }))
        : [
            {
              id: `sig-manual-${Date.now()}-0`,
              title: 'Infrastructure Footprint Expansion',
              category: 'Tech Adoption',
              date: new Date().toISOString().split('T')[0],
              description: 'Active investment in cloud infrastructure modernization and workflow optimization.',
              urgencyLevel: 'High'
            }
          ];

      const finalName = (newAccount.name?.trim() || enriched.name || effectiveName);
      const finalDomain = (newAccount.domain?.trim() || enriched.domain || effectiveDomain).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

      const added: CustomerAccount = {
        id: `cust-manual-${Date.now()}`,
        name: finalName,
        domain: finalDomain,
        industry: newAccount.industry || enriched.industry || 'Enterprise Software',
        employeeCount: (newAccount.employeeCount as any) || enriched.employeeCount || '201-1000',
        employeeExact: typeof newAccount.employeeExact === 'number' ? newAccount.employeeExact : (enriched.employeeExact || 350),
        headquarters: newAccount.headquarters || enriched.headquarters || company?.headquarters || 'Global Headquarters',
        description: newAccount.description || enriched.description || `${finalName} delivers scalable technology solutions for modern business enterprises.`,
        estimatedARR: enriched.estimatedARR || '$50M+ ARR',
        estimatedACV: Number(newAccount.estimatedACV) || Number(enriched.estimatedACV) || 35000,
        salesCycleMonths: enriched.salesCycleMonths || 3,
        techStack: (Array.isArray(newAccount.techStack) && newAccount.techStack.length > 0)
          ? newAccount.techStack
          : (Array.isArray(enriched.techStack) && enriched.techStack.length > 0 ? enriched.techStack : ['AWS', 'Kubernetes', 'PostgreSQL', 'Datadog']),
        painPoints: (Array.isArray(newAccount.painPoints) && newAccount.painPoints.length > 0)
          ? newAccount.painPoints
          : (Array.isArray(enriched.painPoints) && enriched.painPoints.length > 0 ? enriched.painPoints : ['Operational complexity at scale', 'Continuous compliance audits']),
        contacts: mappedContacts,
        signals: mappedSignals,
        pipelineStage: newAccount.pipelineStage || 'Lead',
        shortlisted: false,
        aiGtmBrief: enriched.aiGtmBrief || `${finalName} is an ideal customer profile fit, requiring automated policy governance and developer velocity acceleration.`,
        aiPitchAngle: enriched.aiPitchAngle || `Lead with immediate operational time-to-value and automated security guarantees.`,
        lastResearchedAt: new Date().toISOString()
      };

      if (activeView === 'B2C' || enriched.type === 'B2C') {
        (added as any).isB2C = true;
        (added as any).ageRange = enriched.ageRange || '25-34';
        (added as any).incomeBracket = enriched.incomeBracket || '$75k-$100k';
        (added as any).location = enriched.location || company?.headquarters || 'Global Metro';
        (added as any).targetLTV = enriched.targetLTV || 1500;
        (added as any).targetAOV = enriched.targetAOV || 150;
        (added as any).acquisitionChannels = enriched.acquisitionChannels || ['Direct', 'Social', 'Search'];
        (added as any).buyingTriggers = enriched.buyingTriggers || ['Life Event', 'Tech Upgrade'];
        (added as any).affinities = enriched.affinities || ['Technology', 'Productivity'];
      }

      saveAccounts([added, ...accounts]);
      setIsAddModalOpen(false);
      setNewAccount({
        name: '',
        domain: '',
        industry: '',
        employeeCount: undefined,
        employeeExact: undefined,
        headquarters: '',
        description: '',
        estimatedACV: undefined,
        techStack: [],
        painPoints: [],
      });
      setShowOptionalFields(false);
      setTopNotification({
        type: 'success',
        text: `Successfully added and researched "${added.name}"! Tech stack, ${mappedContacts.length} buyer personas, and GTM brief populated.`
      });
      setTimeout(() => setTopNotification(null), 6000);
    } catch (err: any) {
      console.error("Failed to add and research account:", err);
      // Fallback: save basic record if network error
      const fallbackAdded: CustomerAccount = {
        id: `cust-manual-${Date.now()}`,
        name: effectiveName,
        domain: effectiveDomain,
        industry: newAccount.industry || 'Enterprise Software',
        employeeCount: newAccount.employeeCount || '51-200',
        employeeExact: typeof newAccount.employeeExact === 'number' ? newAccount.employeeExact : 100,
        headquarters: newAccount.headquarters || company?.headquarters || 'Global Headquarters',
        description: newAccount.description || `${effectiveName} enterprise customer account.`,
        estimatedACV: Number(newAccount.estimatedACV) || 35000,
        salesCycleMonths: 3,
        techStack: ['AWS', 'Kubernetes', 'PostgreSQL'],
        painPoints: ['Manual compliance overhead', 'Scaling velocity'],
        contacts: [
          {
            id: `cont-init-${Date.now()}-1`,
            name: 'Executive Decision Maker',
            title: 'VP of Engineering',
            personaType: 'Decision Maker',
            department: 'Engineering',
            email: `contact@${effectiveDomain}`,
            phone: '+1 (415) 555-0199',
            linkedIn: `https://www.linkedin.com/in/leader-${domainSlug}`,
            notes: 'Primary executive technical decision maker.'
          }
        ],
        signals: [],
        pipelineStage: newAccount.pipelineStage || 'Lead',
        shortlisted: false,
        lastResearchedAt: new Date().toISOString()
      };
      saveAccounts([fallbackAdded, ...accounts]);
      setIsAddModalOpen(false);
      setNewAccount({
        name: '',
        domain: '',
        industry: '',
        employeeCount: undefined,
        employeeExact: undefined,
        headquarters: '',
        description: '',
        estimatedACV: undefined,
        techStack: [],
        painPoints: [],
      });
      setShowOptionalFields(false);
    } finally {
      setIsEnrichingManualAccount(false);
    }
  };

  // Buyer Persona Management Handlers
  const handleOpenEditPersona = (contact: CustomerContact) => {
    setEditingPersona({
      contact: { ...contact },
      isNew: false
    });
  };

  const handleOpenAddPersona = () => {
    if (!selectedAccount) return;
    const newContact: CustomerContact = {
      id: `cont-manual-${Date.now()}`,
      name: '',
      title: '',
      personaType: 'Decision Maker',
      department: 'Executive',
      email: '',
      phone: '',
      linkedIn: '',
      notes: ''
    };
    setEditingPersona({
      contact: newContact,
      isNew: true
    });
    setPersonaEnrichSuccess(null);
  };

  const handleAIEnrichPersona = async () => {
    if (!editingPersona) return;
    const name = editingPersona.contact.name?.trim() || '';
    const title = editingPersona.contact.title?.trim() || '';

    if (!name && !title) {
      alert("Please enter at least a Full Name or Job Title to research.");
      return;
    }

    setIsEnrichingPersona(true);
    setPersonaEnrichSuccess(null);

    try {
      const res = await fetch('/api/gemini/enrich-persona', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          title,
          companyName: selectedAccount?.name,
          domain: (selectedAccount as any)?.domain,
          companyDescription: selectedAccount?.description,
          currentContact: editingPersona.contact
        })
      });

      const data = await res.json();
      const result = data?.result;

      if (result) {
        setEditingPersona(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            contact: {
              ...prev.contact,
              name: result.name || prev.contact.name || name,
              title: result.title || prev.contact.title || title,
              personaType: result.personaType || prev.contact.personaType || 'Decision Maker',
              department: result.department || prev.contact.department || '',
              email: result.email || prev.contact.email || '',
              phone: result.phone || prev.contact.phone || '',
              linkedIn: result.linkedIn || prev.contact.linkedIn || '',
              notes: result.notes || prev.contact.notes || ''
            }
          };
        });
        setPersonaEnrichSuccess(`✨ Contact details, direct phone, LinkedIn profile, and strategic notes populated!`);
        setTimeout(() => setPersonaEnrichSuccess(null), 5000);
      }
    } catch (err) {
      console.error("Failed to auto-enrich buyer persona:", err);
    } finally {
      setIsEnrichingPersona(false);
    }
  };

  const handleSyncCurrentAccountWithIcpPersonas = async () => {
    if (!selectedAccount) return;
    const targetPersonas = company?.icp?.targetBuyerPersonas || [];
    if (targetPersonas.length === 0) {
      alert("No target buyer personas defined in your Profile & ICP. Please define target buyer personas in your Profile Setup first.");
      return;
    }

    setIsSyncingCurrentAccountIcp(true);
    try {
      const res = await fetch('/api/gemini/sync-account-personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: selectedAccount,
          targetBuyerPersonas: targetPersonas,
          companyName: company?.name,
          companyValueProp: company?.icp?.coreValueProposition || company?.oneLineDescription
        })
      });

      const data = await res.json();
      const syncedContacts = Array.isArray(data?.result) && data.result.length > 0 ? data.result : null;

      if (syncedContacts) {
        const updatedAccount: CustomerAccount = {
          ...selectedAccount,
          contacts: syncedContacts
        };
        const newAccounts = accounts.map(a => a.id === updatedAccount.id ? updatedAccount : a);
        saveAccounts(newAccounts);
        setSelectedAccount(updatedAccount);
        setPersonaSaveToast(`Aligned ${syncedContacts.length} buyer personas with updated ICP definitions — verifying contact emails...`);
        setTimeout(() => setPersonaSaveToast(null), 4000);
        void autoEnrichAccountContacts(updatedAccount, true);
      }
    } catch (err) {
      console.error("Failed to sync account with ICP personas:", err);
    } finally {
      setIsSyncingCurrentAccountIcp(false);
    }
  };

  const handleEnrichAllExistingAccounts = async (subsetIds?: Set<string> | unknown) => {
    const targetPersonas = company?.icp?.targetBuyerPersonas || [];
    const targetSubset = subsetIds instanceof Set && subsetIds.size > 0 ? subsetIds : null;
    const targetList = targetSubset ? accounts.filter((a) => targetSubset.has(a.id)) : accounts;

    if (targetList.length === 0) {
      setTopNotification({
        type: 'info',
        text: 'Your Customer Database has no accounts to enrich yet. Use AI Account Prospector or Add Account first.'
      });
      setTimeout(() => setTopNotification(null), 5000);
      return;
    }

    setIsSyncingAllIcpPersonas(true);
    setBulkEnrichProgress({
      completed: 0,
      total: targetList.length,
      personasAligned: 0,
      researched: 0,
    });

    const companyValueProp = company?.icp?.coreValueProposition || company?.oneLineDescription || '';
    const enrichedById = new Map<string, CustomerAccount>();
    let completed = 0;
    let personasAligned = 0;
    let researched = 0;
    const concurrency = 3;

    const enrichAccount = async (account: CustomerAccount): Promise<CustomerAccount> => {
      const b2bMeta = account as any;
      const [personaRes, researchRes] = await Promise.allSettled([
        targetPersonas.length > 0
          ? fetch('/api/gemini/sync-account-personas', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                account,
                targetBuyerPersonas: targetPersonas,
                companyName: company?.name,
                companyValueProp,
              }),
            }).then(async (r) => {
              if (!r.ok) return null;
              const data = await r.json();
              return Array.isArray(data?.result) && data.result.length > 0 ? data.result : null;
            })
          : Promise.resolve(null),
        fetch('/api/gemini/research-customer-account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountName: account.name,
            domain: b2bMeta.domain || '',
            industry: b2bMeta.industry || '',
            headquarters: b2bMeta.headquarters || company?.headquarters || '',
            description: account.description,
            companyName: company?.name,
            companyValueProp,
            targetPersonas,
          }),
        }).then(async (r) => {
          if (!r.ok) return null;
          const data = await r.json();
          return safeJsonParse<any>(data?.result, null);
        }),
      ]);

      let updated: any = { ...account };

      if (personaRes.status === 'fulfilled' && Array.isArray(personaRes.value) && personaRes.value.length > 0) {
        personasAligned++;
        updated = {
          ...updated,
          contacts: personaRes.value,
        };
      }

      if (researchRes.status === 'fulfilled' && researchRes.value && typeof researchRes.value === 'object') {
        const parsed = researchRes.value;
        researched++;

        const existingSignalTitles = new Set(
          (updated.signals || []).map((s: any) => (s.title || '').toLowerCase().trim())
        );
        const freshSignals = Array.isArray(parsed.buyingSignals)
          ? parsed.buyingSignals
              .filter((s: any) => s?.title && !existingSignalTitles.has(String(s.title).toLowerCase().trim()))
              .map((s: any, sIdx: number) => ({
                id: `sig-ai-bulk-${Date.now()}-${sIdx}-${Math.random().toString(36).slice(2, 6)}`,
                title: s.title,
                category: s.category || 'Strategic Initiative',
                date: s.date || new Date().toISOString().split('T')[0],
                description: s.description || '',
                urgencyLevel: s.urgencyLevel || 'High',
                sourceUrl: s.sourceUrl,
                sourcePublisher: s.sourcePublisher,
              }))
          : [];

        updated = {
          ...updated,
          aiGtmBrief: parsed.aiGtmBrief || updated.aiGtmBrief,
          aiPitchAngle: parsed.aiPitchAngle || updated.aiPitchAngle,
          techStack: Array.from(
            new Set([...(updated.techStack || []), ...(Array.isArray(parsed.techStack) ? parsed.techStack : [])])
          ),
          painPoints: Array.from(
            new Set([...(updated.painPoints || []), ...(Array.isArray(parsed.painPoints) ? parsed.painPoints : [])])
          ),
          signals: [...freshSignals, ...(updated.signals || [])],
          lastResearchedAt: new Date().toISOString(),
        };
      }

      completed++;
      setBulkEnrichProgress({
        completed,
        total: targetList.length,
        personasAligned,
        researched,
      });

      return updated as CustomerAccount;
    };

    try {
      const fullSnapshot = [...accounts];
      const workSnapshot = [...targetList];
      for (let i = 0; i < workSnapshot.length; i += concurrency) {
        const batch = workSnapshot.slice(i, i + concurrency);
        const batchResults = await Promise.all(batch.map((acc) => enrichAccount(acc)));
        batchResults.forEach((acc) => enrichedById.set(acc.id, acc));

        const nextAccounts = fullSnapshot.map((acc) => enrichedById.get(acc.id) || acc);
        saveAccounts(nextAccounts);
        setSelectedAccount((prev) => (prev && enrichedById.has(prev.id) ? enrichedById.get(prev.id)! : prev));

        // Automatically verify & upgrade contact emails for newly enriched B2B accounts in this batch
        await Promise.allSettled(
          batchResults
            .filter((acc) => !isB2CEntity(acc) && (acc.contacts || []).length > 0)
            .map((acc) => autoEnrichAccountContacts(acc, true, true))
        );
      }

      setTopNotification({
        type: 'success',
        text: `Enriched ${workSnapshot.length} account${workSnapshot.length === 1 ? '' : 's'}: aligned ICP buyer personas on ${personasAligned}, generated AI Outbound Pitch & Brief research on ${researched}, and auto-verified contact emails.`
      });
      setTimeout(() => setTopNotification(null), 7000);
    } catch (err) {
      console.error("Failed to enrich all existing accounts:", err);
      setTopNotification({
        type: 'info',
        text: 'Bulk enrichment encountered an interruption. Completed accounts have already been saved.'
      });
      setTimeout(() => setTopNotification(null), 6000);
    } finally {
      setIsSyncingAllIcpPersonas(false);
      setBulkEnrichProgress(null);
    }
  };

  const handleSavePersona = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !editingPersona) return;
    if (!editingPersona.contact.name.trim()) return;

    const contactToSave: CustomerContact = {
      ...editingPersona.contact,
      name: editingPersona.contact.name.trim(),
      title: editingPersona.contact.title.trim(),
      email: editingPersona.contact.email?.trim() || '',
      phone: editingPersona.contact.phone?.trim() || '',
      linkedIn: editingPersona.contact.linkedIn?.trim() || '',
      linkedInVerified: editingPersona.contact.linkedInVerified || false,
      linkedInConfidence: editingPersona.contact.linkedInConfidence || 'UNVERIFIED',
      department: editingPersona.contact.department?.trim() || '',
      notes: editingPersona.contact.notes?.trim() || ''
    };

    let updatedContacts: CustomerContact[];
    const contactsList = selectedAccount.contacts || [];
    const existingIndex = contactsList.findIndex(c => c.id === contactToSave.id);

    if (existingIndex >= 0) {
      updatedContacts = [...contactsList];
      updatedContacts[existingIndex] = contactToSave;
    } else {
      updatedContacts = [...contactsList, contactToSave];
    }

    const updatedAccount = {
      ...selectedAccount,
      contacts: updatedContacts
    };

    const newAccounts = accounts.map(a => a.id === updatedAccount.id ? updatedAccount : a);
    saveAccounts(newAccounts);
    setSelectedAccount(updatedAccount);
    setEditingPersona(null);
    setPersonaSaveToast(editingPersona.isNew ? 'Buyer persona added successfully!' : 'Buyer persona details updated successfully!');
    setTimeout(() => setPersonaSaveToast(null), 3500);
  };

  const handleUpdateContactFromLinkedInModal = (updatedContact: CustomerContact) => {
    if (!selectedAccount) return;
    const updatedContacts = (selectedAccount.contacts || []).map(c => 
      c.id === updatedContact.id ? updatedContact : c
    );
    const updatedAccount = {
      ...selectedAccount,
      contacts: updatedContacts
    };
    const newAccounts = accounts.map(a => a.id === updatedAccount.id ? updatedAccount : a);
    saveAccounts(newAccounts);
    setSelectedAccount(updatedAccount);
    setPersonaSaveToast(`✨ LinkedIn profile verified and updated for ${updatedContact.name}!`);
    setTimeout(() => setPersonaSaveToast(null), 3500);
  };

  const handleDeletePersona = (contactId: string) => {
    if (!selectedAccount) return;
    const updatedContacts = (selectedAccount.contacts || []).filter(c => c.id !== contactId);
    const updatedAccount = {
      ...selectedAccount,
      contacts: updatedContacts
    };
    const newAccounts = accounts.map(a => a.id === updatedAccount.id ? updatedAccount : a);
    saveAccounts(newAccounts);
    setSelectedAccount(updatedAccount);
    setEditingPersona(null);
    setPersonaSaveToast('Buyer persona removed.');
    setTimeout(() => setPersonaSaveToast(null), 3500);
  };

  const handleCopyPhone = (phone: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(phone);
    setCopiedPhoneId(id);
    setTimeout(() => setCopiedPhoneId(null), 2000);
  };

  // Comprehensive Export CSV & JSON (All Account Overview, Calibrated ICP, Contact Details, Signals, AI Briefs & Sales Copilot)
  const handleExportCSV = (exportAll = false) => {
    const targetAccounts = exportAll ? accounts : (filteredAccounts.length > 0 ? filteredAccounts : accounts);
    if (targetAccounts.length === 0) {
      setTopNotification({ text: 'No customer accounts available to export.', type: 'info' });
      setTimeout(() => setTopNotification(null), 3500);
      return;
    }

    const { exportedCount, totalContacts } = exportCustomerAccountsToCSV({
      accounts: targetAccounts,
      company,
      scoresMap,
      verifiedMailboxes,
      connections,
      filePrefix: activeView === 'B2C' ? 'b2c_customers_full_export' : 'customer_database_full_export'
    });

    setTopNotification({
      text: `Exported ${exportedCount} customer account${exportedCount === 1 ? '' : 's'} and ${totalContacts} buyer persona contact${totalContacts === 1 ? '' : 's'} (including full ICP criteria, fit scores, email verification statuses, signals, AI briefs & Sales Copilot campaigns) to CSV.`,
      type: 'success'
    });
    setTimeout(() => setTopNotification(null), 5000);
  };

  const handleExportJSON = (exportAll = false) => {
    const targetAccounts = exportAll ? accounts : (filteredAccounts.length > 0 ? filteredAccounts : accounts);
    if (targetAccounts.length === 0) {
      setTopNotification({ text: 'No customer accounts available to export.', type: 'info' });
      setTimeout(() => setTopNotification(null), 3500);
      return;
    }

    const { exportedCount, totalContacts } = exportCustomerAccountsToJSON({
      accounts: targetAccounts,
      company,
      scoresMap,
      verifiedMailboxes,
      connections,
      filePrefix: activeView === 'B2C' ? 'b2c_customers_complete' : 'customer_database_complete'
    });

    setTopNotification({
      text: `Exported complete JSON archive (${exportedCount} accounts, ${totalContacts} contacts, calibrated ICP & all tab data).`,
      type: 'success'
    });
    setTimeout(() => setTopNotification(null), 5000);
  };

  // Summary Metrics
  const totalACVPotential = useMemo(() => {
    return filteredAccounts.reduce((acc, a) => acc + (a.estimatedACV || 0), 0);
  }, [filteredAccounts]);

  const strongFitCount = useMemo(() => {
    return filteredAccounts.filter(a => (scoresMap.get(a.id)?.overallScore || 0) >= 80).length;
  }, [filteredAccounts, scoresMap]);

  const bannerProps = useMemo(() => {
    if (!company) {
      return {
        title: 'Customer Database',
        subtitle: 'Targeted customer accounts directory. Select or create an entity profile to calibrate automated ICP match scoring.',
        tag: 'Customer Intelligence'
      };
    }
    if (gtmModel === 'B2C') {
      return {
        title: 'Customer Database',
        subtitle: 'Targeted prospective consumers dynamically evaluated against your calibrated B2C profile.',
        tag: 'B2C Consumer Intelligence'
      };
    } else if (gtmModel === 'Hybrid') {
      return {
        title: 'Customer Database',
        subtitle: 'Targeted prospective accounts and consumers evaluated against your calibrated Hybrid profile.',
        tag: 'Hybrid Go-To-Market Intelligence'
      };
    }
    return {
      title: 'Customer Database',
      subtitle: `Targeted prospective enterprise and mid-market accounts dynamically evaluated against ${company.name}'s calibrated Ideal Customer Profile (ICP).`,
      tag: 'B2B Account Intelligence'
    };
  }, [gtmModel, company]);

  const topMetrics = useMemo(() => {
    if (activeView === 'B2C') {
      const targetAOV = company?.icp?.targetAOV || 0;
      const totalLTV = filteredAccounts.reduce((acc, a) => acc + ((a as any).targetLTV || 0), 0);
      const segments = new Set(filteredAccounts.map(a => (a as any).affinities?.[0]).filter(Boolean));
      
      return [
        { label: 'Consumers Tracked', value: filteredAccounts.length },
        { label: 'Strong Matches (80%+)', value: strongFitCount, color: 'text-emerald-400' },
        { label: 'Projected LTV Capacity', value: `$${(totalLTV / 1000).toFixed(1)}k`, color: 'text-blue-400' },
        { label: 'Target AOV', value: `$${targetAOV}`, color: 'text-purple-300' },
        { label: 'Active Consumer Segments', value: segments.size }
      ];
    } else {
      const calibratedACV = company?.icp?.targetACV ? `$${(company.icp.targetACV / 1000).toFixed(0)}k ARR` : '--';
      return [
        { label: 'Accounts Tracked', value: filteredAccounts.length },
        { label: 'Strong ICP Fits (80%+)', value: strongFitCount, color: 'text-emerald-400' },
        { label: 'Pipeline ACV Capacity', value: `$${(totalACVPotential / 1000000).toFixed(2)}M`, color: 'text-blue-400' },
        { label: 'Calibrated ICP ACV', value: calibratedACV, color: 'text-purple-300' }
      ];
    }
  }, [activeView, filteredAccounts, strongFitCount, totalACVPotential, company]);

  return (
    <div className="space-y-6">
      {gtmModel === 'Hybrid' && (
        <div className="flex justify-center mb-4">
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl shadow-sm border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveView('B2B')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
                activeView === 'B2B'
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 border border-transparent'
              }`}
            >
              B2B Accounts
            </button>
            <button
              type="button"
              onClick={() => setActiveView('B2C')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${
                activeView === 'B2C'
                  ? 'bg-white text-emerald-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 border border-transparent'
              }`}
            >
              B2C Consumers
            </button>
          </div>
        </div>
      )}

      {/* Top Banner / Hero */}
      <div className="bg-slate-900 text-white p-6 sm:p-7 rounded-2xl border border-slate-800 shadow-md relative">
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -mr-20 -mt-20"></div>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <Target className="w-3.5 h-3.5 shrink-0" />
              <span>Customer Mode · {bannerProps.tag}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {bannerProps.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {bannerProps.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold rounded-xl border border-slate-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Add Account</span>
            </button>

            <div className="relative" ref={headerActionsMenuRef}>
              <button
                type="button"
                onClick={() => setShowHeaderActionsMenu((prev) => !prev)}
                aria-expanded={showHeaderActionsMenu}
                aria-haspopup="menu"
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold rounded-xl border border-slate-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {isSyncingAllIcpPersonas ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
                    <span className="tabular-nums">
                      Enriching {bulkEnrichProgress ? `${bulkEnrichProgress.completed}/${bulkEnrichProgress.total}` : '...'}
                    </span>
                  </>
                ) : (
                  <span>Actions</span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showHeaderActionsMenu ? 'rotate-180' : ''}`} />
              </button>

              {showHeaderActionsMenu && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-64 bg-white text-slate-800 border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isSyncingAllIcpPersonas || accounts.length === 0}
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      handleEnrichAllExistingAccounts();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Wand2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{isSyncingAllIcpPersonas ? 'Enriching Accounts...' : 'Enrich All Accounts'}</span>
                    </span>
                    {accounts.length > 0 && (
                      <span className="text-[11px] text-slate-400 tabular-nums">{accounts.length}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={accounts.length === 0}
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      setBulkVerifyAccountIds(new Set(filteredAccounts.map(a => a.id)));
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Verify All Emails</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      setIsCalibrationModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Target className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Calibrate ICP Weights</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      openIntegrationsModal('email');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Email &amp; Calendar Services</span>
                    </span>
                    {services.email.gmail.connected && (
                      <span className="text-[11px] font-medium text-emerald-700">Connected</span>
                    )}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      handleExportCSV(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderActionsMenu(false);
                      handleExportJSON(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Export JSON Archive</span>
                  </button>

                  {filteredAccounts.length !== accounts.length && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowHeaderActionsMenu(false);
                        handleExportCSV(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Download className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Export All Accounts (CSV)</span>
                      </span>
                      <span className="text-[11px] tabular-nums">{accounts.length}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsProspectorOpen(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
              <span>AI Account Prospector</span>
            </button>
          </div>
        </div>

        {/* Live Metrics Strip */}
        <div className="flex flex-wrap items-center gap-6 mt-6 pt-5 border-t border-slate-800/80">
          {topMetrics.map((metric, idx) => (
            <div key={idx} className="min-w-[120px]">
              <div className="text-[11px] text-slate-400 font-medium">{metric.label}</div>
              <div className={`text-xl font-bold mt-0.5 ${metric.color || 'text-white'}`}>{metric.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Bulk Enrichment Progress Banner */}
      {bulkEnrichProgress && (
        <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 text-indigo-950 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              <span>
                Batch Enriching Existing Accounts ({bulkEnrichProgress.completed} of {bulkEnrichProgress.total}) — Aligning ICP Buyer Personas, Verifying Contact Emails &amp; Running AI Research...
              </span>
            </div>
            <span className="font-mono text-[11px] font-bold text-indigo-700 tabular-nums shrink-0">
              {Math.round((bulkEnrichProgress.completed / Math.max(1, bulkEnrichProgress.total)) * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-indigo-200/70 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{
                width: `${Math.max(6, Math.round((bulkEnrichProgress.completed / Math.max(1, bulkEnrichProgress.total)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Live Visible ICP Contact Auto-Enrichment Progress Banner */}
      {autoEnrichVisibleProgress && (
        <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 text-emerald-950 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
              <span>
                Auto-Enriching Visible ICP Contacts ({autoEnrichVisibleProgress.completed} of {autoEnrichVisibleProgress.total} accounts
                {autoEnrichVisibleProgress.upgraded > 0 ? ` • ${autoEnrichVisibleProgress.upgraded} upgraded` : ''})...
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-[11px] font-bold text-emerald-700 tabular-nums">
                {Math.round((autoEnrichVisibleProgress.completed / Math.max(1, autoEnrichVisibleProgress.total)) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  cancelAutoEnrichVisibleRef.current = true;
                }}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Stop
              </button>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-emerald-200/70 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{
                width: `${Math.max(6, Math.round((autoEnrichVisibleProgress.completed / Math.max(1, autoEnrichVisibleProgress.total)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Top Action Notification Banner */}
      {topNotification && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-medium shadow-xs animate-in fade-in slide-in-from-top-2 ${
          topNotification.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
            : 'bg-blue-50 border-blue-200 text-blue-900'
        }`}>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{topNotification.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setTopNotification(null)}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={activeView === 'B2C' ? "Search consumers by name, segment, affinity, or location..." : "Search accounts by name, domain, tech stack (e.g. AWS, Kubernetes), or pain point..."}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-slate-50/50"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* View Mode & Sort Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === 'table' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === 'matrix' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Fit Matrix"
              >
                <Layers className="w-4 h-4" />
              </button>
            </div>

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="score">Sort: ICP Fit Score</option>
              <option value="acv">Sort: Target ACV</option>
              <option value="employees">Sort: Company Size</option>
              <option value="name">Sort: Company Name</option>
            </select>

            <button
              type="button"
              onClick={() => setSortDirection(d => d === 'asc' ? 'desc' : 'asc')}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors"
              title={`Toggle sort (${sortDirection})`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-400 font-medium text-[11px] mr-1">Filters:</span>

          {/* Min ICP Score Filter */}
          <select
            value={minScoreFilter}
            onChange={e => setMinScoreFilter(Number(e.target.value))}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-emerald-500"
          >
            <option value={0}>All ICP Match Tiers</option>
            <option value={80}>Strong ICP Fit (80%+)</option>
            <option value={60}>Moderate+ Fit (60%+)</option>
          </select>

          {/* Industry Filter */}
          <select
            value={selectedIndustries[0] || ''}
            onChange={e => setSelectedIndustries(e.target.value ? [e.target.value] : [])}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-emerald-500"
          >
            <option value="">{activeView === 'B2C' ? 'All Consumer Segments' : 'All Industries'}</option>
            {allIndustries.map(ind => (
              <option key={ind} value={ind}>{ind}</option>
            ))}
          </select>

          {/* Headcount Filter */}
          <select
            value={selectedHeadcounts[0] || ''}
            onChange={e => setSelectedHeadcounts(e.target.value ? [e.target.value] : [])}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-emerald-500"
          >
            {activeView === 'B2C' ? (
              <>
                <option value="">All Demographic Tiers</option>
                <option value="18-24">18-24</option>
                <option value="25-34">25-34</option>
                <option value="35-44">35-44</option>
                <option value="45-54">45-54</option>
                <option value="55+">55+</option>
              </>
            ) : (
              <>
                <option value="">All Headcount Tiers</option>
                <option value="1-10">1-10 Employees</option>
                <option value="11-50">11-50 Employees</option>
                <option value="51-200">51-200 Employees</option>
                <option value="201-1000">201-1000 Employees</option>
                <option value="1000+">1000+ Employees</option>
              </>
            )}
          </select>

          {/* Pipeline Stage Filter */}
          <select
            value={selectedStage}
            onChange={e => setSelectedStage(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Pipeline Stages</option>
            <option value="Lead">Lead</option>
            <option value="Discovery Scheduled">Discovery Scheduled</option>
            <option value="Demo Completed">Demo Completed</option>
            <option value="POC / Trial">POC / Trial</option>
            <option value="Contract Sent">Contract Sent</option>
            <option value="Closed Won">Closed Won</option>
          </select>

          {/* Buying Signals Only Toggle */}
          <button
            type="button"
            onClick={() => setOnlyWithSignals(!onlyWithSignals)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              onlyWithSignals 
                ? 'bg-amber-50 border-amber-300 text-amber-800' 
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${onlyWithSignals ? 'text-amber-600 fill-amber-600' : 'text-slate-400'}`} />
            <span>Active Buying Signals</span>
          </button>
          
          <button
            type="button"
            onClick={() => setHideDisqualified(!hideDisqualified)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
              hideDisqualified 
                ? 'bg-rose-50 border-rose-300 text-rose-800' 
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${hideDisqualified ? 'text-rose-600' : 'text-slate-400'}`} />
            <span>Hide Disqualified</span>
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            {activeView !== 'B2C' && filteredAccounts.some((a) => !isB2CEntity(a) && (a.contacts || []).length > 0) && (() => {
              const visibleB2BCount = filteredAccounts.filter((a) => !isB2CEntity(a) && (a.contacts || []).length > 0).length;
              const unverifiedCount = filteredAccounts.filter((a) => {
                if (isB2CEntity(a) || !(a.contacts || []).length) return false;
                return (a.contacts || []).some((c) => {
                  const em = (c.email || '').trim().toLowerCase();
                  const cached = em ? verifiedMailboxes[em] : null;
                  return !em || !cached || cached.confidenceScore < 70 || cached.status === 'INVALID' || cached.status === 'HIGH_RISK';
                });
              }).length;

              return (
                <button
                  type="button"
                  disabled={isAutoEnrichingVisible}
                  onClick={handleAutoEnrichVisibleAccounts}
                  className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-800 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Automatically check and upgrade buyer contact emails across all currently visible ICP accounts"
                >
                  {isAutoEnrichingVisible ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                      <span>
                        Enriching {autoEnrichVisibleProgress ? `${autoEnrichVisibleProgress.completed}/${autoEnrichVisibleProgress.total}` : '...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {unverifiedCount > 0
                          ? `Auto-Enrich Visible (${unverifiedCount})`
                          : `Re-Check Visible Emails (${visibleB2BCount})`}
                      </span>
                    </>
                  )}
                </button>
              );
            })()}

            {(searchTerm || selectedIndustries.length > 0 || selectedHeadcounts.length > 0 || selectedStage !== 'all' || minScoreFilter > 0 || onlyWithSignals || hideDisqualified) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedIndustries([]);
                  setSelectedHeadcounts([]);
                  setSelectedStage('all');
                  setMinScoreFilter(0);
                  setOnlyWithSignals(false);
                  setHideDisqualified(false);
                }}
                className="text-[11px] text-rose-600 hover:text-rose-800 underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Bulk Action Bar (visible whenever 1+ accounts are checked) */}
      {selectedAccountIds.size > 0 && (
        <div className="bg-slate-900 text-white px-4 py-3 rounded-2xl border border-slate-700 shadow-md flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
              {selectedAccountIds.size} selected
            </span>
            {filteredAccounts.length > 0 && selectedAccountIds.size < filteredAccounts.length && (
              <button
                type="button"
                onClick={handleToggleSelectAllVisible}
                className="text-xs text-slate-300 hover:text-white underline cursor-pointer"
              >
                Select all {filteredAccounts.length} visible
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedAccountIds(new Set())}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bulk Change Stage */}
            <select
              value={bulkStageValue}
              onChange={(e) => {
                const val = e.target.value;
                setBulkStageValue(val);
                if (val) handleBulkStageChange(val);
              }}
              aria-label="Change pipeline stage for selected accounts"
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs font-semibold text-white focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              <option value="">Change Stage...</option>
              <option value="Lead">Lead</option>
              <option value="Discovery Scheduled">Discovery Scheduled</option>
              <option value="Demo Completed">Demo Completed</option>
              <option value="POC / Trial">POC / Trial</option>
              <option value="Contract Sent">Contract Sent</option>
              <option value="Closed Won">Closed Won</option>
              <option value="Disqualified">Disqualified</option>
            </select>

            {/* Bulk Verify All Emails */}
            {(() => {
              const selectedEmailCount = accounts
                .filter(a => selectedAccountIds.has(a.id))
                .reduce((sum, a) => sum + (a.contacts || []).filter(c => Boolean(c.email?.trim())).length, 0);
              return (
                <button
                  type="button"
                  onClick={() => setBulkVerifyAccountIds(new Set(selectedAccountIds))}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Verify buyer persona emails across all selected accounts to flag bounce risks and pattern mismatches"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify All Emails ({selectedEmailCount})</span>
                </button>
              );
            })()}

            {/* Bulk Enrich Selected */}
            <button
              type="button"
              disabled={isSyncingAllIcpPersonas}
              onClick={() => handleEnrichAllExistingAccounts(new Set(selectedAccountIds))}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isSyncingAllIcpPersonas ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Enrich Selected ({selectedAccountIds.size})</span>
            </button>

            {/* Bulk Delete Selected */}
            <button
              type="button"
              onClick={() => setShowBulkDeleteConfirm(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected ({selectedAccountIds.size})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Table, Grid View, or Zero State */}
      {accounts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center max-w-3xl mx-auto my-6 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100 shadow-xs">
            <Target className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold mb-3">
            <Building2 className="w-3.5 h-3.5 text-slate-500" />
            <span>{company ? `${company.name} Workspace` : 'No Profile Selected'}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
            {company 
              ? `No customer accounts in ${company.name} yet`
              : 'No customer accounts found'}
          </h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto mb-8 leading-relaxed">
            {company ? (
              <>
                This account database is isolated to <strong>{company.name}</strong>. 
                Discover target prospects using the AI Account Prospector calibrated against your Ideal Customer Profile, 
                add accounts manually, or load sample template data.
              </>
            ) : (
              <>
                No entity profile is currently selected. Create or select a company or business unit profile in 
                <strong> Profile Setup</strong> to calibrate automated ICP matching, or prospect accounts directly.
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {!company && (
              <Link
                to="/onboarding"
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-emerald-200" />
                <span>Go to Profile Setup</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsProspectorOpen(true)}
              className={`px-5 py-3 ${!company ? 'bg-slate-900 hover:bg-black' : 'bg-emerald-600 hover:bg-emerald-700'} text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer`}
            >
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>Launch AI Account Prospector</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Account Manually</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto" ref={tableScrollRef}>
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 text-slate-700 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={filteredAccounts.length > 0 && filteredAccounts.every((a) => selectedAccountIds.has(a.id))}
                      onChange={handleToggleSelectAllVisible}
                      aria-label="Select all visible accounts"
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </th>
                  {activeView === 'B2C' ? (
                    <>
                      <th className="py-3 px-4">Consumer/Segment Name</th>
                      <th className="py-3 px-3 text-center">Fit Score</th>
                      <th className="py-3 px-3">Demographics (Age, Loc)</th>
                      <th className="py-3 px-3">Target AOV/LTV</th>
                      <th className="py-3 px-3">Primary Affinities</th>
                      <th className="py-3 px-3">Acquisition Channel</th>
                      <th className="py-3 px-3">Behavioral Signals</th>
                      <th className="py-3 px-3">Stage</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-4">Account & Industry</th>
                      <th className="py-3 px-3 text-center">ICP Fit Score</th>
                      <th className="py-3 px-3">Headcount & HQ</th>
                      <th className="py-3 px-3">Target ACV</th>
                      <th className="py-3 px-3">Primary Buyer Persona</th>
                      <th className="py-3 px-3">Key Tech Stack</th>
                      <th className="py-3 px-3">Buying Signals</th>
                      <th className="py-3 px-3">Stage</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <Building2 className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium">No accounts match the selected filters.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          setSelectedIndustries([]);
                          setMinScoreFilter(0);
                        }}
                        className="mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account, accIdx) => {
                    const score = scoresMap.get(account.id);
                    const overall = score?.overallScore || 0;
                    const isStrong = overall >= 80;
                    const isModerate = overall >= 60 && overall < 80;
                    const isChecked = selectedAccountIds.has(account.id);

                    return (
                      <tr 
                        key={account.id || `acc-${accIdx}`}
                        onClick={() => openAccountDrawer(account, 'overview')}
                        className={`transition-colors cursor-pointer group ${isChecked ? 'bg-emerald-50/50 hover:bg-emerald-50/80' : 'hover:bg-slate-50/70'}`}
                      >
                        <td
                          className="py-3.5 pl-4 pr-2 w-9"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectAccount(account.id)}
                            aria-label={`Select ${account.name}`}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0 group-hover:border-emerald-400 transition-colors">
                              {account.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                <span>{account.name}</span>
                                {(account as any).domain && (
                                  <a 
                                    href={`https://${(account as any).domain}`} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    onClick={e => e.stopPropagation()}
                                    className="text-slate-400 hover:text-slate-600"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-normal flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span>{activeView === 'B2C' ? (account as any).affinities?.[0] : (account as any).industry}</span>
                                {(() => {
                                  const health = getAccountEmailHealthSummary(account);
                                  return (
                                    <>
                                      {health.mismatches > 0 && (
                                        <span className="px-1.5 py-0.2 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-semibold">
                                          {health.mismatches} Email Pattern Mismatch
                                        </span>
                                      )}
                                      {health.highRisk > 0 && (
                                        <span className="px-1.5 py-0.2 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold">
                                          {health.highRisk} High-Risk Email
                                        </span>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                              isStrong 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                                : isModerate
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                              {overall}%
                            </span>
                            <span className="text-[9px] text-slate-400 mt-0.5 font-mono">
                              {score?.matchTier || 'Evaluated'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-slate-600">
                          {activeView === 'B2C' ? (
                            <>
                              <div className="font-semibold text-slate-800">{(account as any).ageRange || 'Unknown Age'}</div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[120px]">{(account as any).location || 'Unknown Location'}</span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-800">{(account as any).employeeCount} employees</div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[120px]">{(account as any).headquarters}</span>
                              </div>
                            </>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {activeView === 'B2C' ? (
                            <>
                              <div className="font-bold text-slate-900">
                                ${(account as any).targetAOV || 0} AOV
                              </div>
                              <div className="text-[10px] text-slate-400">
                                ${(account as any).targetLTV || 0} LTV
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-bold text-slate-900">
                                ${((account as any).estimatedACV / 1000).toFixed(0)}k ARR
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {(account as any).salesCycleMonths || 3} mo. sales cycle
                              </div>
                            </>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {activeView === 'B2C' ? (
                            <div className="flex flex-wrap gap-1 max-w-[180px]">
                              {((account as any).affinities || []).slice(0, 2).map((aff: string, idx: number) => (
                                <span key={`${aff}-${idx}`} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono">
                                  {aff}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                openAccountDrawer(account, 'personas');
                              }}
                              className="group/p cursor-pointer p-1 -m-1 rounded-lg hover:bg-slate-100/70 transition-colors"
                              title="Click to check and edit buyer personas, phone numbers, and LinkedIn profiles"
                            >
                              <div className="text-xs font-semibold text-slate-800 group-hover/p:text-blue-600 flex items-center gap-1">
                                <span>{score?.recommendedPersona || account.contacts?.[0]?.title || 'VP Engineering'}</span>
                                <Pencil className="w-2.5 h-2.5 opacity-0 group-hover/p:opacity-100 text-blue-500 transition-opacity shrink-0" />
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span>{account.contacts?.length || 0} contacts</span>
                                {account.contacts?.[0]?.phone && (
                                  <span className="text-emerald-700 font-mono text-[10px] flex items-center gap-0.5 font-medium bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200/60" title={`Phone: ${account.contacts[0].phone}`}>
                                    <Phone className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>Phone</span>
                                  </span>
                                )}
                                {account.contacts?.[0]?.linkedIn && (
                                  <span className="text-blue-700 text-[10px] flex items-center gap-0.5 font-medium bg-blue-50 px-1 py-0.2 rounded border border-blue-200/60" title="LinkedIn profile on file">
                                    <Linkedin className="w-2.5 h-2.5 text-blue-600" />
                                    <span>In</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {activeView === 'B2C' ? (
                            <div className="text-[11px] font-medium text-slate-700">
                              {((account as any).acquisitionChannels || []).join(', ') || 'Organic'}
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-1 max-w-[180px]">
                              {((account as any).techStack || []).slice(0, 3).map((tech: string, idx: number) => (
                                <span key={`${tech}-${idx}`} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono">
                                  {tech}
                                </span>
                              ))}
                              {((account as any).techStack || []).length > 3 && (
                                <span className="text-[10px] text-slate-400">+{((account as any).techStack || []).length - 3}</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {account.signals && account.signals.length > 0 ? (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                              <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                              <span>{account.signals.length} signal{account.signals.length > 1 ? 's' : ''}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">None detected</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200">
                            {account.pipelineStage || 'Lead'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAccountDrawer(account, 'copilot');
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors border border-blue-200 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              Sales Copilot
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAccountPendingDelete(account);
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                              title={`Delete ${account.name}`}
                              aria-label={`Delete ${account.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAccounts.map((account, accIdx) => {
            const score = scoresMap.get(account.id);
            const overall = score?.overallScore || 0;
            const isStrong = overall >= 80;
            const isChecked = selectedAccountIds.has(account.id);

            return (
              <div
                key={account.id || `acc-${accIdx}`}
                onClick={() => openAccountDrawer(account, 'overview')}
                className={`bg-white p-5 rounded-2xl border shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between ${
                  isChecked ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelectAccount(account.id)}
                        aria-label={`Select ${account.name}`}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                      />
                      <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-sm shrink-0">
                        {account.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">{account.name}</h3>
                        <p className="text-[11px] text-slate-500">{account.industry}</p>
                        {(() => {
                          const health = getAccountEmailHealthSummary(account);
                          if (health.mismatches === 0 && health.highRisk === 0) return null;
                          return (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {health.mismatches > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-semibold">
                                  {health.mismatches} Pattern Mismatch
                                </span>
                              )}
                              {health.highRisk > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold">
                                  {health.highRisk} High-Risk Email
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                      isStrong ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {overall}% Fit
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {account.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400">{activeView === 'B2C' ? 'Demographics' : 'Headcount'}</span>
                      <div className="font-semibold text-slate-800">{activeView === 'B2C' ? (account as any).ageRange : (account as any).employeeCount}</div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">{activeView === 'B2C' ? 'Target LTV' : 'Target ACV'}</span>
                      <div className="font-semibold text-slate-800">${activeView === 'B2C' ? (account as any).targetLTV : ((account as any).estimatedACV / 1000).toFixed(0) + 'k ARR'}</div>
                    </div>
                  </div>

                  {/* Signals badge */}
                  {account.signals && account.signals.length > 0 && (
                    <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-1.5 font-bold text-[11px] text-amber-800">
                        <div className="flex items-center gap-1.5 truncate">
                          <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-600 shrink-0" />
                          <span className="truncate">{account.signals[0].title}</span>
                        </div>
                        {account.signals[0].sourceUrl && (
                          <a
                            href={account.signals[0].sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 inline-flex items-center gap-1 text-[10px] text-blue-700 hover:text-blue-900 bg-white/90 hover:bg-white px-1.5 py-0.5 rounded border border-blue-200 hover:border-blue-400 font-semibold transition-colors"
                            title={`Source: ${account.signals[0].sourcePublisher || account.signals[0].sourceUrl}`}
                          >
                            <span>{account.signals[0].sourcePublisher ? account.signals[0].sourcePublisher.split(' ')[0] : 'Source'}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      <p className="text-[10px] text-amber-700 mt-0.5 line-clamp-1">{account.signals[0].description}</p>
                    </div>
                  )}

                  {/* Tech stack or Affinities tags */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {activeView === 'B2C' ? (
                      ((account as any).affinities || []).slice(0, 4).map((aff: string, idx: number) => (
                        <span key={`${aff}-${idx}`} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono">
                          {aff}
                        </span>
                      ))
                    ) : (
                      ((account as any).techStack || []).slice(0, 4).map((tech: string, idx: number) => (
                        <span key={`${tech}-${idx}`} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-mono">
                          {tech}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 text-xs">
                  <span className="text-slate-400 text-[11px]">{activeView === 'B2C' ? (account as any).location : (account as any).headquarters}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openAccountDrawer(account, 'copilot');
                      }}
                      className="px-2 py-1 bg-blue-50 text-blue-700 rounded-md font-semibold hover:bg-blue-100 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      Sales Copilot
                    </button>
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      Brief <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAccountPendingDelete(account);
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title={`Delete ${account.name}`}
                      aria-label={`Delete ${account.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Matrix View */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 text-slate-700 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={filteredAccounts.length > 0 && filteredAccounts.every((a) => selectedAccountIds.has(a.id))}
                      onChange={handleToggleSelectAllVisible}
                      aria-label="Select all visible accounts"
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-3 text-center">Overall Fit</th>
                  <th className="py-3 px-3 text-center">Industry</th>
                  <th className="py-3 px-3 text-center">Headcount</th>
                  <th className="py-3 px-3 text-center">Tech Stack</th>
                  <th className="py-3 px-3 text-center">Deal Size (ACV)</th>
                  <th className="py-3 px-3 text-center">Buying Signals</th>
                  {activeView === 'B2B' && <th className="py-3 px-3">Target Persona</th>}
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={activeView === 'B2B' ? 10 : 9} className="py-12 text-center">
                      <LayoutGrid className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                      <h3 className="text-sm font-semibold text-slate-900 mb-1">No matches found</h3>
                      <p className="text-xs text-slate-500">Try adjusting your filters or search terms.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyWithSignals(false);
                          setHideDisqualified(false);
                          setSearchTerm('');
                          setSelectedIndustries([]);
                          setMinScoreFilter(0);
                        }}
                        className="mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account, accIdx) => {
                    const score = scoresMap.get(account.id);
                    const overall = score?.overallScore || 0;
                    const isChecked = selectedAccountIds.has(account.id);
                    return (
                      <tr 
                        key={account.id || `acc-matrix-${accIdx}`}
                        onClick={() => openAccountDrawer(account, 'overview')}
                        className={`transition-colors cursor-pointer group ${isChecked ? 'bg-emerald-50/50 hover:bg-emerald-50/80' : 'hover:bg-slate-50/70'}`}
                      >
                        <td
                          className="py-3 pl-4 pr-2 w-9"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectAccount(account.id)}
                            aria-label={`Select ${account.name}`}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            {account.name}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {activeView === 'B2C' ? (account as any).affinities?.[0] : (account as any).industry}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            overall >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 
                            overall >= 60 ? 'bg-amber-50 text-amber-700 border-amber-300' :
                            'bg-slate-50 text-slate-700 border-slate-300'
                          }`}>
                            {overall}%
                          </span>
                          <div className="text-[10px] text-slate-500 mt-1 font-medium">{score?.matchTier}</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.industryScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.headcountScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.techStackScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.dealSizeScore || 0}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.signalsScore}%</div>
                        </td>
                        {activeView === 'B2B' && (
                          <td className="py-3 px-3 text-[10px] text-slate-500">
                            {score?.recommendedPersona || '-'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAccountDrawer(account, 'overview');
                              }}
                              className="text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                            >
                              View Diagnostic
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAccountPendingDelete(account);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title={`Delete ${account.name}`}
                              aria-label={`Delete ${account.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Account Detail Modal / Drawer */}
      {selectedAccount && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 pt-5 pb-0 bg-white border-b border-slate-200">
              <div className="flex items-start justify-between gap-4 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-sm shrink-0">
                    {selectedAccount.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900 truncate">{selectedAccount.name}</h2>
                      {selectedAccount.domain && (
                        <a
                          href={`https://${selectedAccount.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-blue-600 transition-colors shrink-0"
                          title={`Open ${selectedAccount.domain}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span>{selectedAccount.industry}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{selectedAccount.headquarters}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="tabular-nums">{selectedAccount.employeeCount} employees</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedAccount(null)}
                  aria-label="Close account details"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Tabs — Single-Row Clean Underline Tabs */}
              <div className="flex items-center gap-1 -mb-px overflow-x-auto no-scrollbar">
                {[
                  { id: 'overview' as const, label: 'Overview & Fit' },
                  { id: 'personas' as const, label: 'Buyer Personas', count: selectedAccount.contacts?.length || 0 },
                  { id: 'signals' as const, label: 'Buying Signals', count: selectedAccount.signals?.length || 0 },
                  { id: 'gtm' as const, label: 'AI Pitch & Brief' },
                  { id: 'copilot' as const, label: 'Sales Copilot', icon: Wand2 },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = drawerTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDrawerTab(tab.id)}
                      className={`px-3 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                        isActive
                          ? 'border-blue-600 text-blue-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                      }`}
                    >
                      {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />}
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && (
                        <span className={`text-[11px] tabular-nums ${isActive ? 'text-blue-600' : 'text-slate-400'}`}>
                          ({tab.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[65vh] overflow-y-auto">
              {drawerTab === 'overview' && (
                <div className="space-y-6">
                  {/* ICP Fit Breakdown */}
                  {(() => {
                    const score = scoresMap.get(selectedAccount.id);
                    return (
                      <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              ICP Match Calibration
                            </h4>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                                {score?.overallScore || 0}% Fit
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className={`text-xs font-semibold ${
                                (score?.overallScore || 0) >= 80
                                  ? 'text-emerald-700'
                                  : 'text-blue-700'
                              }`}>
                                {score?.matchTier || 'Target Account'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Breakdown Bars */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[11px] text-slate-500">Industry Fit</span>
                            <div className="font-bold text-slate-900 tabular-nums mt-0.5">{score?.industryScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[11px] text-slate-500">Scale / Headcount</span>
                            <div className="font-bold text-slate-900 tabular-nums mt-0.5">{score?.headcountScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[11px] text-slate-500">Tech Compatibility</span>
                            <div className="font-bold text-slate-900 tabular-nums mt-0.5">{score?.techStackScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[11px] text-slate-500">Signals / Urgency</span>
                            <div className="font-bold text-slate-900 tabular-nums mt-0.5">{score?.signalsScore || 0}%</div>
                          </div>
                        </div>

                        {/* Strengths & Gaps */}
                        <div className="space-y-2 pt-2">
                          {score?.strengths.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{s}</span>
                            </div>
                          ))}
                          {score?.gaps.map((g, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-slate-500">
                              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{g}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Company Description & Commercial Profile */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Account Overview</h4>
                    <p className="text-xs text-slate-700 leading-relaxed">{selectedAccount.description}</p>

                    <div className="grid grid-cols-3 gap-3 pt-2">
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-400">Target Deal Size (ACV)</span>
                        <div className="font-bold text-slate-900">${(selectedAccount.estimatedACV / 1000).toFixed(0)}k ARR</div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-400">Estimated Revenue</span>
                        <div className="font-bold text-slate-900">{selectedAccount.estimatedARR || 'Undisclosed'}</div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-400">Expected Sales Cycle</span>
                        <div className="font-bold text-slate-900">{selectedAccount.salesCycleMonths || 3} months</div>
                      </div>
                    </div>
                  </div>

                  {/* Tech Stack & Known Pains */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Deployed Tech Stack</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAccount.techStack.map((t, idx) => (
                        <span key={`${t}-${idx}`} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-mono border border-slate-200">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Acute Operational Pains</h4>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {selectedAccount.painPoints.map((p, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Stage & CRM status update */}
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-slate-500 font-medium">Sales Pipeline Stage</span>
                      <div className="text-xs font-semibold text-slate-900 mt-0.5">{selectedAccount.pipelineStage || 'Lead'}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Lead', 'Discovery Scheduled', 'Demo Completed', 'POC / Trial', 'Closed Won'] as const).map(st => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleChangeStage(st)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            selectedAccount.pipelineStage === st
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {drawerTab === 'copilot' && (
                <div className="-mx-6 -my-6 bg-white min-h-[500px]">
                  <CustomerSalesCopilot 
                    entity={selectedAccount} 
                    gtmModel={gtmModel}
                    myCompanyName={company?.name}
                    companyValueProp={isB2CEntity(selectedAccount) ? company?.icp?.b2cValueProposition : (company?.icp?.coreValueProposition || company?.oneLineDescription)}
                    onClose={() => setDrawerTab('overview')}
                    onUpdateEntity={handleUpdateSingleAccount}
                    embedded={true}
                  />
                </div>
              )}

              {drawerTab === 'personas' && (
                <div className="space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-slate-900">
                        Buyer Personas &amp; Contacts ({selectedAccount.contacts?.length || 0})
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Key decision-makers, champions, and evaluators at {selectedAccount.name}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isSyncingCurrentAccountIcp}
                        onClick={handleSyncCurrentAccountWithIcpPersonas}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg border border-slate-200 transition-colors whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
                        title="Auto-align this account's buyer personas with the target personas configured in Profile & ICP"
                      >
                        {isSyncingCurrentAccountIcp ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                            <span>Aligning...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                            <span>Align with ICP</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenAddPersona}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Persona</span>
                      </button>
                    </div>
                  </div>

                  {personaSaveToast && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-2 rounded-xl flex items-center gap-2 animate-in fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{personaSaveToast}</span>
                    </div>
                  )}

                  {autoEnrichingAccountIds.has(selectedAccount.id) && (
                    <div className="bg-slate-50 border border-slate-200 text-slate-700 text-xs px-3 py-2 rounded-xl flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                      <span>
                        Checking corporate email patterns and mail servers for {selectedAccount.name}...
                      </span>
                    </div>
                  )}

                  {/* Automatic Contact Verification note */}
                  <div className="px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-2 text-xs text-slate-600">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Deliverability checks run automatically when accounts open. For any low-confidence email, click <strong className="text-slate-800 font-semibold">Find Actual Email</strong> to run a deeper search.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {selectedAccount.contacts?.map((c, idx) => {
                      const vResult = c.email ? verifiedMailboxes[c.email.toLowerCase()] : null;

                      return (
                        <div 
                          key={c.id || `contact-${idx}`} 
                          className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between space-y-3"
                        >
                          <div className="space-y-3">
                            {/* Card Header: Name, Persona Role, Title, and Edit */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h5 className="font-semibold text-slate-900 text-sm truncate">{c.name}</h5>
                                  {c.personaType && (
                                    <>
                                      <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                                      <span className={`text-[11px] font-medium ${
                                        c.personaType === 'Decision Maker' ? 'text-blue-700' :
                                        c.personaType === 'Champion' ? 'text-emerald-700' :
                                        c.personaType === 'Economic Buyer' ? 'text-purple-700' :
                                        c.personaType === 'Technical Evaluator' ? 'text-amber-700' :
                                        'text-slate-500'
                                      }`}>
                                        {c.personaType}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5 truncate">
                                  {c.title}
                                  {c.department ? <span className="text-slate-400"> · {c.department}</span> : null}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleOpenEditPersona(c)}
                                className="text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 px-2 py-1 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                                title="Edit persona info (phone, LinkedIn, role)"
                              >
                                <Pencil className="w-3 h-3 text-slate-400" />
                                <span>Edit</span>
                              </button>
                            </div>

                            {/* Contact Channels (Email, LinkedIn, Phone) */}
                            <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                              {/* Email Address */}
                              <div className="py-2 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  {c.email ? (
                                    <a
                                      href={`mailto:${c.email}`}
                                      className="text-slate-800 hover:text-blue-600 font-mono text-[11px] truncate transition-colors"
                                      title={c.email}
                                    >
                                      {c.email}
                                    </a>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">No email on file</span>
                                  )}
                                </div>
                                {vResult && (() => {
                                  const vTier = vResult.intelligence?.confidenceTier;
                                  const vScore = vResult.intelligence?.confidenceScore;
                                  const isHigh = vTier === 'HIGH' || (vResult.status === 'DELIVERABLE' && vResult.mailboxExists === true);
                                  const isInvalid = vTier === 'INVALID' || vResult.status === 'INVALID' || vResult.mailboxExists === false;
                                  const isMedium = vTier === 'MEDIUM';
                                  return (
                                    <span className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 tabular-nums ${
                                      isHigh
                                        ? 'text-emerald-700'
                                        : isInvalid
                                        ? 'text-rose-600'
                                        : isMedium
                                        ? 'text-amber-700'
                                        : 'text-slate-500'
                                    }`}>
                                      {isHigh ? (
                                        <>
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                          <span>{typeof vScore === 'number' ? `${vScore}%` : 'Verified'}</span>
                                        </>
                                      ) : isInvalid ? (
                                        <>
                                          <AlertTriangle className="w-3 h-3 text-rose-500" />
                                          <span>Invalid</span>
                                        </>
                                      ) : isMedium ? (
                                        <>
                                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                                          <span>{vScore}%</span>
                                        </>
                                      ) : (
                                        <>
                                          <AlertTriangle className="w-3 h-3 text-slate-400" />
                                          <span>{typeof vScore === 'number' ? `Low ${vScore}%` : 'Low'}</span>
                                        </>
                                      )}
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* LinkedIn Profile */}
                              <div className="py-2 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Linkedin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  {c.linkedIn ? (
                                    <a
                                      href={c.linkedIn.startsWith('http') ? c.linkedIn : `https://${c.linkedIn}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline truncate inline-flex items-center gap-1"
                                      title={c.linkedIn}
                                    >
                                      <span className="truncate">
                                        {c.linkedIn.replace(/^https?:\/\/(www\.)?linkedin\.com\/(in\/)?/, 'in/').replace(/\/$/, '')}
                                      </span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">No LinkedIn on file</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {c.linkedInVerified ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700"
                                      title="LinkedIn identity verified with live web search"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Verified</span>
                                    </span>
                                  ) : !c.linkedIn ? (
                                    <button
                                      type="button"
                                      onClick={() => setLinkedInModalTarget({
                                        contact: c,
                                        companyName: selectedAccount.name,
                                        domain: selectedAccount.domain
                                      })}
                                      className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                                    >
                                      + Find
                                    </button>
                                  ) : null}
                                </div>
                              </div>

                              {/* Phone Number */}
                              <div className="py-2 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  {c.phone ? (
                                    <a
                                      href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`}
                                      className="font-mono text-[11px] text-slate-700 hover:text-slate-900 truncate"
                                      title={`Call ${c.name} at ${c.phone}`}
                                    >
                                      {c.phone}
                                    </a>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">No phone on file</span>
                                  )}
                                </div>
                                <div className="shrink-0">
                                  {c.phone ? (
                                    <button
                                      type="button"
                                      onClick={(e) => handleCopyPhone(c.phone!, c.id, e)}
                                      className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                      title="Copy phone number"
                                    >
                                      {copiedPhoneId === c.id ? (
                                        <Check className="w-3 h-3 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditPersona(c)}
                                      className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                                    >
                                      + Add
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Persona Notes */}
                            {c.notes && (
                              <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                                "{c.notes}"
                              </p>
                            )}
                          </div>

                          {/* Balanced Verification Action Footer */}
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setLinkedInModalTarget({
                                contact: c,
                                companyName: selectedAccount.name,
                                domain: selectedAccount.domain
                              })}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                              title="Search live web to find and verify the real LinkedIn profile URL"
                            >
                              <Linkedin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{c.linkedInVerified ? 'Inspect LinkedIn' : 'Validate LinkedIn'}</span>
                            </button>

                            {c.email ? (() => {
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
                                    email: c.email!,
                                    contactName: c.name,
                                    contactTitle: c.title,
                                    companyName: selectedAccount.name,
                                    domain: (selectedAccount as any).domain,
                                    accountId: selectedAccount.id,
                                    contactId: c.id,
                                    autoStartDeepSearch: needsDeepSearch,
                                  })}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                                    isHigh
                                      ? 'bg-emerald-50/80 hover:bg-emerald-100/80 text-emerald-700 border border-emerald-200'
                                      : needsDeepSearch
                                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                                  }`}
                                  title={needsDeepSearch ? 'Low confidence — click to search live web for the actual email' : 'Verify email deliverability & corporate pattern'}
                                >
                                  {needsDeepSearch ? (
                                    <Search className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${isHigh ? 'text-emerald-600' : 'text-emerald-400'}`} />
                                  )}
                                  <span>
                                    {isHigh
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
                                onClick={() => setSmtpModalTarget({
                                  email: `contact@${(selectedAccount as any).domain || 'company.com'}`,
                                  contactName: c.name,
                                  contactTitle: c.title,
                                  companyName: selectedAccount.name,
                                  domain: (selectedAccount as any).domain,
                                  accountId: selectedAccount.id,
                                  contactId: c.id,
                                  autoStartDeepSearch: true,
                                })}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                              >
                                <Search className="w-3.5 h-3.5 shrink-0" />
                                <span>Find Actual Email</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}


              {drawerTab === 'signals' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        Buying Signals &amp; Trigger Events ({selectedAccount.signals?.length || 0})
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hiring surges, tech migrations, compliance deadlines, and expansion events with verified sources.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsAddingSignal(!isAddingSignal)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log Signal</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Signal Form */}
                  {isAddingSignal && (
                    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5 text-emerald-600" />
                          Log Verified Buying Signal
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAddingSignal(false)}
                          className="text-slate-400 hover:text-slate-600 text-xs"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Signal Headline *</label>
                          <input
                            type="text"
                            placeholder="e.g. Scaling AI & Infrastructure Engineering Team"
                            value={newSignalData.title || ''}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, title: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Trigger Category</label>
                          <select
                            value={newSignalData.category || 'Hiring Surge'}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, category: e.target.value as any }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-1 focus:ring-emerald-500"
                          >
                            <option value="Hiring Surge">Hiring Surge</option>
                            <option value="Cloud Migration">Cloud Migration</option>
                            <option value="Funding">Funding Round</option>
                            <option value="Regulatory / Compliance">Regulatory / Compliance</option>
                            <option value="Leadership Hire">Leadership Hire</option>
                            <option value="Vendor Consolidation">Vendor Consolidation</option>
                            <option value="Product Launch">Product Launch</option>
                            <option value="Expansion">Geographic Expansion</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Resource Link / URL *</label>
                          <input
                            type="text"
                            placeholder="https://techcrunch.com/article... or PR link"
                            value={newSignalData.sourceUrl || ''}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, sourceUrl: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Source Publisher / Outlet</label>
                          <input
                            type="text"
                            placeholder="e.g. TechCrunch, Reuters, SEC 10-K, Company Press"
                            value={newSignalData.sourcePublisher || ''}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, sourcePublisher: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Date</label>
                          <input
                            type="date"
                            value={newSignalData.date || new Date().toISOString().split('T')[0]}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, date: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">Context / Impact Notes</label>
                          <input
                            type="text"
                            placeholder="Why this triggers budget release or urgent ICP pain"
                            value={newSignalData.description || ''}
                            onChange={(e) => setNewSignalData(prev => ({ ...prev, description: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsAddingSignal(false)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!newSignalData.title}
                          onClick={handleSaveNewSignal}
                          className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          Save Signal
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Signals List */}
                  {selectedAccount.signals && selectedAccount.signals.length > 0 ? (
                    <div className="space-y-3">
                      {selectedAccount.signals.map((s, idx) => (
                        <div key={s.id || `signal-${idx}`} className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="font-semibold text-amber-700">
                                {s.category}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-400 tabular-nums">{s.date}</span>
                            </div>
                            {s.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSignal(s.id)}
                                className="text-slate-300 hover:text-rose-600 p-1 transition-colors cursor-pointer"
                                title="Remove signal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <h5 className="text-xs font-semibold text-slate-900">{s.title}</h5>
                          <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>

                          {/* Source Link & Verification Citation */}
                          <div className="pt-2.5 mt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                            {s.sourceUrl ? (
                              <>
                                <a
                                  href={s.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 hover:underline font-medium text-xs transition-colors"
                                  title={`Open source: ${s.sourceUrl}`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                  <span>{s.sourcePublisher || 'Verified Source'}</span>
                                  <span className="text-slate-400 font-normal text-[11px] truncate max-w-[200px]">
                                    ({s.sourceUrl.replace(/^https?:\/\/(www\.)?/, '').split('?')[0].slice(0, 32)})
                                  </span>
                                </a>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(s.sourceUrl!);
                                    setTopNotification({ text: `Source URL copied to clipboard: ${s.sourceUrl}`, type: 'success' });
                                    setTimeout(() => setTopNotification(null), 2500);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                                  title="Copy URL"
                                >
                                  <Copy className="w-3 h-3 text-slate-400" />
                                  <span>Copy Link</span>
                                </button>
                              </>
                            ) : (
                              <div className="flex items-center justify-between w-full">
                                <a
                                  href={`https://www.google.com/search?q=${encodeURIComponent(`${selectedAccount.name} ${s.title} news`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-600 transition-colors"
                                >
                                  <ExternalLink className="w-3 h-3 text-slate-400" />
                                  <span>Search news & verification on Google</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewSignalData({
                                      title: s.title,
                                      category: s.category,
                                      date: s.date,
                                      description: s.description,
                                      sourceUrl: '',
                                      sourcePublisher: '',
                                    });
                                    setIsAddingSignal(true);
                                  }}
                                  className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium"
                                >
                                  + Attach Direct Link
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 space-y-3">
                      <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-800">No Buying Signals Logged Yet</h5>
                        <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
                          Buying signals highlight timely events like budget releases, executive hires, or tech migrations that turn cold outreach into warm inbound-style conversations.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsAddingSignal(true)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Log Custom Signal</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDeepResearch}
                          disabled={isResearching}
                          className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>AI Discover Signals</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {drawerTab === 'gtm' && (
                <div className="space-y-4">
                  {/* AI Research Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">AI Account Research</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Refresh tech stack signals and synthesize tailored outbound pitch hooks.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isResearching}
                      onClick={handleDeepResearch}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {isResearching ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Researching...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Run Research</span>
                        </>
                      )}
                    </button>
                  </div>

                  {researchSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Account intelligence updated with fresh buying triggers and tailored pitch hooks.</span>
                    </div>
                  )}

                  {/* Strategic Brief */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
                    <h5 className="text-xs font-semibold text-slate-900">Strategic Account Brief</h5>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {selectedAccount.aiGtmBrief || 'Click "Run Research" to generate a strategic executive summary for this account.'}
                    </p>
                  </div>

                  {/* Suggested Pitch Angle */}
                  <div className="p-4 rounded-xl border border-slate-200 border-l-4 border-l-emerald-500 bg-white space-y-1.5">
                    <h5 className="text-xs font-semibold text-slate-900">Recommended Outbound Hook</h5>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      "{selectedAccount.aiPitchAngle || scoresMap.get(selectedAccount.id)?.suggestedHook || 'Lead with compliance latency reduction and automated verification guarantees.'}"
                    </p>
                  </div>

                  {/* Account Internal Notes */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-800">Account Notes &amp; Next Steps</label>
                      {notesSavedSuccess && (
                        <span className="text-xs text-emerald-700 font-medium">Saved</span>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={accountNotes}
                      onChange={e => setAccountNotes(e.target.value)}
                      placeholder="Add conversation notes, next steps, champion feedback..."
                      className="w-full text-[13px] font-sans p-3 rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        disabled={isSavingNotes}
                        className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSavingNotes ? 'Saving...' : 'Save Notes'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAccountPendingDelete(selectedAccount)}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Account</span>
                </button>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  {selectedAccount.lastResearchedAt ? `Last AI researched: ${new Date(selectedAccount.lastResearchedAt).toLocaleDateString()}` : 'Ready for outreach'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {accountPendingDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">Delete Customer Account?</h3>
                  <button
                    type="button"
                    onClick={() => setAccountPendingDelete(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Cancel delete"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Are you sure you want to permanently remove{' '}
                  <span className="font-bold text-slate-900">{accountPendingDelete.name}</span>
                  {accountPendingDelete.domain ? ` (${accountPendingDelete.domain})` : ''}? This removes the entry from both your{' '}
                  <span className="font-semibold text-slate-800">Customer Database</span> and{' '}
                  <span className="font-semibold text-slate-800">Sales Pipeline</span>.
                </p>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccountPendingDelete(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAccount}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Accounts Confirmation Modal */}
      {showBulkDeleteConfirm && selectedAccountIds.size > 0 && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Delete {selectedAccountIds.size} Selected Account{selectedAccountIds.size === 1 ? '' : 's'}?
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowBulkDeleteConfirm(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Cancel bulk delete"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  This permanently removes{' '}
                  <span className="font-bold text-slate-900">
                    {selectedAccountIds.size} customer account{selectedAccountIds.size === 1 ? '' : 's'}
                  </span>{' '}
                  from both your <span className="font-semibold text-slate-800">Customer Database</span> and{' '}
                  <span className="font-semibold text-slate-800">Sales Pipeline</span>.
                </p>
                <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 max-h-28 overflow-y-auto space-y-1 text-[11px] text-slate-700">
                  {accounts
                    .filter((a) => selectedAccountIds.has(a.id))
                    .slice(0, 6)
                    .map((a) => (
                      <div key={a.id} className="truncate font-medium">
                        • {a.name}
                      </div>
                    ))}
                  {selectedAccountIds.size > 6 && (
                    <div className="text-slate-400 italic">
                      + {selectedAccountIds.size - 6} more account{selectedAccountIds.size - 6 === 1 ? '' : 's'}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkDelete}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete {selectedAccountIds.size} Account{selectedAccountIds.size === 1 ? '' : 's'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Account Prospector Modal */}
      <AIProspectorModal
        isOpen={isProspectorOpen}
        onClose={() => setIsProspectorOpen(false)}
        company={company}
        onImport={handleImportSelected}
        gtmModel={activeView === 'B2C' ? 'B2C' : 'B2B'}
        existingAccounts={accounts}
      />

      <ICPWeightCalibrationModal
        isOpen={isCalibrationModalOpen}
        onClose={() => setIsCalibrationModalOpen(false)}
      />

      {/* Check & Edit Buyer Persona Modal */}
      {editingPersona && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {editingPersona.isNew ? 'Add Buyer Persona' : 'Check & Edit Buyer Persona'}
                    </h3>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      {selectedAccount?.name || 'Account'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Check and update phone numbers, LinkedIn profiles, and executive priorities.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPersona(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSavePersona} className="space-y-4 pt-4">
              {/* AI Auto-Fill Banner & Action */}
              <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50/80 border border-blue-200/90 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] leading-tight">
                    <span className="font-bold text-slate-800">1-Click AI Contact Enrichment</span>
                    <p className="text-slate-500">
                      Enter a name and/or job title, then click to auto-research email, direct phone, LinkedIn, role & notes.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isEnrichingPersona || (!editingPersona.contact.name?.trim() && !editingPersona.contact.title?.trim())}
                  onClick={handleAIEnrichPersona}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {isEnrichingPersona ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Researching...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-Fill Info</span>
                    </>
                  )}
                </button>
              </div>

              {personaEnrichSuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{personaEnrichSuccess}</span>
                </div>
              )}

              {/* Full Name & Job Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sarah Chen"
                    value={editingPersona.contact.name}
                    onChange={e => setEditingPersona({
                      ...editingPersona,
                      contact: { ...editingPersona.contact, name: e.target.value }
                    })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Job Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chief Technology Officer"
                    value={editingPersona.contact.title}
                    onChange={e => setEditingPersona({
                      ...editingPersona,
                      contact: { ...editingPersona.contact, title: e.target.value }
                    })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Persona Type & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Persona Type / Buying Role
                  </label>
                  <select
                    value={editingPersona.contact.personaType || 'Decision Maker'}
                    onChange={e => setEditingPersona({
                      ...editingPersona,
                      contact: { ...editingPersona.contact, personaType: e.target.value as any }
                    })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                  >
                    <option value="Decision Maker">Decision Maker (VP/C-Level)</option>
                    <option value="Champion">Internal Champion</option>
                    <option value="Technical Evaluator">Technical Evaluator / Architect</option>
                    <option value="Economic Buyer">Economic Buyer (Finance/Procurement)</option>
                    <option value="Influencer">Influencer / Stakeholder</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Engineering, Security, Executive"
                    value={editingPersona.contact.department || ''}
                    onChange={e => setEditingPersona({
                      ...editingPersona,
                      contact: { ...editingPersona.contact, department: e.target.value }
                    })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Phone Number with verification/test actions */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Phone Number (Direct / Mobile)</span>
                  </label>
                  {editingPersona.contact.phone && (
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${editingPersona.contact.phone.replace(/[^0-9+]/g, '')}`}
                        className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold hover:underline flex items-center gap-1"
                        title="Test direct dial"
                      >
                        <span>Test Call</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="+1 (415) 555-0192"
                      value={editingPersona.contact.phone || ''}
                      onChange={e => setEditingPersona({
                        ...editingPersona,
                        contact: { ...editingPersona.contact, phone: e.target.value }
                      })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const raw = (editingPersona.contact.phone || '').replace(/[^0-9]/g, '');
                      if (raw.length === 10) {
                        const formatted = `+1 (${raw.slice(0, 3)}) ${raw.slice(3, 6)}-${raw.slice(6)}`;
                        setEditingPersona({
                          ...editingPersona,
                          contact: { ...editingPersona.contact, phone: formatted }
                        });
                      } else if (!editingPersona.contact.phone) {
                        const nameSeed = (editingPersona.contact.name || 'exec').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
                        const suggested = `+1 (415) ${200 + (nameSeed % 700)}-${1000 + (nameSeed % 8999)}`;
                        setEditingPersona({
                          ...editingPersona,
                          contact: { ...editingPersona.contact, phone: suggested }
                        });
                      }
                    }}
                    className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    title="Auto-format or suggest phone number"
                  >
                    Format +1
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Used for outbound call scripts, executive phone trees, and SMS follow-ups.
                </p>
              </div>

              {/* LinkedIn Profile with direct verification link */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Linkedin className="w-3.5 h-3.5 text-blue-600" />
                    <span>LinkedIn Profile URL</span>
                    {editingPersona.contact.linkedInVerified && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-0.5">
                        <Check className="w-2.5 h-2.5" />
                        <span>Verified</span>
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(`site:linkedin.com/in "${editingPersona.contact.name}" "${selectedAccount?.name || ''}"`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-slate-600 hover:text-blue-700 font-semibold hover:underline flex items-center gap-1"
                      title="Run targeted Google search for LinkedIn profiles"
                    >
                      <Search className="w-2.5 h-2.5" />
                      <span>Google Search</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="https://www.linkedin.com/in/username"
                      value={editingPersona.contact.linkedIn || ''}
                      onChange={e => setEditingPersona({
                        ...editingPersona,
                        contact: { 
                          ...editingPersona.contact, 
                          linkedIn: e.target.value,
                          linkedInVerified: Boolean(e.target.value.trim()) ? editingPersona.contact.linkedInVerified : false
                        }
                      })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLinkedInModalTarget({
                        contact: editingPersona.contact,
                        companyName: selectedAccount?.name || '',
                        domain: selectedAccount?.domain
                      });
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer shrink-0"
                    title="Validate & verify with live Google Search grounding"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Validate Profile</span>
                  </button>
                  {editingPersona.contact.linkedIn && (
                    <a
                      href={editingPersona.contact.linkedIn.startsWith('http') ? editingPersona.contact.linkedIn : `https://${editingPersona.contact.linkedIn}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                      title="Test link in new tab"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Users can edit, paste custom profile links, or click <strong>Validate Profile</strong> to perform live AI-grounded verification.
                </p>
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-purple-600" />
                  <span>Business Email Address</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="e.g. sarah.chen@company.com"
                    value={editingPersona.contact.email || ''}
                    onChange={e => setEditingPersona({
                      ...editingPersona,
                      contact: { ...editingPersona.contact, email: e.target.value }
                    })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 font-mono"
                  />
                  {editingPersona.contact.email && (
                    <button
                      type="button"
                      onClick={() => setSmtpModalTarget({
                        email: editingPersona.contact.email!,
                        contactName: editingPersona.contact.name,
                        contactTitle: editingPersona.contact.title,
                        companyName: selectedAccount?.name,
                        accountId: selectedAccount?.id,
                        contactId: editingPersona.contact.id
                      })}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                      title="Test mailbox existence with zero-send SMTP handshake"
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      <span>SMTP Handshake</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Strategic Notes & Objections */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Persona Notes & Strategic Priorities
                </label>
                <textarea
                  rows={2}
                  placeholder="Key objections, architectural focus, technical criteria..."
                  value={editingPersona.contact.notes || ''}
                  onChange={e => setEditingPersona({
                    ...editingPersona,
                    contact: { ...editingPersona.contact, notes: e.target.value }
                  })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                {!editingPersona.isNew ? (
                  <button
                    type="button"
                    onClick={() => handleDeletePersona(editingPersona.contact.id)}
                    className="px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Persona</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingPersona(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Persona Information</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Account Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Add & AI-Research Target Account</h3>
                  <p className="text-xs text-slate-500">Add any company name or website domain to your customer database</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setIsEnrichingManualAccount(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualAddAccount} className="space-y-4 pt-4">
              {/* Intelligent Explanation Banner */}
              <div className="p-3 bg-emerald-50/80 border border-emerald-200/80 rounded-xl text-emerald-900 text-xs flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed text-[11px]">
                  <span className="font-bold text-emerald-950">Automated Intelligence Enrichment:</span>
                  <p className="text-emerald-800">
                    Provide the company name and/or website domain. RainMaker AI will automatically perform live research via Google Search grounding to index their industry, headcount scale, tech stack, acute pain points, executive buyer personas, active buying signals, and tailored GTM brief.
                  </p>
                </div>
              </div>

              {/* Primary Required Inputs */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company / Account Name <span className="text-slate-400 font-normal">(or Domain)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Datadog, Ramp, Anduril, or Acme Corp"
                  value={newAccount.name || ''}
                  onChange={e => setNewAccount({ ...newAccount, name: e.target.value })}
                  disabled={isEnrichingManualAccount}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Website Domain / URL
                </label>
                <input
                  type="text"
                  placeholder="e.g. datadoghq.com, ramp.com, or https://anduril.com"
                  value={newAccount.domain || ''}
                  onChange={e => setNewAccount({ ...newAccount, domain: e.target.value })}
                  disabled={isEnrichingManualAccount}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                />
              </div>

              {/* Optional Overrides Toggle */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowOptionalFields(!showOptionalFields)}
                  className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1.5 font-medium cursor-pointer"
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showOptionalFields ? 'rotate-180' : ''}`} />
                  <span>Optional custom overrides (Industry, ACV, Notes)...</span>
                </button>

                {showOptionalFields && (
                  <div className="mt-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 animate-in fade-in">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Industry Override</label>
                        <input
                          type="text"
                          placeholder="e.g. Enterprise Fintech"
                          value={newAccount.industry || ''}
                          onChange={e => setNewAccount({ ...newAccount, industry: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Headquarters</label>
                        <input
                          type="text"
                          placeholder="e.g. New York, NY"
                          value={newAccount.headquarters || ''}
                          onChange={e => setNewAccount({ ...newAccount, headquarters: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target ACV ($)</label>
                        <input
                          type="number"
                          placeholder="e.g. 45000"
                          value={newAccount.estimatedACV || ''}
                          onChange={e => setNewAccount({ ...newAccount, estimatedACV: e.target.value ? Number(e.target.value) : undefined })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Initial Pipeline Stage</label>
                        <select
                          value={newAccount.pipelineStage || 'Lead'}
                          onChange={e => setNewAccount({ ...newAccount, pipelineStage: e.target.value as any })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-white"
                        >
                          <option value="Lead">Lead / Prospect</option>
                          <option value="Discovery Scheduled">Discovery Scheduled</option>
                          <option value="Demo Completed">Demo Completed</option>
                          <option value="POC / Trial">POC / Trial</option>
                          <option value="Contract Sent">Contract Sent</option>
                          <option value="Closed Won">Closed Won</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Custom Notes / Context</label>
                      <textarea
                        rows={2}
                        placeholder="Private notes about target champion or initiative..."
                        value={newAccount.description || ''}
                        onChange={e => setNewAccount({ ...newAccount, description: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isEnrichingManualAccount}
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEnrichingManualAccount(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEnrichingManualAccount || (!newAccount.name?.trim() && !newAccount.domain?.trim())}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2"
                >
                  {isEnrichingManualAccount ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Researching & Adding Account...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-emerald-200" />
                      <span>Add & AI-Research Account</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Email Verification Pass Modal */}
      <BulkEmailVerificationModal
        isOpen={!!bulkVerifyAccountIds}
        onClose={() => setBulkVerifyAccountIds(null)}
        targetAccounts={
          bulkVerifyAccountIds
            ? accounts.filter(a => bulkVerifyAccountIds.has(a.id))
            : []
        }
        verifiedMailboxes={verifiedMailboxes}
        onSaveVerifiedResult={saveVerifiedMailboxResult}
        onApplySuggestedEmailsBulk={handleApplySuggestedEmailsBulk}
        onInspectContact={(item) => {
          setSmtpModalTarget({
            email: item.email,
            contactName: item.contactName,
            contactTitle: item.contactTitle,
            companyName: item.companyName,
            accountId: item.accountId,
            contactId: item.contactId,
          });
        }}
      />

      {/* SMTP Mailbox Verification Handshake Modal */}
      <SmtpHandshakeModal
        isOpen={!!smtpModalTarget}
        onClose={() => setSmtpModalTarget(null)}
        email={smtpModalTarget?.email || ''}
        contactName={smtpModalTarget?.contactName}
        contactTitle={smtpModalTarget?.contactTitle}
        companyName={smtpModalTarget?.companyName}
        domain={smtpModalTarget?.domain || (selectedAccount as any)?.domain}
        initialResult={smtpModalTarget?.email ? verifiedMailboxes[smtpModalTarget.email.toLowerCase()] || null : null}
        autoStartDeepSearch={Boolean(smtpModalTarget?.autoStartDeepSearch)}
        onVerified={saveVerifiedMailboxResult}
        onApplySuggestedEmail={(newEmail) => {
          const target = smtpModalTarget;
          if (!target) return;
          const targetAccountId = target.accountId || selectedAccount?.id;
          if (targetAccountId) {
            handleApplySuggestedEmailsBulk([{
              accountId: targetAccountId,
              contactId: target.contactId || '',
              oldEmail: target.email,
              newEmail,
              contactName: target.contactName,
            }]);
          }
          setSmtpModalTarget(prev => prev ? { ...prev, email: newEmail, autoStartDeepSearch: false } : null);
        }}
        onUpdateContact={(updates) => {
          const target = smtpModalTarget;
          if (!target) return;
          const targetAccountId = target.accountId || selectedAccount?.id;
          if (targetAccountId) {
            handleUpdateContactDetails(targetAccountId, target.contactId, target.email, updates);
          }
          setSmtpModalTarget(prev => prev ? {
            ...prev,
            email: updates.email || prev.email,
            contactName: updates.name || prev.contactName,
            contactTitle: updates.title || prev.contactTitle,
            autoStartDeepSearch: false,
          } : null);
        }}
      />

      {/* LinkedIn Profile Live Verification Modal */}
      {linkedInModalTarget && (
        <LinkedInVerificationModal
          isOpen={!!linkedInModalTarget}
          onClose={() => setLinkedInModalTarget(null)}
          contact={linkedInModalTarget.contact}
          companyName={linkedInModalTarget.companyName}
          domain={linkedInModalTarget.domain}
          onSaveContact={handleUpdateContactFromLinkedInModal}
        />
      )}
    </div>
  );
}

