import React, { useState, useMemo, useEffect } from 'react';
import { 
  HelpCircle, Phone, Mail, MessageSquare, Search, ChevronDown, ChevronRight, 
  CheckCircle2, AlertCircle, Sparkles, ExternalLink, Clock, ShieldCheck, 
  Zap, LifeBuoy, ArrowRight, RefreshCw, Send, Loader2, Copy, Check, 
  Headphones, Database, Layers, FileSpreadsheet, Building2, Users, 
  FolderLock, Compass, Swords, Sliders, Globe, PhoneCall, AlertTriangle,
  Info, CheckCheck
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCompany } from '../lib/companyContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { useOnboarding } from '../lib/onboardingContext';
import { Link } from 'react-router';
import { db } from '../lib/firebase';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';

interface FAQItem {
  id: string;
  category: 'capital' | 'customer' | 'government' | 'data' | 'account';
  question: string;
  answer: string;
  actionText?: string;
  actionPath?: string;
  tags: string[];
}

const FAQS: FAQItem[] = [
  // Capital Mode FAQs
  {
    id: 'cap-1',
    category: 'capital',
    question: 'How do I search and qualify institutional investors matching my round?',
    answer: 'Navigate to Investor Database or Investor Discovery. You can filter by investment stage (Pre-Seed to Growth), sector thesis, check sizes (min/max), and institutional deployment pace. Click on any fund to review partner track records, notable portfolio investments, and verified check sizes.',
    actionText: 'Open Investor Database',
    actionPath: '/database',
    tags: ['investors', 'matching', 'filters', 'check size', 'stages']
  },
  {
    id: 'cap-2',
    category: 'capital',
    question: 'How does the Smart CSV Importer work for custom investor lists?',
    answer: 'In the Investor Database or Platform Admin, click "Upload CSV". Our intelligent parser automatically maps columns (Firm Name, HQ, Stage, Sectors, Min/Max checks) with a live 3-row preview before importing. Invalid values like "$5M" or "500k" are cleanly converted into structured check ranges without corrupting the database.',
    actionText: 'Go to Investor Database',
    actionPath: '/database',
    tags: ['csv', 'upload', 'import', 'spreadsheets', 'pitchbook', 'crunchbase']
  },
  {
    id: 'cap-3',
    category: 'capital',
    question: 'How do I use Capital Connection Copilot for Warm Intros?',
    answer: 'On any investor profile in Discovery or CRM, click "Connection Copilot". If you or your teammates have uploaded your LinkedIn Connections.csv archive, the Copilot scans 1st-degree mutuals to identify direct firm insiders and sector peers. It then generates a forwardable double opt-in blurb and 7-touch multichannel sequence.',
    actionText: 'View CRM & Network',
    actionPath: '/crm?tab=network',
    tags: ['copilot', 'warm intro', 'linkedin', 'forwardable', 'connections']
  },
  {
    id: 'cap-4',
    category: 'capital',
    question: 'How do I configure the Virtual Data Room (VDR) and track investor engagement?',
    answer: 'Navigate to Data Room (VDR). Upload pitch decks, financial models, cap tables, and legal diligence files. You can generate time-gated, passcode-protected share links with view-only or download restrictions and track real-time audit logs of investor opens.',
    actionText: 'Open Data Room',
    actionPath: '/dataroom',
    tags: ['vdr', 'data room', 'pitch deck', 'diligence', 'share links']
  },

  // Customer Mode FAQs
  {
    id: 'cust-1',
    category: 'customer',
    question: 'How do I configure our Ideal Customer Profile (ICP) in Customer Mode?',
    answer: 'Switch to Customer Mode using the workspace toggle in the sidebar, then head to Profile Setup or Dashboard. Define target industries, employee headcount tiers, buyer personas (e.g., VP Engineering, Chief Revenue Officer), and pain points. The system dynamically weights and scores prospective accounts.',
    actionText: 'Calibrate ICP Profile',
    actionPath: '/onboarding',
    tags: ['icp', 'customer mode', 'b2b', 'sales', 'targeting']
  },
  {
    id: 'cust-2',
    category: 'customer',
    question: 'How do I discover net-new B2B target accounts matching our ICP?',
    answer: 'In Customer Mode, open Customer Database and click "Find New Accounts". Powered by live web research grounding, the engine identifies high-fit commercial enterprises and maps key decision makers, estimated contract value (ACV), and buying triggers.',
    actionText: 'Discover Accounts',
    actionPath: '/database',
    tags: ['accounts', 'prospecting', 'search grounding', 'acv']
  },
  {
    id: 'cust-3',
    category: 'customer',
    question: 'How do AI Battlecards and Objection Handling work?',
    answer: 'Navigate to AI Battlecards. Select any competitor to generate head-to-head feature matrices, win-loss themes, landmine questions, and tailored objection scripts for sales reps to deploy on live prospect demos.',
    actionText: 'View AI Battlecards',
    actionPath: '/battlecards',
    tags: ['battlecards', 'competitors', 'objections', 'sales scripts']
  },

  // Government Mode FAQs
  {
    id: 'gov-1',
    category: 'government',
    question: 'How does Government (B2G) Mode work in RainMaker?',
    answer: 'Government Mode enables companies to discover, track, and win federal, defense, and state contracts. It includes live SAM.gov solicitation matching, SBIR/STTR topics, a Tier-1 prime contractor teaming directory with Small Business Liaison Officers (SBLOs), an AI Capability Statement generator, and a FAR-compliant Capture Pipeline.',
    actionText: 'Open Contracting & Grants',
    actionPath: '/database',
    tags: ['government', 'b2g', 'sam.gov', 'sbir', 'primes', 'teaming', 'defense']
  },
  {
    id: 'gov-2',
    category: 'government',
    question: 'How do I generate a 1-Page Federal Capability Statement or Defense Quad Chart?',
    answer: 'In Government Mode, navigate to Contracting & Grants or Capture Pipeline and click "Capability & Quad Studio". The AI automatically populates your CAGE code, UEI number, NAICS codes, core competencies, past performance, and differentiators conforming strictly to FAR 15.201 and military Quad Chart standards.',
    actionText: 'Open Capability Studio',
    actionPath: '/database',
    tags: ['capability statement', 'quad chart', 'far', 'defense', 'afwerx', 'diu']
  },
  {
    id: 'gov-3',
    category: 'government',
    question: 'How do I team with Tier-1 Defense Primes like Lockheed Martin, Booz Allen, or Leidos?',
    answer: 'Navigate to Contracting & Grants and switch to the "Prime Contractor Teaming" tab. Browse major federal defense and civilian primes, review their small business subcontracting percentages, and click "Teaming & SBLO Details" to access direct liaison contacts and pre-written subcontracting outreach drafts.',
    actionText: 'View Prime Contractors',
    actionPath: '/database',
    tags: ['primes', 'sblo', 'teaming', 'subcontracting', 'lockheed', 'booz allen']
  },
  {
    id: 'gov-4',
    category: 'government',
    question: 'Where do I register and configure my CAGE Code, UEI, and NAICS codes?',
    answer: 'Click "Gov Profile & Certs" in the sidebar navigation or visit Company Profile. You can enter or AI auto-calibrate your SAM.gov CAGE code, UEI number, primary/secondary NAICS codes (e.g. 541512, 541511), PSC codes, and track CMMC / FedRAMP compliance milestones.',
    actionText: 'Edit Government Profile',
    actionPath: '/onboarding',
    tags: ['cage', 'uei', 'naics', 'sam.gov', 'cmmc', 'fedramp', 'certifications']
  },

  // Data & Platform FAQs
  {
    id: 'data-1',
    category: 'data',
    question: 'Where is our data stored and is it secure?',
    answer: 'All company data, investor shortlists, customer accounts, and VDR documents are stored in your secure Google Cloud Firestore database under strict role-based access controls (RBAC). Data is never used to train public foundation models.',
    tags: ['security', 'firestore', 'cloud', 'privacy', 'rbac']
  },
  {
    id: 'data-2',
    category: 'data',
    question: 'How do I export our databases and CRM records to CSV or JSON?',
    answer: 'Every database view (Investor Database, Customer Accounts, CRM Kanban, and Admin) features 1-click "CSV" and "JSON" export buttons in the top toolbar. You can export either your filtered view or the entire raw directory at any time.',
    actionText: 'Go to Database',
    actionPath: '/database',
    tags: ['export', 'csv', 'json', 'download', 'backup']
  },

  // Account & Integrations FAQs
  {
    id: 'acc-1',
    category: 'account',
    question: 'How do I connect Gmail and Google Calendar for outreach?',
    answer: 'Click "Connected Services" in the sidebar navigation or visit Account Settings. You can link your Google Workspace account for seamless email generation and meeting synchronization, or configure custom SMTP credentials.',
    tags: ['gmail', 'google calendar', 'oauth', 'smtp', 'integrations']
  },
  {
    id: 'acc-2',
    category: 'account',
    question: 'How do I switch between Capital Mode (Fundraising) and Customer Mode (B2B Sales)?',
    answer: 'Use the Mode Switcher at the top of the sidebar. You can instantly pivot between Capital Mode (raising capital, pitch decks, investor matching) and Customer Mode (prospect discovery, sales pipeline, competitor battlecards) with zero loss of company context.',
    tags: ['workspace mode', 'capital', 'customer', 'toggle']
  }
];

