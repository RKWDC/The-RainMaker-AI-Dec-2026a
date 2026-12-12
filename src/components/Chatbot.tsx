import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Loader2,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  Paperclip,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Upload,
  Mic,
  Volume2,
  VolumeX,
  Globe,
  ExternalLink,
  CheckCheck,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  ArrowUp,
  PhoneCall,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { db } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { useCompany } from '../lib/companyContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { useOnboarding } from '../lib/onboardingContext';
import { DEMO_INVESTORS } from '../lib/demoData';
import {
  buildIdeamaitCompanyContext,
  IdeamaitContextSummary,
  IdeamaitContextResult,
} from '../lib/ideamaitContext';
import { saveCompanyVDRDocument } from '../lib/vdrStorage';
import { VDRDocument } from '../types/vdr';
import { speakText, stopCurrentSpeech, transcribeAudio } from '../lib/audioUtils';
import { getStoredCompanyAccounts, saveStoredCompanyAccounts } from '../lib/customerAccountStorage';
import { AutomatedOnboardingResult } from '../lib/automatedOnboarding';
import IdeamaitLiveVoiceModal from './IdeamaitLiveVoiceModal';

export interface IdeamaitAttachment {
  id: string;
  name: string;
  size: number;
  formattedSize: string;
  type: string;
  extension: string;
  content?: string;
  base64?: string;
}

export interface ExecutedAction {
  type: string;
  label: string;
  payload: any;
  status: 'applied' | 'failed';
  timestamp: string;
}

export interface GroundingMetadata {
  webSearchQueries?: string[];
  groundingChunks?: Array<{
    web?: {
      uri: string;
      title: string;
    };
  }>;
}

interface Message {
  role: 'user' | 'model';
  parts: { text: string }[];
  timestamp?: string;
  attachments?: IdeamaitAttachment[];
  groundingMetadata?: GroundingMetadata;
  executedActions?: ExecutedAction[];
}

