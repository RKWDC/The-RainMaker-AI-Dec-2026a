import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Wand2, Target, Mail, Copy, Check, CheckCircle2, 
  Send, Users, Phone, MessageSquare, Clock, Zap, AlertCircle,
  Save, Edit3, Plus, Sparkles, RefreshCw, FileText, Loader2, ExternalLink,
  ShieldAlert, ShieldCheck, Ban, RotateCcw, Calendar, Reply, CheckCheck, BookOpen, ArrowRight, Split,
  Search, Building2, Lock, ChevronDown, ChevronUp, MoreHorizontal
} from 'lucide-react';
import { DirectoryEntity, B2BAccount, B2CConsumer, CampaignDynamicState, RecipientReaction, CampaignStatus } from '../../types';
import TeamNetworkModal from '../TeamNetworkModal';
import { B2BOutreachFrameworkModal } from './B2BOutreachFrameworkModal';
import { ABTestingVariantsModal } from '../ABTestingVariantsModal';
import { analyzeTouchFramework, CADENCE_TOUCH_GOALS, B2B_FRAMEWORK_PRINCIPLES } from '../../lib/outreachFramework';
import { useAuth } from '../../lib/auth';
import { LinkedInConnection } from '../../types';
import { loadUserLinkedInConnections, isDirectFirmMatch } from '../../lib/linkedInUtils';
import { useCompany } from '../../lib/companyContext';
import { CrmWorkspaceSyncModal } from '../CrmWorkspaceSyncModal';
import { OmnichannelAudioVoicemailStudio } from '../OmnichannelAudioVoicemailStudio';
import { SequenceTouchExport, CrmExportData } from '../../lib/workspaceSync';
import RequestWarmIntroModal from '../network/RequestWarmIntroModal';

interface CustomerSalesCopilotProps {
  entity: DirectoryEntity;
  gtmModel: 'B2B' | 'B2C' | 'Hybrid';
  onClose: () => void;
  companyValueProp?: string;
  myCompanyName?: string;
  onUpdateEntity?: (updatedEntity: any) => void;
  embedded?: boolean;
}

export function formatSubjectCapitalization(rawSubject: string, companyName?: string): string {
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
    'fedramp': 'FedRAMP',
    'crm': 'CRM',
    'icp': 'ICP',
    'roi': 'ROI',
    'acv': 'ACV',
    'vpc': 'VPC',
    'aws': 'AWS',
    'gcp': 'GCP',
    'it': 'IT',
    'soc2': 'SOC 2',
    'hipaa': 'HIPAA',
    'gtm': 'GTM',
    'arr': 'ARR',
    'saas': 'SaaS'
  };

  const words = subject.split(/\s+/);
  const capitalizedWords = words.map((word, index) => {
    const cleanWord = word.replace(/[^a-zA-Z0-9]/g, '');
    const lowerClean = cleanWord.toLowerCase();

    if (acronyms[lowerClean]) {
      return word.replace(new RegExp(cleanWord, 'i'), acronyms[lowerClean]);
    }

    if (companyName && cleanWord.toLowerCase() === companyName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '')) {
      return companyName;
    }

    if (index === 0 || index === words.length - 1 || !lowercaseWords.has(lowerClean)) {
      return word.charAt(0).toUpperCase() + word.slice(1);
    }

    return word.toLowerCase();
  });

  const formatted = capitalizedWords.join(' ');
  return isRe ? `Re: ${formatted}` : formatted;
}

