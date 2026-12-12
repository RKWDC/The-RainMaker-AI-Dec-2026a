import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import {
  Building2,
  UserSearch,
  Search,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Globe,
  Mail,
  Phone,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  AlertCircle,
  Download,
  Bookmark,
  BookmarkCheck,
  Trash2,
  RefreshCw,
  Plus,
  Database,
  X,
  Link2,
  LayoutGrid,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCompany } from '../lib/companyContext';
import { B2BAccount, CustomerAccount, CustomerContact, Investor, SmtpVerificationResult } from '../types';
import { loadUnifiedMasterInvestors } from '../lib/investorStorage';
import { getStoredCompanyAccounts, saveStoredCompanyAccounts } from '../lib/customerAccountStorage';
import {
  CompanyLookupResult,
  ContactLookupResult,
  LocalDirectoryMatch,
  LookupContact,
  SavedLookupEntry,
  buildCompanyLookupFromCustomer,
  buildCompanyLookupFromInvestor,
  deleteLookupEntry,
  downloadLookupCsv,
  extractDomain,
  loadSavedLookups,
  safeExternalUrl,
  saveLookupEntry,
  searchLocalDirectory,
} from '../lib/lookupStorage';
import SmtpHandshakeModal from '../components/customer/SmtpHandshakeModal';
import LinkedInVerificationModal, { LinkedInIcon } from '../components/customer/LinkedInVerificationModal';

type LookupType = 'company' | 'contact';
type ViewMode = 'onboarding' | 'result' | 'saved';

const COMPANY_EXAMPLES = [
  { label: 'Stripe', query: 'Stripe', domain: 'stripe.com' },
  { label: 'Anduril Industries', query: 'Anduril Industries', domain: 'anduril.com' },
  { label: 'Thoma Bravo', query: 'Thoma Bravo', domain: 'thomabravo.com' },
];

const CONTACT_EXAMPLES = [
  { label: 'Patrick Collison · Stripe', name: 'Patrick Collison', company: 'Stripe', domain: 'stripe.com', title: 'CEO' },
  { label: 'Palmer Luckey · Anduril', name: 'Palmer Luckey', company: 'Anduril Industries', domain: 'anduril.com', title: 'Founder' },
  { label: 'Orlando Bravo · Thoma Bravo', name: 'Orlando Bravo', company: 'Thoma Bravo', domain: 'thomabravo.com', title: 'Managing Partner' },
];