const CHAT_OPEN_KEY = 'rm_right_chat_open_v2';
const CHAT_WIDTH_KEY = 'rm_right_chat_width';
const DEFAULT_CHAT_WIDTH = 360;
const MIN_CHAT_WIDTH = 280;
const MAX_CHAT_WIDTH = 640;

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function Chatbot() {
  const { user, isSuperAdmin } = useAuth();
  const { activeCompany, updateCompany } = useCompany();
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  const { openQuickStart } = useOnboarding();

  // Collapsed by default to keep the primary workspace uncluttered; expands on demand
  const [isDockedOpen, setIsDockedOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.innerWidth < 1024) return false;
    return localStorage.getItem(CHAT_OPEN_KEY) === 'true';
  });

  // Resizable panel width state (persisted across reloads)
  const [panelWidth, setPanelWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_CHAT_WIDTH;
    const saved = parseInt(localStorage.getItem(CHAT_WIDTH_KEY) || '', 10);
    if (!Number.isNaN(saved) && saved >= MIN_CHAT_WIDTH && saved <= MAX_CHAT_WIDTH) {
      return saved;
    }
    return DEFAULT_CHAT_WIDTH;
  });
  const [isResizing, setIsResizing] = useState(false);
  const panelWidthRef = useRef(panelWidth);
  panelWidthRef.current = panelWidth;

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dynamicMax = Math.min(MAX_CHAT_WIDTH, Math.max(MIN_CHAT_WIDTH, Math.floor(window.innerWidth * 0.55)));
      const nextWidth = Math.min(dynamicMax, Math.max(MIN_CHAT_WIDTH, window.innerWidth - e.clientX));
      setPanelWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      try {
        localStorage.setItem(CHAT_WIDTH_KEY, String(panelWidthRef.current));
      } catch {
        // ignore storage quota errors
      }
    };

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleResetChatWidth = () => {
    setPanelWidth(DEFAULT_CHAT_WIDTH);
    try {
      localStorage.setItem(CHAT_WIDTH_KEY, String(DEFAULT_CHAT_WIDTH));
    } catch {
      // ignore storage errors
    }
  };

  const [showContextDetails, setShowContextDetails] = useState(false);
  const [expandedThinkingIdx, setExpandedThinkingIdx] = useState<Record<number, boolean>>({});
  const [contextData, setContextData] = useState<string>('');
  const [contextSummary, setContextSummary] = useState<IdeamaitContextSummary | null>(null);
  const [dynamicPrompts, setDynamicPrompts] = useState<string[]>([]);
  const [isRefreshingContext, setIsRefreshingContext] = useState(false);

  // File upload state
  const [attachedFiles, setAttachedFiles] = useState<IdeamaitAttachment[]>([]);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [vdrSavedNotice, setVdrSavedNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const companyName = activeCompany?.name || 'your workspace';

  const defaultGreeting = activeCompany
    ? isCustomerMode
      ? `Synced with ${companyName}. I can help you refine your ICP, discover ideal customer accounts, update your Sales Pipeline, or draft tailored outreach—without sending anything until you approve.\n\nWhat would you like to work on next?`
      : isGovernmentMode
      ? `Synced with ${companyName} in Government Mode. Ask me to evaluate SAM.gov solicitations, sharpen capability statements, or prepare FAR-compliant capture outlines.`
      : `Synced with ${companyName}. I have your fundraising thesis, round targets, pitch deck metrics, and investor pipeline ready.\n\nWant me to find top-fit investors, refine your narrative, or draft partner outreach?`
    : `Welcome to RainMaker. Start by entering a domain name or uploading a pitch deck, sales sheet, or division document—either via Quick-Start Setup or by dropping a file right here in chat.`;

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'model',
      parts: [{ text: defaultGreeting }],
      timestamp: formatCurrentTime(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Voice & Audio state
  const [isLiveVoiceModalOpen, setIsLiveVoiceModalOpen] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [playingMessageIdx, setPlayingMessageIdx] = useState<number | null>(null);

  const voiceMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<any>(null);

  const toggleDocked = (nextOpen: boolean) => {
    setIsDockedOpen(nextOpen);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      localStorage.setItem(CHAT_OPEN_KEY, String(nextOpen));
    }
  };

  // Synchronize initial greeting when mode or company changes if user hasn't started conversing
  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'model') {
      setMessages([
        {
          role: 'model',
          parts: [{ text: defaultGreeting }],
          timestamp: formatCurrentTime(),
        },
      ]);
    }
  }, [isCustomerMode, isGovernmentMode, activeCompany?.name]);

  // Listen for global 'open-chatbot' event
  useEffect(() => {
    const handleOpenChatbot = (e: any) => {
      toggleDocked(true);
      const initialPrompt = e.detail?.message;
      if (initialPrompt) {
        setInput(initialPrompt);
      }
      setTimeout(() => {
        inputRef.current?.focus();
      }, 180);
    };

    window.addEventListener('open-chatbot', handleOpenChatbot);
    return () => window.removeEventListener('open-chatbot', handleOpenChatbot);
  }, []);

  // Listen for Automated Onboarding completion summary to seamlessly bridge into the permanent chat
  useEffect(() => {
    const handleAutomationSummary = (e: Event) => {
      const result = (e as CustomEvent<AutomatedOnboardingResult>).detail;
      if (!result) return;
      toggleDocked(true);
      const matchPreview =
        result.topMatchNames.length > 0
          ? `\n\nTop matches added to CRM: ${result.topMatchNames.join(', ')}.`
          : '';
      const enrichmentLines =
        result.mode === 'customer' && ((result.personasAlignedCount || 0) > 0 || (result.researchedAccountsCount || 0) > 0)
          ? `\n• ${result.personasAlignedCount || 0} accounts auto-aligned with your ICP buyer personas\n• ${result.researchedAccountsCount || 0} accounts populated with AI Outbound Pitch & Brief research`
          : '';
      const summaryText = `Automated setup is complete for ${result.company.name}:\n\n• Profile saved and activated\n• ${result.crmAddedCount} ideal ${
        result.mode === 'customer' ? 'customer accounts' : 'institutional investors'
      } added to your CRM${enrichmentLines}\n• ${result.draftedCampaignsCount} personalized outreach campaigns drafted (0 messages sent)\n• ${
        result.battlecardsCount
      } competitive battlecards generated${matchPreview}\n\nWant me to refine any drafted messages, adjust your targeting criteria, or research a specific target next?`;

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          parts: [{ text: summaryText }],
          timestamp: formatCurrentTime(),
        },
      ]);
      refreshCompanyContext();
    };

    window.addEventListener('ideamait-automation-summary', handleAutomationSummary);
    return () => window.removeEventListener('ideamait-automation-summary', handleAutomationSummary);
  }, [activeCompany?.id, isCustomerMode, user?.uid]);

  const handleStartVoiceRecording = async () => {
    try {
      stopCurrentSpeech();
      setPlayingMessageIdx(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      voiceMediaRecorderRef.current = mediaRecorder;
      voiceChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          voiceChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(200);
      setIsRecordingVoice(true);
      setRecordingDuration(0);

      voiceTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Microphone access warning:', err);
    }
  };

  const handleCancelVoiceRecording = () => {
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    if (voiceMediaRecorderRef.current && voiceMediaRecorderRef.current.state === 'recording') {
      voiceMediaRecorderRef.current.stop();
      voiceMediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    setIsRecordingVoice(false);
    setRecordingDuration(0);
  };

  const handleStopAndTranscribeVoice = () => {
    if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
    if (!voiceMediaRecorderRef.current) return;

    setIsRecordingVoice(false);
    setIsTranscribingVoice(true);

    voiceMediaRecorderRef.current.onstop = async () => {
      voiceMediaRecorderRef.current?.stream.getTracks().forEach((t) => t.stop());
      const audioBlob = new Blob(voiceChunksRef.current, { type: 'audio/webm' });
      if (audioBlob.size > 1000) {
        try {
          const transcribedText = await transcribeAudio(audioBlob);
          if (transcribedText.trim()) {
            sendMessage(transcribedText.trim());
          }
        } catch (err: any) {
          console.error('Audio transcription error:', err);
        }
      }
      setIsTranscribingVoice(false);
      setRecordingDuration(0);
    };

    voiceMediaRecorderRef.current.stop();
  };

  const handleToggleSpeech = async (text: string, msgIdx: number) => {
    if (playingMessageIdx === msgIdx) {
      stopCurrentSpeech();
      setPlayingMessageIdx(null);
      return;
    }

    try {
      setPlayingMessageIdx(msgIdx);
      await speakText(
        text,
        'Zephyr',
        () => setPlayingMessageIdx(msgIdx),
        () => setPlayingMessageIdx(null)
      );
    } catch (err) {
      console.warn('Speech playback failed:', err);
      setPlayingMessageIdx(null);
    }
  };

  const refreshCompanyContext = async () => {
    setIsRefreshingContext(true);
    try {
      const mode = isCustomerMode ? 'customer' : 'capital';
      const result: IdeamaitContextResult = await buildIdeamaitCompanyContext(
        activeCompany,
        mode,
        user?.uid
      );

      let investorContextAddendum = '';
      if (user && !user.uid.startsWith('demo-')) {
        try {
          const querySnapshot = await getDocs(collection(db, 'investors'));
          const topInvestors = querySnapshot.docs.slice(0, 15).map((docSnap) => {
            const data = docSnap.data();
            return `${data.canonicalName} (${data.headquarters || 'DMV'}, Stages: ${data.stages?.join(', ')}, Sectors: ${data.sectors?.join(', ')})`;
          });
          if (topInvestors.length > 0) {
            investorContextAddendum =
              `\n\n## 9. ACTIVE VENTURE ECOSYSTEM (Representative Funds):\n` +
              topInvestors.map((inv) => `* ${inv}`).join('\n');
          }
        } catch {
          // non-blocking fallback
        }
      }

      if (!investorContextAddendum && DEMO_INVESTORS && DEMO_INVESTORS.length > 0) {
        const topDemo = DEMO_INVESTORS.slice(0, 10).map(
          (inv) =>
            `${inv.canonicalName} (${inv.headquarters || 'DMV'}, Stages: ${inv.stages?.join(', ')}, Sectors: ${inv.sectors?.join(', ')})`
        );
        investorContextAddendum =
          `\n\n## 9. ACTIVE VENTURE ECOSYSTEM (Representative Funds):\n` +
          topDemo.map((inv) => `* ${inv}`).join('\n');
      }

      setContextData(result.formattedContext + investorContextAddendum);
      setContextSummary(result.summary);
      setDynamicPrompts(result.quickPrompts);
    } catch (err) {
      console.error('[Chatbot] Failed to build Ideamait company context:', err);
    } finally {
      setIsRefreshingContext(false);
    }
  };

  useEffect(() => {
    refreshCompanyContext();
  }, [activeCompany?.id, activeCompany?.name, isCustomerMode, user?.uid]);

  useEffect(() => {
    if (isDockedOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isDockedOpen]);

  const getFileIcon = (ext: string) => {
    if (['pdf'].includes(ext)) return <FileText className="w-3.5 h-3.5 text-rose-500 shrink-0" />;
    if (['doc', 'docx', 'rtf', 'odt'].includes(ext)) return <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    if (['csv', 'xlsx', 'xls', 'xlsm', 'xlsb', 'tsv', 'ods'].includes(ext))
      return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext))
      return <ImageIcon className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
    if (['pptx', 'ppt', 'ppsx', 'odp'].includes(ext)) return <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    return <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  };

  const handleProcessFiles = async (files: FileList | File[]) => {
    setIsUploadingFile(true);
    const newItems: IdeamaitAttachment[] = [];

    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const formattedSize =
        file.size < 1024
          ? `${file.size} B`
          : file.size < 1024 * 1024
          ? `${(file.size / 1024).toFixed(1)} KB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

      if (file.type.startsWith('text/') || ['txt', 'csv', 'json', 'md', 'tsv', 'xml', 'html'].includes(ext)) {
        try {
          const text = await file.text();
          newItems.push({
            id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            size: file.size,
            formattedSize,
            type: file.type || 'text/plain',
            extension: ext,
            content: text,
          });
        } catch (err) {
          console.warn('Text file read error:', err);
        }
      } else {
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });

          let extractedContent: string | undefined = undefined;
          const isDocOrSheetOrSlide =
            ['docx', 'doc', 'rtf', 'odt', 'xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'pptx', 'ppt', 'ppsx', 'odp'].includes(
              ext
            ) ||
            file.type.includes('word') ||
            file.type.includes('sheet') ||
            file.type.includes('excel') ||
            file.type.includes('presentation') ||
            file.type.includes('powerpoint');

          if (isDocOrSheetOrSlide) {
            try {
              const resp = await fetch('/api/gemini/parse-file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: file.name, type: file.type, base64 }),
              });
              if (resp.ok) {
                const data = await resp.json();
                if (data.text) extractedContent = data.text;
              }
            } catch (pErr) {
              console.warn('Document server parse error:', pErr);
            }
          }

          newItems.push({
            id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            size: file.size,
            formattedSize,
            type: file.type || 'application/octet-stream',
            extension: ext,
            base64,
            content: extractedContent,
          });
        } catch (err) {
          console.warn('Binary read error:', err);
        }
      }
    }

    setAttachedFiles((prev) => [...prev, ...newItems]);
    setIsUploadingFile(false);
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSaveAttachmentToVDR = async (att: IdeamaitAttachment, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const isSlide =
        ['pptx', 'ppt', 'ppsx', 'odp'].includes(att.extension) ||
        att.name.toLowerCase().includes('deck') ||
        att.name.toLowerCase().includes('pitch');
      const isSpreadsheet = ['csv', 'xlsx', 'xls', 'xlsm', 'xlsb', 'tsv', 'ods'].includes(att.extension);
      const isPdf = att.extension === 'pdf';

      const newDoc: VDRDocument = {
        id: `vdr-att-${Date.now()}`,
        companyId: activeCompany?.id || 'company-apex-demo',
        title: att.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
        description: `Uploaded through RainMaker Assistant on ${new Date().toLocaleDateString()}.`,
        category: isSlide ? 'pitch_deck' : isSpreadsheet ? 'financials' : 'diligence',
        fileType: isSlide ? 'slides' : isPdf ? 'pdf' : isSpreadsheet ? 'spreadsheet' : 'memo',
        fileName: att.name,
        fileSize: att.formattedSize,
        version: 'v1.0',
        pageCount: 1,
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        slides: [],
        confidentialityLevel: 'Confidential',
      };
      await saveCompanyVDRDocument(activeCompany?.id || 'company-apex-demo', newDoc);
      setVdrSavedNotice(`Saved "${att.name}" to Data Room.`);
      setTimeout(() => setVdrSavedNotice(null), 3500);
    } catch (err) {
      console.error('Failed to save to VDR:', err);
    }
  };

  const cleanMessageText = (rawText: string): string => {
    if (!rawText) return '';
    let text = rawText
      .replace(/```(?:json:action|action)\s*[\s\S]*?\s*```/g, '')
      .replace(
        /```json\s*\{\s*"type":\s*"(?:UPDATE_COMPANY_PROFILE|UPDATE_ICP|ADD_BUYER_PERSONA|UPDATE_BUYER_PERSONA|ADD_CUSTOMER_ACCOUNT|ADD_LEAD|ADD_INVESTOR_TO_CRM)"[\s\S]*?\}\s*```/g,
        ''
      )
      .replace(/```[\s\S]*?```/g, '');

    text = text.replace(/^[ \t]*#{1,6}[ \t]+([^\n]+)/gm, '$1');
    text = text.replace(/\*{3}([^*\n]+)\*{3}/g, '$1');
    text = text.replace(/\*{2}([^*\n]+)\*{2}/g, '$1');
    text = text.replace(/\*([^*\n]+)\*/g, '$1');
    text = text.replace(/^[ \t]*\*[ \t]+/gm, '• ');
    text = text.replace(/[*#]/g, '');
    text = text.replace(/\n{3,}/g, '\n\n');
    return text.trim();
  };

  const RenderBusinessText = ({ text, isUser }: { text: string; isUser: boolean }) => {
    const cleaned = cleanMessageText(text);
    if (!cleaned) return null;

    const paragraphs = cleaned.split(/\n\s*\n/);

    return (
      <div className="space-y-2.5">
        {paragraphs.map((para, pIdx) => {
          const trimmed = para.trim();
          if (!trimmed) return null;

          const lines = trimmed.split('\n');
          const isList = lines.every((l) => /^(?:[•\-]|\d+[\.\)])\s+/.test(l.trim()));

          if (isList) {
            return (
              <ul key={pIdx} className="space-y-1.5 pl-0.5 my-1">
                {lines.map((line, lIdx) => {
                  const itemClean = line.replace(/^(?:[•\-]|\d+[\.\)])\s+/, '').trim();
                  const matchNum = line.match(/^(\d+[\.\)])\s+/);
                  return (
                    <li key={lIdx} className="flex items-start gap-2 text-[13px] leading-relaxed">
                      <span className="font-semibold shrink-0 select-none text-slate-400">
                        {matchNum ? matchNum[1] : '•'}
                      </span>
                      <span className="flex-1">{itemClean}</span>
                    </li>
                  );
                })}
              </ul>
            );
          }

          if (
            lines.length === 1 &&
            (/^[A-Z0-9\s\-_/&]+:$/.test(trimmed) || (trimmed.endsWith(':') && trimmed.length < 60))
          ) {
            return (
              <h4
                key={pIdx}
                className={`font-semibold text-[13px] tracking-tight pt-1 ${
                  isUser ? 'text-slate-900' : 'text-slate-900'
                }`}
              >
                {trimmed}
              </h4>
            );
          }

          return (
            <p key={pIdx} className="leading-relaxed text-[13px]">
              {lines.map((line, lIdx) => (
                <React.Fragment key={lIdx}>
                  {line}
                  {lIdx < lines.length - 1 && <br />}
                </React.Fragment>
              ))}
            </p>
          );
        })}
      </div>
    );
  };

  const executeInAppAction = async (action: {
    type: string;
    label?: string;
    payload: any;
  }): Promise<ExecutedAction> => {
    try {
      if (!activeCompany?.id) {
        return {
          type: action.type,
          label: action.label || 'Action skipped (no active company selected)',
          payload: action.payload,
          status: 'failed',
          timestamp: formatCurrentTime(),
        };
      }

      if (action.type === 'UPDATE_COMPANY_PROFILE') {
        await updateCompany(activeCompany.id, action.payload);
        await refreshCompanyContext();
        return {
          type: action.type,
          label: action.label || `Updated Profile (${Object.keys(action.payload || {}).join(', ')})`,
          payload: action.payload,
          status: 'applied',
          timestamp: formatCurrentTime(),
        };
      }

      if (action.type === 'UPDATE_ICP') {
        const mergedIcp = { ...(activeCompany.icp || {}), ...(action.payload || {}) };
        await updateCompany(activeCompany.id, { icp: mergedIcp });
        await refreshCompanyContext();
        return {
          type: action.type,
          label: action.label || 'Updated Ideal Customer Profile (ICP)',
          payload: action.payload,
          status: 'applied',
          timestamp: formatCurrentTime(),
        };
      }

      if (action.type === 'ADD_BUYER_PERSONA' || action.type === 'UPDATE_BUYER_PERSONA') {
        const existingPersonas = activeCompany.icp?.targetBuyerPersonas || [];
        const newPersona = {
          id: action.payload.id || `persona-${Date.now()}`,
          title: action.payload.title || 'Executive Decision Maker',
          department: action.payload.department || 'Leadership',
          seniority: action.payload.seniority || 'VP',
          corePains: action.payload.corePains || 'Scaling operations and securing pipeline',
          keyResponsibilities: action.payload.keyResponsibilities || 'Strategic budgeting and vendor selection',
        };
        await updateCompany(activeCompany.id, {
          icp: {
            ...(activeCompany.icp || {
              targetIndustries: [],
              companySizes: [],
              targetBuyerPersonas: [],
              coreValueProposition: '',
              painPointsSolved: [],
              targetACV: 35000,
            }),
            targetBuyerPersonas: [...existingPersonas, newPersona],
          },
        });
        await refreshCompanyContext();
        return {
          type: action.type,
          label: action.label || `Added Buyer Persona: ${newPersona.title}`,
          payload: action.payload,
          status: 'applied',
          timestamp: formatCurrentTime(),
        };
      }

      if (action.type === 'ADD_CUSTOMER_ACCOUNT' || action.type === 'ADD_LEAD') {
        const currentAccounts = getStoredCompanyAccounts(activeCompany.id, activeCompany.name);
        const newAccount: any = {
          id: `cust-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: action.payload.name || 'Target Account',
          domain:
            action.payload.domain ||
            `${(action.payload.name || 'target').toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
          industry: action.payload.industry || activeCompany.sectors?.[0] || 'Enterprise Software',
          estimatedACV: Number(action.payload.estimatedACV) || 45000,
          pipelineStage: action.payload.pipelineStage || 'Discovery Scheduled',
          employeeCount: action.payload.employeeCount || '201-1000',
          headquarters: action.payload.headquarters || 'San Francisco, CA',
          description: action.payload.description || `${action.payload.name || 'Target Account'} prospect.`,
          techStack: [],
          painPoints: [],
          signals: [],
          contacts: [
            {
              id: `cont-${Date.now()}`,
              name: action.payload.contactName || 'Lead Executive',
              title: action.payload.contactTitle || 'VP of Operations',
              personaType: 'Economic Buyer',
              phone: action.payload.phone || '+1 (415) 555-0144',
              linkedIn:
                action.payload.linkedIn ||
                `https://linkedin.com/in/${(action.payload.contactName || 'lead-executive')
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, '-')}`,
              email: `contact@${action.payload.domain || 'company.com'}`,
            },
          ],
        };
        saveStoredCompanyAccounts(activeCompany.id, [newAccount, ...currentAccounts]);
        await refreshCompanyContext();
        return {
          type: action.type,
          label: action.label || `Added Customer Account: ${newAccount.name}`,
          payload: action.payload,
          status: 'applied',
          timestamp: formatCurrentTime(),
        };
      }

      if (action.type === 'ADD_INVESTOR_TO_CRM') {
        const currentStages = activeCompany.pipelineStages || {};
        const investorKey = (action.payload.name || 'Investor').toLowerCase().replace(/[^a-z0-9]/g, '_');
        await updateCompany(activeCompany.id, {
          pipelineStages: {
            ...currentStages,
            [investorKey]: action.payload.stage || 'Target',
          },
        });
        await refreshCompanyContext();
        return {
          type: action.type,
          label: action.label || `Added ${action.payload.name || 'Investor'} to Fundraising CRM`,
          payload: action.payload,
          status: 'applied',
          timestamp: formatCurrentTime(),
        };
      }

      return {
        type: action.type,
        label: action.label || 'Workspace action executed',
        payload: action.payload,
        status: 'applied',
        timestamp: formatCurrentTime(),
      };
    } catch (err: any) {
      return {
        type: action.type,
        label: `Action error: ${err.message || 'Failed to apply changes'}`,
        payload: action.payload,
        status: 'failed',
        timestamp: formatCurrentTime(),
      };
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed && attachedFiles.length === 0) return;

    const actualPrompt =
      trimmed ||
      `Please analyze the uploaded document (${attachedFiles.map((f) => f.name).join(', ')}) and highlight key insights, metrics, and recommendations.`;
    const currentAttachments = [...attachedFiles];

    const userMessage: Message = {
      role: 'user',
      parts: [{ text: actualPrompt }],
      timestamp: formatCurrentTime(),
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };
    const history = messages;

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setAttachedFiles([]);
    setIsTyping(true);

    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history,
          message: actualPrompt,
          contextData,
          attachments: currentAttachments,
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Failed to send message';
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errBody = await response.json();
            if (errBody?.error) errorMessage = errBody.error;
          } else {
            const errText = await response.text();
            if (errText.trim()) errorMessage = errText.trim();
          }
        } catch {
          // ignore
        }
        setMessages((prev) => [
          ...prev,
          { role: 'model', parts: [{ text: errorMessage }], timestamp: formatCurrentTime() },
        ]);
        return;
      }

      if (!response.body) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            parts: [{ text: 'Unable to read streaming response from the server. Please try again.' }],
            timestamp: formatCurrentTime(),
          },
        ]);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';
      let accumulatedGrounding: GroundingMetadata | undefined;

      setMessages((prev) => [
        ...prev,
        { role: 'model', parts: [{ text: '' }], timestamp: formatCurrentTime() },
      ]);

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.error) {
                assistantMessage += (assistantMessage ? '\n\n' : '') + parsed.error;
              }
              if (parsed.text) {
                assistantMessage += parsed.text;
              }
              if (parsed.groundingMetadata) {
                const gm = parsed.groundingMetadata;
                accumulatedGrounding = {
                  webSearchQueries: Array.from(
                    new Set([
                      ...(accumulatedGrounding?.webSearchQueries || []),
                      ...(gm.webSearchQueries || []),
                    ])
                  ),
                  groundingChunks: [
                    ...(accumulatedGrounding?.groundingChunks || []),
                    ...(gm.groundingChunks || []),
                  ],
                };
              }

              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = {
                  ...next[next.length - 1],
                  role: 'model',
                  parts: [{ text: assistantMessage }],
                  groundingMetadata: accumulatedGrounding,
                };
                return next;
              });
            } catch {
              // ignore partial chunks
            }
          }
        }
      }

      // Check for executable in-app action blocks
      const actionRegex = /```(?:json:action|action|json)\s*([\s\S]*?)\s*```/g;
      let match;
      const discoveredActions: any[] = [];
      while ((match = actionRegex.exec(assistantMessage)) !== null) {
        try {
          const parsedObj = JSON.parse(match[1]);
          if (parsedObj && (parsedObj.type || parsedObj.payload)) {
            discoveredActions.push(parsedObj);
          }
        } catch {
          // ignore
        }
      }

      if (discoveredActions.length > 0) {
        const executedResults: ExecutedAction[] = [];
        for (const act of discoveredActions) {
          const res = await executeInAppAction(act);
          executedResults.push(res);
        }
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            ...next[next.length - 1],
            role: 'model',
            parts: [{ text: assistantMessage }],
            groundingMetadata: accumulatedGrounding,
            executedActions: executedResults,
          };
          return next;
        });
      }
    } catch (error: any) {
      const msg = error?.message || "I'm having trouble connecting right now. Please try again.";
      setMessages((prev) => [
        ...prev,
        { role: 'model', parts: [{ text: msg }], timestamp: formatCurrentTime() },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const formatShortCurrency = (val?: number) => {
    if (!val) return '$0';
    if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
    return `$${val}`;
  };

  const accentSolid = 'bg-slate-900 hover:bg-slate-800';

  const activePrompts =
    dynamicPrompts.length > 0
      ? dynamicPrompts.slice(0, 3)
      : isCustomerMode
      ? [
          `Refine ${companyName}'s ICP and buyer personas`,
          `Suggest 5 high-intent B2B target accounts for ${companyName}`,
          `Draft a concise cold outreach opener for our primary buyer`,
        ]
      : [
          `Identify top active funds aligned with ${companyName}'s stage`,
          `Audit our pitch narrative for Series A diligence gaps`,
          `Draft a concise warm-intro blurb for lead partners`,
        ];

  return (
    <>
      {/* Clean floating assistant launcher when chat panel is closed */}
      {!isDockedOpen && (
        <button
          type="button"
          onClick={() => toggleDocked(true)}
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-xl shadow-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          aria-label="Open Assistant"
          title="Open RainMaker Assistant"
        >
          <MessageSquare className="w-4 h-4 text-slate-600" />
          <span>Assistant</span>
        </button>
      )}

      {/* Permanent Docked Right-Hand Chat Panel */}
      {isDockedOpen && (
        <aside
          style={{ '--chat-panel-width': `${panelWidth}px` } as React.CSSProperties}
          className="fixed inset-y-0 right-0 z-40 w-[92vw] max-w-[380px] lg:static lg:z-20 lg:w-[var(--chat-panel-width)] lg:max-w-none bg-white border-l border-slate-200 flex flex-col shrink-0 h-full shadow-xl lg:shadow-none relative"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleProcessFiles(e.dataTransfer.files);
            }
          }}
        >
          {/* Desktop Left-Edge Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Drag to resize chat panel. Double-click to reset width."
            title="Drag to resize chat · Double-click to reset"
            onMouseDown={(e) => {
              e.preventDefault();
              setIsResizing(true);
            }}
            onDoubleClick={handleResetChatWidth}
            className="hidden lg:flex items-center justify-center absolute inset-y-0 -left-1.5 w-3 z-30 cursor-col-resize group select-none"
          >
            <div
              className={`h-full w-[2px] transition-colors ${
                isResizing ? 'bg-slate-900' : 'bg-transparent group-hover:bg-slate-400/80'
              }`}
            />
            <div
              className={`absolute top-1/2 -translate-y-1/2 w-1.5 h-10 rounded-full transition-opacity ${
                isResizing
                  ? 'bg-slate-900 opacity-100'
                  : 'bg-slate-300 opacity-0 group-hover:opacity-100'
              }`}
            />
          </div>
          {/* Drag & Drop File Overlay */}
          {isDraggingFile && (
            <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center border-2 border-dashed border-slate-400 m-3 rounded-xl text-center p-6">
              <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <h4 className="text-white font-semibold text-sm">Drop document to analyze</h4>
              <p className="text-xs text-slate-300 mt-1 max-w-xs leading-relaxed">
                Pitch decks, sales sheets, PDFs, DOCX, XLSX, PPTX, or CSVs.
              </p>
            </div>
          )}

          {/* Clean Top Panel Header */}
          <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="text-xs font-semibold text-slate-900 shrink-0">
                Assistant
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-xs font-medium text-slate-500 truncate" title={companyName}>
                {companyName}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsLiveVoiceModalOpen(true)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Live Voice Call & Pitch Practice"
                aria-label="Open Live Voice Room"
              >
                <PhoneCall className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowContextDetails((v) => !v)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showContextDetails
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title="Toggle Synced Workspace Context"
                aria-label="Toggle Synced Workspace Context"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleDocked(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Collapse Chat Panel"
                aria-label="Collapse Chat Panel"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Collapsible Context Inspector Drawer */}
          {showContextDetails && (
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs space-y-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Synced workspace context</span>
                <button
                  type="button"
                  onClick={refreshCompanyContext}
                  disabled={isRefreshingContext}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingContext ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
              <div className="grid grid-cols-2 bg-white border border-slate-200 rounded-lg divide-x divide-y divide-slate-200 overflow-hidden text-[11px] text-slate-600">
                <div className="p-2.5">
                  <span className="text-slate-500 block">Mode</span>
                  <span className="font-semibold text-slate-900">
                    {isGovernmentMode ? 'Government (B2G)' : isCustomerMode ? 'Customer & ICP' : 'Capital & VC'}
                  </span>
                </div>
                <div className="p-2.5">
                  <span className="text-slate-500 block">
                    {isCustomerMode ? 'Target ACV' : 'Round Target'}
                  </span>
                  <span className="font-semibold text-slate-900 font-mono tabular-nums">
                    {isCustomerMode
                      ? formatShortCurrency(contextSummary?.targetAcv || activeCompany?.icp?.targetACV)
                      : formatShortCurrency(contextSummary?.currentRoundTarget || activeCompany?.currentRoundTarget)}
                  </span>
                </div>
                <div className="p-2.5">
                  <span className="text-slate-500 block">Pipeline tracked</span>
                  <span className="font-semibold text-slate-900 font-mono tabular-nums">
                    {isCustomerMode
                      ? `${contextSummary?.customerAccountsCount || 0} accounts`
                      : `${contextSummary?.shortlistedInvestorsCount || 0} funds`}
                  </span>
                </div>
                <div className="p-2.5">
                  <span className="text-slate-500 block">Pitch slides</span>
                  <span className="font-semibold text-slate-900 font-mono tabular-nums">
                    {contextSummary?.pitchDeckSlideCount || 0} slides
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* VDR Save Notice */}
          {isSuperAdmin && vdrSavedNotice && (
            <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {vdrSavedNotice}
              </span>
              <button
                type="button"
                onClick={() => setVdrSavedNotice(null)}
                className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Message Feed (Clean white editorial layout matching reference screenshot) */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 bg-white custom-scrollbar">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const hasGrounding =
                Boolean(msg.groundingMetadata?.groundingChunks?.some((c) => c.web?.uri)) ||
                Boolean(msg.groundingMetadata?.webSearchQueries?.length);
              const hasActions = Boolean(msg.executedActions && msg.executedActions.length > 0);
              const isThinkingExpanded = Boolean(expandedThinkingIdx[idx]);

              if (isUser) {
                return (
                  <div key={idx} className="flex flex-col items-end gap-1">
                    <div className="text-[11px] font-medium text-slate-400 tabular-nums">
                      You · {msg.timestamp || ''}
                    </div>
                    <div className="max-w-[88%] px-3.5 py-2.5 rounded-xl rounded-tr-xs bg-slate-100 text-slate-900 text-[13px] leading-relaxed">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 space-y-1.5 pb-2 border-b border-slate-200">
                          {msg.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {getFileIcon(att.extension)}
                                <div className="truncate">
                                  <span className="font-semibold text-slate-800 block truncate">{att.name}</span>
                                  <span className="text-[10px] text-slate-400 font-mono tabular-nums">{att.formattedSize}</span>
                                </div>
                              </div>
                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={(e) => handleSaveAttachmentToVDR(att, e)}
                                  className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 hover:underline shrink-0 cursor-pointer"
                                >
                                  Save VDR
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      <RenderBusinessText text={msg.parts[0].text} isUser={true} />
                    </div>
                  </div>
                );
              }

              return (
                <div key={idx} className="space-y-2 text-slate-800">
                  {/* Optional expandable agent context & web sources */}
                  {(hasGrounding || hasActions) && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedThinkingIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-slate-600" />
                      <span>
                        {isThinkingExpanded ? 'Hide agent context' : 'Show agent context'}
                      </span>
                      {isThinkingExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {isThinkingExpanded && (hasGrounding || hasActions) && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                      {hasActions &&
                        msg.executedActions!.map((action, aIdx) => (
                          <div
                            key={aIdx}
                            className="flex items-start gap-2 text-emerald-800 bg-emerald-50/70 border border-emerald-200/80 rounded-lg px-2.5 py-1.5"
                          >
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <span className="font-semibold block">{action.label}</span>
                              <span className="text-[10px] text-emerald-700 font-mono tabular-nums">{action.timestamp}</span>
                            </div>
                          </div>
                        ))}

                      {hasGrounding && msg.groundingMetadata?.groundingChunks && (
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-slate-600 block">
                            Cited web sources
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.groundingMetadata.groundingChunks
                              .filter((c) => c.web?.uri)
                              .slice(0, 4)
                              .map((c, cIdx) => (
                                <a
                                  key={cIdx}
                                  href={c.web?.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-100 text-[11px] truncate max-w-[240px]"
                                >
                                  <Globe className="w-3 h-3 shrink-0 text-slate-500" />
                                  <span className="truncate">{c.web?.title || c.web?.uri}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60" />
                                </a>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Main Assistant Prose */}
                  <div className="text-slate-800">
                    <RenderBusinessText text={msg.parts[0].text} isUser={false} />
                  </div>

                  {/* Always show compact confirmation when in-app action ran */}
                  {hasActions && !isThinkingExpanded && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.executedActions!.map((action, aIdx) => (
                        <div
                          key={aIdx}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{action.label}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Subtle Utility Row on Assistant Messages */}
                  {idx > 0 && msg.parts[0].text.trim().length > 0 && (
                    <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-400">
                      <button
                        type="button"
                        onClick={() => handleToggleSpeech(cleanMessageText(msg.parts[0].text), idx)}
                        className="inline-flex items-center gap-1 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        {playingMessageIdx === idx ? (
                          <>
                            <VolumeX className="w-3 h-3 text-rose-500" />
                            <span className="text-rose-600 font-medium">Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[10px]">{msg.timestamp}</span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Starter Prompts when fresh */}
            {messages.length === 1 && !isTyping && (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-medium text-slate-400">Suggested actions</div>
                <div className="flex flex-col gap-1.5">
                  {activePrompts.map((promptText, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => sendMessage(promptText)}
                      className="text-left text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2 rounded-xl transition-colors cursor-pointer leading-snug flex items-center justify-between gap-2 group"
                    >
                      <span>{promptText}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700" />
                <span>Thinking...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Contextual Bottom Action Strip */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openQuickStart()}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${accentSolid}`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Guided / Automated Setup</span>
            </button>
            <button
              type="button"
              onClick={refreshCompanyContext}
              disabled={isRefreshingContext}
              className="py-2 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 transition-colors cursor-pointer shrink-0"
              title="Sync latest company & CRM context"
              aria-label="Sync latest company context"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingContext ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Staged Attachments Tray */}
          {attachedFiles.length > 0 && (
            <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium tabular-nums">
                <span>Attached ({attachedFiles.length})</span>
                <button
                  type="button"
                  onClick={() => setAttachedFiles([])}
                  className="text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {attachedFiles.map((att) => (
                  <div
                    key={att.id}
                    className="bg-white border border-slate-200 rounded-lg px-2 py-1 flex items-center gap-1.5 text-xs text-slate-700"
                  >
                    {getFileIcon(att.extension)}
                    <span className="font-medium truncate max-w-[120px]">{att.name}</span>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={(e) => handleSaveAttachmentToVDR(att, e)}
                        className="text-[10px] text-slate-700 hover:text-slate-900 hover:underline font-semibold cursor-pointer"
                      >
                        VDR
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() =>
                    sendMessage('Audit this uploaded document and summarize the key metrics, narrative gaps, and positioning.')
                  }
                  className="text-[11px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md cursor-pointer inline-flex items-center gap-1"
                >
                  <TrendingUp className="w-3 h-3 text-slate-600" />
                  <span>Analyze document</span>
                </button>
              </div>
            </div>
          )}

          {/* Clean Composer */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-slate-200 shrink-0">
            {isRecordingVoice && (
              <div className="mb-2 px-3 py-2 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-xs text-rose-900">
                <span className="font-semibold font-mono tabular-nums">Recording ({recordingDuration}s)...</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCancelVoiceRecording}
                    className="text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleStopAndTranscribeVoice}
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" />
                    <span>Send</span>
                  </button>
                </div>
              </div>
            )}

            {isTranscribingVoice && (
              <div className="mb-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-xs text-slate-700">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700" />
                <span>Transcribing audio...</span>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.xlsm,.xlsb,.csv,.tsv,.ppt,.pptx,.ppsx,.txt,.md,.rtf,.json,.ods,.odt,.odp,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleProcessFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />

            <div className="border border-slate-200 rounded-xl bg-slate-50/70 focus-within:bg-white focus-within:border-slate-400 transition-colors p-2.5 space-y-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder={
                  attachedFiles.length > 0
                    ? 'Ask about the attached file...'
                    : 'Ask RainMaker or refine your results...'
                }
                rows={2}
                className="w-full max-h-28 min-h-[42px] resize-none bg-transparent outline-none text-[13px] text-slate-900 placeholder-slate-400 leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingFile || isRecordingVoice}
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
                    title="Attach pitch deck, sales sheet, or document"
                  >
                    {isUploadingFile ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                    ) : (
                      <Paperclip className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={isRecordingVoice ? handleStopAndTranscribeVoice : handleStartVoiceRecording}
                    disabled={isTyping || isTranscribingVoice}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      isRecordingVoice
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                    title={isRecordingVoice ? 'Stop & transcribe' : 'Voice input'}
                  >
                    {isTranscribingVoice ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                  <span className="text-[10px] text-slate-400 hidden sm:inline ml-1">
                    Enter to send · Shift+Enter new line
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={(!input.trim() && attachedFiles.length === 0) || isTyping || isRecordingVoice}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed ${
                    (input.trim() || attachedFiles.length > 0) && !isTyping
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                  title="Send message"
                  aria-label="Send message"
                >
                  {isTyping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </form>
        </aside>
      )}

      {/* RainMaker Live Voice Call Room Modal */}
      <IdeamaitLiveVoiceModal
        isOpen={isLiveVoiceModalOpen}
        onClose={() => setIsLiveVoiceModalOpen(false)}
        initialScenario={isCustomerMode ? 'icp_buyer' : 'advisory'}
      />
    </>
  );
}
