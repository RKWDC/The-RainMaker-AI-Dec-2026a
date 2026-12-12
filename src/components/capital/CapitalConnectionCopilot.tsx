import React, { useState, useEffect, useMemo, useRef, ChangeEvent } from 'react';
import { 
  X, Wand2, Target, Mail, Copy, Check, CheckCircle2, 
  Send, Users, Phone, Clock, Zap, AlertCircle,
  Save, Edit3, Plus, Sparkles, RefreshCw, FileText, Loader2,
  Building2, Globe, UserCheck, Shield, ExternalLink,
  ChevronDown, ChevronUp, MoreHorizontal, Search, Info, Upload, FileSpreadsheet, Share2, Download, ArrowRight,
  ShieldCheck, ShieldAlert, Ban, RotateCcw, Calendar, Reply, BookOpen, Split
} from 'lucide-react';
import { Investor, InvestorPartner, LinkedInConnection, CampaignDynamicState, RecipientReaction, CampaignStatus } from '../../types';
import TeamNetworkModal from '../TeamNetworkModal';
import InvestorLinkedInModal from './InvestorLinkedInModal';
import SmtpHandshakeModal from '../customer/SmtpHandshakeModal';
import { B2BOutreachFrameworkModal } from '../customer/B2BOutreachFrameworkModal';
import { ABTestingVariantsModal } from '../ABTestingVariantsModal';
import { analyzeTouchFramework } from '../../lib/outreachFramework';
import { CrmWorkspaceSyncModal } from '../CrmWorkspaceSyncModal';
import { OmnichannelAudioVoicemailStudio } from '../OmnichannelAudioVoicemailStudio';
import { SequenceTouchExport, CrmExportData } from '../../lib/workspaceSync';
import { useAuth } from '../../lib/auth';
import { db } from '../../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { 
  loadUserLinkedInConnections, 
  persistLinkedInConnections, 
  categorizeInvestorConnections,
  parseLinkedInCSVText
} from '../../lib/linkedInUtils';
import { useCompany } from '../../lib/companyContext';
import { safeJsonParse } from '../../lib/jsonUtils';
import RequestWarmIntroModal from '../network/RequestWarmIntroModal';

// Helper for LinkedIn icon
function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  );
}

interface CapitalConnectionCopilotProps {
  investor: Investor;
  onClose: () => void;
  onUpdateInvestor?: (updatedInvestor: Investor) => void;
  onUpdateStage?: (investorId: string, stage: string) => void;
  userConnections?: LinkedInConnection[];
  onConnectionsUpdated?: (connections: LinkedInConnection[]) => void;
  embedded?: boolean;
}

export function formatSubjectCapitalization(rawSubject: string, firmName?: string): string {
  if (!rawSubject) return '';
  let subject = rawSubject.trim();

  const isRe = /^re:\s*/i.test(subject);
  if (isRe) {
    subject = subject.replace(/^re:\s*/i, '');
  }

  const lowercaseWords = new Set([
    'a', 'an', 'the', 'and', 'but', 'or', 'for', 'nor', 'on', 'at', 'to', 'from', 'by', 'with', 'in', 'of', 're'
  ]);

  const acronyms: Record<string, string> = {
    'ai': 'AI',
    'api': 'API',
    'b2b': 'B2B',
    'b2c': 'B2C',
    'vc': 'VC',
    'crm': 'CRM',
    'icp': 'ICP',
    'roi': 'ROI',
    'acv': 'ACV',
    'arr': 'ARR',
    'mrr': 'MRR',
    'gtm': 'GTM',
    'saas': 'SaaS',
    'ipo': 'IPO',
    'lp': 'LP',
    'gp': 'GP',
    'seed': 'Seed',
    'series': 'Series'
  };

  const words = subject.split(/\s+/);
  const capitalizedWords = words.map((word, index) => {
    const cleanWord = word.replace(/[^a-zA-Z0-9]/g, '');
    const lowerClean = cleanWord.toLowerCase();

    if (acronyms[lowerClean]) {
      return word.replace(new RegExp(cleanWord, 'i'), acronyms[lowerClean]);
    }

    if (firmName && cleanWord.toLowerCase() === firmName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '')) {
      return firmName;
    }

    if (index === 0 || index === words.length - 1 || !lowercaseWords.has(lowerClean)) {
      return word.charAt(0).toUpperCase() + word.slice(1);
    }

    return word.toLowerCase();
  });

  const formatted = capitalizedWords.join(' ');
  return isRe ? `Re: ${formatted}` : formatted;
}