export default function Lookup() {
  const { user, isLookupOnlyMode, setLookupOnlyMode } = useAuth();
  const { activeCompany } = useCompany();
  const [searchParams, setSearchParams] = useSearchParams();

  // Onboarding & navigation state
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    searchParams.get('tab') === 'saved' ? 'saved' : 'onboarding'
  );
  const [onboardingStep, setOnboardingStep] = useState<0 | 1>(0);
  const [lookupType, setLookupType] = useState<LookupType>('company');
  const [isTogglingLookupMode, setIsTogglingLookupMode] = useState(false);
  const [showHeaderActions, setShowHeaderActions] = useState(false);
  const headerActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setShowHeaderActions(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHeaderActions(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Sync ?tab=saved / ?tab=new URL queries from sidebar links
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'saved') {
      setViewMode('saved');
    } else if (tab === 'new') {
      setViewMode('onboarding');
      setOnboardingStep(0);
      setErrorMsg(null);
    }
  }, [searchParams]);

  // Company lookup inputs
  const [companyQuery, setCompanyQuery] = useState('');

  // Contact lookup inputs
  const [contactName, setContactName] = useState('');
  const [contactCompany, setContactCompany] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [contactEmailHint, setContactEmailHint] = useState('');

  // Active results & loading
  const [isSearching, setIsSearching] = useState(false);
  const [searchStatusLabel, setSearchStatusLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [companyResult, setCompanyResult] = useState<CompanyLookupResult | null>(null);
  const [contactResult, setContactResult] = useState<ContactLookupResult | null>(null);
  const [activeResultType, setActiveResultType] = useState<LookupType>('company');

  // Find additional person inside a company result
  const [findPersonInput, setFindPersonInput] = useState('');
  const [isFindingPerson, setIsFindingPerson] = useState(false);
  const [findPersonError, setFindPersonError] = useState<string | null>(null);

  // Saved lookups & local directory index
  const [savedLookups, setSavedLookups] = useState<SavedLookupEntry[]>([]);
  const [savedFilterQuery, setSavedFilterQuery] = useState('');
  const [directoryInvestors, setDirectoryInvestors] = useState<Investor[]>([]);
  const [directoryCustomers, setDirectoryCustomers] = useState<CustomerAccount[]>([]);

  // Feedback & micro-interaction state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Email & LinkedIn verification modals
  const [smtpTarget, setSmtpTarget] = useState<{
    email: string;
    contactId?: string;
    contactName?: string;
    contactTitle?: string;
    companyName?: string;
    domain?: string;
    autoStartDeepSearch?: boolean;
    scope: 'company_contact' | 'standalone_contact';
  } | null>(null);
  const autoCheckedLookupRef = useRef<Set<string>>(new Set());

  const [linkedInTarget, setLinkedInTarget] = useState<{
    contact: CustomerContact;
    companyName: string;
    domain?: string;
    scope: 'company_contact' | 'standalone_contact';
  } | null>(null);

  // Load saved lookups & RainMaker directories on mount
  useEffect(() => {
    let active = true;
    loadSavedLookups(user?.uid).then((entries) => {
      if (active) setSavedLookups(entries);
    });
    loadUnifiedMasterInvestors()
      .then((invs) => {
        if (active) setDirectoryInvestors(invs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.uid]);

  useEffect(() => {
    setDirectoryCustomers(getStoredCompanyAccounts(activeCompany?.id));
  }, [activeCompany?.id]);

  // Instant local directory matches as user types
  const liveDirectoryMatches = useMemo<LocalDirectoryMatch[]>(() => {
    const query =
      lookupType === 'company'
        ? companyQuery
        : [contactName, contactCompany, contactEmailHint].filter(Boolean).join(' ');
    if (query.trim().length < 2) return [];
    return searchLocalDirectory(query, lookupType, directoryInvestors, directoryCustomers);
  }, [lookupType, companyQuery, contactName, contactCompany, contactEmailHint, directoryInvestors, directoryCustomers]);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => {
      setActionNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const copyValue = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const currentSavedId = useMemo(() => {
    if (activeResultType === 'company' && companyResult) {
      const slug = (companyResult.domain || companyResult.canonicalName).toLowerCase().replace(/[^a-z0-9]/g, '');
      return `company-${slug}`;
    }
    if (activeResultType === 'contact' && contactResult) {
      const slug = `${contactResult.fullName}-${contactResult.companyDomain || contactResult.companyName}`
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      return `contact-${slug}`;
    }
    return '';
  }, [activeResultType, companyResult, contactResult]);

  const isCurrentSaved = useMemo(
    () => Boolean(currentSavedId && savedLookups.some((s) => s.id === currentSavedId)),
    [currentSavedId, savedLookups]
  );

  // Execute live company lookup
  const runCompanyLookup = async (overrideQuery?: string, overrideDomain?: string) => {
    const q = (overrideQuery !== undefined ? overrideQuery : companyQuery).trim();
    const dom = (overrideDomain || '').trim();
    if (!q && !dom) {
      setErrorMsg('Enter a company name or website domain to run a lookup.');
      return;
    }

    setErrorMsg(null);
    setFindPersonError(null);
    setIsSearching(true);
    setSearchStatusLabel(`Looking up ${q || dom} — checking company details, email format, and leadership contacts...`);

    try {
      const response = await fetch('/api/lookup/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, domain: dom }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.result) {
        throw new Error(data.error || 'Company lookup failed. Please check the name or domain and try again.');
      }

      const result: CompanyLookupResult = data.result;
      setCompanyResult(result);
      setActiveResultType('company');
      setCompanyQuery(result.canonicalName);
      setViewMode('result');

      // Auto-save to recent/saved history
      const entryId = `company-${(result.domain || result.canonicalName).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const updated = await saveLookupEntry(user?.uid, {
        id: entryId,
        type: 'company',
        label: result.canonicalName,
        subtitle: [result.industry, result.headquarters].filter(Boolean).join(' · '),
        domain: result.domain,
        savedAt: new Date().toISOString(),
        companyData: result,
      });
      setSavedLookups(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to complete company lookup right now.');
    } finally {
      setIsSearching(false);
    }
  };

  // Execute live contact lookup
  const runContactLookup = async (override?: {
    name?: string;
    company?: string;
    domain?: string;
    title?: string;
    email?: string;
  }) => {
    const nameVal = (override?.name !== undefined ? override.name : contactName).trim();
    const companyVal = (override?.company !== undefined ? override.company : contactCompany).trim();
    const titleVal = (override?.title !== undefined ? override.title : contactTitle).trim();
    const emailVal = (override?.email !== undefined ? override.email : contactEmailHint).trim();
    const domainVal =
      override?.domain ||
      (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(companyVal.replace(/^https?:\/\//i, '').replace(/^www\./i, ''))
        ? extractDomain(companyVal)
        : '');

    if (!nameVal && !emailVal && !titleVal) {
      setErrorMsg('Enter a person’s name, job title, or email address to run a lookup.');
      return;
    }

    setErrorMsg(null);
    setIsSearching(true);
    setSearchStatusLabel(
      `Looking up ${nameVal || titleVal || emailVal}${companyVal ? ` at ${companyVal}` : ''} — finding work email, LinkedIn, and running live DNS/MX deliverability checks...`
    );

    try {
      const response = await fetch('/api/lookup/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameVal,
          company: companyVal,
          domain: domainVal,
          title: titleVal,
          email: emailVal,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.result) {
        throw new Error(data.error || 'Contact lookup failed. Try adding their company name or domain.');
      }

      const result: ContactLookupResult = data.result;
      setContactResult(result);
      setActiveResultType('contact');
      setLookupType('contact');
      setContactName(result.fullName);
      setContactCompany(result.companyName || companyVal);
      setContactTitle(result.title || titleVal);
      setViewMode('result');

      const entryId = `contact-${`${result.fullName}-${result.companyDomain || result.companyName}`
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')}`;
      const updated = await saveLookupEntry(user?.uid, {
        id: entryId,
        type: 'contact',
        label: result.fullName,
        subtitle: [result.title, result.companyName].filter(Boolean).join(' · '),
        domain: result.companyDomain,
        savedAt: new Date().toISOString(),
        contactData: result,
      });
      setSavedLookups(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to complete contact lookup right now.');
    } finally {
      setIsSearching(false);
    }
  };

  // Find an additional contact inside the active Company result
  const handleFindPersonAtCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyResult || !findPersonInput.trim()) return;

    const queryText = findPersonInput.trim();
    const looksLikeRole = /\b(ceo|cfo|cto|coo|cro|cmo|ciso|vp|vice president|director|head of|chief|partner|founder|president|general counsel|manager)\b/i.test(
      queryText
    );

    setIsFindingPerson(true);
    setFindPersonError(null);

    try {
      const response = await fetch('/api/lookup/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: looksLikeRole && queryText.split(/\s+/).length <= 4 ? '' : queryText,
          title: looksLikeRole ? queryText : '',
          company: companyResult.canonicalName,
          domain: companyResult.domain,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.result) {
        throw new Error(data.error || 'Could not locate a matching contact.');
      }

      const found: ContactLookupResult = data.result;
      const newContact: LookupContact = {
        id: found.id || `lookup-contact-${Date.now()}`,
        name: found.fullName,
        title: found.title || queryText,
        department: found.department,
        seniority: found.seniority,
        email: found.workEmail,
        phone: found.phone,
        linkedIn: found.linkedInUrl,
        linkedInConfidence: found.linkedInConfidence,
        notes: found.bio,
        emailScore: found.emailVerification?.intelligence?.confidenceScore,
        emailTier: found.emailVerification?.intelligence?.confidenceTier,
      };

      const nextCompany: CompanyLookupResult = {
        ...companyResult,
        keyContacts: [
          newContact,
          ...companyResult.keyContacts.filter(
            (c) => c.name.toLowerCase() !== newContact.name.toLowerCase()
          ),
        ],
      };

      setCompanyResult(nextCompany);
      setFindPersonInput('');
      showNotice(`Added ${newContact.name} (${newContact.title}) to ${companyResult.canonicalName}.`);

      // Update saved copy if already stored
      const entryId = `company-${(nextCompany.domain || nextCompany.canonicalName).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const updated = await saveLookupEntry(user?.uid, {
        id: entryId,
        type: 'company',
        label: nextCompany.canonicalName,
        subtitle: [nextCompany.industry, nextCompany.headquarters].filter(Boolean).join(' · '),
        domain: nextCompany.domain,
        savedAt: new Date().toISOString(),
        companyData: nextCompany,
      });
      setSavedLookups(updated);
    } catch (err: any) {
      setFindPersonError(err?.message || 'Unable to find that contact right now.');
    } finally {
      setIsFindingPerson(false);
    }
  };

  // Load a local directory match directly
  const handleSelectDirectoryMatch = (match: LocalDirectoryMatch) => {
    setErrorMsg(null);
    if (match.kind === 'company') {
      const built = match.investorRecord
        ? buildCompanyLookupFromInvestor(match.investorRecord)
        : match.customerRecord
        ? buildCompanyLookupFromCustomer(match.customerRecord)
        : null;

      if (built) {
        setCompanyResult(built);
        setActiveResultType('company');
        setLookupType('company');
        setCompanyQuery(built.canonicalName);
        setViewMode('result');
        return;
      }
      runCompanyLookup(match.companyName, match.domain);
    } else {
      setContactName(match.name);
      setContactCompany(match.companyName);
      setContactEmailHint(match.email || '');
      runContactLookup({
        name: match.name,
        company: match.companyName,
        domain: match.domain,
        email: match.email,
      });
    }
  };

  // Promote company lookup into Customer Database
  const handleSaveToCustomerDatabase = () => {
    if (!companyResult) return;
    if (!activeCompany?.id) {
      showNotice('Select or create a workspace profile in the sidebar first to add accounts to Customer Database.');
      return;
    }

    const existing = getStoredCompanyAccounts(activeCompany.id);
    const alreadyExists = existing.some(
      (a) =>
        (companyResult.domain && 'domain' in a && extractDomain(a.domain) === companyResult.domain) ||
        a.name.toLowerCase() === companyResult.canonicalName.toLowerCase()
    );

    if (alreadyExists) {
      showNotice(`${companyResult.canonicalName} is already in your Customer Database.`);
      return;
    }

    const validEmployeeRanges = ['1-10', '11-50', '51-200', '201-1000', '1000+'] as const;
    const mappedRange = validEmployeeRanges.includes(companyResult.employeeRange as any)
      ? (companyResult.employeeRange as B2BAccount['employeeCount'])
      : '201-1000';

    const newAccount: B2BAccount = {
      id: `cust-lookup-${Date.now()}`,
      gtmModel: 'B2B',
      name: companyResult.canonicalName,
      domain: companyResult.domain || `${companyResult.canonicalName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      industry: companyResult.industry || 'Enterprise',
      employeeCount: mappedRange,
      headquarters: companyResult.headquarters || 'United States',
      description: companyResult.description,
      estimatedARR: companyResult.estimatedRevenue || undefined,
      estimatedACV: 35000,
      techStack: companyResult.techStack || [],
      painPoints: [],
      pipelineStage: 'Lead',
      contacts: companyResult.keyContacts.map((c, idx) => ({
        id: c.id || `cust-ct-${Date.now()}-${idx}`,
        name: c.name,
        title: c.title,
        personaType: 'Decision Maker',
        department: c.department || 'Executive',
        email: c.email,
        phone: c.phone,
        linkedIn: c.linkedIn,
        linkedInVerified: c.linkedInVerified,
        linkedInConfidence: c.linkedInConfidence,
        notes: c.notes,
      })),
      signals: companyResult.recentHighlights.map((h, idx) => ({
        id: `sig-lookup-${Date.now()}-${idx}`,
        title: h.title,
        category: 'Expansion',
        date: h.date || new Date().toISOString().split('T')[0],
        description: h.summary,
        urgencyLevel: 'Medium',
        sourceUrl: h.sourceUrl,
        sourcePublisher: h.sourcePublisher,
      })),
    };

    const nextAccounts = [newAccount, ...existing];
    saveStoredCompanyAccounts(activeCompany.id, nextAccounts);
    setDirectoryCustomers(nextAccounts);
    showNotice(`Saved ${companyResult.canonicalName} and ${newAccount.contacts.length} contact(s) to Customer Database.`);
  };

  // Toggle save/bookmark on current lookup
  const handleToggleSaveCurrent = async () => {
    if (!currentSavedId) return;
    if (isCurrentSaved) {
      const updated = await deleteLookupEntry(user?.uid, currentSavedId);
      setSavedLookups(updated);
      showNotice('Removed from Saved Lookups.');
      return;
    }

    if (activeResultType === 'company' && companyResult) {
      const updated = await saveLookupEntry(user?.uid, {
        id: currentSavedId,
        type: 'company',
        label: companyResult.canonicalName,
        subtitle: [companyResult.industry, companyResult.headquarters].filter(Boolean).join(' · '),
        domain: companyResult.domain,
        savedAt: new Date().toISOString(),
        companyData: companyResult,
      });
      setSavedLookups(updated);
      showNotice(`Saved ${companyResult.canonicalName}.`);
    } else if (activeResultType === 'contact' && contactResult) {
      const updated = await saveLookupEntry(user?.uid, {
        id: currentSavedId,
        type: 'contact',
        label: contactResult.fullName,
        subtitle: [contactResult.title, contactResult.companyName].filter(Boolean).join(' · '),
        domain: contactResult.companyDomain,
        savedAt: new Date().toISOString(),
        contactData: contactResult,
      });
      setSavedLookups(updated);
      showNotice(`Saved ${contactResult.fullName}.`);
    }
  };

  // Export CSV for current view or all saved lookups
  const handleExportCsv = () => {
    if (viewMode === 'saved') {
      const rows: Parameters<typeof downloadLookupCsv>[1] = [];
      for (const entry of savedLookups) {
        if (entry.type === 'company' && entry.companyData) {
          const co = entry.companyData;
          if (co.keyContacts.length === 0) {
            rows.push({
              company: co.canonicalName,
              domain: co.domain,
              industry: co.industry,
              headquarters: co.headquarters,
              contactName: '',
              title: '',
              department: '',
              email: co.emailPattern || '',
              phone: co.phone || '',
              linkedIn: co.linkedInUrl || '',
              notes: co.description,
            });
          } else {
            for (const c of co.keyContacts) {
              rows.push({
                company: co.canonicalName,
                domain: co.domain,
                industry: co.industry,
                headquarters: co.headquarters,
                contactName: c.name,
                title: c.title,
                department: c.department || '',
                email: c.email || '',
                phone: c.phone || co.phone || '',
                linkedIn: c.linkedIn || '',
                notes: c.notes || '',
              });
            }
          }
        } else if (entry.type === 'contact' && entry.contactData) {
          const ct = entry.contactData;
          rows.push({
            company: ct.companyName,
            domain: ct.companyDomain,
            industry: ct.companyIndustry || '',
            headquarters: ct.location || ct.companyHeadquarters || '',
            contactName: ct.fullName,
            title: ct.title,
            department: ct.department || '',
            email: ct.workEmail,
            phone: ct.phone || '',
            linkedIn: ct.linkedInUrl || '',
            notes: ct.bio || '',
          });
        }
      }
      if (rows.length === 0) {
        showNotice('No saved lookups to export yet.');
        return;
      }
      downloadLookupCsv(`rainmaker-saved-lookups-${new Date().toISOString().split('T')[0]}.csv`, rows);
      showNotice(`Exported ${rows.length} row(s) to CSV.`);
      return;
    }

    if (activeResultType === 'company' && companyResult) {
      const rows =
        companyResult.keyContacts.length > 0
          ? companyResult.keyContacts.map((c) => ({
              company: companyResult.canonicalName,
              domain: companyResult.domain,
              industry: companyResult.industry,
              headquarters: companyResult.headquarters,
              contactName: c.name,
              title: c.title,
              department: c.department || '',
              email: c.email || '',
              phone: c.phone || companyResult.phone || '',
              linkedIn: c.linkedIn || '',
              notes: c.notes || '',
            }))
          : [
              {
                company: companyResult.canonicalName,
                domain: companyResult.domain,
                industry: companyResult.industry,
                headquarters: companyResult.headquarters,
                contactName: '',
                title: '',
                department: '',
                email: companyResult.emailPattern || '',
                phone: companyResult.phone || '',
                linkedIn: companyResult.linkedInUrl || '',
                notes: companyResult.description,
              },
            ];
      const slug = companyResult.canonicalName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadLookupCsv(`lookup-${slug}.csv`, rows);
      showNotice(`Exported ${companyResult.canonicalName} to CSV.`);
    } else if (activeResultType === 'contact' && contactResult) {
      const slug = contactResult.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadLookupCsv(`lookup-${slug}.csv`, [
        {
          company: contactResult.companyName,
          domain: contactResult.companyDomain,
          industry: contactResult.companyIndustry || '',
          headquarters: contactResult.location || contactResult.companyHeadquarters || '',
          contactName: contactResult.fullName,
          title: contactResult.title,
          department: contactResult.department || '',
          email: contactResult.workEmail,
          phone: contactResult.phone || '',
          linkedIn: contactResult.linkedInUrl || '',
          notes: contactResult.bio || '',
        },
      ]);
      showNotice(`Exported ${contactResult.fullName} to CSV.`);
    }
  };

  // Handle verified email updates from SmtpHandshakeModal
  const handleSmtpVerified = (verifiedEmail: string, result: SmtpVerificationResult) => {
    if (!smtpTarget) return;
    if (smtpTarget.scope === 'standalone_contact' && contactResult) {
      setContactResult({
        ...contactResult,
        workEmail: verifiedEmail,
        emailVerification: result,
      });
    } else if (smtpTarget.scope === 'company_contact' && companyResult && smtpTarget.contactId) {
      setCompanyResult({
        ...companyResult,
        keyContacts: companyResult.keyContacts.map((c) =>
          c.id === smtpTarget.contactId
            ? {
                ...c,
                email: verifiedEmail,
                emailScore: result.intelligence?.confidenceScore,
                emailTier: result.intelligence?.confidenceTier,
              }
            : c
        ),
      });
    }
  };

  const handleApplySuggestedEmail = async (newEmail: string) => {
    if (!smtpTarget) return;
    const clean = newEmail.trim().toLowerCase();
    if (smtpTarget.scope === 'standalone_contact' && contactResult) {
      const updatedContact: ContactLookupResult = {
        ...contactResult,
        workEmail: clean,
      };
      setContactResult(updatedContact);
      setSmtpTarget({ ...smtpTarget, email: clean });
      if (currentSavedId) {
        const updated = await saveLookupEntry(user?.uid, {
          id: currentSavedId,
          type: 'contact',
          label: updatedContact.fullName,
          subtitle: [updatedContact.title, updatedContact.companyName].filter(Boolean).join(' · '),
          domain: updatedContact.companyDomain,
          savedAt: new Date().toISOString(),
          contactData: updatedContact,
        });
        setSavedLookups(updated);
      }
    } else if (smtpTarget.scope === 'company_contact' && companyResult && smtpTarget.contactId) {
      const updatedCompany: CompanyLookupResult = {
        ...companyResult,
        keyContacts: companyResult.keyContacts.map((c) =>
          c.id === smtpTarget.contactId ? { ...c, email: clean } : c
        ),
      };
      setCompanyResult(updatedCompany);
      setSmtpTarget({ ...smtpTarget, email: clean });
      if (currentSavedId) {
        const updated = await saveLookupEntry(user?.uid, {
          id: currentSavedId,
          type: 'company',
          label: updatedCompany.canonicalName,
          subtitle: [updatedCompany.industry, updatedCompany.headquarters].filter(Boolean).join(' · '),
          domain: updatedCompany.domain,
          savedAt: new Date().toISOString(),
          companyData: updatedCompany,
        });
        setSavedLookups(updated);
      }
    }
  };

  const handleUpdateLookupContact = async (updates: {
    email?: string;
    name?: string;
    title?: string;
    linkedIn?: string;
  }) => {
    if (!smtpTarget) return;
    const cleanEmail = updates.email ? updates.email.trim().toLowerCase() : undefined;
    if (smtpTarget.scope === 'standalone_contact' && contactResult) {
      const updatedContact: ContactLookupResult = {
        ...contactResult,
        ...(cleanEmail ? { workEmail: cleanEmail } : {}),
        ...(updates.name ? { fullName: updates.name } : {}),
        ...(updates.title ? { title: updates.title } : {}),
        ...(updates.linkedIn ? { linkedInUrl: updates.linkedIn } : {}),
      };
      setContactResult(updatedContact);
      setSmtpTarget({
        ...smtpTarget,
        email: cleanEmail || smtpTarget.email,
        contactName: updates.name || smtpTarget.contactName,
        contactTitle: updates.title || smtpTarget.contactTitle,
        autoStartDeepSearch: false,
      });
      if (currentSavedId) {
        const updated = await saveLookupEntry(user?.uid, {
          id: currentSavedId,
          type: 'contact',
          label: updatedContact.fullName,
          subtitle: [updatedContact.title, updatedContact.companyName].filter(Boolean).join(' · '),
          domain: updatedContact.companyDomain,
          savedAt: new Date().toISOString(),
          contactData: updatedContact,
        });
        setSavedLookups(updated);
      }
    } else if (smtpTarget.scope === 'company_contact' && companyResult && smtpTarget.contactId) {
      const updatedCompany: CompanyLookupResult = {
        ...companyResult,
        keyContacts: companyResult.keyContacts.map((c) =>
          c.id === smtpTarget.contactId
            ? {
                ...c,
                ...(cleanEmail ? { email: cleanEmail } : {}),
                ...(updates.name ? { name: updates.name } : {}),
                ...(updates.title ? { title: updates.title } : {}),
                ...(updates.linkedIn ? { linkedIn: updates.linkedIn } : {}),
              }
            : c
        ),
      };
      setCompanyResult(updatedCompany);
      setSmtpTarget({
        ...smtpTarget,
        email: cleanEmail || smtpTarget.email,
        contactName: updates.name || smtpTarget.contactName,
        contactTitle: updates.title || smtpTarget.contactTitle,
        autoStartDeepSearch: false,
      });
      if (currentSavedId) {
        const updated = await saveLookupEntry(user?.uid, {
          id: currentSavedId,
          type: 'company',
          label: updatedCompany.canonicalName,
          subtitle: [updatedCompany.industry, updatedCompany.headquarters].filter(Boolean).join(' · '),
          domain: updatedCompany.domain,
          savedAt: new Date().toISOString(),
          companyData: updatedCompany,
        });
        setSavedLookups(updated);
      }
    }
  };

  // Automatically verify & enrich unverified contact emails when a company card opens in Lookup
  useEffect(() => {
    if (!companyResult || !companyResult.keyContacts || companyResult.keyContacts.length === 0) return;
    const key = `${companyResult.canonicalName}|${companyResult.domain}`;
    if (autoCheckedLookupRef.current.has(key)) return;

    const needsCheck = companyResult.keyContacts.some((c) => typeof c.emailScore !== 'number');
    if (!needsCheck) {
      autoCheckedLookupRef.current.add(key);
      return;
    }

    autoCheckedLookupRef.current.add(key);
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/contacts/auto-enrich-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: companyResult.canonicalName,
            domain: companyResult.domain,
            contacts: companyResult.keyContacts.slice(0, 8).map((c) => ({
              id: c.id,
              name: c.name,
              title: c.title,
              email: c.email || '',
            })),
          }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.success || !Array.isArray(data.results) || cancelled) return;

        const byId = new Map<string, any>();
        for (const r of data.results) {
          if (r.contactId) byId.set(r.contactId, r);
        }

        setCompanyResult((prev) => {
          if (!prev || prev.canonicalName !== companyResult.canonicalName) return prev;
          return {
            ...prev,
            keyContacts: prev.keyContacts.map((c) => {
              const m = byId.get(c.id);
              if (!m) return c;
              const nextEmail = m.autoUpdatedEmail && m.finalEmail ? m.finalEmail : c.email;
              return {
                ...c,
                email: nextEmail,
                emailScore: m.verification?.intelligence?.confidenceScore ?? c.emailScore,
                emailTier: m.verification?.intelligence?.confidenceTier ?? c.emailTier,
                ...(!c.linkedIn && m.verifiedLinkedIn ? { linkedIn: m.verifiedLinkedIn } : {}),
              };
            }),
          };
        });
      } catch (err) {
        console.warn('Lookup auto-enrich skipped:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [companyResult?.canonicalName, companyResult?.domain]);

  const handleLinkedInSaved = async (updatedContact: CustomerContact) => {
    if (!linkedInTarget) return;
    if (linkedInTarget.scope === 'standalone_contact' && contactResult) {
      const next: ContactLookupResult = {
        ...contactResult,
        linkedInUrl: updatedContact.linkedIn || contactResult.linkedInUrl,
        linkedInVerified: true,
        linkedInConfidence: updatedContact.linkedInConfidence || 'HIGH',
      };
      setContactResult(next);
    } else if (linkedInTarget.scope === 'company_contact' && companyResult) {
      setCompanyResult({
        ...companyResult,
        keyContacts: companyResult.keyContacts.map((c) =>
          c.id === updatedContact.id
            ? {
                ...c,
                linkedIn: updatedContact.linkedIn || c.linkedIn,
                linkedInVerified: true,
                linkedInConfidence: updatedContact.linkedInConfidence || 'HIGH',
              }
            : c
        ),
      });
    }
  };

  const filteredSavedLookups = useMemo(() => {
    const q = savedFilterQuery.trim().toLowerCase();
    if (!q) return savedLookups;
    return savedLookups.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        (s.domain || '').toLowerCase().includes(q)
    );
  }, [savedLookups, savedFilterQuery]);

  const startNewLookup = (type?: LookupType) => {
    if (type) {
      setLookupType(type);
      setOnboardingStep(1);
    } else {
      setOnboardingStep(0);
    }
    setErrorMsg(null);
    setViewMode('onboarding');
  };

  const openSavedEntry = (entry: SavedLookupEntry) => {
    setErrorMsg(null);
    if (entry.type === 'company' && entry.companyData) {
      setCompanyResult(entry.companyData);
      setActiveResultType('company');
      setLookupType('company');
      setCompanyQuery(entry.companyData.canonicalName);
      setViewMode('result');
    } else if (entry.type === 'contact' && entry.contactData) {
      setContactResult(entry.contactData);
      setActiveResultType('contact');
      setLookupType('contact');
      setContactName(entry.contactData.fullName);
      setContactCompany(entry.contactData.companyName);
      setViewMode('result');
    }
  };

  const renderConfidenceInline = (score?: number, tier?: 'HIGH' | 'MEDIUM' | 'LOW' | 'INVALID') => {
    if (score === undefined || !tier) return null;
    const colorClass =
      tier === 'HIGH'
        ? 'text-emerald-700'
        : tier === 'INVALID'
        ? 'text-rose-700'
        : tier === 'MEDIUM'
        ? 'text-amber-700'
        : 'text-slate-600';
    const Icon = tier === 'HIGH' ? ShieldCheck : tier === 'INVALID' ? ShieldAlert : AlertTriangle;
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-medium font-mono tabular-nums ${colorClass}`}>
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>
          {score}% {tier === 'HIGH' ? 'Verified' : tier === 'INVALID' ? 'High Risk' : tier === 'MEDIUM' ? 'Moderate' : 'Low'}
        </span>
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Clean Unified Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight truncate">
            Contact &amp; Company Lookup
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5 flex-wrap">
            <span>Live web enrichment &amp; email deliverability checks</span>
            {isLookupOnlyMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-indigo-700">Lookup-Only Mode active</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Clean Segmented View Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => {
                startNewLookup();
                if (searchParams.get('tab')) setSearchParams({}, { replace: true });
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'onboarding'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Guided Lookup
            </button>
            {(companyResult || contactResult) && (
              <button
                type="button"
                onClick={() => {
                  setViewMode('result');
                  if (searchParams.get('tab')) setSearchParams({}, { replace: true });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'result'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Current Result
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setViewMode('saved');
                setSearchParams({ tab: 'saved' }, { replace: true });
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                viewMode === 'saved'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved ({savedLookups.length})
            </button>
          </div>

          {/* Accessible Actions Overflow Menu */}
          <div className="relative" ref={headerActionsRef}>
            <button
              type="button"
              onClick={() => setShowHeaderActions((v) => !v)}
              aria-expanded={showHeaderActions}
              aria-haspopup="menu"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showHeaderActions && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs"
              >
                {((viewMode === 'result' && (companyResult || contactResult)) ||
                  (viewMode === 'saved' && savedLookups.length > 0)) && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowHeaderActions(false);
                        handleExportCsv();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Export CSV</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                  </>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const directUrl = `${window.location.origin}/lookup?mode=lookup`;
                    navigator.clipboard.writeText(directUrl).catch(() => {});
                    setCopiedKey('direct-lookup-url');
                    setTimeout(() => setCopiedKey((prev) => (prev === 'direct-lookup-url' ? null : prev)), 2200);
                    setShowHeaderActions(false);
                    showNotice('Direct Lookup-Only link copied. Opening it lands users straight on Lookup with a streamlined sidebar.');
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  {copiedKey === 'direct-lookup-url' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span>{copiedKey === 'direct-lookup-url' ? 'Direct Link Copied' : 'Copy Direct Link'}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={isTogglingLookupMode}
                  onClick={async () => {
                    setShowHeaderActions(false);
                    setIsTogglingLookupMode(true);
                    try {
                      const next = !isLookupOnlyMode;
                      await setLookupOnlyMode(next);
                      showNotice(
                        next
                          ? 'Lookup-Only Mode enabled — you will land directly on Lookup with a streamlined sidebar.'
                          : 'Full RainMaker workspace restored — all Capital, Customer, and Gov modules are available in the sidebar.'
                      );
                    } finally {
                      setIsTogglingLookupMode(false);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left disabled:opacity-50"
                >
                  <span className="flex items-center gap-2.5">
                    {isLookupOnlyMode ? (
                      <LayoutGrid className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    ) : (
                      <UserSearch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span>{isLookupOnlyMode ? 'Restore Full Workspace' : 'Enable Lookup-Only Mode'}</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Transient Confirmation Notice */}
      {actionNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 p-0.5 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: SIMPLE GUIDED ONBOARDING (Matches RainMaker Quick-Start Style) */}
      {/* ===================================================================== */}
      {viewMode === 'onboarding' && (
        <div className="max-w-2xl mx-auto pt-2">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Top Progress Bar */}
            <div className="w-full bg-slate-100 h-1 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  lookupType === 'contact' ? 'bg-emerald-600' : 'bg-indigo-600'
                }`}
                style={{ width: isSearching ? '100%' : onboardingStep === 0 ? '50%' : '100%' }}
              />
            </div>

            {/* Clean Header */}
            <div className="px-6 py-5 border-b border-slate-200">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Quick Lookup</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isSearching
                    ? 'Searching Live Sources'
                    : `Step ${onboardingStep + 1} of 2`}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-1 text-balance">
                {isSearching
                  ? 'Gathering verified company & contact details'
                  : onboardingStep === 0
                  ? 'What would you like to look up?'
                  : lookupType === 'company'
                  ? 'Enter a company name or website domain'
                  : 'Enter the contact details you have'}
              </h2>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {/* Loading Runner */}
              {isSearching ? (
                <div className="py-10 flex flex-col items-center justify-center text-center gap-4">
                  <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                  <div className="max-w-md space-y-1.5">
                    <p className="text-sm font-semibold text-slate-900">
                      Running live lookup...
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {searchStatusLabel}
                    </p>
                  </div>
                </div>
              ) : onboardingStep === 0 ? (
                /* ---------- STEP 1: CHOOSE COMPANY VS CONTACT ---------- */
                <div className="space-y-5">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Choose whether you want to research a company or look up a specific person. No profile setup or CRM configuration is required.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Look Up a Company Card */}
                    <button
                      type="button"
                      onClick={() => {
                        setLookupType('company');
                        setErrorMsg(null);
                      }}
                      className={`text-left p-5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        lookupType === 'company'
                          ? 'border-indigo-600 bg-indigo-50/35 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                            <Building2 className="w-5 h-5" />
                          </div>
                          {lookupType === 'company' && (
                            <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                          )}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">Look Up a Company</h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            Get company overview, headquarters, size, revenue, corporate email pattern, tech stack, and key executive contacts.
                          </p>
                        </div>
                      </div>
                      <div className="text-xs font-medium text-indigo-700 pt-2 border-t border-slate-200/70">
                        Enter a company name or website domain
                      </div>
                    </button>

                    {/* Look Up a Contact Card */}
                    <button
                      type="button"
                      onClick={() => {
                        setLookupType('contact');
                        setErrorMsg(null);
                      }}
                      className={`text-left p-5 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        lookupType === 'contact'
                          ? 'border-emerald-600 bg-emerald-50/35 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                            <UserSearch className="w-5 h-5" />
                          </div>
                          {lookupType === 'contact' && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          )}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">Look Up a Contact</h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            Find a person’s work email with live deliverability scoring, phone number, verified LinkedIn profile, and executive background.
                          </p>
                        </div>
                      </div>
                      <div className="text-xs font-medium text-emerald-700 pt-2 border-t border-slate-200/70">
                        Enter a name, role, email, or company
                      </div>
                    </button>
                  </div>
                </div>
              ) : lookupType === 'company' ? (
                /* ---------- STEP 2A: COMPANY INPUT ---------- */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runCompanyLookup();
                  }}
                  className="space-y-4"
                >
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Type any company name or domain. RainMaker checks live public records and also surfaces instant matches from your built-in directory.
                  </p>

                  <div className="space-y-1.5">
                    <label htmlFor="lookup-company-input" className="text-xs font-semibold text-slate-800 block">
                      Company name or website domain
                    </label>
                    <div className="relative">
                      <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="lookup-company-input"
                        type="text"
                        autoFocus
                        value={companyQuery}
                        onChange={(e) => {
                          setCompanyQuery(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="e.g. Stripe, anduril.com, or Thoma Bravo"
                        className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                      />
                      {companyQuery && (
                        <button
                          type="button"
                          onClick={() => setCompanyQuery('')}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                          aria-label="Clear input"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick-Try Examples */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Try:</span>
                    {COMPANY_EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => {
                          setCompanyQuery(ex.query);
                          runCompanyLookup(ex.query, ex.domain);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>

                  {/* Instant Built-in Directory Matches */}
                  {liveDirectoryMatches.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="text-xs font-semibold text-slate-600">
                        Instant matches in RainMaker Directory ({liveDirectoryMatches.length})
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
                        {liveDirectoryMatches.slice(0, 5).map((match) => (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() => handleSelectDirectoryMatch(match)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-white transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {match.name}
                              </div>
                              <div className="text-xs text-slate-500 truncate mt-0.5">
                                {match.subtitle || match.domain}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-indigo-600 shrink-0 whitespace-nowrap">
                              Open Profile
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              ) : (
                /* ---------- STEP 2B: CONTACT INPUT ---------- */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runContactLookup();
                  }}
                  className="space-y-4"
                >
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Enter a person’s name and company—or enter a job title like “CFO” with a company name to identify the current executive.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="lookup-contact-name" className="text-xs font-semibold text-slate-800 block">
                        Person’s full name
                      </label>
                      <input
                        id="lookup-contact-name"
                        type="text"
                        autoFocus
                        value={contactName}
                        onChange={(e) => {
                          setContactName(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="e.g. Patrick Collison"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="lookup-contact-company" className="text-xs font-semibold text-slate-800 block">
                        Company name or domain
                      </label>
                      <input
                        id="lookup-contact-company"
                        type="text"
                        value={contactCompany}
                        onChange={(e) => {
                          setContactCompany(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="e.g. Stripe or stripe.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="lookup-contact-title" className="text-xs font-medium text-slate-600 block">
                        Job title or role (optional)
                      </label>
                      <input
                        id="lookup-contact-title"
                        type="text"
                        value={contactTitle}
                        onChange={(e) => setContactTitle(e.target.value)}
                        placeholder="e.g. CFO, VP Sales, Managing Partner"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="lookup-contact-email" className="text-xs font-medium text-slate-600 block">
                        Work email to verify (optional)
                      </label>
                      <input
                        id="lookup-contact-email"
                        type="email"
                        value={contactEmailHint}
                        onChange={(e) => setContactEmailHint(e.target.value)}
                        placeholder="e.g. name@company.com"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  {/* Quick-Try Examples */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Try:</span>
                    {CONTACT_EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={() => {
                          setContactName(ex.name);
                          setContactCompany(ex.company);
                          setContactTitle(ex.title);
                          runContactLookup({
                            name: ex.name,
                            company: ex.company,
                            domain: ex.domain,
                            title: ex.title,
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>

                  {/* Instant Directory Contact Matches */}
                  {liveDirectoryMatches.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="text-xs font-semibold text-slate-600">
                        Instant matches in RainMaker Directory ({liveDirectoryMatches.length})
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
                        {liveDirectoryMatches.slice(0, 5).map((match) => (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() => handleSelectDirectoryMatch(match)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-white transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {match.name}
                              </div>
                              <div className="text-xs text-slate-500 truncate mt-0.5">
                                {match.subtitle}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-emerald-700 shrink-0 whitespace-nowrap">
                              Look Up
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Footer Controls */}
            {!isSearching && (
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                <div>
                  {onboardingStep === 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setOnboardingStep(0);
                      }}
                      className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  ) : savedLookups.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setViewMode('saved')}
                      className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      View saved lookups ({savedLookups.length})
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Live web search + {directoryInvestors.length.toLocaleString()} directory firms
                    </span>
                  )}
                </div>

                <div>
                  {onboardingStep === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setOnboardingStep(1);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        lookupType === 'contact'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (lookupType === 'company') {
                          runCompanyLookup();
                        } else {
                          runContactLookup();
                        }
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        lookupType === 'contact'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{lookupType === 'company' ? 'Look Up Company' : 'Look Up Contact'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Recent Lookups Quick Strip below Onboarding Card */}
          {!isSearching && savedLookups.length > 0 && (
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-600">Recent Lookups</h3>
                <button
                  type="button"
                  onClick={() => setViewMode('saved')}
                  className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  View all ({savedLookups.length})
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {savedLookups.slice(0, 3).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => openSavedEntry(entry)}
                    className="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900 truncate">{entry.label}</div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">{entry.subtitle || entry.domain}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: ACTIVE LOOKUP RESULT (Company or Contact Dossier)             */}
      {/* ===================================================================== */}
      {viewMode === 'result' && (
        <div className="space-y-5">
          {/* Compact Inline Quick-Lookup Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setLookupType('company')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lookupType === 'company' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Company
              </button>
              <button
                type="button"
                onClick={() => setLookupType('contact')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lookupType === 'contact' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Contact
              </button>
            </div>

            {lookupType === 'company' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runCompanyLookup();
                }}
                className="flex-1 min-w-[240px] flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={companyQuery}
                    onChange={(e) => setCompanyQuery(e.target.value)}
                    placeholder="Look up another company or domain..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Look Up</span>
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runContactLookup();
                }}
                className="flex-1 min-w-[260px] flex flex-wrap sm:flex-nowrap items-center gap-2"
              >
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact full name or role"
                  className="flex-1 min-w-[140px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
                <input
                  type="text"
                  value={contactCompany}
                  onChange={(e) => setContactCompany(e.target.value)}
                  placeholder="Company or domain"
                  className="flex-1 min-w-[140px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
                <button
                  type="submit"
                  disabled={isSearching}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Look Up</span>
                </button>
              </form>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isSearching && (
            <div className="p-8 bg-white rounded-2xl border border-slate-200 flex items-center justify-center gap-3 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
              <span>{searchStatusLabel || 'Running live lookup...'}</span>
            </div>
          )}

          {/* ================= COMPANY RESULT DOSSIER ================= */}
          {!isSearching && activeResultType === 'company' && companyResult && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {/* Company Header */}
              <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                      {companyResult.canonicalName}
                    </h2>
                    {safeExternalUrl(companyResult.website) && (
                      <a
                        href={safeExternalUrl(companyResult.website)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-mono text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        <span>{companyResult.domain || companyResult.website}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Unboxed Metadata Line */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {companyResult.industry && <span className="text-slate-700 font-medium">{companyResult.industry}</span>}
                    {companyResult.headquarters && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{companyResult.headquarters}</span>
                      </>
                    )}
                    {companyResult.foundedYear && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Founded {companyResult.foundedYear}</span>
                      </>
                    )}
                    {companyResult.ownershipType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{companyResult.ownershipType}</span>
                      </>
                    )}
                  </div>

                  {companyResult.description && (
                    <p className="text-sm text-slate-600 leading-relaxed max-w-3xl pt-1">
                      {companyResult.description}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSaveCurrent}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isCurrentSaved
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isCurrentSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    <span>{isCurrentSaved ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => runCompanyLookup(companyResult.canonicalName, companyResult.domain)}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Refresh live web intelligence"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Refresh Live</span>
                  </button>

                  {!isLookupOnlyMode && (
                    <button
                      type="button"
                      onClick={handleSaveToCustomerDatabase}
                      className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Add to Customer DB</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Key Firmographic Facts Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border-b border-slate-200">
                <div className="p-4 bg-slate-50/70">
                  <div className="text-xs text-slate-500">Corporate Email Format</div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-mono font-semibold text-slate-900 truncate">
                      {companyResult.emailPattern || (companyResult.domain ? `first.last@${companyResult.domain}` : 'Not detected')}
                    </span>
                    {companyResult.emailPattern && (
                      <button
                        type="button"
                        onClick={() => copyValue('co-pattern', companyResult.emailPattern!)}
                        className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer shrink-0"
                        title="Copy email pattern"
                      >
                        {copiedKey === 'co-pattern' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-slate-50/70">
                  <div className="text-xs text-slate-500">Headquarters Phone</div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-mono font-semibold text-slate-900 truncate">
                      {companyResult.phone || 'Not publicly listed'}
                    </span>
                    {companyResult.phone && (
                      <button
                        type="button"
                        onClick={() => copyValue('co-phone', companyResult.phone!)}
                        className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer shrink-0"
                        title="Copy phone"
                      >
                        {copiedKey === 'co-phone' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-slate-50/70">
                  <div className="text-xs text-slate-500">Team Size</div>
                  <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-1 truncate">
                    {companyResult.employeeCount || companyResult.employeeRange || 'Undisclosed'}
                  </div>
                </div>

                <div className="p-4 bg-slate-50/70">
                  <div className="text-xs text-slate-500">Revenue / Scale</div>
                  <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums mt-1 truncate">
                    {companyResult.estimatedRevenue || 'Undisclosed'}
                  </div>
                </div>
              </div>

              {/* Key Contacts Section */}
              <div className="p-6 border-b border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Key Contacts ({companyResult.keyContacts.length})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Verify any email address or LinkedIn profile live, or search for another specific person or role below.
                    </p>
                  </div>

                  {safeExternalUrl(companyResult.linkedInUrl) && (
                    <a
                      href={safeExternalUrl(companyResult.linkedInUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-700 whitespace-nowrap"
                    >
                      <LinkedInIcon className="w-3.5 h-3.5 text-[#0A66C2]" />
                      <span>Company LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* Inline "Find Another Person / Role" Bar */}
                <form
                  onSubmit={handleFindPersonAtCompany}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <UserSearch className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
                  <input
                    type="text"
                    value={findPersonInput}
                    onChange={(e) => {
                      setFindPersonInput(e.target.value);
                      setFindPersonError(null);
                    }}
                    placeholder={`Find a specific person or role at ${companyResult.canonicalName} (e.g. "CFO", "VP of Sales", or full name)...`}
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                  />
                  <button
                    type="submit"
                    disabled={isFindingPerson || !findPersonInput.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isFindingPerson ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>{isFindingPerson ? 'Finding...' : 'Find Contact'}</span>
                  </button>
                </form>

                {findPersonError && (
                  <p className="text-xs text-rose-700">{findPersonError}</p>
                )}

                {/* Contacts List */}
                {companyResult.keyContacts.length === 0 ? (
                  <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 space-y-2">
                    <p>No stored contacts on this directory record yet.</p>
                    <button
                      type="button"
                      onClick={() => runCompanyLookup(companyResult.canonicalName, companyResult.domain)}
                      className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                    >
                      Run Live Web Lookup for Key Contacts
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {companyResult.keyContacts.map((contact) => {
                      const safeLi = safeExternalUrl(contact.linkedIn);
                      return (
                        <div
                          key={contact.id}
                          className="p-4 hover:bg-slate-50/60 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-slate-900">{contact.name}</span>
                              {contact.title && (
                                <span className="text-xs font-medium text-slate-600">{contact.title}</span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              {contact.department && <span>{contact.department}</span>}
                              {contact.email && (
                                <span className="inline-flex items-center gap-1 font-mono text-slate-800">
                                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>{contact.email}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(`em-${contact.id}`, contact.email!)}
                                    className="text-slate-400 hover:text-slate-800 p-0.5 cursor-pointer"
                                    title="Copy email"
                                  >
                                    {copiedKey === `em-${contact.id}` ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </span>
                              )}
                              {renderConfidenceInline(contact.emailScore, contact.emailTier)}
                              {contact.phone && (
                                <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>{contact.phone}</span>
                                  <button
                                    type="button"
                                    onClick={() => copyValue(`ph-${contact.id}`, contact.phone!)}
                                    className="text-slate-400 hover:text-slate-800 p-0.5 cursor-pointer"
                                    title="Copy phone"
                                  >
                                    {copiedKey === `ph-${contact.id}` ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </span>
                              )}
                            </div>

                            {contact.notes && (
                              <p className="text-xs text-slate-500 leading-relaxed">{contact.notes}</p>
                            )}
                          </div>

                          {/* Contact Row Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {contact.email && (() => {
                              const needsDeepSearch = Boolean(
                                contact.emailTier === 'LOW' ||
                                contact.emailTier === 'INVALID' ||
                                (typeof contact.emailScore === 'number' && contact.emailScore < 75)
                              );
                              return (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSmtpTarget({
                                      email: contact.email!,
                                      contactId: contact.id,
                                      contactName: contact.name,
                                      contactTitle: contact.title,
                                      companyName: companyResult.canonicalName,
                                      domain: companyResult.domain,
                                      autoStartDeepSearch: needsDeepSearch,
                                      scope: 'company_contact',
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                    needsDeepSearch
                                      ? 'text-white bg-indigo-600 hover:bg-indigo-700'
                                      : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                                  }`}
                                >
                                  {needsDeepSearch ? (
                                    <Search className="w-3.5 h-3.5" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                  <span>{needsDeepSearch ? 'Find Actual Email' : 'Verify Email'}</span>
                                </button>
                              );
                            })()}

                            <button
                              type="button"
                              onClick={() =>
                                setLinkedInTarget({
                                  contact: {
                                    id: contact.id,
                                    name: contact.name,
                                    title: contact.title,
                                    personaType: 'Decision Maker',
                                    department: contact.department,
                                    email: contact.email,
                                    phone: contact.phone,
                                    linkedIn: contact.linkedIn,
                                    linkedInVerified: contact.linkedInVerified,
                                    linkedInConfidence: contact.linkedInConfidence,
                                  },
                                  companyName: companyResult.canonicalName,
                                  domain: companyResult.domain,
                                  scope: 'company_contact',
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <LinkedInIcon className="w-3.5 h-3.5 text-[#0A66C2]" />
                              <span>{contact.linkedInVerified ? 'LinkedIn Verified' : 'Verify LinkedIn'}</span>
                            </button>

                            {safeLi && (
                              <a
                                href={safeLi}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0A66C2] hover:bg-slate-100 transition-colors"
                                title="Open LinkedIn profile"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                runContactLookup({
                                  name: contact.name,
                                  company: companyResult.canonicalName,
                                  domain: companyResult.domain,
                                  title: contact.title,
                                  email: contact.email,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Full Profile
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Secondary Intelligence: Tech Stack / Focus Areas & Recent Highlights */}
              {(companyResult.techStack.length > 0 || companyResult.recentHighlights.length > 0 || companyResult.sources.length > 0) && (
                <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {companyResult.recentHighlights.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Recent Highlights &amp; News</h3>
                      <div className="space-y-3">
                        {companyResult.recentHighlights.map((item, idx) => {
                          const safeSrc = safeExternalUrl(item.sourceUrl);
                          return (
                            <div key={idx} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                                {item.date && (
                                  <span className="text-xs font-mono text-slate-400 shrink-0 tabular-nums">
                                    {item.date}
                                  </span>
                                )}
                              </div>
                              {item.summary && (
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.summary}</p>
                              )}
                              {safeSrc && (
                                <a
                                  href={safeSrc}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline mt-1"
                                >
                                  <span>{item.sourcePublisher || 'View source'}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-5">
                    {companyResult.techStack.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-bold text-slate-900">Technologies &amp; Focus Areas</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {companyResult.techStack.join(' · ')}
                        </p>
                      </div>
                    )}

                    {companyResult.sources.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-bold text-slate-900">Public Sources Checked</h3>
                        <ul className="space-y-1.5">
                          {companyResult.sources.slice(0, 6).map((src, idx) => (
                            <li key={idx}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-indigo-700 hover:underline max-w-full"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{src.title}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= CONTACT RESULT DOSSIER ================= */}
          {!isSearching && activeResultType === 'contact' && contactResult && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {/* Contact Header */}
              <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {contactResult.fullName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-700">
                    {contactResult.title && <span className="font-medium">{contactResult.title}</span>}
                    {contactResult.companyName && (
                      <>
                        <span aria-hidden="true" className="text-slate-400">at</span>
                        <button
                          type="button"
                          onClick={() => runCompanyLookup(contactResult.companyName, contactResult.companyDomain)}
                          className="font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                        >
                          {contactResult.companyName}
                        </button>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {contactResult.department && <span>{contactResult.department}</span>}
                    {contactResult.seniority && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{contactResult.seniority}</span>
                      </>
                    )}
                    {contactResult.location && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{contactResult.location}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSaveCurrent}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isCurrentSaved
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isCurrentSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    <span>{isCurrentSaved ? 'Saved' : 'Save Contact'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const summary = [
                        contactResult.fullName,
                        `${contactResult.title}${contactResult.companyName ? ` at ${contactResult.companyName}` : ''}`,
                        contactResult.workEmail ? `Email: ${contactResult.workEmail}` : '',
                        contactResult.phone ? `Phone: ${contactResult.phone}` : '',
                        contactResult.linkedInUrl ? `LinkedIn: ${contactResult.linkedInUrl}` : '',
                      ]
                        .filter(Boolean)
                        .join('\n');
                      copyValue('contact-summary', summary);
                      showNotice('Copied full contact summary to clipboard.');
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'contact-summary' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy Summary</span>
                  </button>

                  {contactResult.companyName && (
                    <button
                      type="button"
                      onClick={() => runCompanyLookup(contactResult.companyName, contactResult.companyDomain)}
                      className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>View Company</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Direct Contact Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-b border-slate-200">
                {/* Work Email */}
                <div className="p-5 space-y-2.5">
                  <div className="text-xs font-medium text-slate-500">Work Email</div>
                  {contactResult.workEmail ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-mono font-bold text-slate-900 break-all">
                          {contactResult.workEmail}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue('ct-email', contactResult.workEmail)}
                          className="text-slate-400 hover:text-slate-800 p-1 cursor-pointer shrink-0"
                          title="Copy email"
                        >
                          {copiedKey === 'ct-email' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>

                      {contactResult.emailVerification?.intelligence && (
                        <div className="space-y-1">
                          {renderConfidenceInline(
                            contactResult.emailVerification.intelligence.confidenceScore,
                            contactResult.emailVerification.intelligence.confidenceTier
                          )}
                          <div className="text-xs text-slate-500">
                            {contactResult.emailVerification.providerDetected || 'Active Mail Host'} · SPF:{' '}
                            {contactResult.emailVerification.spfConfigured ? 'Yes' : 'No'} · DMARC:{' '}
                            {contactResult.emailVerification.dmarcConfigured ? 'Yes' : 'No'}
                          </div>
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {(() => {
                          const intel = contactResult.emailVerification?.intelligence;
                          const needsDeepSearch = Boolean(
                            intel?.confidenceTier === 'LOW' ||
                            intel?.confidenceTier === 'INVALID' ||
                            (typeof intel?.confidenceScore === 'number' && intel.confidenceScore < 75)
                          );
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setSmtpTarget({
                                  email: contactResult.workEmail,
                                  contactName: contactResult.fullName,
                                  contactTitle: contactResult.title,
                                  companyName: contactResult.companyName,
                                  domain: contactResult.companyDomain,
                                  autoStartDeepSearch: needsDeepSearch,
                                  scope: 'standalone_contact',
                                })
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                                needsDeepSearch
                                  ? 'text-white bg-indigo-600 hover:bg-indigo-700'
                                  : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                              }`}
                            >
                              {needsDeepSearch ? (
                                <Search className="w-3.5 h-3.5" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5" />
                              )}
                              <span>{needsDeepSearch ? 'Find Actual Email' : 'Full Email Verification'}</span>
                            </button>
                          );
                        })()}
                      </div>

                      {contactResult.alternateEmails.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          <div className="text-xs text-slate-400">Alternate formats</div>
                          {contactResult.alternateEmails.map((alt) => (
                            <div key={alt} className="flex items-center justify-between gap-2 text-xs font-mono text-slate-600">
                              <span className="truncate">{alt}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSmtpTarget({
                                    email: alt,
                                    contactName: contactResult.fullName,
                                    contactTitle: contactResult.title,
                                    companyName: contactResult.companyName,
                                    scope: 'standalone_contact',
                                  })
                                }
                                className="text-indigo-600 hover:underline font-sans font-medium cursor-pointer shrink-0"
                              >
                                Verify
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xs text-slate-500">No corporate email detected.</div>
                  )}
                </div>

                {/* Phone */}
                <div className="p-5 space-y-2.5">
                  <div className="text-xs font-medium text-slate-500">Phone</div>
                  {contactResult.phone ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-mono font-bold text-slate-900">
                        {contactResult.phone}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('ct-phone', contactResult.phone!)}
                        className="text-slate-400 hover:text-slate-800 p-1 cursor-pointer shrink-0"
                        title="Copy phone"
                      >
                        {copiedKey === 'ct-phone' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 leading-relaxed">
                      No direct phone publicly listed. Look up the parent company for headquarters line details.
                    </div>
                  )}
                  {contactResult.emailPattern && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                      Domain pattern: <span className="font-mono text-slate-700">{contactResult.emailPattern}</span>
                    </div>
                  )}
                </div>

                {/* LinkedIn */}
                <div className="p-5 space-y-2.5">
                  <div className="text-xs font-medium text-slate-500">LinkedIn Profile</div>
                  {safeExternalUrl(contactResult.linkedInUrl) ? (
                    <a
                      href={safeExternalUrl(contactResult.linkedInUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A66C2] hover:underline break-all"
                    >
                      <LinkedInIcon className="w-4 h-4 shrink-0" />
                      <span>{contactResult.linkedInUrl!.replace(/^https?:\/\/(www\.)?/, '')}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <div className="text-xs text-slate-500">Profile URL not yet verified.</div>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLinkedInTarget({
                          contact: {
                            id: contactResult.id,
                            name: contactResult.fullName,
                            title: contactResult.title,
                            personaType: 'Decision Maker',
                            department: contactResult.department,
                            email: contactResult.workEmail,
                            phone: contactResult.phone,
                            linkedIn: contactResult.linkedInUrl,
                            linkedInVerified: contactResult.linkedInVerified,
                            linkedInConfidence: contactResult.linkedInConfidence,
                          },
                          companyName: contactResult.companyName,
                          domain: contactResult.companyDomain,
                          scope: 'standalone_contact',
                        })
                      }
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <LinkedInIcon className="w-3.5 h-3.5 text-[#0A66C2]" />
                      <span>Verify LinkedIn Profile</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Bio, Company Context & Public Sources */}
              <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {contactResult.bio && (
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900">Background &amp; Role</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{contactResult.bio}</p>
                    </div>
                  )}

                  {contactResult.companySummary && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <h3 className="text-sm font-bold text-slate-900">
                        About {contactResult.companyName || 'Company'}
                      </h3>
                      <div className="text-xs text-slate-500">
                        {[contactResult.companyIndustry, contactResult.companyHeadquarters, contactResult.companySize]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{contactResult.companySummary}</p>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Public Sources Checked</h3>
                  {contactResult.sources.length > 0 ? (
                    <ul className="space-y-1.5">
                      {contactResult.sources.slice(0, 6).map((src, idx) => (
                        <li key={idx}>
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-indigo-700 hover:underline max-w-full"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Checked live DNS/MX mail records and public executive directories.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: SAVED LOOKUPS HISTORY                                         */}
      {/* ===================================================================== */}
      {viewMode === 'saved' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Saved Companies &amp; Contacts ({savedLookups.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every lookup you run is saved here for quick reference and CSV export.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={savedFilterQuery}
                  onChange={(e) => setSavedFilterQuery(e.target.value)}
                  placeholder="Filter saved lookups..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
              <button
                type="button"
                onClick={() => startNewLookup()}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Lookup</span>
              </button>
            </div>
          </div>

          {filteredSavedLookups.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                {savedLookups.length === 0 ? 'No saved lookups yet' : 'No saved lookups match your filter'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Start a company or contact lookup to build your searchable directory of verified contacts and firmographics.
              </p>
              <button
                type="button"
                onClick={() => startNewLookup()}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Start First Lookup
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredSavedLookups.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => openSavedEntry(entry)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        entry.type === 'company'
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {entry.type === 'company' ? (
                        <Building2 className="w-4 h-4" />
                      ) : (
                        <UserSearch className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{entry.label}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {entry.type === 'company' ? 'Company' : 'Contact'}
                        {entry.subtitle ? ` · ${entry.subtitle}` : ''}
                        {entry.type === 'company' && entry.companyData?.keyContacts?.length
                          ? ` · ${entry.companyData.keyContacts.length} contacts`
                          : ''}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono text-slate-400 tabular-nums hidden sm:inline">
                      {new Date(entry.savedAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => openSavedEntry(entry)}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer whitespace-nowrap"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await deleteLookupEntry(user?.uid, entry.id);
                        setSavedLookups(updated);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      aria-label={`Delete ${entry.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Multi-Signal Email Verification Modal */}
      {smtpTarget && (
        <SmtpHandshakeModal
          isOpen={Boolean(smtpTarget)}
          onClose={() => setSmtpTarget(null)}
          email={smtpTarget.email}
          contactName={smtpTarget.contactName}
          contactTitle={smtpTarget.contactTitle}
          companyName={smtpTarget.companyName}
          domain={smtpTarget.domain || companyResult?.domain || contactResult?.companyDomain}
          autoStartDeepSearch={Boolean(smtpTarget.autoStartDeepSearch)}
          onVerified={handleSmtpVerified}
          onApplySuggestedEmail={handleApplySuggestedEmail}
          onUpdateContact={handleUpdateLookupContact}
        />
      )}

      {/* Live LinkedIn Verification Modal */}
      {linkedInTarget && (
        <LinkedInVerificationModal
          isOpen={Boolean(linkedInTarget)}
          onClose={() => setLinkedInTarget(null)}
          contact={linkedInTarget.contact}
          companyName={linkedInTarget.companyName}
          domain={linkedInTarget.domain}
          onSaveContact={handleLinkedInSaved}
        />
      )}
    </div>
  );
}