export function formatEmailParagraphs(rawBody: string, contactName?: string, senderName?: string): string {
  if (!rawBody) return '';
  let body = rawBody.replace(/[*#]/g, '').trim();

  const existingParagraphs = body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  if (existingParagraphs.length >= 3) {
    return existingParagraphs.join('\n\n');
  }

  let salutation = '';
  let mainContent = body;
  let signoff = '';

  const salutationMatch = mainContent.match(/^(?:Hi|Hello|Hey)?\s*([A-Za-z0-9\s.]+,\s*|[A-Za-z0-9\s.]+-\s*|[A-Za-z0-9\s.]+:)/i);
  if (salutationMatch) {
    salutation = salutationMatch[0].trim();
    mainContent = mainContent.slice(salutationMatch[0].length).trim();
  } else if (contactName) {
    salutation = `Hi ${contactName.split(' ')[0]},`;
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
    if (currentPara.length >= 2 || trimmedS.endsWith('?') || trimmedS.length > 120) {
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

export const isB2CEntity = (e: any) => e?.gtmModel === 'B2C' || e?.isB2C === true || e?.type === 'B2C';

export function CustomerSalesCopilot({ entity, gtmModel, onClose, companyValueProp, myCompanyName, onUpdateEntity, embedded = false }: CustomerSalesCopilotProps) {
  const { activeCompany } = useCompany();
  const [loading, setLoading] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [strategy, setStrategy] = useState<any>(() => (entity as any)?.savedCampaign || null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>(() =>
    (entity as any)?.savedCampaign ? 'saved' : 'idle'
  );
  const hasLocalChangesRef = useRef(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [isDiscoveringStakeholders, setIsDiscoveringStakeholders] = useState(false);
  const [touchFeedback, setTouchFeedback] = useState<string>('');
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [refineSuccess, setRefineSuccess] = useState<string | null>(null);

  const { user } = useAuth();
  const [connections, setConnections] = useState<LinkedInConnection[] | null>(null);
  const [warmPaths, setWarmPaths] = useState<LinkedInConnection[]>([]);
  const [selectedWarmConn, setSelectedWarmConn] = useState<LinkedInConnection | null>(null);
  const [showBrowseAll, setShowBrowseAll] = useState(false);
  const [connSearchQuery, setConnSearchQuery] = useState('');
  const [hasScanned, setHasScanned] = useState(false);
  const [forwardableBlurbCopied, setForwardableBlurbCopied] = useState(false);

  // Dynamic Campaign Reaction & Status State
  const [dynamicState, setDynamicState] = useState<CampaignDynamicState>(() => {
    return (entity as any)?.savedCampaign?.dynamicState || {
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

  useEffect(() => {
    // If entity changed and has a saved campaign, load it
    hasLocalChangesRef.current = false;
    if ((entity as any)?.savedCampaign) {
      setStrategy((entity as any).savedCampaign);
      setAutoSaveStatus('saved');
      if ((entity as any).savedCampaign.dynamicState) {
        setDynamicState((entity as any).savedCampaign.dynamicState);
      }
    } else {
      setAutoSaveStatus('idle');
    }
  }, [entity?.id]);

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

  // Debounced Auto-Save for script edits and dynamic state updates
  useEffect(() => {
    if (!strategy || !hasLocalChangesRef.current) return;
    setAutoSaveStatus('saving');
    const timer = setTimeout(() => {
      const updatedStrategy = {
        ...strategy,
        dynamicState
      };
      onUpdateEntity?.({
        ...entity,
        savedCampaign: updatedStrategy
      });
      hasLocalChangesRef.current = false;
      setAutoSaveStatus('saved');
    }, 850);
    return () => clearTimeout(timer);
  }, [strategy, dynamicState]);

  useEffect(() => {
    // Robust UID & Email extraction (handles demo, local session, and Firebase Auth)
    const effectiveUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('rm_user_id') : '') || 'guest';
    const effectiveEmail = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('rm_user_email') : '') || 'RobertKWilliams.DC@gmail.com';

    loadUserLinkedInConnections(effectiveUid, effectiveEmail)
      .then(conns => {
        if (conns && conns.length > 0) {
          setConnections(conns);
          runCrossReference(conns);
        } else {
          setConnections([]);
        }
      })
      .catch(err => {
        console.warn("LinkedIn connections load note:", err);
      });
  }, [user?.uid, user?.email, entity.name]);

  const runCrossReference = (conns: LinkedInConnection[]) => {
    const matches = conns.filter(c => isDirectFirmMatch(c, entity.name));
    setWarmPaths(matches);
    if (matches.length > 0) {
      setSelectedWarmConn(prev => prev || matches[0]);
    }
    setHasScanned(true);
  };

  const handleConnectionsUpdated = (conns: LinkedInConnection[]) => {
    setConnections(conns);
    runCrossReference(conns);
  };

  // Search filter for all available network connections
  const searchFilteredConnections = (connections || []).filter(c => {
    if (!connSearchQuery.trim()) return true;
    const q = connSearchQuery.toLowerCase().trim();
    return (
      (c.fullName && c.fullName.toLowerCase().includes(q)) ||
      (c.company && c.company.toLowerCase().includes(q)) ||
      (c.position && c.position.toLowerCase().includes(q))
    );
  });
  
  // B2B or B2C active mode based on the entity type
  const activeMode = isB2CEntity(entity) ? 'B2C' : 'B2B';
  
  const [outreachMode, setOutreachMode] = useState<'warm' | 'cold'>('cold');
  const [coldTouchTab, setColdTouchTab] = useState<'touch1' | 'touch2' | 'touch3' | 'touch4' | 'touch5' | 'touch6' | 'touch7' | 'adjustedNextStep'>('touch1');
  const [introTargetContact, setIntroTargetContact] = useState<any | null>(null);
  const [introNotice, setIntroNotice] = useState<string | null>(null);
  
  const b2bEntity = entity as B2BAccount;
  const b2cEntity = entity as B2CConsumer;

  const [selectedContact, setSelectedContact] = useState<any>(
    activeMode === 'B2B' && b2bEntity.contacts?.length > 0 ? b2bEntity.contacts[0] : null
  );
  const [showRecipientPanel, setShowRecipientPanel] = useState<boolean>(
    activeMode === 'B2B' ? !(b2bEntity.contacts && b2bEntity.contacts.length > 0) : false
  );
  const [showContextPanel, setShowContextPanel] = useState<boolean>(false);
  const [showCoachPanel, setShowCoachPanel] = useState<boolean>(false);

  const handleDiscoverStakeholders = async () => {
    if (activeMode !== 'B2B' || isDiscoveringStakeholders) return;
    setIsDiscoveringStakeholders(true);
    setError(null);
    try {
      const targetPersonas = activeCompany?.icp?.targetBuyerPersonas || [
        { role: 'VP of Engineering / CTO', department: 'Engineering', seniority: 'VP' },
        { role: 'VP of Operations / Strategy', department: 'Operations', seniority: 'VP' }
      ];
      const res = await fetch('/api/gemini/sync-account-personas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: b2bEntity,
          targetBuyerPersonas: targetPersonas,
          companyName: myCompanyName || activeCompany?.name,
          companyValueProp: companyValueProp || activeCompany?.icp?.coreValueProposition || activeCompany?.oneLineDescription
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not discover stakeholders');
      if (Array.isArray(data?.result) && data.result.length > 0) {
        const updated = {
          ...b2bEntity,
          contacts: data.result
        };
        onUpdateEntity?.(updated);
        setSelectedContact(data.result[0]);
        setSaveSuccessMessage(`Updated ${data.result.length} target stakeholders for ${entity.name}.`);
        setTimeout(() => setSaveSuccessMessage(null), 4000);
      }
    } catch (err: any) {
      console.error('Stakeholder discovery failed:', err);
      setError(err?.message || 'Failed to discover stakeholders. Please try again.');
    } finally {
      setIsDiscoveringStakeholders(false);
    }
  };

  const getForwardableBlurbText = () => {
    const contactName = selectedContact?.name || 'the decision maker';
    const contactTitle = selectedContact?.title ? ` (${selectedContact.title})` : '';
    const myCo = myCompanyName || activeCompany?.name || 'Our Company';
    const valueProp = companyValueProp || activeCompany?.oneLineDescription || 'Enterprise acceleration platform';
    const connectorName = selectedWarmConn?.firstName || 'there';
    
    return `Hi ${connectorName},\n\nWould you feel comfortable introducing me to ${contactName}${contactTitle} at ${entity.name}?\n\n${myCo} — ${valueProp}\n\n• Proof & Metrics: Rapid deployment, validated ROI with zero refactoring overhead.\n• Thesis Relevance: Aligns with ${entity.name}'s current growth and tech stack.\n• Ask: Brief 15-minute introductory exchange.\n\nIf appropriate, feel free to forward this note directly. Thanks so much!`;
  };

  const handleCopyForwardableBlurb = () => {
    const text = getForwardableBlurbText();
    navigator.clipboard.writeText(text);
    setForwardableBlurbCopied(true);
    setTimeout(() => setForwardableBlurbCopied(false), 2500);
  };

  const generateStrategy = async () => {
    setLoading(true);
    setError(null);
    try {
      const activeWarmPaths = selectedWarmConn
        ? [selectedWarmConn, ...warmPaths.filter(wp => wp.id !== selectedWarmConn.id)]
        : warmPaths;

      const res = await fetch('/api/gemini/sales-outreach-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gtmModel: activeMode,
          targetEntity: entity,
          companyValueProp,
          myCompany: myCompanyName || activeCompany?.name || 'Our Company',
          outreachMode,
          warmPaths: outreachMode === 'warm' ? activeWarmPaths : undefined,
          targetContact: selectedContact || undefined,
          companyIcp: activeCompany?.icp,
          activeCompany: activeCompany
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate strategy');
      
      if (data.result) {
        hasLocalChangesRef.current = true;
        setStrategy(data.result);
        if (data.result.dynamicState) {
          setDynamicState(data.result.dynamicState);
        }
      }
    } catch (e: any) {
      console.error("Sales sequence generation error:", e);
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

  const handleSaveCampaign = () => {
    if (!strategy) return;
    setIsSaving(true);
    const updatedStrategy = {
      ...strategy,
      dynamicState
    };
    const updated = {
      ...entity,
      savedCampaign: updatedStrategy
    };
    hasLocalChangesRef.current = false;
    onUpdateEntity?.(updated);
    setAutoSaveStatus('saved');
    setSaveSuccessMessage(`Campaign saved to ${entity.name}.`);
    setTimeout(() => setSaveSuccessMessage(null), 3500);
    setIsSaving(false);
  };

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
          recipientType: 'customer',
          replyText: textToProcess.trim(),
          entityName: entity.name,
          contactName: selectedContact?.name,
          contactTitle: selectedContact?.title,
          currentTouchKey: coldTouchTab,
          myCompanyName,
          companyValueProp,
          activeCompany
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze recipient reply');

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
          ? '🛑 Cadence halted & cold follow-ups suppressed (CAN-SPAM/GDPR compliance active).'
          : result.campaignStatus === 'positive_adjusted'
          ? '🎉 Positive response converted! Downstream cold follow-ups suppressed and Adjusted Next Step ready.'
          : '💬 Inbound inquiry classified. Downstream touches paused for tailored response.'
      );
      setTimeout(() => setReplySuccessMessage(null), 5000);
      setShowReplyModal(false);
      setReplyTextInput('');
    } catch (err: any) {
      console.error("Error processing recipient reply:", err);
      setError(err.message || 'Failed to process recipient reply');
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
          reason: 'Recipient Opted Out / Requested Exclusion. Follow-up touches suppressed to strictly comply with CAN-SPAM and GDPR regulations.'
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
          reason: 'Recipient Converted to Active Conversation. Downstream cold follow-up touches suppressed.'
        };
      }
    }
    return { suppressed: false };
  };


  const handleRefineTouchWithFeedback = async (presetInstruction?: string) => {
    const feedbackText = presetInstruction || touchFeedback;
    if (!feedbackText.trim() || !strategy || !strategy[coldTouchTab]) return;

    setIsRefining(true);
    setRefineSuccess(null);

    try {
      const res = await fetch('/api/gemini/refine-sales-touch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentSubject: strategy[coldTouchTab].subject,
          currentBody: strategy[coldTouchTab].body,
          channel: strategy[coldTouchTab].channel || 'Email',
          feedback: feedbackText,
          entityName: entity.name,
          domain: (entity as any).domain,
          contactName: selectedContact?.name,
          contactTitle: selectedContact?.title,
          companyValueProp,
          myCompany: myCompanyName
        })
      });

      const data = await res.json();
      if (data?.result) {
        if (data.result.body) {
          updateTouchField(coldTouchTab, 'body', data.result.body);
        }
        if (data.result.subject && strategy[coldTouchTab].subject) {
          updateTouchField(coldTouchTab, 'subject', data.result.subject);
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

  // Predict email for B2B
  const predictEmail = () => {
    if (activeMode !== 'B2B' || !selectedContact) return null;
    if (selectedContact.email) return selectedContact.email;
    const parts = selectedContact.name.split(' ');
    const first = parts[0].toLowerCase();
    const last = parts[parts.length - 1].toLowerCase();
    const domain = b2bEntity.domain || b2bEntity.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
    return `${first}.${last}@${domain}`;
  };

  const partnerEmail = predictEmail();

  return (
    <>
      {!embedded && (
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center gap-4 bg-white">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              Sales Outreach Copilot · {entity.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {activeMode === 'B2B'
                ? 'Account-based multi-touch outreach workspace'
                : 'Consumer engagement & direct outreach workspace'}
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

      <div className={`flex-1 bg-white space-y-4 ${embedded ? 'p-5' : 'overflow-y-auto p-6'}`}>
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

        {/* SECTION 1: COMPACT COLLAPSIBLE RECIPIENT & CONTEXT BAR */}
        <div className="bg-slate-50/90 border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            {activeMode === 'B2B' ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-xs">
                <span className="text-slate-400 font-semibold">To</span>
                {selectedContact ? (
                  <>
                    <span className="font-semibold text-slate-900">{selectedContact.name}</span>
                    {selectedContact.title && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-600 truncate max-w-[260px]">{selectedContact.title}</span>
                      </>
                    )}
                    {partnerEmail && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(partnerEmail, 'partner-email')}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
                          title="Click to copy recipient email"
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
                  <span className="text-slate-500">No recipient selected yet</span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-xs">
                <span className="text-slate-400 font-semibold">Audience</span>
                <span className="font-semibold text-slate-900">{b2cEntity.ageRange}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-slate-600">{b2cEntity.location}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-600">${b2cEntity.targetLTV} LTV / ${b2cEntity.targetAOV} AOV</span>
              </div>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {((activeMode === 'B2B' && (b2bEntity.techStack?.length > 0 || b2bEntity.signals?.length > 0 || b2bEntity.painPoints?.length > 0)) ||
                (activeMode === 'B2C')) && (
                <button
                  type="button"
                  onClick={() => setShowContextPanel((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showContextPanel
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-transparent border-transparent text-slate-600 hover:bg-white hover:border-slate-200 hover:text-slate-900'
                  }`}
                >
                  <span>Account Context</span>
                  {showContextPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}

              {activeMode === 'B2B' && (
                <button
                  type="button"
                  onClick={() => setShowRecipientPanel((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showRecipientPanel
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  <span>
                    {showRecipientPanel
                      ? 'Done'
                      : b2bEntity.contacts?.length > 1
                      ? `Switch (${b2bEntity.contacts.length})`
                      : 'Select Recipient'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Expanded Recipient Switcher (B2B) */}
          {activeMode === 'B2B' && showRecipientPanel && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Choose Target Decision Maker at {entity.name}
                </span>
                <button
                  type="button"
                  disabled={isDiscoveringStakeholders}
                  onClick={handleDiscoverStakeholders}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isDiscoveringStakeholders ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  <span>{isDiscoveringStakeholders ? 'Researching...' : 'Discover Stakeholders via AI'}</span>
                </button>
              </div>

              {b2bEntity.contacts && b2bEntity.contacts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {b2bEntity.contacts.map((contact, idx) => {
                    const isSelected = selectedContact?.name === contact.name;
                    return (
                      <button
                        type="button"
                        key={contact.id || idx}
                        onClick={() => {
                          setSelectedContact(contact);
                          setShowRecipientPanel(false);
                        }}
                        className={`text-left p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-slate-900 truncate">{contact.name}</span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-600 truncate mt-0.5">{contact.title}</p>
                        {contact.email && (
                          <p className="text-[11px] text-slate-400 font-mono truncate mt-1">{contact.email}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center text-xs text-slate-600">
                  No contacts listed yet. Click <strong>Discover Stakeholders via AI</strong> above to find decision makers at {entity.name}.
                </div>
              )}
            </div>
          )}

          {/* Collapsible Account Context Drawer */}
          {showContextPanel && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-3">
              {activeMode === 'B2B' ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Optimal send window: <strong className="text-slate-800">Tue/Thu 8:30 AM (Local)</strong>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      Direct dial reachability: <strong className="text-emerald-700">High</strong>
                    </span>
                  </div>

                  {(b2bEntity.techStack?.length > 0 || b2bEntity.signals?.length > 0 || b2bEntity.painPoints?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {b2bEntity.techStack?.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Tech Stack</div>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {b2bEntity.techStack.join(' · ')}
                          </p>
                        </div>
                      )}

                      {b2bEntity.signals?.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Buying Triggers</div>
                          <div className="space-y-1.5">
                            {b2bEntity.signals.slice(0, 3).map((sig, idx) => (
                              <div key={idx} className="text-xs text-slate-800 flex items-start justify-between gap-2">
                                <span className="line-clamp-2">{sig.title}</span>
                                {sig.sourceUrl && (
                                  <a
                                    href={sig.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] text-blue-600 hover:underline shrink-0 inline-flex items-center gap-0.5"
                                    title={sig.sourceUrl}
                                  >
                                    <span>{sig.sourcePublisher || 'Source'}</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {b2bEntity.painPoints?.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">ICP Pain Points</div>
                          <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                            {b2bEntity.painPoints.slice(0, 3).map((pain, idx) => (
                              <li key={idx} className="line-clamp-2">{pain}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-500 mb-1">Acquisition Channels</div>
                    <p className="text-slate-800">{b2cEntity.acquisitionChannels?.join(' · ') || 'Direct'}</p>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-500 mb-1">Buying Triggers</div>
                    <p className="text-slate-800">{b2cEntity.buyingTriggers?.join(' · ') || 'General interest'}</p>
                  </div>
                </div>
              )}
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
            <span>Warm Outbound</span>
            {warmPaths.length > 0 ? (
              <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                · {warmPaths.length} insider{warmPaths.length > 1 ? 's' : ''}
              </span>
            ) : connections && connections.length > 0 ? (
              <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                · {connections.length.toLocaleString()} contacts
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
            <span>{activeMode === 'B2B' ? 'Cold Outbound' : 'Direct-to-Consumer'}</span>
          </button>
        </div>

        {/* SECTION 3: PLAYBOOK GENERATION (BEFORE STRATEGY IS GENERATED) */}
        {!strategy && outreachMode === 'warm' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
            {(!connections || connections.length === 0) ? (
              <>
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-slate-800 text-sm">Referral Network Scan</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Syncing LinkedIn connections to discover direct insiders and mutual referral paths to {entity.name}.
                </p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <button 
                    type="button"
                    onClick={() => {
                      const effectiveUid = user?.uid || 'guest';
                      const effectiveEmail = user?.email || 'RobertKWilliams.DC@gmail.com';
                      loadUserLinkedInConnections(effectiveUid, effectiveEmail).then(conns => {
                        setConnections(conns);
                        runCrossReference(conns);
                      });
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Load Master Network (12,441)</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => setShowNetworkModal(true)}
                    className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer border border-slate-200"
                  >
                    Upload CSV Network
                  </button>
                </div>
              </>
            ) : (
              <div className="text-left space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">
                      Warm Network Proximity · {entity.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {connections.length.toLocaleString()} connections cross-referenced
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowBrowseAll(!showBrowseAll)}
                      className="text-xs text-slate-700 hover:text-slate-900 font-semibold flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 text-slate-500" />
                      <span>{showBrowseAll ? 'Hide Network Search' : 'Search All Contacts'}</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setShowNetworkModal(true)}
                      className="text-xs text-slate-600 hover:text-slate-900 font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Manage
                    </button>
                  </div>
                </div>

                {/* Direct Insider Matches */}
                {warmPaths.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Direct Insiders ({warmPaths.length})
                      </span>
                      <span className="text-[11px] text-slate-400">Select a contact as your warm intro path</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto p-0.5">
                      {warmPaths.map(wp => {
                        const isRobertNetwork = wp.isMasterShared || wp.ownerName === 'Robert Williams';
                        const isSelected = selectedWarmConn?.id === wp.id;
                        return (
                          <div 
                            key={wp.id} 
                            onClick={() => setSelectedWarmConn(wp)}
                            className={`p-3 rounded-xl border text-left transition-all space-y-1 cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                                <h4 className="font-semibold text-slate-900 text-xs truncate">{wp.fullName}</h4>
                              </div>
                              {isRobertNetwork && (
                                <span className="text-[11px] text-slate-500 shrink-0">Master Network</span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">{wp.position}</p>
                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="text-slate-400 truncate">{wp.company}</span>
                              {isRobertNetwork && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIntroTargetContact(wp);
                                  }}
                                  className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer shrink-0"
                                >
                                  Request Intro
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3">
                    <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-slate-800 text-xs">No direct insiders found at {entity.name}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Search all {connections.length.toLocaleString()} contacts above to pick a mutual colleague, vendor, or advisor as your connector.
                      </p>
                    </div>
                  </div>
                )}

                {/* Search Full Network Dropdown */}
                {showBrowseAll && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input 
                        type="text"
                        value={connSearchQuery}
                        onChange={(e) => setConnSearchQuery(e.target.value)}
                        placeholder={`Search ${connections.length.toLocaleString()} connections by name, company, or role...`}
                        className="w-full text-xs bg-transparent focus:outline-none text-slate-800"
                        autoFocus
                      />
                      {connSearchQuery && (
                        <button type="button" onClick={() => setConnSearchQuery('')} className="text-slate-400 hover:text-slate-600 text-xs cursor-pointer">×</button>
                      )}
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
                      {searchFilteredConnections.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-400">No connections matching "{connSearchQuery}".</div>
                      ) : (
                        searchFilteredConnections.slice(0, 30).map(conn => {
                          const isRobert = conn.isMasterShared || conn.ownerName === 'Robert Williams';
                          const isSel = selectedWarmConn?.id === conn.id;
                          return (
                            <div
                              key={conn.id}
                              onClick={() => {
                                setSelectedWarmConn(conn);
                                setShowBrowseAll(false);
                              }}
                              className={`p-2.5 text-xs hover:bg-slate-50 cursor-pointer flex items-center justify-between transition-colors ${
                                isSel ? 'bg-blue-50/60 font-semibold' : ''
                              }`}
                            >
                              <div className="truncate pr-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">{conn.fullName}</span>
                                  {isRobert && (
                                    <span className="text-[11px] text-slate-400">· Master Network</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">{conn.position} at <span className="font-medium text-slate-700">{conn.company}</span></div>
                              </div>
                              <span className="text-[11px] text-blue-600 font-semibold shrink-0">{isSel ? 'Selected' : 'Select'}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Selected Connector Callout */}
                {selectedWarmConn && (
                  <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="truncate text-slate-700">
                        <span className="text-slate-500">Connector: </span>
                        <span className="font-semibold text-slate-900">{selectedWarmConn.fullName}</span>
                        <span className="text-slate-500"> · {selectedWarmConn.position} at {selectedWarmConn.company}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Primary Warm Intro Generator Button */}
                <button
                  type="button"
                  onClick={generateStrategy}
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 rounded-xl transition-colors flex justify-center items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating warm intro cadence via {selectedWarmConn?.fullName || 'mutual network'}...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Generate Warm Intro Strategy &amp; 5-Touch Cadence</span>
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
        )}

        {!strategy && outreachMode === 'cold' && (
          <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-8 text-center space-y-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
              <Wand2 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 mb-1">Generate Custom Sales Playbook</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                AI will compile {activeMode === 'B2B' ? 'firmographic data, pain points, and tech stack' : 'demographics, affinities, and buying triggers'} into a customized 5-touch sequence.
              </p>
            </div>
            <button
              onClick={generateStrategy}
              disabled={loading}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-5 py-2.5 rounded-lg transition-colors flex items-center gap-2 mx-auto disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Cadence...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>Generate Multi-Touch Sequence</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* SECTION 4: INTERACTIVE SEQUENCE & SCRIPT EDITOR (RENDERED FOR BOTH WARM & COLD WHEN STRATEGY IS ACTIVE) */}
        {strategy && (
          <div className="space-y-4">
            {/* Warm Intro Pathway Banner if in Warm Mode */}
            {outreachMode === 'warm' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="font-semibold text-slate-900">
                      Warm Introduction Active
                    </span>
                    {selectedWarmConn && (selectedWarmConn.isMasterShared || selectedWarmConn.ownerName === 'Robert Williams') && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-medium text-emerald-700">
                          Robert Williams Network
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    {selectedWarmConn
                      ? `Touch 1 referral request tailored to ${selectedWarmConn.fullName} (${selectedWarmConn.position} at ${selectedWarmConn.company})`
                      : `Touch 1 sequence tailored around mutual referral pathways to ${entity.name}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyForwardableBlurb}
                    className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Copy pre-written forwardable blurb for connector"
                  >
                    {forwardableBlurbCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{forwardableBlurbCopied ? 'Blurb Copied' : 'Copy Forwardable Blurb'}</span>
                  </button>

                  {selectedWarmConn && (selectedWarmConn.isMasterShared || selectedWarmConn.ownerName === 'Robert Williams') && (
                    <button
                      type="button"
                      onClick={() => setIntroTargetContact(selectedWarmConn)}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Request Intro via Robert</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setStrategy(null)}
                    className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                    title="Change connector and re-generate"
                  >
                    Switch Connector
                  </button>
                </div>
              </div>
            )}

            {/* Sequence Top Bar — Clean Light Surface with 1 Primary CTA + Tools Menu */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 px-4 py-3 rounded-xl">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Outbound Sequence &amp; Script Editor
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
                  Adaptive cadence personalizes each touch and halts automatically on reply.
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
                      {activeMode === 'B2B' && (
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
                          <span>B2B Framework Guide</span>
                        </button>
                      )}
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
                        🛑 Cadence Halted: Recipient Opted Out / Excluded
                      </span>
                      <span className="text-[10px] bg-rose-200 text-rose-900 font-bold px-2 py-0.5 rounded border border-rose-300">
                        CAN-SPAM & GDPR Safe
                      </span>
                    </div>
                    <p className="text-xs text-rose-800 mt-0.5">
                      Recipient sent opt-out: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Downstream cold follow-ups (Touches 2–5) have been automatically suppressed.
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
                        🎉 Lead Converted: Active Dialogue in Progress
                      </span>
                      <span className="text-[10px] bg-emerald-200 text-emerald-900 font-bold px-2 py-0.5 rounded border border-emerald-300">
                        Auto-Adjusted Next Step
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Recipient replied: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Cold follow-up nudges suppressed. High-priority meeting response formulated below.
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
                        💬 Inbound Inquiry / Objection Received
                      </span>
                      <span className="text-[10px] bg-blue-200 text-blue-900 font-bold px-2 py-0.5 rounded border border-blue-300">
                        Cadence Paused
                      </span>
                    </div>
                    <p className="text-xs text-blue-800 mt-0.5">
                      Recipient inquiry: <span className="font-semibold italic">"{dynamicState.lastReaction?.responseText}"</span>. Tailored clarification drafted below before resuming cadence.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setColdTouchTab('adjustedNextStep')}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>View Answer & Advance</span>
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

            {/* Sequence Tabs */}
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
                if (ch.includes('linkedin') || ch.includes('social')) Icon = Users;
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
                    updateTouchField(nextKey, 'subject', `${entity.name} <> ${myCompanyName || 'Our Company'} | Follow-Up`);
                    updateTouchField(nextKey, 'body', `Hi ${selectedContact?.name?.split(' ')[0] || 'there'},\n\nFollowing up on my previous message regarding ${entity.name}'s current initiatives.\n\nBest regards,\n${user?.displayName || 'Our Team'}`);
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
                          ? 'Polite Opt-Out Confirmation'
                          : strategy.adjustedNextStep.actionType === 'SCHEDULE_MEETING'
                          ? 'Meeting Scheduling & Agenda Proposal'
                          : 'Inquiry Clarification & Next Steps'}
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

                  {/* Proposed Meeting Slots (if available) */}
                  {strategy.adjustedNextStep.meetingSlots && strategy.adjustedNextStep.meetingSlots.length > 0 && (
                    <div className="p-3 bg-white border border-emerald-200 rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-950 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Suggested Proposed Meeting Windows:</span>
                        </span>
                        <span className="text-[10px] text-emerald-700 font-medium">Click to insert into draft</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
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
                            className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-lg border border-emerald-300 transition-colors cursor-pointer"
                          >
                            + {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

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
                    Adjusted response tailored directly to recipient's reply.
                  </span>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveCampaign}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : 'Save to Account'}</span>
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
                    Outreach Step Suppressed & Blocked
                  </h3>
                  <p className="text-xs text-rose-800 leading-relaxed">
                    {isTouchSuppressed(coldTouchTab).reason}
                  </p>
                  {dynamicState.lastReaction?.responseText && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-900 italic font-medium inline-block">
                      Trigger: "{dynamicState.lastReaction.responseText}"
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
                        <option value="Cold Call Script">Cold Call Phone Script</option>
                        <option value="SMS / WhatsApp">SMS / WhatsApp</option>
                        <option value="Video Pitch Script">Video Pitch Script</option>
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
                          const tag = selectedContact?.name?.split(' ')[0] || '{{First_Name}}';
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + tag);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer"
                      >
                        {selectedContact?.name?.split(' ')[0] || 'First_Name'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + entity.name);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer"
                      >
                        {entity.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const prop = myCompanyName || 'Our Platform';
                          updateTouchField(coldTouchTab, 'body', (strategy[coldTouchTab].body || '') + prop);
                        }}
                        className="px-2 py-0.5 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded font-mono transition-colors cursor-pointer"
                      >
                        {myCompanyName || 'My_Company'}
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
                        placeholder="e.g. question re: {{Company}}"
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

                  {/* Compact Collapsible Quality Coach Strip */}
                  {(activeMode === 'B2B' || strategy[coldTouchTab].croRationale) && (() => {
                    const passedCount = [
                      touchRubric.hasObservationHook,
                      touchRubric.hasProblemAgony,
                      touchRubric.hasProofMetric,
                      touchRubric.hasInterestCta,
                    ].filter(Boolean).length;

                    return (
                      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                            <span className="font-semibold text-slate-800">Draft Quality</span>
                            {activeMode === 'B2B' && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className={`font-semibold ${
                                  touchRubric.frameworkGrade === 'A+' || touchRubric.frameworkGrade === 'A'
                                    ? 'text-emerald-700'
                                    : touchRubric.frameworkGrade === 'B'
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }`}>
                                  Grade {touchRubric.frameworkGrade}
                                </span>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className={`tabular-nums ${touchRubric.wordCountOptimal ? 'text-slate-600' : 'text-amber-700 font-medium'}`}>
                                  {touchRubric.wordCount} words {touchRubric.wordCountOptimal ? '(optimal)' : '(aim < 75w)'}
                                </span>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="tabular-nums text-slate-500">{passedCount}/4 framework checks</span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowCoachPanel((prev) => !prev)}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <span>{showCoachPanel ? 'Hide Coach' : 'Coach Details'}</span>
                            {showCoachPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        {showCoachPanel && (
                          <div className="px-3.5 pb-3 pt-2.5 border-t border-slate-100 space-y-2.5 bg-slate-50/60">
                            {activeMode === 'B2B' && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                {[
                                  { label: 'Observation Hook', ok: touchRubric.hasObservationHook },
                                  { label: 'Quantified Agony', ok: touchRubric.hasProblemAgony },
                                  { label: 'Peer Proof Metric', ok: touchRubric.hasProofMetric },
                                  { label: 'Low-Friction CTA', ok: touchRubric.hasInterestCta },
                                ].map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 flex items-center justify-between gap-1.5"
                                  >
                                    <span className="text-[11px] font-medium text-slate-700 truncate">{item.label}</span>
                                    {item.ok ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    ) : (
                                      <span className="text-[10px] text-amber-700 font-medium shrink-0">Missing</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {strategy[coldTouchTab].croRationale && (
                              <p className="text-xs text-slate-600 leading-relaxed">
                                <span className="font-semibold text-slate-800">Why this angle works: </span>
                                {strategy[coldTouchTab].croRationale}
                              </p>
                            )}

                            {activeMode === 'B2B' && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => setShowFrameworkModal(true)}
                                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Open B2B Research Guide</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>
                            )}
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
                      recipientName={selectedContact?.name || 'Decision Maker'}
                      accountName={entity.name}
                      channel={strategy[coldTouchTab]?.channel || 'Cold Call Script'}
                    />
                  </div>
                )}

                {/* Body / Script Canvas */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Message Draft
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const formattedBody = formatEmailParagraphs(strategy[coldTouchTab].body || '', selectedContact?.name, myCompanyName || activeCompany?.name);
                          const formattedSubj = formatSubjectCapitalization(strategy[coldTouchTab].subject || '', entity.name);
                          updateTouchField(coldTouchTab, 'body', formattedBody);
                          updateTouchField(coldTouchTab, 'subject', formattedSubj);
                        }}
                        className="text-xs text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                        title="Auto-format email into clean paragraphs with double line breaks"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Format</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(strategy[coldTouchTab].body || '', 'copy-draft')}
                        className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        title="Copy Draft Body"
                      >
                        {copied === 'copy-draft' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied === 'copy-draft' ? 'Copied' : 'Copy Body'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={11}
                    value={strategy[coldTouchTab].body || ''}
                    onChange={e => updateTouchField(coldTouchTab, 'body', e.target.value)}
                    placeholder="Write or refine your outbound message..."
                    className="w-full text-[13px] font-sans text-slate-800 p-4 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed resize-y whitespace-pre-wrap"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {(strategy[coldTouchTab].body || '').trim().split(/\s+/).filter(Boolean).length} words · {(strategy[coldTouchTab].body || '').length} characters
                    </span>
                    <span>Edits save automatically</span>
                  </div>

                  {/* Clean AI Refinement Bar */}
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    {refineSuccess && (
                      <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center gap-1.5 animate-in fade-in">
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
                        placeholder="Ask AI to adjust this draft (e.g., 'Make it shorter', 'Lead with their hiring signal')..."
                        disabled={isRefining}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <button
                        type="button"
                        disabled={isRefining || !touchFeedback.trim()}
                        onClick={() => handleRefineTouchWithFeedback()}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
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
                      <span className="text-[11px] text-slate-500">Quick edits:</span>
                      {[
                        { label: '4-Part (<75w)', prompt: 'Restructure draft strictly into the 4-part B2B framework: 1. Observation/Trigger Hook, 2. Quantified Agony/Problem, 3. Peer Proof Metric, 4. Low-Friction Interest CTA. Keep under 75 words.' },
                        { label: 'Lead with signal', prompt: `Lead sentence 1 with a direct observation of ${entity.name}'s verified buying signals or recent milestone.` },
                        { label: 'Add proof metric', prompt: 'Incorporate a specific, concrete quantitative metric proof point (e.g. 40% time savings or 3x speed).' },
                        { label: 'Softer CTA', prompt: 'Replace calendar commitment with a low-friction interest-based call to action (e.g. "Worth a brief exchange to compare benchmarks?").' },
                        { label: 'Respectful breakup', prompt: 'Reframe to a polite, classy permission-to-close breakup email that creates subtle loss aversion and removes all pressure.' }
                      ].map((chip, cIdx) => (
                        <button
                          key={cIdx}
                          type="button"
                          disabled={isRefining}
                          onClick={() => handleRefineTouchWithFeedback(chip.prompt)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Calm Footer */}
                <div className="bg-slate-50/70 px-4 py-2.5 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Drafts are automatically saved to {entity.name}.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(
                      `${strategy[coldTouchTab].subject ? `Subject: ${strategy[coldTouchTab].subject}\n\n` : ''}${strategy[coldTouchTab].body || ''}`,
                      'copy-full'
                    )}
                    className="bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copied === 'copy-full' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copied === 'copy-full' ? 'Copied Full Draft' : 'Copy Subject + Body'}</span>
                  </button>
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {/* Modal: Log / Simulate Recipient Reply */}
        {showReplyModal && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-label="Log or Simulate Recipient Reply"
            onClick={() => setShowReplyModal(false)}
          >
            <div
              className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-base tracking-tight">
                    Log or Simulate Recipient Reply
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Analyze inbound intent and automatically adapt the remaining cadence.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReplyModal(false)}
                  aria-label="Close reply modal"
                  className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Quick Scenario Presets
                </label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyRecipientReply("Please unsubscribe me and remove me from your list. We are not interested.")}
                    className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Opt-Out / Remove Request</span>
                      </span>
                      <span className="text-[11px] text-rose-700 font-medium group-hover:underline">Simulate &amp; Halt →</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 italic">
                      &ldquo;Please unsubscribe me and remove me from your list. We are not interested.&rdquo;
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApplyRecipientReply("Thanks for reaching out! This looks very timely for us. Let's schedule 15 minutes next week.")}
                    className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Positive Meeting Request</span>
                      </span>
                      <span className="text-[11px] text-emerald-700 font-medium group-hover:underline">Simulate &amp; Adapt →</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 italic">
                      &ldquo;Thanks for reaching out! This looks very timely for us. Let&apos;s schedule 15 minutes next week.&rdquo;
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApplyRecipientReply("Could you send over pricing and do you have a native integration with our CRM?")}
                    className="p-3 text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Reply className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                        <span>Pricing &amp; Integration Inquiry</span>
                      </span>
                      <span className="text-[11px] text-slate-700 font-medium group-hover:underline">Simulate &amp; Answer →</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 italic">
                      &ldquo;Could you send over pricing and do you have a native integration with our CRM?&rdquo;
                    </p>
                  </button>
                </div>
              </div>

              {/* Custom Inbound Reply */}
              <div className="space-y-1.5 pt-1">
                <label className="text-xs font-semibold text-slate-700 block">
                  Or Paste Inbound Reply
                </label>
                <textarea
                  rows={3}
                  value={replyTextInput}
                  onChange={e => setReplyTextInput(e.target.value)}
                  placeholder="Paste incoming email or LinkedIn message text here..."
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
                      <span>Analyze &amp; Adapt Sequence</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* B2B Cold Outreach Framework Modal */}
        <B2BOutreachFrameworkModal
          isOpen={showFrameworkModal}
          onClose={() => setShowFrameworkModal(false)}
          targetAccountName={entity.name}
          targetContactName={selectedContact?.name || 'Decision Maker'}
          senderCompanyName={myCompanyName || activeCompany?.name || 'Our Company'}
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
              organizationName: entity.name,
              organizationDomain: (entity as any).domain || '',
              organizationIndustry: (entity as any).industry || (entity as any).category || 'Technology',
              targetContactName: selectedContact?.name || 'Decision Maker',
              targetContactTitle: selectedContact?.title || 'Executive Leader',
              targetContactEmail: selectedContact?.email || '',
              targetContactPhone: selectedContact?.phone || '',
              targetContactLinkedIn: selectedContact?.linkedIn || '',
              buyingSignals: (entity as any).buyingSignals || [],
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
              senderCompany: myCompanyName || activeCompany?.name || 'Our Company'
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
            entityName={entity.name}
            domain={(entity as any).domain}
            contactName={selectedContact?.name || 'Decision Maker'}
            contactTitle={selectedContact?.title || 'Executive Leader'}
            myCompany={myCompanyName || activeCompany?.name || 'Our Company'}
            companyValueProp={companyValueProp || 'Enterprise workflows and compliance'}
            buyingSignals={(entity as any).buyingSignals || []}
            techStack={(entity as any).techStack || []}
            mode={activeMode}
            onApplyVariant={(variant) => {
              if (coldTouchTab !== 'adjustedNextStep') {
                updateTouchField(coldTouchTab, 'body', variant.body);
                updateTouchField(coldTouchTab, 'subject', variant.subject);
              }
            }}
          />
        )}

        {/* Request Warm Intro Modal via Robert Williams */}
        {introTargetContact && (
          <RequestWarmIntroModal
            isOpen={!!introTargetContact}
            onClose={() => setIntroTargetContact(null)}
            targetContact={{
              name: introTargetContact.fullName || introTargetContact.name,
              company: introTargetContact.company,
              position: introTargetContact.position || introTargetContact.title,
              url: introTargetContact.url,
              email: introTargetContact.email,
              connectedOn: introTargetContact.connectedOn
            }}
            contextType="customer"
            targetEntityName={entity.name}
            onSuccess={(msg) => {
              setIntroNotice(msg);
              setTimeout(() => setIntroNotice(null), 5000);
            }}
          />
        )}
      </div>
    </>
  );
}