export function formatEmailParagraphs(rawBody: string, partnerName?: string, senderName?: string): string {
  if (!rawBody) return '';
  let body = rawBody.replace(/[*#]/g, '').trim();

  const existingParagraphs = body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  if (existingParagraphs.length >= 3) {
    return existingParagraphs.join('\n\n');
  }

  let salutation = '';
  let mainContent = body;
  let signoff = '';

  const salutationMatch = mainContent.match(/^(?:Hi|Hello|Hey|Dear)?\s*([A-Za-z0-9\s.]+,\s*|[A-Za-z0-9\s.]+-\s*|[A-Za-z0-9\s.]+:)/i);
  if (salutationMatch) {
    salutation = salutationMatch[0].trim();
    mainContent = mainContent.slice(salutationMatch[0].length).trim();
  } else if (partnerName) {
    salutation = `Hi ${partnerName.split(' ')[0]},`;
  }

  const signoffMatch = mainContent.match(/(?:Best regards|Best|Warm regards|Regards|Sincerely|Cheers|Thanks),?\s*([\s\S]*)$/i);
  if (signoffMatch) {
    signoff = signoffMatch[0].trim();
    mainContent = mainContent.slice(0, mainContent.length - signoffMatch[0].length).trim();
  }

  const rawSentences = mainContent.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [mainContent];
  const paragraphs: string[] = [];
  let currentPara: string[] = [];

  rawSentences.forEach((s) => {
    const trimmedS = s.trim();
    if (!trimmedS) return;
    currentPara.push(trimmedS);
    if (currentPara.length >= 2 || trimmedS.endsWith('?') || trimmedS.length > 130) {
      paragraphs.push(currentPara.join(' '));
      currentPara = [];
    }
  });
  if (currentPara.length > 0) {
    paragraphs.push(currentPara.join(' '));
  }

  const sections: string[] = [];
  if (salutation) sections.push(salutation);
  if (paragraphs.length > 0) {
    sections.push(...paragraphs);
  } else if (mainContent) {
    sections.push(mainContent);
  }
  if (signoff) {
    sections.push(signoff);
  } else if (senderName) {
    sections.push(`Best regards,\n${senderName}`);
  }

  return sections.join('\n\n');
}

export function CapitalConnectionCopilot({
  investor,
  onClose,
  onUpdateInvestor,
  onUpdateStage,
  userConnections = [],
  onConnectionsUpdated,
  embedded = false
}: CapitalConnectionCopilotProps) {
  const auth = useAuth();
  const user = auth.user;
  const { activeCompany } = useCompany();

  const [loading, setLoading] = useState(false);
  const [findingPartners, setFindingPartners] = useState(false);
  const [strategy, setStrategy] = useState<any>(() => investor.savedCampaign || null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>(() =>
    investor.savedCampaign ? 'saved' : 'idle'
  );
  const hasLocalChangesRef = useRef(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [showPartnerPanel, setShowPartnerPanel] = useState<boolean>(
    !(investor.partners && investor.partners.length > 0)
  );
  const [showFirmContext, setShowFirmContext] = useState<boolean>(false);
  const [showCoachPanel, setShowCoachPanel] = useState<boolean>(false);

  // AI iterative refinement
  const [touchFeedback, setTouchFeedback] = useState<string>('');
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [refineSuccess, setRefineSuccess] = useState<string | null>(null);

  // Gmail sending
  const [isSendingGmail, setIsSendingGmail] = useState(false);
  const [gmailSuccess, setGmailSuccess] = useState<string | null>(null);

  // Modal for team network
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [connections, setConnections] = useState<LinkedInConnection[]>(userConnections);
  const [selectedConn, setSelectedConn] = useState<LinkedInConnection | null>(null);
  const [searchConn, setSearchConn] = useState('');
  const [showBrowseAll, setShowBrowseAll] = useState(false);
  const [showIntroGuide, setShowIntroGuide] = useState(true);
  const [showAllSectorMatches, setShowAllSectorMatches] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [showAttributionModal, setShowAttributionModal] = useState(false);
  const [pendingCsvFile, setPendingCsvFile] = useState<File | null>(null);
  const [attributionOwnerName, setAttributionOwnerName] = useState('');
  const [attributionOwnerRole, setAttributionOwnerRole] = useState('Founder');
  const [uploadSuccessBanner, setUploadSuccessBanner] = useState<string | null>(null);
  const [showWarmIntroModal, setShowWarmIntroModal] = useState<boolean>(false);
  const [warmIntroNotice, setWarmIntroNotice] = useState<string | null>(null);

  // Partners
  const [partners, setPartners] = useState<InvestorPartner[]>(investor.partners || []);
  const [selectedPartner, setSelectedPartner] = useState<InvestorPartner | null>(
    (investor.partners && investor.partners.length > 0) ? investor.partners[0] : null
  );
  const [copilotLinkedInModalPartner, setCopilotLinkedInModalPartner] = useState<InvestorPartner | null>(null);
  const [copilotSmtpTarget, setCopilotSmtpTarget] = useState<{ email: string; partnerName: string } | null>(null);

  // Route selector: warm intro vs cold outreach
  const [outreachMode, setOutreachMode] = useState<'warm' | 'cold'>('cold');
  const [coldTouchTab, setColdTouchTab] = useState<'touch1' | 'touch2' | 'touch3' | 'touch4' | 'touch5' | 'touch6' | 'touch7' | 'adjustedNextStep'>('touch1');
  
  // Dynamic Campaign Reaction & Status State
  const [dynamicState, setDynamicState] = useState<CampaignDynamicState>(() => {
    return (investor.savedCampaign as any)?.dynamicState || {
      status: 'active',
      reactions: []
    };
  });
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [showFrameworkModal, setShowFrameworkModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showABModal, setShowABModal] = useState(false);
  const [replyTextInput, setReplyTextInput] = useState('');
  const [isProcessingReply, setIsProcessingReply] = useState(false);
  const [replySuccessMessage, setReplySuccessMessage] = useState<string | null>(null);

  // Cadence view modes (Sequence vs Warm Suite)
  const [activeCadenceSuite, setActiveCadenceSuite] = useState<'sequence' | 'warm_suite'>('sequence');
  const [warmSuiteStep, setWarmSuiteStep] = useState<'ask_connector' | 'forwardable_blurb' | 'partner_followup'>('ask_connector');
  const [connectorChannel, setConnectorChannel] = useState<'email' | 'linkedin'>('email');
  const [connectorEmailInput, setConnectorEmailInput] = useState<string>('');

  // Editable partner email override
  const [customPartnerEmail, setCustomPartnerEmail] = useState<string>('');
  const [isEditingPartnerEmail, setIsEditingPartnerEmail] = useState<boolean>(false);

  // Close Tools dropdown on outside click or Escape
  useEffect(() => {
    if (!showToolsMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setShowToolsMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowToolsMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showToolsMenu]);

  // Debounced Auto-Save for fundraising sequence edits
  useEffect(() => {
    if (!strategy || !hasLocalChangesRef.current) return;
    setAutoSaveStatus('saving');
    const timer = setTimeout(async () => {
      const updatedStrategy = {
        ...strategy,
        dynamicState
      };
      onUpdateInvestor?.({
        ...investor,
        savedCampaign: updatedStrategy
      });
      try {
        localStorage.setItem(`rm_investor_campaign_${investor.id}`, JSON.stringify(updatedStrategy));
      } catch {}
      try {
        await setDoc(doc(db, 'investors', investor.id), {
          savedCampaign: updatedStrategy,
          canonicalName: investor.canonicalName
        }, { merge: true });
      } catch (fsErr) {
        console.warn("Auto-save Firestore note:", fsErr);
      }
      hasLocalChangesRef.current = false;
      setAutoSaveStatus('saved');
    }, 900);
    return () => clearTimeout(timer);
  }, [strategy, dynamicState]);

  // Load saved campaign if investor changes or restore from local cache
  useEffect(() => {
    hasLocalChangesRef.current = false;
    if (investor.savedCampaign) {
      setStrategy(investor.savedCampaign);
      setAutoSaveStatus('saved');
      if ((investor.savedCampaign as any).dynamicState) {
        setDynamicState((investor.savedCampaign as any).dynamicState);
      }
    } else {
      try {
        const cached = localStorage.getItem(`rm_investor_campaign_${investor.id}`);
        if (cached) {
          const parsed = safeJsonParse(cached, null);
          if (parsed) {
            setStrategy(parsed);
            if (parsed.dynamicState) setDynamicState(parsed.dynamicState);
          }
        }
      } catch {}
    }
  }, [investor.id]);

  // Recipient Response Adaptation & Dynamic Campaign State Machine
  const handleApplyRecipientReply = async (textToProcess: string) => {
    if (!textToProcess.trim()) return;
    setIsProcessingReply(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/adjust-campaign-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientType: 'investor',
          replyText: textToProcess.trim(),
          entityName: investor.canonicalName,
          contactName: selectedPartner?.name,
          contactTitle: selectedPartner?.title,
          currentTouchKey: coldTouchTab,
          myCompanyName: activeCompany?.name || 'Our Company',
          companyValueProp: activeCompany?.oneLineDescription || activeCompany?.thesis || 'High-growth technology platform',
          activeCompany
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze investor reply');

      const { result } = data;
      const newReaction: RecipientReaction = {
        id: `reaction-${Date.now()}`,
        reactionType: result.reactionType,
        responseText: textToProcess.trim(),
        loggedAt: new Date().toISOString(),
        haltTouchKey: coldTouchTab,
        classificationSummary: result.classificationSummary,
        adjustedTouch: result.adjustedTouch
      };

      const newDynamicState: CampaignDynamicState = {
        status: result.campaignStatus,
        reactions: [newReaction, ...(dynamicState.reactions || [])],
        lastReaction: newReaction,
        suppressDownstream: result.suppressDownstream,
        suppressionReason: result.suppressionReason,
        haltTouchKey: coldTouchTab,
        optedOutAt: result.campaignStatus === 'halted_opt_out' ? new Date().toISOString() : dynamicState.optedOutAt,
        positiveConvertedAt: result.campaignStatus === 'positive_adjusted' ? new Date().toISOString() : dynamicState.positiveConvertedAt
      };

      hasLocalChangesRef.current = true;
      setDynamicState(newDynamicState);

      // Persist in strategy
      setStrategy((prev: any) => ({
        ...prev,
        dynamicState: newDynamicState,
        adjustedNextStep: result.adjustedTouch
      }));

      // Switch tab to adjustedNextStep if positive or question
      if (result.campaignStatus === 'positive_adjusted' || result.campaignStatus === 'question_objection') {
        setColdTouchTab('adjustedNextStep');
      }

      setReplySuccessMessage(
        result.campaignStatus === 'halted_opt_out'
          ? '🛑 Cadence halted & follow-up touches suppressed (Investor pass/opt-out logged).'
          : result.campaignStatus === 'positive_adjusted'
          ? '🎉 Positive investor interest! Cold follow-ups suppressed; deck & meeting invitation ready.'
          : '💬 Inbound investor inquiry classified. Cold touches paused for tailored response.'
      );
      setTimeout(() => setReplySuccessMessage(null), 5000);
      setShowReplyModal(false);
      setReplyTextInput('');
    } catch (err: any) {
      console.error("Error processing investor reply:", err);
      setError(err.message || 'Failed to process investor reply');
    } finally {
      setIsProcessingReply(false);
    }
  };

  const handleResetCampaign = () => {
    const resetDyn: CampaignDynamicState = {
      status: 'active',
      reactions: dynamicState.reactions || [],
      suppressDownstream: false,
      suppressionReason: undefined,
      haltTouchKey: undefined
    };
    hasLocalChangesRef.current = true;
    setDynamicState(resetDyn);
    setStrategy((prev: any) => ({
      ...prev,
      dynamicState: resetDyn
    }));
    setColdTouchTab('touch1');
  };

  const isTouchSuppressed = (touchKey: string): { suppressed: boolean; reason?: string } => {
    if (touchKey === 'adjustedNextStep') return { suppressed: false };
    if (dynamicState.status === 'halted_opt_out') {
      const touchNum = parseInt(touchKey.replace('touch', ''), 10);
      const haltNum = dynamicState.haltTouchKey && dynamicState.haltTouchKey.startsWith('touch')
        ? parseInt(dynamicState.haltTouchKey.replace('touch', ''), 10)
        : 1;
      if (touchNum > haltNum || (touchNum === haltNum && dynamicState.status === 'halted_opt_out')) {
        return {
          suppressed: true,
          reason: 'Investor Passed / Opted Out. Follow-up touches suppressed to respect investor preference.'
        };
      }
    } else if (dynamicState.status === 'positive_adjusted') {
      const touchNum = parseInt(touchKey.replace('touch', ''), 10);
      const haltNum = dynamicState.haltTouchKey && dynamicState.haltTouchKey.startsWith('touch')
        ? parseInt(dynamicState.haltTouchKey.replace('touch', ''), 10)
        : 1;
      if (touchNum > haltNum) {
        return {
          suppressed: true,
          reason: 'Active Institutional Dialogue Established. Downstream cold pitches suppressed.'
        };
      }
    }
    return { suppressed: false };
  };


  // Sync internal connections with incoming props or load from storage
  useEffect(() => {
    if (userConnections && userConnections.length > 0) {
      setConnections(userConnections);
    } else if (user?.uid) {
      loadUserLinkedInConnections(user.uid)
        .then(loaded => {
          if (loaded.length > 0) {
            setConnections(loaded);
            if (onConnectionsUpdated) onConnectionsUpdated(loaded);
          }
        })
        .catch(err => {
          console.warn("LinkedIn connections load note:", err);
        });
    }
  }, [userConnections, user?.uid]);

  // Sync partners when investor changes
  useEffect(() => {
    if (investor.partners && investor.partners.length > 0) {
      setPartners(investor.partners);
      setSelectedPartner(investor.partners[0]);
    } else {
      setPartners([]);
      setSelectedPartner(null);
    }
  }, [investor]);

  // Categorize connections strictly into Direct Firm Insiders vs Sector/Ecosystem Peers
  const { directFirmMatches, sectorMatches } = useMemo(() => {
    return categorizeInvestorConnections(connections, investor.canonicalName, investor.sectors);
  }, [connections, investor.canonicalName, investor.sectors]);

  // Relationship type for selected connection
  const selectedConnectionType = useMemo<'direct_firm_insider' | 'ecosystem_peer' | 'general_contact'>(() => {
    if (!selectedConn) return 'general_contact';
    if (directFirmMatches.some(c => c.id === selectedConn.id)) return 'direct_firm_insider';
    if (sectorMatches.some(s => s.connection.id === selectedConn.id)) return 'ecosystem_peer';
    return 'general_contact';
  }, [selectedConn, directFirmMatches, sectorMatches]);

  const selectedSectorMatchInfo = useMemo(() => {
    if (!selectedConn) return null;
    return sectorMatches.find(s => s.connection.id === selectedConn.id) || null;
  }, [selectedConn, sectorMatches]);

  useEffect(() => {
    if (directFirmMatches.length > 0) {
      if (!selectedConn || !connections.some(c => c.id === selectedConn.id)) {
        setSelectedConn(directFirmMatches[0]);
      }
    }
  }, [directFirmMatches, connections.length]);

  const handleConnectionsUpdated = (conns: LinkedInConnection[]) => {
    setConnections(conns);
    if (onConnectionsUpdated) onConnectionsUpdated(conns);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const defaultOwner = user?.displayName || (user?.email ? user.email.split('@')[0] : 'Me (Founder)');
    setAttributionOwnerName(defaultOwner);
    setAttributionOwnerRole(defaultOwner.toLowerCase().includes('founder') ? 'Founder' : 'Team Member');
    setPendingCsvFile(file);
    setShowAttributionModal(true);
    e.target.value = '';
  };

  const handleConfirmCsvUpload = async () => {
    if (!pendingCsvFile) return;
    const finalOwner = attributionOwnerName.trim() || user?.displayName || (user?.email ? user.email.split('@')[0] : 'Me (Founder)');
    const finalRole = attributionOwnerRole.trim() || 'Founder';

    setUploadStatus(`Parsing CSV file for ${finalOwner}...`);
    setShowAttributionModal(false);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (text) {
        try {
          const parsed = parseLinkedInCSVText(text, {
            ownerName: finalOwner,
            ownerRole: finalRole
          });
          setUploadStatus(`Saving ${parsed.length} connections belonging to ${finalOwner}...`);
          
          const merged = [...connections, ...parsed];
          const seen = new Set<string>();
          const unique = merged.filter(c => {
            const key = `${c.fullName.toLowerCase()}_${c.company.toLowerCase()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          setConnections(unique);
          await persistLinkedInConnections(user?.uid, unique);
          if (onConnectionsUpdated) onConnectionsUpdated(unique);
          setUploadStatus(null);
          setUploadSuccessBanner(`Successfully imported ${parsed.length} LinkedIn connections for ${finalOwner}!`);
          setTimeout(() => setUploadSuccessBanner(null), 5000);
        } catch (err: any) {
          console.error(err);
          const isInvestorLike = /firm|fund|investor|check size|checksize|stage|seed|series a|thesis/i.test(text.slice(0, 1000));
          if (isInvestorLike) {
            setError('This file appears to be an Investor / Fund directory rather than a LinkedIn Connections export. To import institutional funds, open the Investor Database and click "Upload CSV".');
          } else {
            setError(err.message || 'Failed to parse CSV file. Please verify this is LinkedIn\'s official Connections.csv export.');
          }
          setUploadStatus(null);
        }
      }
    };
    reader.readAsText(pendingCsvFile);
    setPendingCsvFile(null);
  };

  // Discover partners via AI
  const handleDiscoverPartners = async () => {
    setFindingPartners(true);
    try {
      const res = await fetch('/api/gemini/find-partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorName: investor.canonicalName,
          sector: activeCompany?.sectors?.join(', ') || activeCompany?.industry || (investor.sectors ? investor.sectors[0] : 'Technology'),
          stage: activeCompany?.stage || 'Series A',
          existingPartners: partners
        })
      });
      let data: any = {};
      try {
        data = await res.json();
      } catch (err) {
        throw new Error(`Server returned non-JSON response (${res.status})`);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to discover partners');
      }
      if (data.result) {
        const parsed = safeJsonParse<InvestorPartner[]>(data.result, []);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const combined = [...partners];
          parsed.forEach((p, idx) => {
            if (p?.name && !combined.some(c => c.name.toLowerCase() === p.name.toLowerCase())) {
              combined.push({
                ...p,
                id: p.id || `discovered-${Date.now()}-${idx}`
              });
            }
          });
          setPartners(combined);
          if (!selectedPartner && combined.length > 0) {
            setSelectedPartner(combined[0]);
          }
        }
      }
    } catch (e: any) {
      console.error("Failed to discover partners:", e);
    } finally {
      setFindingPartners(false);
    }
  };

  // Generate full institutional outreach strategy & multi-touch sequence
  const generateStrategy = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/outreach-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investorName: investor.canonicalName,
          companyProfile: activeCompany,
          investorDetails: investor,
          selectedConnection: outreachMode === 'warm' ? selectedConn : null,
          connectionType: selectedConnectionType,
          matchedConnections: outreachMode === 'warm'
            ? (directFirmMatches.length > 0 ? directFirmMatches.slice(0, 5) : sectorMatches.map(s => s.connection).slice(0, 5))
            : [],
          selectedPartner: selectedPartner
        })
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch (err) {
        throw new Error(`Server returned non-JSON response (${res.status})`);
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate outreach sequence');
      }

      if (data.result) {
        const parsed = safeJsonParse<any>(data.result, null);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Received empty or invalid strategy object');
        }

        // Normalize touches if returned in legacy format
        const normalizedStrategy = { ...parsed };
        if (!normalizedStrategy.touch1 && parsed.coldSequence?.touch1Body) {
          normalizedStrategy.touch1 = {
            channel: 'Email',
            timing: 'Day 1',
            subject: parsed.coldSequence.touch1Subject || `${activeCompany?.name || 'Our Company'} (${activeCompany?.stage || 'Series A'}) — Institutional Pitch`,
            body: parsed.coldSequence.touch1Body || parsed.coldEmail,
            croRationale: 'Direct anchor to investor thesis, leads with revenue metrics & growth trajectory, low-friction CTA.'
          };
        }
        if (!normalizedStrategy.touch2 && parsed.coldSequence?.touch2Body) {
          normalizedStrategy.touch2 = {
            channel: 'Email',
            timing: 'Day 4',
            subject: parsed.coldSequence.touch2Subject || `Re: ${normalizedStrategy.touch1?.subject || 'Intro'}`,
            body: parsed.coldSequence.touch2Body,
            croRationale: 'Short velocity update highlighting execution speed.'
          };
        }
        if (!normalizedStrategy.touch3 && parsed.coldSequence?.touch3Body) {
          normalizedStrategy.touch3 = {
            channel: 'Email',
            timing: 'Day 10',
            subject: parsed.coldSequence.touch3Subject || `Re: ${normalizedStrategy.touch1?.subject || 'Traction'}`,
            body: parsed.coldSequence.touch3Body,
            croRationale: 'Hard quantitative proof points, cohort retention, and customer expansion.'
          };
        }
        if (!normalizedStrategy.touch4 && parsed.coldSequence?.touch4Body) {
          normalizedStrategy.touch4 = {
            channel: 'LinkedIn InMail',
            timing: 'Day 16',
            subject: `${activeCompany?.name || 'Our Company'} <> ${investor.canonicalName} | Quick Connection`,
            body: parsed.coldSequence.linkedInNote || parsed.linkedInDM || parsed.coldSequence.touch4Body,
            croRationale: 'Multi-channel pivot via LinkedIn with concise note.'
          };
        }
        if (!normalizedStrategy.touch5 && parsed.coldSequence?.touch4Body) {
          normalizedStrategy.touch5 = {
            channel: 'Email',
            timing: 'Day 24',
            subject: parsed.coldSequence.touch4Subject || `Re: ${normalizedStrategy.touch1?.subject || 'Closing Loop'}`,
            body: parsed.coldSequence.touch4Body,
            croRationale: 'Polite breakup email creating urgency and leaving open future rounds.'
          };
        }

        // Normalize warm intro templates and forwardable blurb
        const connectorName = selectedConn?.fullName || 'Mutual Connection';
        const partnerFirstName = selectedPartner?.name?.split(' ')[0] || 'Partner';
        const startupName = activeCompany?.name || 'Our Company';
        const startupStage = activeCompany?.stage || 'Series A';
        const targetRaiseStr = activeCompany?.currentRoundTarget 
          ? `$${(activeCompany.currentRoundTarget / 1000000).toFixed(1)}M` 
          : 'Target Round';

        if (!normalizedStrategy.warmIntroEmail) {
          normalizedStrategy.warmIntroEmail = {
            subject: `Intro request: ${startupName} <> ${selectedPartner?.name || investor.canonicalName}`,
            body: `Hi ${connectorName.split(' ')[0]},\n\nHope you're having a productive week! I noticed your connection to ${selectedPartner?.name || 'the team'} at ${investor.canonicalName}.\n\nWe are currently scaling ${startupName} (${activeCompany?.oneLineDescription || 'our platform'}) and opening up our ${startupStage} round. Given ${investor.canonicalName}'s strong track record in ${investor.sectors?.[0] || 'our sector'}, having an introduction from you would mean a great deal.\n\nWould you be open to introducing us to ${partnerFirstName}? I have prepared a quick forwardable blurb below to make it zero-effort for you.\n\nBest regards,\n${user?.displayName || 'Founder'}`
          };
        } else if (typeof normalizedStrategy.warmIntroEmail === 'string') {
          normalizedStrategy.warmIntroEmail = {
            subject: `Intro request: ${startupName} <> ${selectedPartner?.name || investor.canonicalName}`,
            body: normalizedStrategy.warmIntroEmail
          };
        }

        if (!normalizedStrategy.warmIntroLinkedIn) {
          normalizedStrategy.warmIntroLinkedIn = {
            body: `Hi ${connectorName.split(' ')[0]} — hope all is well! Saw you're connected with ${partnerFirstName} at ${investor.canonicalName}. We're raising our ${startupStage} for ${startupName} (${activeCompany?.oneLineDescription || 'our platform'}). Would you be comfortable making a quick double-opt-in intro? Happy to send a 2-sentence blurb!`
          };
        } else if (typeof normalizedStrategy.warmIntroLinkedIn === 'string') {
          normalizedStrategy.warmIntroLinkedIn = {
            body: normalizedStrategy.warmIntroLinkedIn
          };
        }

        if (!normalizedStrategy.forwardableBlurb) {
          normalizedStrategy.forwardableBlurb = `${startupName} (${startupStage} — Raising ${targetRaiseStr})\n\n• Value Prop: ${activeCompany?.oneLineDescription || 'Category-defining software infrastructure'}\n• Traction & Metrics: 135% Net Retention, rapid customer velocity\n• Thesis Alignment: Direct fit for ${investor.canonicalName}'s focus in ${investor.sectors?.[0] || 'this sector'}\n• Deck / Brief: Available upon request\n\nWould love 15 minutes to share our deck with ${partnerFirstName}.`;
        }

        hasLocalChangesRef.current = true;
        setStrategy(normalizedStrategy);
        if (outreachMode === 'warm') {
          setActiveCadenceSuite('warm_suite');
        }

        // If AI recommended additional partners, merge them into the partner picker
        if (parsed.recommendedPartners && Array.isArray(parsed.recommendedPartners)) {
          setPartners(prev => {
            const merged = [...prev];
            parsed.recommendedPartners.forEach((rp: InvestorPartner, idx: number) => {
              if (rp?.name && !merged.some(m => m.name.toLowerCase() === rp.name.toLowerCase())) {
                merged.push({
                  ...rp,
                  id: rp.id || `ai-partner-${idx}`
                });
              }
            });
            return merged;
          });
        }
      }
    } catch (e: any) {
      console.error("Capital sequence generation error:", e);
      setError(e.message || 'Failed to generate strategy. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, label: string = 'default') => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  // Export complete sequence to clipboard formatted as a clean playbook
  const handleCopyEntireCadence = () => {
    if (!strategy) return;
    const lines: string[] = [];
    lines.push(`=======================================================`);
    lines.push(`INVESTOR OUTREACH PLAYBOOK: ${investor.canonicalName}`);
    lines.push(`Target Partner: ${selectedPartner?.name || 'Lead Partner'} (${selectedPartner?.title || 'Partner'})`);
    lines.push(`Target Recipient Email: ${partnerEmail || 'Not configured'}`);
    lines.push(`=======================================================\n`);

    ['touch1', 'touch2', 'touch3', 'touch4', 'touch5', 'touch6', 'touch7'].forEach((t, idx) => {
      const touch = strategy[t];
      if (touch && touch.body) {
        lines.push(`--- TOUCH ${idx + 1}: ${touch.timing || `Step ${idx + 1}`} [Channel: ${touch.channel || 'Email'}] ---`);
        if (touch.subject) lines.push(`Subject: ${touch.subject}`);
        if (touch.croRationale) lines.push(`CRO Rationale: ${touch.croRationale}`);
        lines.push(`\n${touch.body}\n`);
      }
    });

    if (strategy.forwardableBlurb) {
      lines.push(`--- FORWARDABLE DOUBLE-OPT-IN PITCH BLURB ---`);
      lines.push(`${strategy.forwardableBlurb}\n`);
    }

    if (strategy.warmIntroEmail?.body) {
      lines.push(`--- WARM INTRO REQUEST TO CONNECTOR ---`);
      lines.push(`Subject: ${strategy.warmIntroEmail.subject || 'Intro Request'}`);
      lines.push(`\n${strategy.warmIntroEmail.body}\n`);
    }

    const fullPlaybook = lines.join('\n');
    navigator.clipboard.writeText(fullPlaybook);
    setCopied('cadence-export');
    setTimeout(() => setCopied(null), 2500);
  };

  const updateTouchField = (touchKey: string, field: string, value: string) => {
    hasLocalChangesRef.current = true;
    setStrategy((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        [touchKey]: {
          ...(prev[touchKey] || {}),
          [field]: value
        }
      };
    });
  };

  const updateWarmField = (section: 'warmIntroEmail' | 'warmIntroLinkedIn' | 'forwardableBlurb', fieldOrVal: string, val?: string) => {
    hasLocalChangesRef.current = true;
    setStrategy((prev: any) => {
      if (!prev) return prev;
      if (section === 'forwardableBlurb') {
        return { ...prev, forwardableBlurb: fieldOrVal };
      }
      return {
        ...prev,
        [section]: {
          ...(typeof prev[section] === 'object' ? prev[section] : { body: prev[section] || '' }),
          [fieldOrVal]: val
        }
      };
    });
  };

  const handleSaveCampaign = async () => {
    if (!strategy) return;
    setIsSaving(true);
    const updatedStrategy = {
      ...strategy,
      dynamicState
    };
    const updated: Investor = {
      ...investor,
      savedCampaign: updatedStrategy
    };
    hasLocalChangesRef.current = false;
    onUpdateInvestor?.(updated);
    
    try {
      await setDoc(doc(db, 'investors', investor.id), {
        savedCampaign: updatedStrategy,
        canonicalName: investor.canonicalName
      }, { merge: true });
    } catch (fsErr) {
      console.warn("Firestore save fallback note:", fsErr);
    }

    try {
      localStorage.setItem(`rm_investor_campaign_${investor.id}`, JSON.stringify(updatedStrategy));
    } catch {}

    setAutoSaveStatus('saved');
    setSaveSuccessMessage(`Campaign saved for ${investor.canonicalName}.`);
    setTimeout(() => setSaveSuccessMessage(null), 3500);
    setIsSaving(false);
  };


  const handleRefineTouchWithFeedback = async (presetInstruction?: string) => {
    const feedbackText = presetInstruction || touchFeedback;
    if (!feedbackText.trim() || !strategy) return;

    setIsRefining(true);
    setRefineSuccess(null);

    try {
      const isWarmMode = activeCadenceSuite === 'warm_suite';
      let currentSubj = '';
      let currentBody = '';
      let targetChannel = 'Email';

      if (isWarmMode) {
        if (warmSuiteStep === 'ask_connector') {
          currentSubj = connectorChannel === 'email' ? (strategy.warmIntroEmail?.subject || '') : '';
          currentBody = connectorChannel === 'email' ? (strategy.warmIntroEmail?.body || '') : (strategy.warmIntroLinkedIn?.body || '');
          targetChannel = connectorChannel === 'email' ? 'Email' : 'LinkedIn Note';
        } else if (warmSuiteStep === 'forwardable_blurb') {
          currentSubj = 'Forwardable Pitch Blurb';
          currentBody = strategy.forwardableBlurb || '';
          targetChannel = 'Forwardable Email Blurb';
        } else {
          currentSubj = `Re: Intro ${activeCompany?.name || 'Our Company'} <> ${selectedPartner?.name || investor.canonicalName}`;
          currentBody = strategy.touch1?.body || '';
          targetChannel = 'Email';
        }
      } else {
        if (!strategy[coldTouchTab]) return;
        currentSubj = strategy[coldTouchTab].subject || '';
        currentBody = strategy[coldTouchTab].body || '';
        targetChannel = strategy[coldTouchTab].channel || 'Email';
      }

      const res = await fetch('/api/gemini/refine-capital-touch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentSubject: currentSubj,
          currentBody: currentBody,
          channel: targetChannel,
          feedback: feedbackText,
          investorName: investor.canonicalName,
          partnerName: selectedPartner?.name || 'Lead Partner',
          partnerTitle: selectedPartner?.title || 'Partner',
          startupName: activeCompany?.name || 'Our Company',
          startupStage: activeCompany?.stage || 'Series A',
          startupSector: activeCompany?.sectors?.join(', ') || activeCompany?.industry || 'Technology',
          startupValueProp: activeCompany?.oneLineDescription || 'Enterprise AI Infrastructure'
        })
      });

      const data = await res.json();
      if (data?.result) {
        if (isWarmMode) {
          if (warmSuiteStep === 'ask_connector') {
            if (connectorChannel === 'email') {
              if (data.result.body) updateWarmField('warmIntroEmail', 'body', data.result.body);
              if (data.result.subject) updateWarmField('warmIntroEmail', 'subject', data.result.subject);
            } else {
              if (data.result.body) updateWarmField('warmIntroLinkedIn', 'body', data.result.body);
            }
          } else if (warmSuiteStep === 'forwardable_blurb') {
            if (data.result.body) updateWarmField('forwardableBlurb', data.result.body);
          } else {
            if (data.result.body) updateTouchField('touch1', 'body', data.result.body);
          }
        } else {
          if (data.result.body) {
            updateTouchField(coldTouchTab, 'body', data.result.body);
          }
          if (data.result.subject && strategy[coldTouchTab]?.subject) {
            updateTouchField(coldTouchTab, 'subject', data.result.subject);
          }
        }
        setTouchFeedback('');
        setRefineSuccess(`Draft revised based on: "${feedbackText.slice(0, 45)}..."`);
        setTimeout(() => setRefineSuccess(null), 4000);
      }
    } catch (err) {
      console.error('Failed to refine draft with feedback:', err);
    } finally {
      setIsRefining(false);
    }
  };

  // Gmail send integration
  const handleSendGmail = async (content: string, subject: string, toEmail: string, typeName: string) => {
    if (!toEmail) {
      alert("No recipient email found.");
      return;
    }
    
    if (!window.confirm(`Are you sure you want to send this email via your Google Workspace account to ${toEmail}?`)) {
      return;
    }

    setIsSendingGmail(true);
    setGmailSuccess(null);
    try {
      let token = typeof window !== 'undefined' ? localStorage.getItem('rm_gmail_token') : null;
      if (!token && auth && typeof auth.connectGmail === 'function') {
        token = await auth.connectGmail();
      }
      if (!token) throw new Error("Could not authenticate with Gmail. Please connect your Gmail account in Integrations.");

      const emailLines = [
        `To: ${toEmail}`,
        `Subject: ${subject}`,
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        content
      ];
      const email = emailLines.join('\r\n');
      const base64EncodedEmail = btoa(unescape(encodeURIComponent(email))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      
      const response = await fetch('https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          raw: base64EncodedEmail
        })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || 'Failed to send email');
      }
      
      setGmailSuccess(typeName);
      if (onUpdateStage) onUpdateStage(investor.id, 'contacted');
      setTimeout(() => setGmailSuccess(null), 3000);
      
    } catch (e: any) {
      console.error(e);
      alert("Failed to send email via Gmail: " + e.message);
    } finally {
      setIsSendingGmail(false);
    }
  };

  const searchFilteredConnections = connections.filter(c => {
    if (!searchConn) return true;
    const s = searchConn.toLowerCase();
    return c.fullName.toLowerCase().includes(s) || 
           c.company.toLowerCase().includes(s) || 
           c.position.toLowerCase().includes(s);
  });

  // Calculate target partner email with custom override support
  const defaultPartnerEmail = selectedPartner?.email || (
    investor.emailPattern && selectedPartner
      ? investor.emailPattern
          .replace('{first}', selectedPartner.name.split(' ')[0].toLowerCase())
          .replace('{last}', selectedPartner.name.split(' ').slice(-1)[0].toLowerCase())
          .replace('{first_initial}', selectedPartner.name.charAt(0).toLowerCase())
      : `${selectedPartner?.name.split(' ')[0].toLowerCase() || 'partner'}@${investor.canonicalName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`
  );
  const partnerEmail = customPartnerEmail.trim() || defaultPartnerEmail;
  const activeConnectorEmail = connectorEmailInput.trim() || selectedConn?.email || '';

  return (
    <>
      {/* Copilot Header (only shown in standalone modal mode) */}
      {!embedded && (
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center gap-4 bg-white">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              Capital Connection Copilot · {investor.canonicalName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Partner outreach &amp; fundraising sequence workspace
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close Copilot"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className={`flex-1 bg-white space-y-4 ${embedded ? 'p-5' : 'overflow-y-auto p-6 max-h-[75vh]'}`}>
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl flex items-center justify-between text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => generateStrategy()}
              className="text-xs font-semibold text-red-700 hover:text-red-900 underline ml-3 shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Success Alert */}
        {saveSuccessMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl flex items-center justify-between text-xs font-medium animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{saveSuccessMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveSuccessMessage(null)}
              className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* SECTION 1: COMPACT COLLAPSIBLE TARGET PARTNER & FIRM CONTEXT BAR */}
        <div className="bg-slate-50/90 border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-xs">
              <span className="text-slate-400 font-semibold">To</span>
              {selectedPartner ? (
                <>
                  <span className="font-semibold text-slate-900">{selectedPartner.name}</span>
                  {selectedPartner.title && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-600 truncate max-w-[220px]">{selectedPartner.title}</span>
                    </>
                  )}
                  {partnerEmail && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(partnerEmail, 'partner-email')}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
                        title="Click to copy partner email"
                      >
                        <span>{partnerEmail}</span>
                        {copied === 'partner-email' ? (
                          <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </button>
                    </>
                  )}
                </>
              ) : (
                <span className="text-slate-500">No partner selected yet</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {selectedPartner && partnerEmail && (
                <button
                  type="button"
                  onClick={() => setCopilotSmtpTarget({ email: partnerEmail, partnerName: selectedPartner.name })}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title="Verify mailbox deliverability via SMTP check (no email sent)"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Verify Email</span>
                </button>
              )}

              {selectedPartner && (
                <button
                  type="button"
                  onClick={() => setCopilotLinkedInModalPartner(selectedPartner)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-700 hover:bg-white border border-transparent hover:border-slate-200 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  title="Validate or inspect LinkedIn profile"
                >
                  <LinkedInIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{selectedPartner.linkedInVerified ? 'LinkedIn' : 'Verify LinkedIn'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFirmContext((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  showFirmContext
                    ? 'bg-white border-slate-300 text-slate-900'
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-white hover:border-slate-200 hover:text-slate-900'
                }`}
              >
                <span>Mandate</span>
                {showFirmContext ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setShowPartnerPanel((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  showPartnerPanel
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span>
                  {showPartnerPanel
                    ? 'Done'
                    : partners.length > 1
                    ? `Switch (${partners.length})`
                    : 'Select Partner'}
                </span>
              </button>
            </div>
          </div>

          {/* Expanded Partner Selector */}
          {showPartnerPanel && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Target Decision Makers at {investor.canonicalName} ({partners.length})
                </span>
                <button
                  type="button"
                  onClick={handleDiscoverPartners}
                  disabled={findingPartners}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${findingPartners ? 'animate-spin' : ''}`} />
                  <span>{findingPartners ? 'Researching Partners...' : 'Discover Partners via AI'}</span>
                </button>
              </div>

              {partners.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                  {partners.map((partner, idx) => {
                    const isSelected = selectedPartner?.name === partner.name;
                    return (
                      <button
                        type="button"
                        key={partner.id || idx}
                        onClick={() => {
                          setSelectedPartner(partner);
                          setShowPartnerPanel(false);
                        }}
                        className={`text-left p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="font-semibold text-xs text-slate-900 truncate">
                              {partner.name}
                              {partner.isLeadPartner ? ' · Lead' : ''}
                            </span>
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">{partner.title}</p>
                          {partner.focusAreas && partner.focusAreas.length > 0 && (
                            <p className="text-[11px] text-slate-400 truncate mt-1">
                              {partner.focusAreas.slice(0, 2).join(' · ')}
                            </p>
                          )}
                        </div>
                        {partner.notableInvestments && partner.notableInvestments.length > 0 && (
                          <div className="text-[10px] text-slate-400 mt-1.5 truncate">
                            Deals: {partner.notableInvestments.slice(0, 3).join(', ')}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center space-y-2">
                  <p className="text-xs text-slate-600">
                    No partners indexed yet for {investor.canonicalName}. Run an AI search to find real lead partners.
                  </p>
                  <button
                    type="button"
                    onClick={handleDiscoverPartners}
                    disabled={findingPartners}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{findingPartners ? 'Researching Partners...' : 'Find Lead Partners'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Firm Mandate & Partner Fit Context */}
          {showFirmContext && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-2.5 text-xs">
              {selectedPartner?.fitReason && (
                <p className="text-slate-600 leading-relaxed">
                  <strong className="text-slate-900">Partner Fit:</strong> {selectedPartner.fitReason}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600">
                <span>
                  Target Round: <strong className="text-slate-900">{activeCompany?.stage || 'Series A'}</strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Check Range:{' '}
                  <strong className="text-slate-900">
                    {investor.initialCheckMin && investor.initialCheckMax
                      ? `$${(investor.initialCheckMin / 1000000).toFixed(1)}M – $${(investor.initialCheckMax / 1000000).toFixed(1)}M`
                      : '$1M – $5M'}
                  </strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>
                  Optimal Timing: <strong className="text-emerald-700">Tue–Thu 8:00 AM</strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>
                  Preference: <strong className="text-slate-900">{investor.leadPreference || 'Lead / Co-Lead'}</strong>
                </span>
                {selectedPartner?.linkedInUrl && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <a
                      href={selectedPartner.linkedInUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                    >
                      <span>Open LinkedIn</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: OUTREACH ROUTE SELECTOR */}
        <div className="bg-slate-100/80 border border-slate-200 p-1 rounded-xl flex gap-1">
          <button
            type="button"
            onClick={() => setOutreachMode('warm')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
              outreachMode === 'warm'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className={`w-3.5 h-3.5 shrink-0 ${outreachMode === 'warm' ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>Warm Referral Route</span>
            {directFirmMatches.length > 0 ? (
              <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                · {directFirmMatches.length} insider{directFirmMatches.length > 1 ? 's' : ''}
              </span>
            ) : sectorMatches.length > 0 ? (
              <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                · {sectorMatches.length} sector peer{sectorMatches.length > 1 ? 's' : ''}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setOutreachMode('cold')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
              outreachMode === 'cold'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send className={`w-3.5 h-3.5 shrink-0 ${outreachMode === 'cold' ? 'text-blue-600' : 'text-slate-400'}`} />
            <span>Direct Partner Sequence</span>
          </button>
        </div>

        {/* SECTION 3A: WARM INTRO ROUTE */}
        {outreachMode === 'warm' && (
          <div className="space-y-4">
            {uploadSuccessBanner && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{uploadSuccessBanner}</span>
              </div>
            )}
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
            {(!connections || connections.length === 0) ? (
              <>
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-slate-800 text-sm">Mutual Network Intelligence Scan</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Import LinkedIn Connections.csv exports from you and your teammates to cross-reference direct firm insiders and sector peers.
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <label className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadStatus || 'Upload Connections.csv'}
                    <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                  </label>
                  <button 
                    onClick={() => setShowNetworkModal(true)}
                    className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    Open Network Manager
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4 text-left">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <Target className="w-4 h-4 text-emerald-600" />
                      1st-Degree LinkedIn Proximity to {investor.canonicalName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {connections.length.toLocaleString()} total connections synchronized across team.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBrowseAll(!showBrowseAll)}
                      className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 transition-colors cursor-pointer"
                    >
                      <Search className="w-3 h-3" />
                      {showBrowseAll ? 'Hide Search' : 'Browse All Contacts'}
                      <ChevronDown className={`w-3 h-3 transition-transform ${showBrowseAll ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNetworkModal(true)}
                      className="text-xs text-slate-700 hover:text-slate-900 font-semibold flex items-center gap-1 bg-white px-2.5 py-1 rounded-md border border-slate-200 transition-colors cursor-pointer"
                    >
                      Manage Network
                    </button>
                  </div>
                </div>

                {/* Selected Connection Banner */}
                {selectedConn && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-full font-semibold flex items-center justify-center text-xs shrink-0 ${
                        selectedConnectionType === 'direct_firm_insider'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {selectedConn.firstName.charAt(0)}{selectedConn.lastName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                          <span className="font-semibold text-slate-900">{selectedConn.fullName}</span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className={selectedConnectionType === 'direct_firm_insider' ? 'font-medium text-emerald-700' : 'font-medium text-blue-700'}>
                            {selectedConnectionType === 'direct_firm_insider' ? 'Direct Firm Insider' : 'Sector Peer Bridge'}
                          </span>
                          {(selectedConn.isMasterShared || selectedConn.ownerName === 'Robert Williams') && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-500">Master Network</span>
                            </>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 truncate mt-0.5">
                          {selectedConn.position} at {selectedConn.company}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {(selectedConn.isMasterShared || selectedConn.ownerName === 'Robert Williams') && (
                        <button
                          type="button"
                          onClick={() => setShowWarmIntroModal(true)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Request Intro via Robert
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedConn(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}

                {/* Direct Firm Matches Grid */}
                {directFirmMatches.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Direct Firm Insiders &amp; Alumni ({directFirmMatches.length})</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {directFirmMatches.map(conn => {
                        const isMasterNetwork = conn.isMasterShared || conn.ownerName === 'Robert Williams';
                        const isSelected = selectedConn?.id === conn.id;
                        return (
                          <button
                            key={conn.id}
                            type="button"
                            onClick={() => setSelectedConn(conn)}
                            className={`p-3 rounded-lg border text-left cursor-pointer transition-colors flex items-start gap-2.5 ${
                              isSelected
                                ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                            }`}
                          >
                            <UserCheck className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-xs text-slate-900 truncate">{conn.fullName}</span>
                                {isMasterNetwork && (
                                  <span className="text-[10px] font-medium text-slate-500 shrink-0">· Master Network</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate mt-0.5">{conn.position}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sector Matches Grid */}
                {sectorMatches.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-blue-600" />
                      <span>Sector &amp; Ecosystem Peers ({sectorMatches.length})</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(showAllSectorMatches ? sectorMatches : sectorMatches.slice(0, 4)).map(({ connection: conn }) => {
                        const isMasterNetwork = conn.isMasterShared || conn.ownerName === 'Robert Williams';
                        const isSelected = selectedConn?.id === conn.id;
                        return (
                          <button
                            key={conn.id}
                            type="button"
                            onClick={() => setSelectedConn(conn)}
                            className={`p-3 rounded-lg border text-left cursor-pointer transition-colors flex items-start gap-2.5 ${
                              isSelected
                                ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                            }`}
                          >
                            <UserCheck className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-xs text-slate-900 truncate">{conn.fullName}</span>
                                {isMasterNetwork && (
                                  <span className="text-[10px] font-medium text-slate-500 shrink-0">· Master Network</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate mt-0.5">{conn.position} at {conn.company}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Search all drawer */}
                {showBrowseAll && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                    <input
                      type="text"
                      placeholder="Search all contacts by name, firm, title..."
                      value={searchConn}
                      onChange={e => setSearchConn(e.target.value)}
                      className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
                      {searchFilteredConnections.slice(0, 25).map(conn => (
                        <div
                          key={conn.id}
                          onClick={() => {
                            setSelectedConn(conn);
                            setShowBrowseAll(false);
                          }}
                          className="p-2 text-xs hover:bg-slate-50 cursor-pointer flex justify-between gap-2"
                        >
                          <span className="font-medium text-slate-900 truncate">{conn.fullName}</span>
                          <span className="text-slate-500 truncate">{conn.company}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={generateStrategy}
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-3"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Synthesizing Warm Intro Playbook...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Generate Warm Intro Playbook &amp; Message</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <TeamNetworkModal
              open={showNetworkModal}
              onClose={() => setShowNetworkModal(false)}
              onConnectionsUpdated={handleConnectionsUpdated}
            />
          </div>
        </div>
      )}

        {/* SECTION 3B: COLD OUTREACH MULTI-TOUCH SEQUENCE GENERATION */}
        {outreachMode === 'cold' && !strategy && (
          <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-8 text-center space-y-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
              <Wand2 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 mb-1">Generate Custom Fundraising Sequence</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                AI will synthesize {activeCompany?.name || 'your startup'}'s traction, round target, and {investor.canonicalName}'s investment thesis into a customized 5-touch multi-channel cadence.
              </p>
            </div>
            <button
              onClick={generateStrategy}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition-all shadow-sm hover:shadow flex items-center gap-2 mx-auto disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Formulating Cadence...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Generate Multi-Touch Sequence
                </>
              )}
            </button>
          </div>
        )}

        {/* SECTION 4: INTERACTIVE SEQUENCE & DRAFT CANVAS */}
        {strategy && (
          <div className="space-y-4">
            {/* Top Toolbar — Clean Light Surface with 1 Primary CTA + Tools Menu */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 px-4 py-3 rounded-xl">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Fundraising Cadence &amp; Script Editor
                  </h4>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                    {autoSaveStatus === 'saving' || isSaving ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                        <span>Saving...</span>
                      </>
                    ) : autoSaveStatus === 'saved' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Saved automatically</span>
                      </>
                    ) : (
                      <span>Auto-save enabled</span>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Edit any email, LinkedIn InMail, or call script below — changes save automatically.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative" ref={toolsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((prev) => !prev)}
                    aria-expanded={showToolsMenu}
                    aria-haspopup="menu"
                    className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>Tools</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showToolsMenu ? 'rotate-180' : ''}`} />
                  </button>

                  {showToolsMenu && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowABModal(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Split className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>A/B Testing (3 Angles)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowReplyModal(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Log or Simulate Reply</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={loading}
                        onClick={() => {
                          setShowToolsMenu(false);
                          generateStrategy();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-slate-500 shrink-0 ${loading ? 'animate-spin' : ''}`} />
                        <span>Regenerate with AI</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowToolsMenu(false);
                          handleCopyEntireCadence();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer"
                      >
                        {copied === 'cadence-export' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span>{copied === 'cadence-export' ? 'Playbook Copied' : 'Copy Full Playbook'}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowFrameworkModal(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>Outreach Framework Guide</span>
                      </button>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isSaving}
                        onClick={() => {
                          setShowToolsMenu(false);
                          handleSaveCampaign();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Save Campaign Now</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowSyncModal(true)}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-2xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  title="Sync sequence to Gmail drafts or export to HubSpot/Salesforce/Close CRM"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Export &amp; Sync</span>
                </button>
              </div>
            </div>

            {/* Dynamic Status Feedback Toast */}
            {replySuccessMessage && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between shadow-2xs">
                <span>{replySuccessMessage}</span>
                <button onClick={() => setReplySuccessMessage(null)} className="text-emerald-700 hover:text-emerald-950 font-bold ml-2">×</button>
              </div>
            )}

            {/* Dynamic Campaign State Banner */}
            {dynamicState.status === 'halted_opt_out' && (
              <div className="bg-rose-50 border border-rose-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Ban className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-rose-950 uppercase tracking-wider">
                        🛑 Cadence Halted: Investor Passed / Opted Out
                      </span>
                      <span className="text-[10px] bg-rose-200 text-rose-900 font-bold px-2 py-0.5 rounded border border-rose-300">
                        Touches Suppressed
                      </span>
                    </div>
                    <p className="text-xs text-rose-800 mt-0.5">
                      Investor response: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Downstream follow-up touches (Touches 2–5) have been automatically suppressed.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {strategy.adjustedNextStep && (
                    <button
                      type="button"
                      onClick={() => setColdTouchTab('adjustedNextStep')}
                      className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      View Opt-Out Note
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetCampaign}
                    className="px-3 py-1.5 bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Cadence</span>
                  </button>
                </div>
              </div>
            )}

            {dynamicState.status === 'positive_adjusted' && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                        🎉 Institutional Interest: Dialogue in Progress
                      </span>
                      <span className="text-[10px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded border border-emerald-300">
                        Deck & Meeting Draft Ready
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Investor replied: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Generic cold cadences suppressed. Executive deck & meeting invitation ready.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setColdTouchTab('adjustedNextStep')}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>View Adjusted Next Step</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCampaign}
                    className="px-2.5 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-800 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            )}

            {dynamicState.status === 'question_objection' && (
              <div className="bg-blue-50 border border-blue-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs animate-in fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Reply className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                        💬 Due Diligence Inquiry Received
                      </span>
                      <span className="text-[10px] bg-blue-200 text-blue-900 font-bold px-2 py-0.5 rounded border border-blue-300">
                        Cadence Paused
                      </span>
                    </div>
                    <p className="text-xs text-blue-800 mt-0.5">
                      Investor inquiry: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Metrics & thesis response drafted below.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setColdTouchTab('adjustedNextStep')}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>View Due Diligence Response</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCampaign}
                    className="px-2.5 py-1.5 bg-white border border-blue-300 hover:bg-blue-100 text-blue-800 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            )}


            {/* Main Suite Switcher: 5-Touch Cadence vs Warm Intro Suite */}
            <div className="bg-slate-100 p-1 rounded-xl flex gap-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveCadenceSuite('sequence')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeCadenceSuite === 'sequence'
                    ? 'bg-white text-blue-700 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-blue-600" />
                <span>Multi-Touch Outbound Cadence</span>
                <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-mono">
                  {['touch1', 'touch2', 'touch3', 'touch4', 'touch5', 'touch6', 'touch7'].filter(k => strategy[k]?.body).length} Touches
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCadenceSuite('warm_suite')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeCadenceSuite === 'warm_suite'
                    ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>Warm Intro & Forwardable Suite</span>
                {selectedConn && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium truncate max-w-[140px]">
                    via {selectedConn.fullName.split(' ')[0]}
                  </span>
                )}
              </button>
            </div>

            {/* Sequence Tabs */}
            {activeCadenceSuite === 'sequence' && (
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar">
              {/* Dynamic Adjusted Next Step Tab if exists */}
              {strategy.adjustedNextStep && (
                <button
                  type="button"
                  onClick={() => setColdTouchTab('adjustedNextStep')}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors border cursor-pointer whitespace-nowrap ${
                    coldTouchTab === 'adjustedNextStep'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <Zap className={`w-3.5 h-3.5 ${coldTouchTab === 'adjustedNextStep' ? 'text-white' : 'text-emerald-600'}`} />
                  <span>Adjusted Next Step</span>
                  <span className={`text-[11px] font-normal ${coldTouchTab === 'adjustedNextStep' ? 'text-slate-300' : 'text-emerald-700'}`}>
                    · {strategy.adjustedNextStep.actionType === 'CONFIRM_OPT_OUT' ? 'Opt-Out' : 'Active'}
                  </span>
                </button>
              )}

              {['touch1', 'touch2', 'touch3', 'touch4', 'touch5', 'touch6', 'touch7'].map((t, idx) => {
                const touchData = strategy[t];
                if (!touchData) return null;
                const isSelected = coldTouchTab === t;
                const { suppressed } = isTouchSuppressed(t);

                let Icon = Mail;
                const ch = (touchData.channel || '').toLowerCase();
                if (ch.includes('linkedin') || ch.includes('social') || ch.includes('inmail')) Icon = Users;
                if (ch.includes('phone') || ch.includes('call') || ch.includes('sms')) Icon = Phone;

                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setColdTouchTab(t as any)}
                    className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors border cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : suppressed
                        ? 'bg-rose-50/70 border-rose-200 text-rose-800 hover:bg-rose-100/70'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    {suppressed ? (
                      <Ban className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                    )}
                    <span>Touch {idx + 1}</span>
                    <span className={`text-[11px] font-normal ${
                      isSelected ? 'text-slate-300' : suppressed ? 'text-rose-700' : 'text-slate-400'
                    }`}>
                      · {suppressed ? 'Suppressed' : (touchData.channel || 'Email')}
                    </span>
                  </button>
                );
              })}

              {/* Add Step Button */}
              {!strategy.touch6 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextKey = !strategy.touch6 ? 'touch6' : 'touch7';
                    updateTouchField(nextKey, 'channel', 'Email');
                    updateTouchField(nextKey, 'timing', 'Day 30');
                    updateTouchField(nextKey, 'subject', `${activeCompany?.name || 'Our Company'} <> ${investor.canonicalName} | Final Check-In`);
                    updateTouchField(nextKey, 'body', `Hi ${selectedPartner?.name?.split(' ')[0] || 'there'},\n\nFollowing up on my previous note regarding ${activeCompany?.name || 'our company'}'s ${activeCompany?.stage || 'Series A'} round.\n\nBest regards,\n${user?.displayName || 'Founder'}`);
                    setColdTouchTab(nextKey as any);
                  }}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-dashed border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Step</span>
                </button>
              )}
            </div>

            {/* 1. Adjusted Next Step View */}
            {coldTouchTab === 'adjustedNextStep' && strategy.adjustedNextStep && (
              <div className="bg-white border border-emerald-200 rounded-xl overflow-hidden space-y-0">
                <div className="bg-emerald-50/70 border-b border-emerald-200 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-semibold text-emerald-900">
                        {strategy.adjustedNextStep.actionType === 'CONFIRM_OPT_OUT'
                          ? 'Polite Pass Acknowledgement'
                          : strategy.adjustedNextStep.actionType === 'SCHEDULE_MEETING'
                          ? 'Pitch Meeting Scheduling & Deck Delivery'
                          : 'Due Diligence Clarification & Next Steps'}
                      </span>
                      <span className="text-emerald-300" aria-hidden="true">·</span>
                      <span className="text-emerald-800 font-medium">
                        {strategy.adjustedNextStep.timing || 'Immediate (< 2 Hours)'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(
                          `${strategy.adjustedNextStep.subject ? `Subject: ${strategy.adjustedNextStep.subject}\n\n` : ''}${strategy.adjustedNextStep.body || ''}`,
                          'copy-adjusted'
                        )}
                        className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copied === 'copy-adjusted' ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied === 'copy-adjusted' ? 'Copied Response' : 'Copy Response Draft'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Proposed Meeting Slots & VDR */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {strategy.adjustedNextStep.meetingSlots && strategy.adjustedNextStep.meetingSlots.length > 0 && (
                      <div className="p-3 bg-white border border-emerald-200 rounded-xl space-y-1.5">
                        <span className="text-[11px] font-bold text-emerald-950 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Proposed Meeting Windows:</span>
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {strategy.adjustedNextStep.meetingSlots.map((slot: string, sIdx: number) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => {
                                const newBody = (strategy.adjustedNextStep.body || '') + `\n- ${slot}`;
                                setStrategy((prev: any) => ({
                                  ...prev,
                                  adjustedNextStep: { ...prev.adjustedNextStep, body: newBody }
                                }));
                              }}
                              className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-lg border border-emerald-300 transition-colors cursor-pointer"
                            >
                              + {slot}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {auth.isSuperAdmin && strategy.adjustedNextStep.vdrLink && (
                      <div className="p-3 bg-white border border-emerald-200 rounded-xl space-y-1.5">
                        <span className="text-[11px] font-bold text-emerald-950 flex items-center gap-1.5">
                          <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Virtual Data Room (VDR) Link:</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={strategy.adjustedNextStep.vdrLink || ''}
                            onChange={e => {
                              const v = e.target.value;
                              setStrategy((prev: any) => ({
                                ...prev,
                                adjustedNextStep: { ...prev.adjustedNextStep, vdrLink: v }
                              }));
                            }}
                            className="text-xs font-mono bg-slate-50 border border-slate-300 rounded px-2 py-1 flex-1 text-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newBody = (strategy.adjustedNextStep.body || '') + `\n\nConfidential Data Room: ${strategy.adjustedNextStep.vdrLink}`;
                              setStrategy((prev: any) => ({
                                ...prev,
                                adjustedNextStep: { ...prev.adjustedNextStep, body: newBody }
                              }));
                            }}
                            className="text-xs bg-emerald-600 text-white font-bold px-2.5 py-1 rounded hover:bg-emerald-700 transition-colors cursor-pointer shrink-0"
                          >
                            Insert
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Subject Line */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Subject Line:
                    </label>
                    <input
                      type="text"
                      value={strategy.adjustedNextStep.subject || ''}
                      onChange={e => {
                        const val = e.target.value;
                        setStrategy((prev: any) => ({
                          ...prev,
                          adjustedNextStep: { ...prev.adjustedNextStep, subject: val }
                        }));
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {/* Body Canvas */}
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Adjusted Response Content:</span>
                    </label>
                  </div>

                  <textarea
                    rows={8}
                    value={strategy.adjustedNextStep.body || ''}
                    onChange={e => {
                      const val = e.target.value;
                      setStrategy((prev: any) => ({
                        ...prev,
                        adjustedNextStep: { ...prev.adjustedNextStep, body: val }
                      }));
                    }}
                    className="w-full p-3.5 text-xs text-slate-800 bg-slate-50/50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-sans leading-relaxed resize-y"
                  />
                </div>

                <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Adjusted response tailored directly to investor feedback.
                  </span>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveCampaign}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : 'Save to Investor'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. Suppressed Touch View */}
            {coldTouchTab !== 'adjustedNextStep' && isTouchSuppressed(coldTouchTab).suppressed && (
              <div className="bg-white border-2 border-rose-300 rounded-2xl p-8 text-center space-y-4 shadow-xs">
                <div className="w-14 h-14 bg-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-600 border border-rose-200 shadow-xs">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <div className="max-w-lg mx-auto space-y-2">
                  <h3 className="text-base font-bold text-rose-950">
                    Fundraising Touch Suppressed & Blocked
                  </h3>
                  <p className="text-xs text-rose-800 leading-relaxed">
                    {isTouchSuppressed(coldTouchTab).reason}
                  </p>
                  {dynamicState.lastReaction?.responseText && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-900 italic font-medium inline-block">
                      Investor Note: "{dynamicState.lastReaction.responseText}"
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
                  {strategy.adjustedNextStep && (
                    <button
                      type="button"
                      onClick={() => setColdTouchTab('adjustedNextStep')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Switch to Adjusted Next Step</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetCampaign}
                    className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-2 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Re-activate / Override Suppression</span>
                  </button>
                </div>
              </div>
            )}

            {/* 3. Normal Active Touch View */}
            {coldTouchTab !== 'adjustedNextStep' && !isTouchSuppressed(coldTouchTab).suppressed && strategy[coldTouchTab] && (() => {
              const touchRubric = analyzeTouchFramework(strategy[coldTouchTab]?.body || '', strategy[coldTouchTab]?.channel || 'Email');
              return (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs space-y-0">
                {/* Header: Channel Selector & Subject Line */}
                <div className="bg-slate-50 border-b border-slate-200 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Channel:</label>
                      <select
                        value={strategy[coldTouchTab].channel || 'Email'}
                        onChange={e => updateTouchField(coldTouchTab, 'channel', e.target.value)}
                        className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="Email">Email</option>
                        <option value="LinkedIn InMail">LinkedIn InMail</option>
                        <option value="LinkedIn Connection Request">LinkedIn Connection Note</option>
                        <option value="Cold Call Script">Founder Phone Script</option>
                        <option value="SMS / WhatsApp">SMS / WhatsApp</option>
                        <option value="Video Pitch Script">Video Pitch Loom Script</option>
                      </select>
                      {strategy[coldTouchTab].timing && (
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded border border-blue-200">
                          {strategy[coldTouchTab].timing}
                        </span>
                      )}
                    </div>

                    {/* Quick Variable Insert Chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto text-[10px]">
                      <span className="text-slate-400 font-semibold">Insert:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const tag = selectedPartner?.name?.split(' ')[0] || '{{Partner_Name}}';
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + tag);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        {selectedPartner?.name?.split(' ')[0] || 'Partner_Name'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + investor.canonicalName);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        {investor.canonicalName}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const name = activeCompany?.name || 'Our Company';
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + name);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        {activeCompany?.name || 'Company_Name'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const raiseStr = activeCompany?.currentRoundTarget 
                            ? `$${(activeCompany.currentRoundTarget / 1000000).toFixed(1)}M ${activeCompany?.stage || 'Round'}`
                            : 'Target Round';
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + raiseStr);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        Target_Raise
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + '{{Deck_Link}}');
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        Deck_Link
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + '{{Meeting_Link}}');
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer shrink-0"
                      >
                        Meeting_Link
                      </button>
                    </div>
                  </div>

                  {/* Subject Line Input */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Subject Line / Headline:
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={strategy[coldTouchTab].subject || ''}
                        onChange={e => updateTouchField(coldTouchTab, 'subject', e.target.value)}
                        placeholder="e.g. Apex AI (Series A) — Enterprise AI Platform"
                        className="w-full pl-3 pr-10 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(strategy[coldTouchTab].subject || '', 'copy-subj')}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copy Subject"
                      >
                        {copied === 'copy-subj' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Draft Quality & Coach Strip */}
                  {(() => {
                    const passedChecks = [
                      touchRubric.hasObservationHook,
                      touchRubric.hasProblemAgony,
                      touchRubric.hasProofMetric,
                      touchRubric.hasInterestCta,
                    ].filter(Boolean).length;
                    const gradeColor =
                      touchRubric.frameworkGrade === 'A+'
                        ? 'text-emerald-700'
                        : touchRubric.frameworkGrade === 'A'
                        ? 'text-blue-700'
                        : touchRubric.frameworkGrade === 'B'
                        ? 'text-amber-700'
                        : 'text-rose-700';

                    return (
                      <div className="bg-slate-50/80 border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600">
                            <span className="font-semibold text-slate-800">Draft Quality</span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className={`font-semibold ${gradeColor}`}>
                              Grade {touchRubric.frameworkGrade}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className={`tabular-nums ${touchRubric.wordCount <= 120 ? 'text-slate-600' : 'text-amber-700 font-medium'}`}>
                              {touchRubric.wordCount} words {touchRubric.wordCount <= 120 ? '(optimal)' : '(aim for <120)'}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="tabular-nums text-slate-600">
                              {passedChecks}/4 framework checks
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowCoachPanel((prev) => !prev)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <span>Coach Details</span>
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCoachPanel ? 'rotate-180' : ''}`} />
                          </button>
                        </div>

                        {showCoachPanel && (
                          <div className="px-3.5 pb-3 pt-2.5 border-t border-slate-200 bg-white space-y-2.5">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                              {[
                                { label: '1. Portfolio / Thesis Hook', ok: touchRubric.hasObservationHook },
                                { label: '2. Category Problem', ok: touchRubric.hasProblemAgony },
                                { label: '3. Traction Velocity', ok: touchRubric.hasProofMetric },
                                { label: '4. Low-Friction Deck CTA', ok: touchRubric.hasInterestCta },
                              ].map((item) => (
                                <div
                                  key={item.label}
                                  className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 ${
                                    item.ok
                                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                      : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}
                                >
                                  <span className="font-medium truncate">{item.label}</span>
                                  {item.ok ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  ) : (
                                    <span className="text-[10px] text-amber-600 font-medium shrink-0">Missing</span>
                                  )}
                                </div>
                              ))}
                            </div>

                            {strategy[coldTouchTab].croRationale && (
                              <p className="text-xs text-slate-600 leading-relaxed">
                                <strong className="text-slate-800 font-semibold">Partner Psychology:</strong>{' '}
                                {strategy[coldTouchTab].croRationale}
                              </p>
                            )}

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setShowFrameworkModal(true)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                              >
                                <span>View Research Guide</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Omnichannel Audio Synthesizer for Phone & Voicemail touches */}
                {(coldTouchTab === 'touch4' || (strategy[coldTouchTab]?.channel || '').toLowerCase().includes('phone') || (strategy[coldTouchTab]?.channel || '').toLowerCase().includes('call')) && (
                  <div className="p-4 pb-0">
                    <OmnichannelAudioVoicemailStudio
                      scriptText={strategy[coldTouchTab]?.body || ''}
                      recipientName={selectedPartner?.name || 'Partner'}
                      accountName={investor.canonicalName}
                      channel={strategy[coldTouchTab]?.channel || 'Founder Phone Script'}
                    />
                  </div>
                )}

                {/* Body Canvas */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Message Body
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const formattedBody = formatEmailParagraphs(strategy[coldTouchTab].body || '', selectedPartner?.name, user?.displayName);
                          const formattedSubj = formatSubjectCapitalization(strategy[coldTouchTab].subject || '', investor.canonicalName);
                          updateTouchField(coldTouchTab, 'body', formattedBody);
                          updateTouchField(coldTouchTab, 'subject', formattedSubj);
                        }}
                        className="text-xs text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                        title="Auto-format email into clean paragraphs with double line breaks"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Format</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(strategy[coldTouchTab].body || '', 'copy-draft')}
                        className="text-xs text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                        title="Copy Draft Body"
                      >
                        {copied === 'copy-draft' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied === 'copy-draft' ? 'Copied' : 'Copy Body'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={12}
                    value={strategy[coldTouchTab].body || ''}
                    onChange={e => updateTouchField(coldTouchTab, 'body', e.target.value)}
                    placeholder="Enter customized outbound email body or phone call script..."
                    className="w-full text-[13px] font-sans text-slate-800 p-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed resize-y whitespace-pre-wrap"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="tabular-nums">
                      {(strategy[coldTouchTab].body || '').trim().split(/\s+/).filter(Boolean).length} words · {(strategy[coldTouchTab].body || '').length} characters
                    </span>
                    <span>Changes save automatically</span>
                  </div>

                  {/* AI Refinement Bar */}
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    {refineSuccess && (
                      <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{refineSuccess}</span>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={touchFeedback}
                        onChange={e => setTouchFeedback(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && !isRefining && touchFeedback.trim()) {
                            e.preventDefault();
                            handleRefineTouchWithFeedback();
                          }
                        }}
                        placeholder="Ask AI to refine this draft (e.g. 'Add enterprise customer metric', 'Keep under 100 words')..."
                        disabled={isRefining}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <button
                        type="button"
                        disabled={isRefining || !touchFeedback.trim()}
                        onClick={() => handleRefineTouchWithFeedback()}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        {isRefining ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Refining...</span>
                          </>
                        ) : (
                          <>
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Refine</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-500 font-medium mr-0.5">Quick edits:</span>
                      {[
                        { label: 'Low-friction CTA', prompt: 'Replace calendar commitment with a low-friction interest-based call to action.' },
                        { label: 'Shorter & cleaner breaks', prompt: 'Format the email with clear double line breaks between salutation, each 1-2 sentence paragraph, and sign-off. Keep under 120 words.' },
                        { label: 'Add traction proof', prompt: 'Incorporate a specific net revenue retention or ARR growth metric proof point tailored to their investment category.' },
                        { label: 'Peer-to-peer partner tone', prompt: 'Make the tone friendly, crisp, and written like an executive founder inquiry with normal title capitalization.' },
                        { label: 'Highlight security', prompt: 'Highlight enterprise-grade security, high customer retention, and audit readiness.' }
                      ].map((chip, cIdx) => (
                        <button
                          key={cIdx}
                          type="button"
                          disabled={isRefining}
                          onClick={() => handleRefineTouchWithFeedback(chip.prompt)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="bg-slate-50/70 px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 flex items-center gap-2 min-w-0">
                    <span className="shrink-0">To:</span>
                    {isEditingPartnerEmail ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="email"
                          value={customPartnerEmail || partnerEmail}
                          onChange={(e) => setCustomPartnerEmail(e.target.value)}
                          placeholder="partner@firm.com"
                          className="px-2 py-1 text-xs font-mono border border-blue-400 rounded-md bg-white text-slate-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setIsEditingPartnerEmail(false)}
                          className="text-xs bg-slate-900 text-white px-2.5 py-1 rounded-md font-medium cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-slate-800 font-mono truncate">{partnerEmail || 'No email set'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!customPartnerEmail) setCustomPartnerEmail(partnerEmail);
                            setIsEditingPartnerEmail(true);
                          }}
                          className="text-slate-400 hover:text-blue-600 cursor-pointer shrink-0"
                          title="Edit recipient email address"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCopy(
                        `${strategy[coldTouchTab].subject ? `Subject: ${strategy[coldTouchTab].subject}\n\n` : ''}${strategy[coldTouchTab].body || ''}`,
                        'copy-full'
                      )}
                      className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copied === 'copy-full' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copied === 'copy-full' ? 'Copied' : 'Copy Subject + Body'}</span>
                    </button>

                    {partnerEmail && strategy[coldTouchTab].channel === 'Email' && (
                      <a
                        href={`mailto:${partnerEmail}?subject=${encodeURIComponent(
                          strategy[coldTouchTab].subject || ''
                        )}&body=${encodeURIComponent(
                          strategy[coldTouchTab].body || ''
                        )}`}
                        className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium text-xs px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>Open Mail</span>
                      </a>
                    )}

                    {partnerEmail && strategy[coldTouchTab].channel === 'Email' && (
                      <button
                        type="button"
                        onClick={() => handleSendGmail(
                          strategy[coldTouchTab].body || '',
                          strategy[coldTouchTab].subject || 'Intro',
                          partnerEmail,
                          'touch-gmail'
                        )}
                        disabled={isSendingGmail}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {isSendingGmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (gmailSuccess === 'touch-gmail' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />)}
                        <span>{gmailSuccess === 'touch-gmail' ? 'Sent via Gmail' : 'Send via Gmail'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {/* SECTION 5: WARM INTRO & FORWARDABLE SUITE CANVAS */}
        {activeCadenceSuite === 'warm_suite' && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            {/* Substep selector: 1. Ask Connector, 2. Forwardable Blurb, 3. Partner Follow-Up */}
            <div className="bg-slate-50/80 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1 bg-slate-200/60 p-1 rounded-xl overflow-x-auto no-scrollbar">
                {[
                  { id: 'ask_connector' as const, label: '1. Ask Connector', icon: Users },
                  { id: 'forwardable_blurb' as const, label: '2. Forwardable Blurb', icon: FileText },
                  { id: 'partner_followup' as const, label: '3. Partner Follow-Up', icon: Mail },
                ].map((step) => {
                  const Icon = step.icon;
                  const isActive = warmSuiteStep === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setWarmSuiteStep(step.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                      <span>{step.label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedConn && (
                <div className="text-xs text-slate-600 flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-400">Bridge:</span>
                  <span className="font-semibold text-slate-900 truncate">{selectedConn.fullName}</span>
                  {selectedConn.company && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-500 truncate">{selectedConn.company}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* SUBSTEP 1: Ask Connector */}
            {warmSuiteStep === 'ask_connector' && (
              <div className="p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Channel:</span>
                    <div className="inline-flex items-center gap-0.5 bg-slate-100 border border-slate-200 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setConnectorChannel('email')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          connectorChannel === 'email'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Email
                      </button>
                      <button
                        type="button"
                        onClick={() => setConnectorChannel('linkedin')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          connectorChannel === 'linkedin'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        LinkedIn Note
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 shrink-0">Connector Email:</span>
                    <input
                      type="email"
                      value={activeConnectorEmail}
                      onChange={(e) => setConnectorEmailInput(e.target.value)}
                      placeholder="connector@company.com"
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 font-mono w-52 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>

                {connectorChannel === 'email' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={strategy.warmIntroEmail?.subject || ''}
                        onChange={(e) => updateWarmField('warmIntroEmail', 'subject', e.target.value)}
                        className="w-full pl-3 pr-10 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(strategy.warmIntroEmail?.subject || '', 'copy-warm-subj')}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Copy Subject"
                      >
                        {copied === 'copy-warm-subj' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      {connectorChannel === 'email' ? 'Intro Request Message' : 'LinkedIn Message'}
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const raw = connectorChannel === 'email' ? (strategy.warmIntroEmail?.body || '') : (strategy.warmIntroLinkedIn?.body || '');
                          const formatted = formatEmailParagraphs(raw, selectedConn?.fullName, user?.displayName);
                          if (connectorChannel === 'email') updateWarmField('warmIntroEmail', 'body', formatted);
                          else updateWarmField('warmIntroLinkedIn', 'body', formatted);
                        }}
                        className="text-xs text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Format</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(
                          connectorChannel === 'email' ? (strategy.warmIntroEmail?.body || '') : (strategy.warmIntroLinkedIn?.body || ''),
                          'copy-connector-body'
                        )}
                        className="text-xs text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        {copied === 'copy-connector-body' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied === 'copy-connector-body' ? 'Copied' : 'Copy Body'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={9}
                    value={connectorChannel === 'email' ? (strategy.warmIntroEmail?.body || '') : (strategy.warmIntroLinkedIn?.body || '')}
                    onChange={(e) => {
                      if (connectorChannel === 'email') updateWarmField('warmIntroEmail', 'body', e.target.value);
                      else updateWarmField('warmIntroLinkedIn', 'body', e.target.value);
                    }}
                    className="w-full text-[13px] font-sans text-slate-800 p-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed resize-y whitespace-pre-wrap"
                  />
                </div>

                {/* AI Refinement Bar */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  {refineSuccess && (
                    <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{refineSuccess}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={touchFeedback}
                      onChange={e => setTouchFeedback(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !isRefining && touchFeedback.trim()) {
                          e.preventDefault();
                          handleRefineTouchWithFeedback();
                        }
                      }}
                      placeholder={`Ask AI to refine this note for ${selectedConn?.fullName || 'your connector'} (e.g. 'Make it more casual', 'Keep under 60 words')...`}
                      disabled={isRefining}
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      disabled={isRefining || !touchFeedback.trim()}
                      onClick={() => handleRefineTouchWithFeedback()}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {isRefining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                      <span>Refine</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-500 font-medium mr-0.5">Quick edits:</span>
                    {[
                      { label: 'Casual peer tone', prompt: 'Make the note warmer, casual, and low-pressure between peers.' },
                      { label: 'Under 60 words', prompt: 'Cut to under 60 words asking if they are comfortable connecting us.' },
                      { label: 'Reference forwardable blurb', prompt: 'Include a sentence noting that a clean forwardable blurb is attached below for zero effort.' }
                    ].map((chip, cIdx) => (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={isRefining}
                        onClick={() => handleRefineTouchWithFeedback(chip.prompt)}
                        className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Ask your connector first before emailing the partner directly.
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(
                        connectorChannel === 'email'
                          ? `${strategy.warmIntroEmail?.subject ? `Subject: ${strategy.warmIntroEmail.subject}\n\n` : ''}${strategy.warmIntroEmail?.body || ''}`
                          : (strategy.warmIntroLinkedIn?.body || ''),
                        'copy-connector-full'
                      )}
                      className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copied === 'copy-connector-full' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copied === 'copy-connector-full' ? 'Copied' : 'Copy Request'}</span>
                    </button>

                    {connectorChannel === 'email' && activeConnectorEmail && (
                      <button
                        type="button"
                        onClick={() => handleSendGmail(
                          strategy.warmIntroEmail?.body || '',
                          strategy.warmIntroEmail?.subject || 'Intro Request',
                          activeConnectorEmail,
                          'connector-gmail'
                        )}
                        disabled={isSendingGmail}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {isSendingGmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (gmailSuccess === 'connector-gmail' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />)}
                        <span>{gmailSuccess === 'connector-gmail' ? 'Sent to Connector' : 'Send via Gmail'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SUBSTEP 2: Forwardable Double-Opt-In Blurb */}
            {warmSuiteStep === 'forwardable_blurb' && (
              <div className="p-4 space-y-3.5">
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  <strong className="text-slate-900 font-semibold">Double-opt-in blurb:</strong>{' '}
                  Paste this below your connector email so they can forward it to {selectedPartner?.name || 'the partner'} with one click.
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Forwardable Pitch Blurb
                    </label>
                    <button
                      type="button"
                      onClick={() => handleCopy(strategy.forwardableBlurb || '', 'copy-blurb')}
                      className="text-xs text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copied === 'copy-blurb' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied === 'copy-blurb' ? 'Copied' : 'Copy Blurb'}</span>
                    </button>
                  </div>

                  <textarea
                    rows={11}
                    value={strategy.forwardableBlurb || ''}
                    onChange={(e) => updateWarmField('forwardableBlurb', e.target.value)}
                    className="w-full text-[13px] font-sans text-slate-800 p-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed resize-y whitespace-pre-wrap"
                  />
                </div>

                {/* AI Refinement Bar */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  {refineSuccess && (
                    <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{refineSuccess}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={touchFeedback}
                      onChange={e => setTouchFeedback(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !isRefining && touchFeedback.trim()) {
                          e.preventDefault();
                          handleRefineTouchWithFeedback();
                        }
                      }}
                      placeholder="Ask AI to refine this blurb (e.g. 'Emphasize 135% NRR', 'Add DocSend pitch link')..."
                      disabled={isRefining}
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      disabled={isRefining || !touchFeedback.trim()}
                      onClick={() => handleRefineTouchWithFeedback()}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {isRefining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                      <span>Refine</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-500 font-medium mr-0.5">Quick edits:</span>
                    {[
                      { label: 'Lead with ARR growth', prompt: 'Lead with ARR growth rate and customer velocity metric.' },
                      { label: 'Emphasize thesis fit', prompt: `Highlight why ${investor.canonicalName} is uniquely positioned to lead our round.` },
                      { label: '3 crisp bullets', prompt: 'Format into 3 crisp bullet points with problem, metric proof, and deck access.' }
                    ].map((chip, cIdx) => (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={isRefining}
                        onClick={() => handleRefineTouchWithFeedback(chip.prompt)}
                        className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Changes save automatically.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(strategy.forwardableBlurb || '', 'copy-blurb-footer')}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copied === 'copy-blurb-footer' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied === 'copy-blurb-footer' ? 'Copied Blurb' : 'Copy Forwardable Blurb'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* SUBSTEP 3: Direct Partner Follow-Up */}
            {warmSuiteStep === 'partner_followup' && (
              <div className="p-4 space-y-3.5">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-500 shrink-0">To:</span>
                    <span className="font-mono text-slate-800 truncate">{partnerEmail || 'No partner email set'}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-500">Post-intro follow-up once connector introduces you</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={strategy.touch1?.subject || `Re: Intro ${activeCompany?.name || 'Our Company'} <> ${selectedPartner?.name || investor.canonicalName}`}
                    onChange={(e) => updateTouchField('touch1', 'subject', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">Follow-Up Message</label>
                    <button
                      type="button"
                      onClick={() => handleCopy(strategy.touch1?.body || '', 'copy-followup-body')}
                      className="text-xs text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copied === 'copy-followup-body' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied === 'copy-followup-body' ? 'Copied' : 'Copy Body'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={10}
                    value={strategy.touch1?.body || ''}
                    onChange={(e) => updateTouchField('touch1', 'body', e.target.value)}
                    className="w-full text-[13px] font-sans text-slate-800 p-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed resize-y whitespace-pre-wrap"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Sends via connected Google Workspace once the warm thread is live.
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(
                        `${strategy.touch1?.subject ? `Subject: ${strategy.touch1.subject}\n\n` : ''}${strategy.touch1?.body || ''}`,
                        'copy-followup'
                      )}
                      className="bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copied === 'copy-followup' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copied === 'copy-followup' ? 'Copied' : 'Copy Subject + Body'}</span>
                    </button>

                    {partnerEmail && (
                      <button
                        type="button"
                        onClick={() => handleSendGmail(
                          strategy.touch1?.body || '',
                          strategy.touch1?.subject || `Re: Intro ${activeCompany?.name || 'Our Company'} <> ${selectedPartner?.name || investor.canonicalName}`,
                          partnerEmail,
                          'followup-gmail'
                        )}
                        disabled={isSendingGmail}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {isSendingGmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (gmailSuccess === 'followup-gmail' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />)}
                        <span>{gmailSuccess === 'followup-gmail' ? 'Sent via Gmail' : 'Send via Gmail'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )}

    {/* LinkedIn CSV Attribution Modal */}
    {showAttributionModal && (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Attribute Connections</h3>
                <p className="text-xs text-slate-500">Assign uploaded CSV contacts to a team member</p>
              </div>
            </div>
            <button 
              onClick={() => {
                setShowAttributionModal(false);
                setPendingCsvFile(null);
              }}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Team Member Name
              </label>
              <input
                type="text"
                value={attributionOwnerName}
                onChange={e => setAttributionOwnerName(e.target.value)}
                placeholder="e.g. Elena Rostova, Marcus Vance, Me (Founder)"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Role / Relationship
              </label>
              <input
                type="text"
                value={attributionOwnerRole}
                onChange={e => setAttributionOwnerRole(e.target.value)}
                placeholder="e.g. Founder, Managing Director, Board Advisor"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none font-medium text-slate-800"
              />
            </div>

            {pendingCsvFile && (
              <div className="p-2.5 bg-slate-50 rounded-xl text-xs text-slate-500 flex items-center justify-between">
                <span className="font-mono truncate">{pendingCsvFile.name}</span>
                <span className="text-[11px] font-semibold text-slate-400">{(pendingCsvFile.size / 1024).toFixed(0)} KB</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowAttributionModal(false);
                setPendingCsvFile(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmCsvUpload}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <span>Import Connections</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Live LinkedIn Profile Validation Modal */}
    {copilotLinkedInModalPartner && (
      <InvestorLinkedInModal
        isOpen={!!copilotLinkedInModalPartner}
        onClose={() => setCopilotLinkedInModalPartner(null)}
        partner={copilotLinkedInModalPartner}
        investorName={investor.canonicalName}
        website={investor.website}
        onSavePartner={(updatedPartner) => {
          const updatedList = partners.map(p => p.name === updatedPartner.name ? updatedPartner : p);
          setPartners(updatedList);
          if (selectedPartner?.name === updatedPartner.name) {
            setSelectedPartner(updatedPartner);
          }
          if (onUpdateInvestor) {
            onUpdateInvestor({ ...investor, partners: updatedList });
          }
          setDoc(doc(db, 'investors', investor.id), { 
            partners: updatedList,
            canonicalName: investor.canonicalName 
          }, { merge: true }).catch(console.error);
        }}
      />
    )}

    {/* Zero-Send SMTP Mailbox Verification Handshake Modal */}
    {copilotSmtpTarget && (
      <SmtpHandshakeModal
        isOpen={!!copilotSmtpTarget}
        onClose={() => setCopilotSmtpTarget(null)}
        email={copilotSmtpTarget.email}
        contactName={copilotSmtpTarget.partnerName}
        contactTitle={selectedPartner?.title}
        companyName={investor.canonicalName}
        domain={investor.website ? investor.website.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] : undefined}
        onVerified={(verifiedEmail, verificationResult) => {
          try {
            const raw = localStorage.getItem('rm_verified_mailboxes');
            const curr = raw ? JSON.parse(raw) : {};
            curr[verifiedEmail.toLowerCase()] = verificationResult;
            localStorage.setItem('rm_verified_mailboxes', JSON.stringify(curr));
          } catch (e) {
            console.warn(e);
          }
        }}
        onApplySuggestedEmail={async (newEmail) => {
          const targetName = copilotSmtpTarget.partnerName;
          const updatedList = partners.map(p =>
            p.name === targetName ? { ...p, email: newEmail } : p
          );
          setPartners(updatedList);
          if (selectedPartner?.name === targetName) {
            setSelectedPartner({ ...selectedPartner, email: newEmail });
            setCustomPartnerEmail(newEmail);
          }
          if (onUpdateInvestor) {
            onUpdateInvestor({ ...investor, partners: updatedList });
          }
          await setDoc(doc(db, 'investors', investor.id), {
            partners: updatedList,
            canonicalName: investor.canonicalName
          }, { merge: true });
          setCopilotSmtpTarget(prev => prev ? { ...prev, email: newEmail } : null);
        }}
        onUpdateContact={async (updates) => {
          const targetName = copilotSmtpTarget.partnerName;
          const updatedList = partners.map(p =>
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
          setPartners(updatedList);
          if (selectedPartner?.name === targetName) {
            setSelectedPartner({
              ...selectedPartner,
              ...(updates.email ? { email: updates.email } : {}),
              ...(updates.name ? { name: updates.name } : {}),
              ...(updates.title ? { title: updates.title } : {}),
              ...(updates.linkedIn ? { linkedInUrl: updates.linkedIn } : {}),
            });
            if (updates.email) setCustomPartnerEmail(updates.email);
          }
          if (onUpdateInvestor) {
            onUpdateInvestor({ ...investor, partners: updatedList });
          }
          await setDoc(doc(db, 'investors', investor.id), {
            partners: updatedList,
            canonicalName: investor.canonicalName
          }, { merge: true });
          setCopilotSmtpTarget(prev => prev ? {
            ...prev,
            email: updates.email || prev.email,
            partnerName: updates.name || prev.partnerName,
          } : null);
        }}
      />
    )}

    {/* Modal: Log / Simulate Investor Reply */}
    {showReplyModal && (
      <div
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150"
        role="dialog"
        aria-modal="true"
        aria-label="Log or Simulate Investor Response"
        onClick={() => setShowReplyModal(false)}
      >
        <div
          className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base tracking-tight">
                Log or Simulate Investor Response
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Classify investor intent and automatically adapt the fundraising cadence.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReplyModal(false)}
              aria-label="Close investor response modal"
              className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Preset Buttons */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 block">
              Quick Investor Scenarios
            </label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleApplyRecipientReply("Thanks for reaching out, but this is outside our active investment thesis right now. Best of luck with the round!")}
                className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>Pass / Out of Scope (Halt Cadence)</span>
                  </span>
                  <span className="text-[11px] text-rose-700 font-medium group-hover:underline">Simulate &amp; Halt →</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 italic">
                  &ldquo;Thanks for reaching out, but this is outside our active investment thesis right now. Best of luck with the round!&rdquo;
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyRecipientReply("Hi! This looks very relevant to what we are looking for. Please send over your confidential deck and let's find 15 mins to connect next week.")}
                className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Positive / Request Deck &amp; Pitch Call</span>
                  </span>
                  <span className="text-[11px] text-emerald-700 font-medium group-hover:underline">Simulate &amp; Adapt →</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 italic">
                  &ldquo;Hi! This looks very relevant to what we are looking for. Please send over your confidential deck and let&apos;s find 15 mins to connect next week.&rdquo;
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleApplyRecipientReply("Could you share your current monthly burn, runway, and expected valuation cap for this round?")}
                className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Reply className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    <span>Due Diligence / Traction Inquiry</span>
                  </span>
                  <span className="text-[11px] text-slate-700 font-medium group-hover:underline">Simulate &amp; Clarify →</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 italic">
                  &ldquo;Could you share your current monthly burn, runway, and expected valuation cap for this round?&rdquo;
                </p>
              </button>
            </div>
          </div>

          {/* Custom Inbound Message */}
          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-semibold text-slate-700 block">
              Or Paste Inbound Investor Message
            </label>
            <textarea
              rows={3}
              value={replyTextInput}
              onChange={e => setReplyTextInput(e.target.value)}
              placeholder="Paste investor's reply email or LinkedIn message..."
              className="w-full p-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowReplyModal(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isProcessingReply || !replyTextInput.trim()}
              onClick={() => handleApplyRecipientReply(replyTextInput)}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isProcessingReply ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Classifying &amp; Adapting...</span>
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5" />
                  <span>Analyze &amp; Adapt Cadence</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Proven B2B & Venture Outreach Framework Modal */}
    <B2BOutreachFrameworkModal
      isOpen={showFrameworkModal}
      onClose={() => setShowFrameworkModal(false)}
      targetAccountName={investor.canonicalName}
      targetContactName={selectedPartner?.name || 'Venture Partner'}
      senderCompanyName={activeCompany?.name || 'Our Company'}
      onApplyTemplate={(body, subj) => {
        if (coldTouchTab !== 'adjustedNextStep') {
          updateTouchField(coldTouchTab, 'body', body);
          updateTouchField(coldTouchTab, 'subject', subj);
        }
      }}
    />

    {/* CRM & Workspace Export Modal */}
    {showSyncModal && (
      <CrmWorkspaceSyncModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        exportData={{
          organizationName: investor.canonicalName,
          organizationDomain: (investor as any).website || '',
          organizationIndustry: (investor as any).investorType || 'Venture Capital',
          targetContactName: selectedPartner?.name || 'Partner',
          targetContactTitle: selectedPartner?.title || 'General Partner',
          targetContactEmail: selectedPartner?.email || customPartnerEmail || '',
          targetContactPhone: (selectedPartner as any)?.phone || '',
          targetContactLinkedIn: selectedPartner?.linkedin || '',
          campaignStatus: dynamicState.status,
          touches: ['touch1', 'touch2', 'touch3', 'touch4', 'touch5', 'touch6', 'touch7']
            .map((k, idx) => {
              const tData = strategy?.[k];
              if (!tData) return null;
              const { suppressed } = isTouchSuppressed(k);
              return {
                key: k,
                touchNumber: idx + 1,
                channel: tData.channel || 'Email',
                subject: tData.subject || '',
                body: tData.body || '',
                timing: tData.timing || `Day ${idx * 3 + 1}`,
                isSuppressed: suppressed
              };
            })
            .filter(Boolean) as SequenceTouchExport[],
          senderCompany: activeCompany?.name || 'Our Company'
        }}
        activeTouch={coldTouchTab !== 'adjustedNextStep' && strategy?.[coldTouchTab] ? {
          key: coldTouchTab,
          touchNumber: parseInt(coldTouchTab.replace('touch', ''), 10) || 1,
          channel: strategy[coldTouchTab]?.channel || 'Email',
          subject: strategy[coldTouchTab]?.subject || '',
          body: strategy[coldTouchTab]?.body || '',
          timing: strategy[coldTouchTab]?.timing || 'Immediate',
          isSuppressed: isTouchSuppressed(coldTouchTab).suppressed
        } : undefined}
      />
    )}

    {/* A/B Testing Variants Modal */}
    {showABModal && (
      <ABTestingVariantsModal
        isOpen={showABModal}
        onClose={() => setShowABModal(false)}
        entityName={investor.canonicalName}
        domain={(investor as any).website}
        contactName={selectedPartner?.name || 'Venture Partner'}
        contactTitle={selectedPartner?.title || 'General Partner'}
        myCompany={activeCompany?.name || 'Our Company'}
        companyValueProp={activeCompany?.oneLineDescription || 'Enterprise AI Infrastructure'}
        buyingSignals={[]}
        techStack={activeCompany?.sectors || []}
        mode="Capital"
        onApplyVariant={(variant) => {
          if (coldTouchTab !== 'adjustedNextStep') {
            updateTouchField(coldTouchTab, 'body', variant.body);
            updateTouchField(coldTouchTab, 'subject', variant.subject);
          }
        }}
      />
    )}

    {/* Request Warm Intro Modal via Robert Williams */}
    {showWarmIntroModal && selectedConn && (
      <RequestWarmIntroModal
        isOpen={showWarmIntroModal}
        onClose={() => setShowWarmIntroModal(false)}
        targetContact={{
          name: selectedConn.fullName,
          company: selectedConn.company,
          position: selectedConn.position,
          url: selectedConn.url,
          email: selectedConn.email,
          connectedOn: selectedConn.connectedOn
        }}
        contextType="capital"
        targetEntityName={investor.canonicalName}
        onSuccess={(msg) => {
          setWarmIntroNotice(msg);
          setTimeout(() => setWarmIntroNotice(null), 5000);
        }}
      />
    )}
      </div>
    </>
  );
}