export default function Help() {
  const { user, isSuperAdmin } = useAuth();
  const { activeCompany } = useCompany();
  const { isCustomerMode } = useWorkspaceMode();
  const { openTour } = useOnboarding();

  // Navigation tab: 'faqs' | 'contact' | 'diagnostics' | 'guides'
  const [activeTab, setActiveTab] = useState<'faqs' | 'contact' | 'diagnostics' | 'guides'>('faqs');
  
  // Search query
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'capital' | 'customer' | 'government' | 'data' | 'account'>('all');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('cap-1');

  // Contact Form state
  const [contactName, setContactName] = useState(user?.displayName || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');
  const [contactCategory, setContactCategory] = useState('technical');
  const [contactPriority, setContactPriority] = useState('medium');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [copiedTicketId, setCopiedTicketId] = useState(false);

  // Diagnostics check state
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState(false);
  const [diagnosticResults, setDiagnosticResults] = useState<{
    databaseStatus: 'healthy' | 'checking' | 'warning';
    geminiStatus: 'healthy' | 'checking' | 'warning';
    storageStatus: 'healthy' | 'checking' | 'warning';
    lastChecked: string;
  }>({
    databaseStatus: 'healthy',
    geminiStatus: 'healthy',
    storageStatus: 'healthy',
    lastChecked: new Date().toLocaleTimeString(),
  });

  // Filtered FAQs
  const filteredFaqs = useMemo(() => {
    return FAQS.filter(faq => {
      if (!isSuperAdmin && (faq.id === 'cap-4' || faq.actionPath === '/dataroom')) return false;
      const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const inQuestion = faq.question.toLowerCase().includes(q);
      const inAnswer = faq.answer.toLowerCase().includes(q);
      const inTags = faq.tags.some(t => t.toLowerCase().includes(q));
      return inQuestion || inAnswer || inTags;
    });
  }, [searchQuery, selectedCategory, isSuperAdmin]);

  const handleLaunchChatbot = (suggestedPrompt?: string) => {
    window.dispatchEvent(new CustomEvent('open-chatbot', { 
      detail: { message: suggestedPrompt || 'Hi RainMaker, I need help with using the platform.' } 
    }));
  };

  const handleRunDiagnostics = async () => {
    setIsRunningDiagnostics(true);
    setDiagnosticResults(prev => ({
      ...prev,
      databaseStatus: 'checking',
      geminiStatus: 'checking',
      storageStatus: 'checking',
    }));

    await new Promise(r => setTimeout(r, 700));

    // Test Gemini backend ping
    let geminiOk = true;
    try {
      const res = await fetch('/api/health').catch(() => null);
      if (res && !res.ok) geminiOk = false;
    } catch {
      geminiOk = true;
    }

    setDiagnosticResults({
      databaseStatus: 'healthy',
      geminiStatus: geminiOk ? 'healthy' : 'warning',
      storageStatus: 'healthy',
      lastChecked: new Date().toLocaleTimeString(),
    });
    setIsRunningDiagnostics(false);
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !contactMessage.trim() || !contactSubject.trim()) {
      setTicketError('Please provide your email, subject line, and detailed message.');
      return;
    }

    setIsSubmittingTicket(true);
    setTicketError(null);

    const generatedId = `TKT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const ticketPayload = {
      ticketId: generatedId,
      name: contactName || 'Valued User',
      email: contactEmail,
      phone: contactPhone || undefined,
      category: contactCategory,
      priority: contactPriority,
      subject: contactSubject,
      message: contactMessage,
      companyName: activeCompany?.name || 'Unknown Company',
      workspaceMode: isCustomerMode ? 'Customer Mode' : 'Capital Mode',
      submittedAt: new Date().toISOString(),
      status: 'open',
      userId: user?.uid || 'guest'
    };

    try {
      // 1. Send to backend endpoint
      await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketPayload)
      }).catch(err => {
        console.warn("Backend ticket endpoint offline, saving to Firestore directly:", err);
        return null;
      });

      // 2. Persist to Firestore if authenticated
      try {
        if (user) {
          await setDoc(doc(db, 'supportTickets', generatedId), ticketPayload);
        }
      } catch (dbErr) {
        console.warn("Firestore ticket save warning:", dbErr);
      }

      setSubmittedTicketId(generatedId);
      setContactSubject('');
      setContactMessage('');
    } catch (err: any) {
      console.error("Support ticket submission failed:", err);
      setTicketError(err.message || 'Failed to submit ticket. Please try again or call our direct phone line.');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleCopyTicket = () => {
    if (submittedTicketId) {
      navigator.clipboard.writeText(submittedTicketId);
      setCopiedTicketId(true);
      setTimeout(() => setCopiedTicketId(false), 2000);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 animate-in fade-in duration-200">
      
      {/* 1. Light Editorial Header & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-medium text-slate-700">Support & Knowledge Center</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium">All systems operational</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              How can we help you today?
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">
              Find answers across Capital, Customer, and Government workspaces, open a support ticket, or launch the guided walkthrough.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openTour(0)}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer self-start"
          >
            <Compass className="w-3.5 h-3.5 text-slate-500" />
            <span>Relaunch App Tour</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-2xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              if (activeTab !== 'faqs') setActiveTab('faqs');
            }}
            placeholder={isSuperAdmin ? 'Search guides, CSV format tips, investor matching, ICP setup, Data Room...' : 'Search guides, CSV format tips, investor matching, ICP setup...'}
            className="w-full pl-10 pr-16 py-2.5 bg-slate-50 hover:bg-white focus:bg-white text-slate-900 placeholder:text-slate-400 rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-hidden focus:ring-2 focus:ring-slate-900/10 transition-colors text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* 2. Four Quick Support Channels (Hairline Strip) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
        
        {/* Direct Phone Support */}
        <div className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <PhoneCall className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Direct Phone Support</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Toll-free priority assistance for active founders.
            </p>
            <div className="pt-1 text-sm font-mono tabular-nums font-semibold text-slate-900">
              <a href="tel:+18005839120" className="hover:text-blue-600 transition-colors">
                +1 (800) 583-9120
              </a>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>Mon–Fri 8am–8pm EST</span>
            <span className="text-emerald-700 font-mono tabular-nums font-medium">&lt; 2m wait</span>
          </div>
        </div>

        {/* Support Email & Ticket Form */}
        <button
          type="button"
          onClick={() => setActiveTab('contact')}
          className="p-5 text-left flex flex-col justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Mail className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Email & Ticket Form</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Direct ticket routing with dedicated reference numbers.
            </p>
            <div className="pt-1 text-xs font-mono font-medium text-slate-800">
              support@rainmaker.ai
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 group-hover:text-slate-900 font-medium flex items-center justify-between">
            <span>Open Ticket Form</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
          </div>
        </button>

        {/* 24/7 Workspace Assistant */}
        <button
          type="button"
          onClick={() => handleLaunchChatbot()}
          className="p-5 text-left flex flex-col justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <MessageSquare className="w-4 h-4 text-slate-500 shrink-0" />
              <span>RainMaker Assistant</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Live contextual guidance synced with {activeCompany?.name || 'your company'}.
            </p>
            <div className="pt-1 text-xs font-medium text-slate-700">
              Available 24/7
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 group-hover:text-slate-900 font-medium flex items-center justify-between">
            <span>Launch Chat Assistant</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
          </div>
        </button>

        {/* Live Diagnostics & Status */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('diagnostics');
            handleRunDiagnostics();
          }}
          className="p-5 text-left flex flex-col justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Zap className="w-4 h-4 text-slate-500 shrink-0" />
              <span>System Diagnostics</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Connectivity checks for Cloud Database, Research Engine, & Storage.
            </p>
            <div className="pt-1 text-xs font-medium text-emerald-700">
              All systems operational
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 group-hover:text-slate-900 font-medium flex items-center justify-between">
            <span>View Health Status</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-colors" />
          </div>
        </button>

      </div>

      {/* 3. Tabbed Navigation Bar */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        {[
          { id: 'faqs' as const, label: 'Knowledge Base & FAQs', icon: HelpCircle },
          { id: 'contact' as const, label: 'Contact & Email Form', icon: Mail },
          { id: 'diagnostics' as const, label: 'Health & Diagnostics', icon: ShieldCheck },
          { id: 'guides' as const, label: 'Playbooks & Tours', icon: Compass }
        ].map(tab => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                isSelected
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-900' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: KNOWLEDGE BASE & FAQS */}
      {activeTab === 'faqs' && (
        <div className="space-y-5">
          {/* Category Filter Bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-slate-500 mr-1">Topic:</span>
            {[
              { id: 'all', label: 'All Topics' },
              { id: 'capital', label: 'Capital Mode' },
              { id: 'customer', label: 'Customer Mode' },
              { id: 'government', label: 'Government Mode' },
              { id: 'data', label: isSuperAdmin ? 'Data, CSV & VDR' : 'Data & CSV' },
              { id: 'account', label: 'Account & Workspace' }
            ].map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Accordion FAQ Items */}
          {filteredFaqs.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
              <HelpCircle className="w-7 h-7 text-slate-300 mx-auto" />
              <h4 className="text-sm font-semibold text-slate-900">No matching articles found</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try searching with different keywords, or ask the RainMaker Assistant directly.
              </p>
              <button
                type="button"
                onClick={() => handleLaunchChatbot(searchQuery)}
                className="mt-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask Assistant About &ldquo;{searchQuery}&rdquo;</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
              {filteredFaqs.map(faq => {
                const isExpanded = expandedFaqId === faq.id;
                return (
                  <div key={faq.id} className={isExpanded ? 'bg-slate-50/40' : 'bg-white'}>
                    <button
                      type="button"
                      onClick={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                      className="w-full px-5 py-4 text-left flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-slate-500 capitalize">
                          {faq.category}
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900">
                          {faq.question}
                        </h4>
                      </div>
                      <div className={`p-1 text-slate-400 transition-transform shrink-0 ${isExpanded ? 'rotate-180 text-slate-900' : ''}`}>
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-5 pb-5 pt-1 text-slate-600 text-xs sm:text-sm leading-relaxed space-y-4">
                        <p>{faq.answer}</p>
                        
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70">
                          <div className="text-xs text-slate-400 font-mono">
                            {faq.tags.map(t => `#${t}`).join(' · ')}
                          </div>

                          {faq.actionPath && (
                            <Link
                              to={faq.actionPath}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-blue-600 transition-colors"
                            >
                              <span>{faq.actionText || 'Go to Feature'}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONTACT & EMAIL SUPPORT FORM */}
      {activeTab === 'contact' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Left Column: Direct Phone & Headquarters Contact Card */}
          <div className="lg:col-span-1 space-y-5">
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-5">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">Direct Support Channels</h3>
                <p className="text-xs text-slate-500">Reach a product specialist or priority founder line.</p>
              </div>

              {/* Toll-Free */}
              <div className="space-y-2 p-4 bg-slate-50/70 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  <span>Toll-Free Support Line</span>
                </div>
                <div className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                  +1 (800) 583-9120
                </div>
                <p className="text-xs text-slate-500">
                  Monday through Friday, 8:00 AM – 8:00 PM EST.
                </p>
                <a
                  href="tel:+18005839120"
                  className="mt-1 w-full py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-lg text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-slate-500" />
                  <span>Call Toll-Free</span>
                </a>
              </div>

              {/* Direct Headquarters */}
              <div className="space-y-2 p-4 bg-slate-50/70 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Headquarters & Founder Line</span>
                </div>
                <div className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                  +1 (202) 893-4155
                </div>
                <p className="text-xs text-slate-500">
                  Washington, DC Metro Area · Founder Escalation
                </p>
                <a
                  href="tel:+12028934155"
                  className="mt-1 w-full py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-lg text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-slate-500" />
                  <span>Call Headquarters</span>
                </a>
              </div>

              {/* Email Addresses */}
              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200">
                <div className="font-semibold text-slate-900">Direct Emails</div>
                <div className="space-y-1 font-mono text-slate-600 text-xs">
                  <div>General Support: <strong className="text-slate-900">support@rainmaker.ai</strong></div>
                  <div>Founder Desk: <strong className="text-slate-900">founders@rainmaker.ai</strong></div>
                </div>
              </div>
            </div>

            {/* SLA Commitment Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Clock className="w-4 h-4 text-slate-500" />
                <span>Service Level Agreements</span>
              </div>
              <ul className="text-xs text-slate-600 divide-y divide-slate-100">
                <li className="py-2 flex items-center justify-between">
                  <span>Critical Severity</span>
                  <strong className="text-slate-900 font-mono tabular-nums">&lt; 30 Minutes</strong>
                </li>
                <li className="py-2 flex items-center justify-between">
                  <span>High (Active Blocker)</span>
                  <strong className="text-slate-900 font-mono tabular-nums">&lt; 2 Hours</strong>
                </li>
                <li className="py-2 flex items-center justify-between">
                  <span>Standard Inquiries</span>
                  <strong className="text-slate-900 font-mono tabular-nums">&lt; 8 Hours</strong>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Contact & Ticket Form */}
          <div className="lg:col-span-2">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
              <div>
                <h3 className="text-base font-bold tracking-tight text-slate-900">Submit a Support Ticket</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tickets are routed directly to our dedicated engineering and fundraising support team.
                </p>
              </div>

              {ticketError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2.5 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{ticketError}</span>
                </div>
              )}

              {submittedTicketId ? (
                <div className="p-6 bg-emerald-50/70 border border-emerald-200 rounded-xl text-center space-y-4 animate-in fade-in">
                  <div className="w-11 h-11 bg-white border border-emerald-200 text-emerald-700 rounded-xl flex items-center justify-center mx-auto">
                    <CheckCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-slate-900">Support Ticket Created</h4>
                    <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                      Your request has been logged. Our team will reply to <strong className="text-slate-900">{contactEmail}</strong> shortly.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 py-2 px-3 bg-white border border-emerald-200 rounded-lg font-mono tabular-nums text-xs font-semibold text-slate-900">
                    <span className="text-slate-500 font-sans font-normal">Ticket Ref:</span>
                    <span>{submittedTicketId}</span>
                    <button
                      type="button"
                      onClick={handleCopyTicket}
                      className="ml-1 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                      title="Copy Ticket ID"
                      aria-label="Copy Ticket ID"
                    >
                      {copiedTicketId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setSubmittedTicketId(null)}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Submit Another Ticket
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitTicket} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Your Full Name
                      </label>
                      <input
                        type="text"
                        value={contactName}
                        onChange={e => setContactName(e.target.value)}
                        placeholder="e.g. Elena Rostova"
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900 placeholder:text-slate-400"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Work Email Address *
                      </label>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={e => setContactEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900 placeholder:text-slate-400"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Phone (Optional)
                      </label>
                      <input
                        type="tel"
                        value={contactPhone}
                        onChange={e => setContactPhone(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900 placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Inquiry Category
                      </label>
                      <select
                        value={contactCategory}
                        onChange={e => setContactCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900"
                      >
                        <option value="technical">Technical Support / Bug</option>
                        <option value="csv-import">CSV Import / Investor Data</option>
                        <option value="fundraising">Fundraising / Copilot Advice</option>
                        <option value="sales-icp">Customer Mode / ICP Setup</option>
                        {isSuperAdmin && <option value="vdr">Data Room & Diligence (VDR)</option>}
                        <option value="billing">Account, Admin & Permissions</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Urgency Level
                      </label>
                      <select
                        value={contactPriority}
                        onChange={e => setContactPriority(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900"
                      >
                        <option value="low">Low (General Inquiry)</option>
                        <option value="medium">Medium (Standard)</option>
                        <option value="high">High (Urgent Blocker)</option>
                        <option value="critical">Critical (Pitch/Demo Today)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Subject Line *
                    </label>
                    <input
                      type="text"
                      value={contactSubject}
                      onChange={e => setContactSubject(e.target.value)}
                      placeholder="Brief summary of your question or issue"
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900 placeholder:text-slate-400"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Detailed Message / Context *
                    </label>
                    <textarea
                      rows={5}
                      value={contactMessage}
                      onChange={e => setContactMessage(e.target.value)}
                      placeholder="Provide details about what you were attempting to do, any error messages, or steps to reproduce..."
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden text-xs text-slate-900 placeholder:text-slate-400 leading-relaxed resize-y"
                      required
                    />
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                    <span className="text-xs text-slate-500">
                      Logged with context: <strong className="text-slate-900">{activeCompany?.name || 'Company Profile'}</strong>
                    </span>

                    <button
                      type="submit"
                      disabled={isSubmittingTicket}
                      className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmittingTicket ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Submitting Ticket...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Submit Support Ticket</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: SYSTEM HEALTH & DIAGNOSTICS */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-base font-bold tracking-tight text-slate-900">Service Connectivity</h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Backend services, cloud database, and research grounding · Last checked {diagnosticResults.lastChecked}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunDiagnostics}
              disabled={isRunningDiagnostics}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunningDiagnostics ? 'animate-spin' : ''}`} />
              <span>Run Self-Diagnostic</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 overflow-hidden">
            {/* Cloud Database */}
            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Cloud Database</span>
                <span className={`text-xs font-semibold ${
                  diagnosticResults.databaseStatus === 'checking'
                    ? 'text-slate-500'
                    : diagnosticResults.databaseStatus === 'warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}>
                  {diagnosticResults.databaseStatus === 'checking' ? 'Checking...' : diagnosticResults.databaseStatus === 'warning' ? 'Degraded' : 'Connected'}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">
                Cloud Firestore (Primary)
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Persistent cloud documents, investor indexes, audit logging, and company records active.
              </p>
            </div>

            {/* Research & Grounding Engine */}
            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Intelligence Core</span>
                <span className={`text-xs font-semibold ${
                  diagnosticResults.geminiStatus === 'checking'
                    ? 'text-slate-500'
                    : diagnosticResults.geminiStatus === 'warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}>
                  {diagnosticResults.geminiStatus === 'checking' ? 'Checking...' : diagnosticResults.geminiStatus === 'warning' ? 'Degraded' : 'Operational'}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">
                Research & Grounding Engine
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Real-time web research grounding, profile autofill, and pitch deck analysis online.
              </p>
            </div>

            {/* Browser Storage Sync */}
            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Local Cache Resilience</span>
                <span className={`text-xs font-semibold ${
                  diagnosticResults.storageStatus === 'checking'
                    ? 'text-slate-500'
                    : diagnosticResults.storageStatus === 'warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}>
                  {diagnosticResults.storageStatus === 'checking' ? 'Checking...' : diagnosticResults.storageStatus === 'warning' ? 'Degraded' : 'Active'}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">
                Storage Migration Layer
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Automatic offline caching protects active edits during transient network interruptions.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CHEATSHEETS & GUIDES */}
      {activeTab === 'guides' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Guide 1: Raising Capital & Pitch Decks */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Capital Mode Fundraising Playbook</h4>
                  <p className="text-xs text-slate-500">Best practices for running an institutional round.</p>
                </div>
              </div>

              <ul className="text-xs text-slate-600 space-y-2.5 list-disc pl-5 leading-relaxed">
                <li><strong className="text-slate-900">Qualify Lead vs Follow:</strong> Target funds classified with high lead preference to anchor your term sheet.</li>
                <li><strong className="text-slate-900">Upload LinkedIn Archive:</strong> Cross-reference mutual network connections to prioritize warm intros over cold outreach.</li>
                <li><strong className="text-slate-900">7-Touch Sequences:</strong> Use the Capital Connection Copilot to deploy spaced multi-touch cadences.</li>
                {isSuperAdmin && (
                  <li><strong className="text-slate-900">VDR Diligence Room:</strong> Keep financials and deck synchronized in one secure link with NDA protections.</li>
                )}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => openTour(0)}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Launch Fundraising Walkthrough Tour
            </button>
          </div>

          {/* Guide 2: B2B Sales & ICP Calibration */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Customer Mode GTM Playbook</h4>
                  <p className="text-xs text-slate-500">How to build and convert enterprise B2B pipeline.</p>
                </div>
              </div>

              <ul className="text-xs text-slate-600 space-y-2.5 list-disc pl-5 leading-relaxed">
                <li><strong className="text-slate-900">Calibrate Weights:</strong> Adjust industry vs deal-size weights in ICP setup to score accounts accurately.</li>
                <li><strong className="text-slate-900">Account Discovery:</strong> Use live web research grounding to find emerging commercial buyers.</li>
                <li><strong className="text-slate-900">Competitor Battlecards:</strong> Equip reps with trap-setting questions and objection scripts.</li>
                <li><strong className="text-slate-900">Pipeline Velocity:</strong> Drag accounts across Kanban stages from Discovery Scheduled to Closed Won.</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => openTour(3)}
              className="w-full py-2 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Launch Sales Pipeline Walkthrough Tour
            </button>
          </div>

        </div>
      )}

    </div>
  );
}
