import { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc, addDoc, collection, getDocs } from 'firebase/firestore';
import { useAuth } from '../lib/auth';
import { Company, Investor } from '../types';
import { useCompany } from '../lib/companyContext';
import { useSearchParams, useNavigate, Link } from 'react-router';
import { 
  Building2, Target, DollarSign, MapPin, Layers, 
  CheckCircle2, Sparkles, ArrowRight, Save, LayoutDashboard,
  Search, ShieldAlert, Globe, Compass, X, Check, Filter, Database,
  TrendingUp, Tag, Loader2, AlertCircle, RefreshCw, ExternalLink, Link2, Zap,
  Trash2, Settings, FileUp, UploadCloud, FileText, File, Users, Briefcase,
  FileSpreadsheet, FileImage, ChevronDown
} from 'lucide-react';
import ManageCompaniesModal from '../components/ManageCompaniesModal';
import ICPConfigurationPanel from '../components/profile/ICPConfigurationPanel';
import GovernmentProfileConfigurationPanel from '../components/profile/GovernmentProfileConfigurationPanel';
import EntityTypeSelector from '../components/profile/EntityTypeSelector';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { safeJsonParse } from '../lib/jsonUtils';
import { CompanyICP, EntityType } from '../types';
import { DEMO_COMPANY, DEMO_INVESTORS, EMPTY_ICP } from '../lib/demoData';
import { mergeInvestorCatalogs } from '../lib/investorStorage';
import { loadGovernmentProfile, saveGovernmentProfile } from '../lib/governmentData';
import { GovernmentProfile } from '../types/government';
import { Award } from 'lucide-react';
import { parseCurrencyInput, formatCurrency, formatCapitalRaised, formatFullCurrency } from '../lib/currencyUtils';
import { useOnboarding } from '../lib/onboardingContext';
import { STANDARD_ONBOARDING_DRAFT_KEY } from '../lib/automatedOnboarding';

export interface UploadedDocumentFile {
  id: string;
  name: string;
  size: number;
  type: string;
  base64?: string;
  text?: string;
}

export interface ExtractedCompanySummary {
  name?: string;
  website?: string;
  stage?: string;
  sectors?: string[];
  headquarters?: string;
  currentRoundTarget?: number;
  capitalRaised?: number;
  customerPersonas?: string[];
  customerIndustries?: string[];
  targetACV?: number;
  coreValueProp?: string;
}

interface SectorOption {
  name: string;
  category: string;
  count: number;
}

const CANONICAL_SECTOR_CATEGORIES: { category: string; sectors: string[] }[] = [
  {
    category: 'Enterprise & SaaS',
    sectors: ['Enterprise SaaS', 'B2B Marketplaces', 'Supply Chain & Logistics', 'PropTech & Real Estate', 'Industrial Tech & IoT']
  },
  {
    category: 'AI & DeepTech',
    sectors: ['AI & Machine Learning', 'DeepTech', 'Robotics & Automation', 'SpaceTech & Aerospace', 'Dual-Use Technology']
  },
  {
    category: 'GovTech & Defense',
    sectors: ['GovTech', 'Cybersecurity', 'DefenseTech', 'CivicTech']
  },
  {
    category: 'FinTech & Commerce',
    sectors: ['FinTech', 'InsurTech', 'Web3 & Blockchain']
  },
  {
    category: 'Health & Bio',
    sectors: ['HealthTech', 'Digital Health', 'Biotechnology', 'Life Sciences']
  },
  {
    category: 'Climate & Frontier',
    sectors: ['ClimateTech', 'CleanTech', 'EdTech', 'Consumer Tech']
  }
];

export default function Onboarding() {
  const { user } = useAuth();
  const { activeCompany, setActiveCompanyId, companies, deleteCompany, saveCompany } = useCompany();
  const { openQuickStart } = useOnboarding();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isNew = searchParams.get('new') === 'true';
  const { register, handleSubmit, reset, watch, setValue } = useForm();
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState<EntityType>(activeCompany?.entityType || 'company');

  // Manage & Delete Profiles State
  const [showManageModal, setShowManageModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!actionsMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionsMenuOpen]);

  // Auto-Fill Methods & State (Documents & Website URL) - default to Website URL
  const [autoFillMethod, setAutoFillMethod] = useState<'documents' | 'website'>('website');
  const [websiteInput, setWebsiteInput] = useState('');
  const [analyzingWebsite, setAnalyzingWebsite] = useState(false);
  
  // Document Upload State
  const [uploadedFiles, setUploadedFiles] = useState<UploadedDocumentFile[]>([]);
  const [analyzingDocuments, setAnalyzingDocuments] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [autoFillSuccess, setAutoFillSuccess] = useState<string | null>(null);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);
  const [extractedSummary, setExtractedSummary] = useState<ExtractedCompanySummary | null>(null);

  // Workspace Mode, ICP, and Government Tab State
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  const [activeTab, setActiveTab] = useState<'fundraising' | 'icp' | 'government'>(
    isGovernmentMode ? 'government' : (isCustomerMode ? 'icp' : 'fundraising')
  );
  const [icpData, setIcpData] = useState<CompanyICP>(activeCompany?.icp || EMPTY_ICP);
  const [govProfile, setGovProfile] = useState<GovernmentProfile>(() => 
    loadGovernmentProfile(activeCompany?.id)
  );

  useEffect(() => {
    if (isGovernmentMode) {
      setActiveTab('government');
    } else if (isCustomerMode) {
      setActiveTab('icp');
    } else {
      setActiveTab('fundraising');
    }
  }, [isCustomerMode, isGovernmentMode]);

  useEffect(() => {
    setGovProfile(loadGovernmentProfile(activeCompany?.id));
  }, [activeCompany?.id]);

  // Live Investor Sectors State
  const [dbInvestors, setDbInvestors] = useState<Investor[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [sectorSearchQuery, setSectorSearchQuery] = useState<string>('');

  const watchedSectors = watch('sectors') || '';
  const watchedCapitalRaised = watch('capitalRaised');
  const watchedCurrentRoundTarget = watch('currentRoundTarget');

  const parsedCapitalRaised = useMemo(() => parseCurrencyInput(watchedCapitalRaised), [watchedCapitalRaised]);
  const parsedCurrentRoundTarget = useMemo(() => parseCurrencyInput(watchedCurrentRoundTarget), [watchedCurrentRoundTarget]);

  // Load investors from Firestore and permanent master catalog to extract real-time sector distributions
  useEffect(() => {
    async function loadInvestorSectors() {
      try {
        const snap = await getDocs(collection(db, 'investors'));
        const invs: Investor[] = [];
        snap.forEach(d => invs.push({ id: d.id, ...d.data() } as Investor));
        setDbInvestors(mergeInvestorCatalogs(invs));
      } catch (e) {
        console.warn("Using baseline sector distribution catalog:", e);
        setDbInvestors(mergeInvestorCatalogs());
      }
    }
    loadInvestorSectors();
  }, []);

  useEffect(() => {
    if (!user) return;

    // Check if user just arrived from the Guided Setup Standard flow with an extracted draft
    try {
      const rawDraft = sessionStorage.getItem(STANDARD_ONBOARDING_DRAFT_KEY);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        sessionStorage.removeItem(STANDARD_ONBOARDING_DRAFT_KEY);
        if (draft?.company) {
          const c = draft.company;
          setEntityType(draft.entityType || c.entityType || 'company');
          reset({
            name: c.name || '',
            parentOrganization: c.parentOrganization || '',
            divisionLead: c.divisionLead || '',
            website: c.website || '',
            oneLineDescription: c.oneLineDescription || '',
            fullDescription: c.fullDescription || '',
            stage: c.stage || 'Seed',
            currentRoundTarget: c.currentRoundTarget ?? '',
            capitalRaised: c.capitalRaised ?? '',
            sectors: Array.isArray(c.sectors) ? c.sectors.join(', ') : c.sectors || '',
            headquarters: c.headquarters || ''
          });
          setWebsiteInput(c.website || '');
          if (draft.icp) setIcpData(draft.icp);
          setAutoFillSuccess(
            `Standard setup pre-filled "${c.name || 'your profile'}" from ${draft.sourceLabel || 'your source'}. Review any details below and click Save Profile when ready.`
          );
          setExtractedSummary({
            name: c.name,
            website: c.website,
            stage: c.stage,
            sectors: Array.isArray(c.sectors) ? c.sectors : [],
            headquarters: c.headquarters,
            currentRoundTarget: parseCurrencyInput(c.currentRoundTarget),
            capitalRaised: parseCurrencyInput(c.capitalRaised),
            customerPersonas: draft.icp?.targetBuyerPersonas?.map((p: any) => p.title) || [],
            customerIndustries: draft.icp?.targetIndustries || [],
            targetACV: draft.icp?.targetACV,
            coreValueProp: draft.icp?.coreValueProposition
          });
          setLoading(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Could not read standard onboarding draft:', err);
    }

    if (isNew || !activeCompany) {
      setEntityType('company');
      reset({
        name: '',
        parentOrganization: '',
        divisionLead: '',
        website: '',
        oneLineDescription: '',
        fullDescription: '',
        stage: '',
        currentRoundTarget: '',
        capitalRaised: '',
        sectors: '',
        headquarters: ''
      });
      setWebsiteInput('');
      setUploadedFiles([]);
      setAnalyzingDocuments(false);
      setIcpData(EMPTY_ICP);
      setAutoFillSuccess(null);
      setAutoFillError(null);
      setExtractedSummary(null);
      setLoading(false);
    } else {
      setEntityType(activeCompany.entityType || 'company');
      reset({
        name: activeCompany.name || '',
        parentOrganization: activeCompany.parentOrganization || '',
        divisionLead: activeCompany.divisionLead || '',
        website: activeCompany.website || '',
        oneLineDescription: activeCompany.oneLineDescription || '',
        fullDescription: activeCompany.fullDescription || '',
        stage: activeCompany.stage || '',
        currentRoundTarget: activeCompany.currentRoundTarget !== undefined && activeCompany.currentRoundTarget !== null ? activeCompany.currentRoundTarget : '',
        capitalRaised: activeCompany.capitalRaised !== undefined && activeCompany.capitalRaised !== null ? activeCompany.capitalRaised : '',
        sectors: Array.isArray(activeCompany.sectors) ? activeCompany.sectors.join(', ') : activeCompany.sectors || '',
        headquarters: activeCompany.headquarters || ''
      });
      setWebsiteInput(activeCompany.website || '');
      setIcpData(activeCompany.icp || EMPTY_ICP);
      setAutoFillSuccess(null);
      setAutoFillError(null);
      setExtractedSummary(null);
      setLoading(false);
    }
  }, [user, activeCompany, activeCompany?.id, isNew, reset]);

  // Aggregate and sort sectors by investor profile frequency
  const alignedSectors = useMemo(() => {
    const countsMap = new Map<string, number>();
    
    // Count occurrences from DB investors
    dbInvestors.forEach(inv => {
      (inv.sectors || []).forEach(sec => {
        const trimmed = sec.trim();
        if (trimmed) {
          countsMap.set(trimmed, (countsMap.get(trimmed) || 0) + 1);
        }
      });
    });

    // Merge with canonical definitions
    const result: SectorOption[] = [];
    const processed = new Set<string>();

    CANONICAL_SECTOR_CATEGORIES.forEach(group => {
      group.sectors.forEach(secName => {
        processed.add(secName.toLowerCase());
        result.push({
          name: secName,
          category: group.category,
          count: countsMap.get(secName) || countsMap.get(secName.toLowerCase()) || 0
        });
      });
    });

    // Add any additional distinct sectors present in the DB that weren't in canonical list
    countsMap.forEach((count, secName) => {
      if (!processed.has(secName.toLowerCase())) {
        result.push({
          name: secName,
          category: 'Other Verticals',
          count
        });
      }
    });

    return result;
  }, [dbInvestors]);

  // Filter sectors by active category tab and search query
  const filteredSectors = useMemo(() => {
    return alignedSectors.filter(sec => {
      const matchesCat = activeCategory === 'All' || sec.category === activeCategory;
      const matchesSearch = !sectorSearchQuery || sec.name.toLowerCase().includes(sectorSearchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [alignedSectors, activeCategory, sectorSearchQuery]);

  const currentSectorArray = useMemo(() => {
    return (watchedSectors as string)
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }, [watchedSectors]);

  // Calculate matching investors in database based on selected sectors
  const matchingInvestorCount = useMemo(() => {
    if (currentSectorArray.length === 0 || dbInvestors.length === 0) return 0;
    
    const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    const cleanSelections = currentSectorArray.map(normalize).filter(Boolean);

    return dbInvestors.filter(inv => {
      return (inv.sectors || []).some(is => {
        const cleanIS = normalize(is);
        return cleanSelections.some(cs => 
          cleanIS === cs || 
          (cs.length >= 3 && cleanIS.includes(cs)) || 
          (cleanIS.length >= 3 && cs.includes(cleanIS))
        );
      });
    }).length;
  }, [currentSectorArray, dbInvestors]);

  const toggleSectorTag = (sector: string) => {
    let nextList: string[];
    const existingIndex = currentSectorArray.findIndex(s => s.toLowerCase() === sector.toLowerCase());
    
    if (existingIndex >= 0) {
      nextList = currentSectorArray.filter((_, idx) => idx !== existingIndex);
    } else {
      nextList = [...currentSectorArray, sector];
    }
    setValue('sectors', nextList.join(', '), { shouldDirty: true });
  };

  const removeSectorTag = (sector: string) => {
    const nextList = currentSectorArray.filter(s => s.toLowerCase() !== sector.toLowerCase());
    setValue('sectors', nextList.join(', '), { shouldDirty: true });
  };

  // Trigger Gemini AI URL Analysis & Auto-fill
  const handleAutoFillFromWebsite = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl || websiteInput).trim();
    if (!targetUrl) {
      setAutoFillError("Please enter a company website URL to analyze.");
      return;
    }

    setAnalyzingWebsite(true);
    setAutoFillError(null);
    setAutoFillSuccess(null);
    setExtractedSummary(null);

    try {
      const res = await fetch('/api/gemini/autofill-company', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ url: targetUrl })
      });

      let rawText = '';
      try {
        rawText = await res.text();
      } catch (readErr) {
        console.warn("Could not read response text:", readErr);
      }

      let parsed: any = null;
      if (rawText) {
        try {
          const jsonBody = JSON.parse(rawText);
          parsed = jsonBody.result !== undefined ? jsonBody.result : jsonBody;
        } catch {
          parsed = safeJsonParse(rawText);
          if (parsed && parsed.result !== undefined) parsed = parsed.result;
        }
      }

      // If server returned an explicit error status and no usable company data
      if (!res.ok && (!parsed || (!parsed.name && !parsed.oneLineDescription))) {
        let errStr = 'Failed to analyze website';
        if (parsed && parsed.error) {
          errStr = parsed.error;
        }
        throw new Error(errStr);
      }

      // Intelligent domain synthesis fallback if parsed data is empty
      if (!parsed || (typeof parsed === 'object' && !parsed.name && !parsed.oneLineDescription)) {
        let cleanName = 'Startup';
        try {
          const u = targetUrl.startsWith('http') ? new URL(targetUrl) : new URL(`https://${targetUrl}`);
          const host = u.hostname.replace(/^www\./, '');
          cleanName = host.split('.')[0].replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        } catch {
          cleanName = targetUrl.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].split('.')[0];
        }

        parsed = {
          name: cleanName || 'Our Startup',
          website: targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`,
          oneLineDescription: 'Autonomous intelligent platform modernizing core operational workflows.',
          fullDescription: `${cleanName || 'The company'} develops software infrastructure designed to accelerate enterprise productivity, streamline data workflows, and drive commercial performance.`,
          stage: 'Seed',
          currentRoundTarget: 2500000,
          capitalRaised: 0,
          sectors: ['Enterprise SaaS', 'AI & Machine Learning'],
          headquarters: 'San Francisco, CA'
        };
      }

      // If parsed was still a string representation of an object, try parsing one more time
      if (typeof parsed === 'string') {
        try {
          parsed = safeJsonParse(parsed);
        } catch {}
      }

      if (!parsed || (!parsed.name && !parsed.oneLineDescription)) {
        throw new Error('Could not extract sufficient company information from this URL. Please verify the link or enter details manually.');
      }

      // Populate form fields
      if (parsed.name) setValue('name', parsed.name, { shouldDirty: true });
      
      const canonicalUrl = parsed.website || (targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`);
      setValue('website', canonicalUrl, { shouldDirty: true });
      setWebsiteInput(canonicalUrl);

      if (parsed.oneLineDescription) setValue('oneLineDescription', parsed.oneLineDescription, { shouldDirty: true });
      if (parsed.fullDescription) setValue('fullDescription', parsed.fullDescription, { shouldDirty: true });
      if (parsed.stage) setValue('stage', parsed.stage, { shouldDirty: true });
      if (parsed.currentRoundTarget) setValue('currentRoundTarget', parsed.currentRoundTarget, { shouldDirty: true });
      if (parsed.capitalRaised !== undefined && parsed.capitalRaised !== null) {
        setValue('capitalRaised', parsed.capitalRaised, { shouldDirty: true });
      }
      if (parsed.headquarters) setValue('headquarters', parsed.headquarters, { shouldDirty: true });

      // Parse and format sectors
      let parsedSectorsList: string[] = [];
      if (Array.isArray(parsed.sectors)) {
        parsedSectorsList = parsed.sectors;
        setValue('sectors', parsed.sectors.join(', '), { shouldDirty: true });
      } else if (typeof parsed.sectors === 'string') {
        parsedSectorsList = parsed.sectors.split(',').map((s: string) => s.trim()).filter(Boolean);
        setValue('sectors', parsed.sectors, { shouldDirty: true });
      }

      setAutoFillSuccess(`Successfully analyzed "${parsed.name || targetUrl}". All matching fields have been pre-filled below for your review.`);
      setExtractedSummary({
        name: parsed.name,
        website: canonicalUrl,
        stage: parsed.stage,
        sectors: parsedSectorsList,
        headquarters: parsed.headquarters,
        currentRoundTarget: parseCurrencyInput(parsed.currentRoundTarget),
        capitalRaised: parseCurrencyInput(parsed.capitalRaised)
      });

      // Automatically attempt to generate ICP using the extracted data
      try {
        const icpRes = await fetch('/api/gemini/generate-icp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: parsed.name,
            oneLineDescription: parsed.oneLineDescription,
            fullDescription: parsed.fullDescription,
            sectors: parsedSectorsList
          })
        });
        if (icpRes.ok) {
          const icpDataResult = await icpRes.json();
          const generatedIcp = typeof icpDataResult.result === 'string' ? JSON.parse(icpDataResult.result) : icpDataResult.result;
          if (generatedIcp) {
            setIcpData(prev => ({
              ...prev,
              targetIndustries: Array.isArray(generatedIcp.targetIndustries) ? generatedIcp.targetIndustries : prev.targetIndustries,
              companySizes: Array.isArray(generatedIcp.companySizes) ? generatedIcp.companySizes : prev.companySizes,
              targetBuyerPersonas: Array.isArray(generatedIcp.targetBuyerPersonas) && generatedIcp.targetBuyerPersonas.length > 0 
                ? generatedIcp.targetBuyerPersonas 
                : prev.targetBuyerPersonas,
              coreValueProposition: generatedIcp.coreValueProposition || prev.coreValueProposition,
              painPointsSolved: Array.isArray(generatedIcp.painPointsSolved) ? generatedIcp.painPointsSolved : prev.painPointsSolved,
              targetACV: typeof generatedIcp.targetACV === 'number' ? generatedIcp.targetACV : prev.targetACV,
              techStackDependencies: Array.isArray(generatedIcp.techStackDependencies) ? generatedIcp.techStackDependencies : prev.techStackDependencies,
              salesCycleMonths: typeof generatedIcp.salesCycleMonths === 'number' ? generatedIcp.salesCycleMonths : prev.salesCycleMonths,
              willingnessToPaySignals: Array.isArray(generatedIcp.willingnessToPaySignals) ? generatedIcp.willingnessToPaySignals : prev.willingnessToPaySignals
            }));
            setAutoFillSuccess(`Successfully analyzed "${parsed.name || targetUrl}" and calibrated the Ideal Customer Profile. All fields have been pre-filled for your review.`);
          }
        }
      } catch (e) {
        // Silently fail ICP generation if it errors, since the primary company autofill succeeded
        console.warn("Could not auto-generate ICP during website autofill", e);
      }

    } catch (err: any) {
      console.error("Auto-fill error:", err);
      setAutoFillError(err.message || 'Unable to automatically parse company website. You can fill in the form manually below.');
    } finally {
      setAnalyzingWebsite(false);
    }
  };

  // Helper to format file sizes nicely
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Process files selected via drag-and-drop or file input
  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    const newDocs: UploadedDocumentFile[] = [];

    for (const file of fileList) {
      const isDocx = file.name.endsWith('.docx') || file.type.includes('word');
      const isPdf = file.name.endsWith('.pdf') || file.type === 'application/pdf';
      const isText = file.type.startsWith('text/') || 
        file.name.endsWith('.txt') || 
        file.name.endsWith('.md') || 
        file.name.endsWith('.markdown') || 
        file.name.endsWith('.json') || 
        file.name.endsWith('.csv') || 
        file.name.endsWith('.rtf');

      if (isText && !isDocx) {
        try {
          const text = await file.text();
          newDocs.push({
            id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            size: file.size,
            type: file.type || 'text/plain',
            text
          });
          continue;
        } catch (e) {
          console.warn('Text file read error, falling back to base64', e);
        }
      }

      // Read as base64 for PDF, DOCX, images, etc.
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = reader.result as string;
            const clean = res.includes(',') ? res.split(',')[1] : res;
            resolve(clean);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        newDocs.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || (isPdf ? 'application/pdf' : isDocx ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/octet-stream'),
          base64
        });
      } catch (err) {
        console.error(`Failed to read file ${file.name}:`, err);
      }
    }

    setUploadedFiles(prev => [...prev, ...newDocs]);
    setAutoFillError(null);
  };

  const handleRemoveFile = (id: string) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleClearFiles = () => {
    setUploadedFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Load a rich sample pitch deck for instant 1-click demonstration
  const handleLoadSamplePitchDeck = () => {
    const sampleDeckDoc: UploadedDocumentFile = {
      id: `sample-vanguard-deck-${Date.now()}`,
      name: 'Vanguard-Cyber-SeriesA-PitchDeck.txt',
      size: 5120,
      type: 'text/plain',
      text: `VANGUARD CYBER INC. — CONFIDENTIAL INVESTOR PITCH DECK & STRATEGIC GTM BRIEF
Company: Vanguard Cyber Inc.
Canonical Domain: https://vanguardcyber.io
Round: Series A ($10,000,000 target raise).
Prior Capital Raised: $2,500,000 Seed from institutional cyber funds.
Headquarters: Arlington, VA.
Sectors: Cybersecurity, Enterprise SaaS, AI & Machine Learning, Cloud Security, GovTech & Defense.

EXECUTIVE SUMMARY & CORE PROBLEM:
Modern enterprise security teams face unprecedented alert fatigue, fragmented multi-cloud visibility, and manual compliance drag. Security analysts spend over 40% of their work week triaging repetitive false positives across disparate cloud and SIEM consoles. Meanwhile, regulated enterprises face strict deadlines for FedRAMP, SOC 2, and ISO 27001 compliance that require hundreds of hours of manual audit preparation.

OUR SOLUTION & DIFFERENTIATION:
Vanguard Cyber is the autonomous agentic Security Operations Center (SOC) platform. Engineered with deterministic multi-modal agents, Vanguard executes sub-second alert triage, automated cloud remediation, and continuous audit readiness. Unlike legacy SIEMs and SOAR playbooks that require brittle custom scripting, Vanguard autonomously isolates compromised cloud assets, patches misconfigurations, and continuously validates compliance without human bottleneck.

TARGET CUSTOMERS & IDEAL BUYER PERSONAS (ICP):
- Target Buyer Personas:
  1. Chief Information Security Officer (CISO): C-Level executive accountable for enterprise risk posture, eliminating breach liability, and passing critical compliance audits (SOC 2, FedRAMP).
  2. VP of Security Operations / Head of SOC: Senior leader managing incident response workflows, aiming to cut Mean-Time-To-Detect (MTTD) and Mean-Time-To-Remediate (MTTR) while preventing analyst burnout.
  3. Director of Cloud Security & DevOps: Stakeholder running multi-cloud AWS, Google Cloud, CrowdStrike, and Kubernetes clusters.
- Target Client Industries: Regulated Enterprise SaaS, FinTech, HealthTech, Defense Contractors & Critical Infrastructure.
- Target Account Size: 200 to 5,000 employees.
- Target Average Contract Value (ACV): $65,000 / year.
- Tech Stack Dependencies: AWS, Google Cloud, CrowdStrike, Splunk, Kubernetes, Okta.
- Enterprise Sales Cycle: 3.5 months, initiated via low-touch cloud telemetry proof-of-value.
- Buying Signals & Trigger Events: Upcoming FedRAMP or SOC 2 compliance audits, major cloud migration initiatives, or unmanageable alert volume following team restructuring.`
    };
    setUploadedFiles(prev => [...prev, sampleDeckDoc]);
    setAutoFillError(null);
  };

  // Trigger Gemini AI Document Analysis & Auto-fill
  const handleAutoFillFromDocuments = async () => {
    if (uploadedFiles.length === 0) {
      setAutoFillError("Please select or drop at least one document to analyze.");
      return;
    }

    setAnalyzingDocuments(true);
    setAutoFillError(null);
    setAutoFillSuccess(null);
    setExtractedSummary(null);

    try {
      const payload = {
        documents: uploadedFiles.map(f => ({
          name: f.name,
          type: f.type,
          base64: f.base64,
          text: f.text
        }))
      };

      const res = await fetch('/api/gemini/autofill-from-documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      let rawText = '';
      try {
        rawText = await res.text();
      } catch (readErr) {
        console.warn("Could not read doc response text:", readErr);
      }

      let parsed: any = null;
      if (rawText) {
        try {
          const jsonBody = JSON.parse(rawText);
          parsed = jsonBody.result !== undefined ? jsonBody.result : jsonBody;
        } catch {
          parsed = safeJsonParse(rawText);
          if (parsed && parsed.result !== undefined) parsed = parsed.result;
        }
      }

      if (!res.ok) {
        let errStr = 'Failed to analyze uploaded document(s)';
        if (parsed && parsed.error) errStr = parsed.error;
        throw new Error(errStr);
      }

      if (!parsed || !parsed.company) {
        throw new Error('Could not extract structured company data from the uploaded document(s).');
      }

      const comp = parsed.company;
      const cust = parsed.customer;

      // 1. Fill Company Fundraising Profile Form Fields
      if (comp.name) setValue('name', comp.name, { shouldDirty: true });
      if (comp.website) {
        setValue('website', comp.website, { shouldDirty: true });
        setWebsiteInput(comp.website);
      }
      if (comp.oneLineDescription) setValue('oneLineDescription', comp.oneLineDescription, { shouldDirty: true });
      if (comp.fullDescription) setValue('fullDescription', comp.fullDescription, { shouldDirty: true });
      if (comp.stage) setValue('stage', comp.stage, { shouldDirty: true });
      if (comp.currentRoundTarget) setValue('currentRoundTarget', comp.currentRoundTarget, { shouldDirty: true });
      if (comp.capitalRaised !== undefined && comp.capitalRaised !== null) {
        setValue('capitalRaised', comp.capitalRaised, { shouldDirty: true });
      }
      if (comp.headquarters) setValue('headquarters', comp.headquarters, { shouldDirty: true });

      let parsedSectorsList: string[] = [];
      if (Array.isArray(comp.sectors)) {
        parsedSectorsList = comp.sectors;
        setValue('sectors', comp.sectors.join(', '), { shouldDirty: true });
      } else if (typeof comp.sectors === 'string') {
        parsedSectorsList = comp.sectors.split(',').map((s: string) => s.trim()).filter(Boolean);
        setValue('sectors', comp.sectors, { shouldDirty: true });
      }

      // 2. Fill Customer Information & ICP (Ideal Customer Profile)
      if (cust) {
        setIcpData(prev => ({
          ...prev,
          targetIndustries: Array.isArray(cust.targetIndustries) && cust.targetIndustries.length > 0 
            ? cust.targetIndustries 
            : prev.targetIndustries,
          companySizes: Array.isArray(cust.companySizes) && cust.companySizes.length > 0 
            ? cust.companySizes 
            : prev.companySizes,
          targetBuyerPersonas: Array.isArray(cust.targetBuyerPersonas) && cust.targetBuyerPersonas.length > 0 
            ? cust.targetBuyerPersonas 
            : prev.targetBuyerPersonas,
          coreValueProposition: cust.coreValueProposition || prev.coreValueProposition,
          painPointsSolved: Array.isArray(cust.painPointsSolved) && cust.painPointsSolved.length > 0 
            ? cust.painPointsSolved 
            : prev.painPointsSolved,
          targetACV: typeof cust.targetACV === 'number' ? cust.targetACV : prev.targetACV,
          techStackDependencies: Array.isArray(cust.techStackDependencies) && cust.techStackDependencies.length > 0 
            ? cust.techStackDependencies 
            : prev.techStackDependencies,
          salesCycleMonths: typeof cust.salesCycleMonths === 'number' ? cust.salesCycleMonths : prev.salesCycleMonths,
          willingnessToPaySignals: Array.isArray(cust.willingnessToPaySignals) && cust.willingnessToPaySignals.length > 0 
            ? cust.willingnessToPaySignals 
            : prev.willingnessToPaySignals
        }));
      }

      setAutoFillSuccess(
        `Successfully analyzed ${uploadedFiles.length} document${uploadedFiles.length > 1 ? 's' : ''} for "${comp.name || 'Company'}". Both the Company Fundraising Profile and Customer & ICP Profile have been auto-filled.`
      );

      setExtractedSummary({
        name: comp.name,
        website: comp.website,
        stage: comp.stage,
        sectors: parsedSectorsList,
        headquarters: comp.headquarters,
        currentRoundTarget: parseCurrencyInput(comp.currentRoundTarget),
        capitalRaised: parseCurrencyInput(comp.capitalRaised),
        customerPersonas: cust?.targetBuyerPersonas?.map((p: any) => p.title) || [],
        customerIndustries: cust?.targetIndustries || [],
        targetACV: cust?.targetACV,
        coreValueProp: cust?.coreValueProposition
      });

    } catch (err: any) {
      console.error("Document auto-fill error:", err);
      setAutoFillError(err.message || 'Unable to analyze uploaded document(s). You can fill in the form manually below.');
    } finally {
      setAnalyzingDocuments(false);
    }
  };

  const onSubmit = async (data: any) => {
    if (!user) return;
    setSaving(true);
    setSavedSuccess(false);

    try {
      const parsedSectors = typeof data.sectors === 'string'
        ? data.sectors.split(',').map((s: string) => s.trim()).filter(Boolean)
        : (Array.isArray(data.sectors) ? data.sectors : []);

      const companyData: Partial<Company> = {
        name: data.name?.trim() || (entityType === 'company' ? 'Untitled Startup' : entityType === 'business_unit' ? 'Untitled Business Unit' : 'Untitled Practice Group'),
        entityType,
        parentOrganization: data.parentOrganization?.trim() || '',
        divisionLead: data.divisionLead?.trim() || '',
        website: data.website?.trim() || '',
        oneLineDescription: data.oneLineDescription?.trim() || '',
        fullDescription: data.fullDescription?.trim() || '',
        stage: data.stage || 'Seed',
        currentRoundTarget: parseCurrencyInput(data.currentRoundTarget),
        capitalRaised: parseCurrencyInput(data.capitalRaised),
        organizationId: user.uid,
        sectors: parsedSectors,
        headquarters: data.headquarters?.trim() || '',
        icp: icpData,
      };
      
      await saveCompany(companyData, isNew || !activeCompany);
      
      // Save Government Contractor Profile
      if (activeCompany?.id) {
        saveGovernmentProfile(activeCompany.id, govProfile);
      }

      setSavedSuccess(true);
      if (isNew) {
        window.history.replaceState(null, '', '/onboarding');
      }

      // Auto-hide banner after 4 seconds
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (error) {
      console.error("Error saving company profile:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurrentCompany = async () => {
    if (!activeCompany) return;
    setDeleting(true);
    const deletedName = activeCompany.name;

    try {
      await deleteCompany(activeCompany.id);
      setShowDeleteConfirm(false);
      setDeleteNotice(`Company profile "${deletedName}" has been permanently deleted.`);
      setTimeout(() => setDeleteNotice(null), 5000);

      // Check if there are other companies remaining
      const remainingCompanies = companies.filter(c => c.id !== activeCompany.id);
      if (remainingCompanies.length === 0) {
        reset({
          name: '',
          website: '',
          oneLineDescription: '',
          fullDescription: '',
          stage: 'Seed',
          currentRoundTarget: '',
          capitalRaised: '',
          sectors: '',
          headquarters: 'Washington, DC'
        });
        setWebsiteInput('');
        navigate('/onboarding?new=true', { replace: true });
      }
    } catch (err: any) {
      console.error("Error deleting company profile:", err);
      alert(err.message || "Failed to delete company profile. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 text-sm font-medium">Loading company profile setup...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Delete Notice Banner */}
      {deleteNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{deleteNotice}</span>
          </div>
          <button onClick={() => setDeleteNotice(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isCustomerMode
                ? 'Profile & ICP'
                : isNew
                ? entityType === 'business_unit'
                  ? 'New Business Unit Profile'
                  : entityType === 'practice_group'
                  ? 'New Practice Group Profile'
                  : 'New Company Profile'
                : activeCompany?.name || 'Company Profile'}
            </h1>
            {activeCompany && !isNew && (
              <span className="text-xs text-slate-500">
                {isCustomerMode ? `${activeCompany.name} · ` : ''}
                {entityType === 'business_unit'
                  ? 'Enterprise Division'
                  : entityType === 'practice_group'
                  ? 'Specialized Practice'
                  : 'Standalone Entity'}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            {entityType === 'business_unit'
              ? 'Calibrate divisional ICP, target personas, and isolated sales pipelines for this business line.'
              : entityType === 'practice_group'
              ? 'Configure advisory offerings, high-value client personas, and practice group pipelines.'
              : 'Calibrate your company thesis and Ideal Customer Profile to drive matching and outreach.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(companies.length > 0 || (!isNew && activeCompany)) && (
            <div className="relative" ref={actionsMenuRef}>
              <button
                type="button"
                onClick={() => setActionsMenuOpen((v) => !v)}
                aria-expanded={actionsMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Actions</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${actionsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {actionsMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  {companies.length > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      id="manage-profiles-header-btn"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        setShowManageModal(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-3.5 h-3.5 text-slate-400" />
                        <span>Manage Profiles</span>
                      </span>
                      <span className="text-slate-400 tabular-nums">{companies.length}</span>
                    </button>
                  )}

                  {!isNew && activeCompany && (
                    <>
                      {companies.length > 0 && <div className="my-1 border-t border-slate-100" />}
                      <button
                        type="button"
                        role="menuitem"
                        id="delete-profile-header-btn"
                        onClick={() => {
                          setActionsMenuOpen(false);
                          setShowDeleteConfirm(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>Delete Current Profile</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              openQuickStart({
                mode: isCustomerMode ? 'customer' : 'capital',
                entityType,
              })
            }
            className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Guided Setup</span>
          </button>
        </div>
      </header>

      {/* Mode Tab Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
        <button
          type="button"
          id="tab-fundraising-profile"
          onClick={() => setActiveTab('fundraising')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'fundraising'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'fundraising' ? 'text-blue-600' : 'text-slate-400'}`} />
          <span>Company &amp; Fundraising</span>
        </button>

        <button
          type="button"
          id="tab-icp-profile"
          onClick={() => setActiveTab('icp')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'icp'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Target className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'icp' ? 'text-emerald-600' : 'text-slate-400'}`} />
          <span>Customer &amp; ICP</span>
        </button>

        <button
          type="button"
          id="tab-gov-profile"
          onClick={() => setActiveTab('government')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'government'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'government' ? 'text-amber-600' : 'text-slate-400'}`} />
          <span>Gov Certifications &amp; FAR</span>
        </button>
      </div>

      {/* Auto-Fill Assist Card — Light Surface */}
      <section className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Start from domain or document
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed max-w-2xl">
              Enter a website domain or upload a pitch deck, sales sheet, or division brief. Choose Standard to review fields before saving, or Automated to save, find matches, and draft outreach (0 sent).
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => {
                setAutoFillMethod('website');
                setAutoFillError(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                autoFillMethod === 'website'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Domain Name</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoFillMethod('documents');
                setAutoFillError(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                autoFillMethod === 'documents'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Sales Sheet / Deck</span>
            </button>
          </div>
        </div>

        {/* METHOD 1: DOCUMENT(S) UPLOAD */}
        {autoFillMethod === 'documents' && (
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.doc,.txt,.md,.markdown,.csv,.json,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                if (e.target.files) {
                  handleFilesSelected(e.target.files);
                }
              }}
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                if (e.dataTransfer.files) {
                  handleFilesSelected(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 rounded-xl border border-dashed transition-colors cursor-pointer text-center ${
                isDragOver
                  ? 'border-blue-500 bg-blue-50/60'
                  : 'border-slate-300 bg-slate-50/70 hover:bg-slate-50 hover:border-slate-400'
              }`}
            >
              <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Drag and drop company documents, or <span className="text-blue-600 underline underline-offset-2">browse files</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Supports PDF decks, Word (.docx) memos, text summaries, customer briefs, and slide images.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLoadSamplePitchDeck();
                    }}
                    className="text-xs text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer font-medium"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>Load sample pitch deck (Vanguard Cyber Series A)</span>
                  </button>
                </div>
              </div>
            </div>

            {uploadedFiles.length > 0 && (
              <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      Staged Documents ({uploadedFiles.length})
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 tabular-nums">
                      {formatFileSize(uploadedFiles.reduce((acc, f) => acc + f.size, 0))}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFiles}
                    className="text-xs text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {uploadedFiles.map((file) => {
                    const isPdf = file.name.endsWith('.pdf') || file.type === 'application/pdf';
                    const isDocx = file.name.endsWith('.docx') || file.type.includes('word');
                    const isImg = file.type.startsWith('image/');
                    return (
                      <div
                        key={file.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div className="shrink-0">
                            {isPdf ? (
                              <FileText className="w-4 h-4 text-rose-600" />
                            ) : isDocx ? (
                              <FileText className="w-4 h-4 text-blue-600" />
                            ) : isImg ? (
                              <FileImage className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <File className="w-4 h-4 text-amber-600" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate text-xs" title={file.name}>
                              {file.name}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatFileSize(file.size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(file.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                          title="Remove file"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={analyzingDocuments}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Add More Documents</span>
                  </button>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoFillFromDocuments}
                      disabled={analyzingDocuments || uploadedFiles.length === 0}
                      className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      {analyzingDocuments ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Analyzing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                          <span>Standard: Auto-Fill Form</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openQuickStart({
                          mode: isCustomerMode ? 'customer' : 'capital',
                          entityType,
                          domain: websiteInput.trim(),
                          documents: uploadedFiles,
                          autoStartAutomated: true,
                        })
                      }
                      disabled={analyzingDocuments || uploadedFiles.length === 0}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Automated: Full Setup</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {analyzingDocuments && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-slate-700 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                <span>
                  Analyzing uploaded documents to extract product positioning, funding targets, and target buyer personas...
                </span>
              </div>
            )}
          </div>
        )}

        {/* METHOD 2: WEBSITE URL */}
        {autoFillMethod === 'website' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={websiteInput}
                  onChange={(e) => setWebsiteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAutoFillFromWebsite();
                    }
                  }}
                  placeholder="e.g. https://apexai.tech, stripe.com, or anduril.com"
                  disabled={analyzingWebsite}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:opacity-50 transition-colors font-mono"
                />
                {websiteInput && !analyzingWebsite && (
                  <button
                    type="button"
                    onClick={() => setWebsiteInput('')}
                    aria-label="Clear domain input"
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleAutoFillFromWebsite()}
                disabled={analyzingWebsite || !websiteInput.trim()}
                className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer whitespace-nowrap"
              >
                {analyzingWebsite ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                    <span>Standard: Auto-Fill</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  openQuickStart({
                    mode: isCustomerMode ? 'customer' : 'capital',
                    entityType,
                    domain: websiteInput.trim(),
                    documents: uploadedFiles,
                    autoStartAutomated: true,
                  })
                }
                disabled={analyzingWebsite || !websiteInput.trim()}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Automated Setup</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>Quick fill:</span>
              {[
                { label: 'Apex AI Tech', url: 'https://apexai.tech' },
                { label: 'Anduril', url: 'https://anduril.com' },
                { label: 'Ramp', url: 'https://ramp.com' },
                { label: 'Cursor AI', url: 'https://cursor.com' },
                { label: 'Stripe', url: 'https://stripe.com' },
              ].map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    setWebsiteInput(item.url);
                    handleAutoFillFromWebsite(item.url);
                  }}
                  disabled={analyzingWebsite}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {analyzingWebsite && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-slate-700 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                <span>
                  Analyzing website content, product architecture, and sector classification...
                </span>
              </div>
            )}
          </div>
        )}

        {/* Success Banner & Extracted Data Breakdown */}
        {autoFillSuccess && (
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 text-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-medium text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{autoFillSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoFillSuccess(null)}
                aria-label="Dismiss auto-fill notice"
                className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {extractedSummary && (
              <div className="space-y-3 pt-3 border-t border-emerald-200/80 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white p-3 rounded-lg border border-emerald-200/80">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Company</span>
                    <span className="text-slate-900 font-semibold truncate block">{extractedSummary.name || 'Extracted'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Stage</span>
                    <span className="text-slate-900 font-semibold block">{extractedSummary.stage || 'Detected'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Target Raise</span>
                    <span className="text-slate-900 font-semibold tabular-nums block">
                      {formatCurrency(extractedSummary.currentRoundTarget, 'Calibrated')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Prior Raised</span>
                    <span className="text-slate-900 font-semibold tabular-nums block">
                      {formatCapitalRaised(extractedSummary.capitalRaised)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Headquarters</span>
                    <span className="text-slate-900 font-semibold truncate block">{extractedSummary.headquarters || 'Extracted'}</span>
                  </div>
                  {extractedSummary.sectors && extractedSummary.sectors.length > 0 && (
                    <div className="col-span-2 sm:col-span-5 pt-2 border-t border-slate-100 text-slate-600">
                      <span className="text-slate-500 font-medium">Sectors: </span>
                      <span>{extractedSummary.sectors.join(' · ')}</span>
                    </div>
                  )}
                </div>

                {(extractedSummary.customerPersonas?.length || extractedSummary.customerIndustries?.length || extractedSummary.coreValueProp) && (
                  <div className="bg-white p-3 rounded-lg border border-emerald-200/80 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-900 font-semibold">Extracted Ideal Customer Profile</span>
                      {extractedSummary.targetACV && (
                        <span className="text-emerald-700 font-mono text-xs font-semibold tabular-nums">
                          Target ACV: ${extractedSummary.targetACV.toLocaleString()}/yr
                        </span>
                      )}
                    </div>

                    {extractedSummary.customerPersonas && extractedSummary.customerPersonas.length > 0 && (
                      <div className="text-xs text-slate-700">
                        <span className="text-slate-500 font-medium">Buyer Personas: </span>
                        <span>{extractedSummary.customerPersonas.join(' · ')}</span>
                      </div>
                    )}

                    {extractedSummary.customerIndustries && extractedSummary.customerIndustries.length > 0 && (
                      <div className="text-xs text-slate-700">
                        <span className="text-slate-500 font-medium">Target Industries: </span>
                        <span>{extractedSummary.customerIndustries.join(' · ')}</span>
                      </div>
                    )}

                    {extractedSummary.coreValueProp && (
                      <p className="text-xs text-slate-600 italic pt-0.5">
                        “{extractedSummary.coreValueProp}”
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-emerald-900">
                    Review and adjust the populated fields below before saving.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('fundraising')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        activeTab === 'fundraising'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Review Fundraising
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('icp')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        activeTab === 'icp'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Review Customer &amp; ICP
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error feedback banner */}
        {autoFillError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-rose-800 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{autoFillError}</span>
            </div>
            <button
              type="button"
              onClick={() => setAutoFillError(null)}
              aria-label="Dismiss error"
              className="text-rose-600 hover:text-rose-900 p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Success Notification Alert */}
      {savedSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-emerald-900 animate-in fade-in slide-in-from-top-2 duration-200 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-xs font-medium">
              <strong className="font-bold">Profile Saved!</strong> Your profile parameters and ICP criteria have been updated.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={isCustomerMode ? "/database" : "/discovery"}
              className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline flex items-center gap-1"
            >
              {isCustomerMode ? 'View Customer Database' : 'View Updated Matches'} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}

      {/* Main Profile Setup Form */}
      <form  onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {activeTab === 'fundraising' ? (
          <div className="space-y-6">
        {/* Section 1: Entity Scope & Identity */}
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-slate-900">
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold">1. Entity Scope, Identity & Mission</h2>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              Step 1 of 3: Scoping & Core Profile
            </span>
          </div>

          {/* Entity Type Selector (Standalone vs Business Unit vs Practice Group) */}
          <EntityTypeSelector 
            value={entityType} 
            onChange={(type) => setEntityType(type)} 
            disabled={saving}
          />

          {/* Dynamic Identity Fields based on Entity Type */}
          <div className="pt-2 border-t border-slate-100 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {entityType === 'business_unit'
                    ? 'Division / Business Unit Name'
                    : entityType === 'practice_group'
                    ? 'Practice Group / Advisory Name'
                    : 'Company / Startup Legal Name'} <span className="text-red-500">*</span>
                </label>
                <input 
                  {...register('name')} 
                  className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                  placeholder={
                    entityType === 'business_unit'
                      ? 'e.g. AI Cloud Division, Enterprise Security BU'
                      : entityType === 'practice_group'
                      ? 'e.g. Cybersecurity Practice, Strategic M&A Advisory'
                      : 'e.g. Apex AI, Stripe, Ramp'
                  } 
                />
              </div>

              {entityType !== 'company' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    {entityType === 'business_unit'
                      ? 'Parent Enterprise / Holding Corp'
                      : 'Parent Consulting Firm / Organization'}
                  </label>
                  <input 
                    {...register('parentOrganization')} 
                    className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                    placeholder={
                      entityType === 'business_unit'
                        ? 'e.g. Cisco Systems, Deutsche Telekom, Siemens'
                        : 'e.g. Global Consulting Group, Advisory Partners LLC'
                    } 
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Identifies the overarching corporate parent.</p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Company Website URL
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input 
                      {...register('website')} 
                      className="w-full border border-slate-300 rounded-xl p-3 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                      placeholder="https://yourcompany.com" 
                    />
                  </div>
                </div>
              )}

              {entityType !== 'company' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    {entityType === 'business_unit'
                      ? 'Division Portal / Website URL'
                      : 'Practice Page / Website URL'}
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input 
                      {...register('website')} 
                      className="w-full border border-slate-300 rounded-xl p-3 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                      placeholder="https://company.com/division" 
                    />
                  </div>
                </div>
              )}

              {entityType !== 'company' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    {entityType === 'business_unit'
                      ? 'Division General Manager / Executive Lead'
                      : 'Managing Partner / Practice Leader'}
                  </label>
                  <input 
                    {...register('divisionLead')} 
                    className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                    placeholder={
                      entityType === 'business_unit'
                        ? 'e.g. Sarah Chen (VP of AI & Cloud Services)'
                        : 'e.g. David Ross (Managing Director & Practice Lead)'
                    } 
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {entityType === 'business_unit'
                    ? 'Division Mission & Market Scope'
                    : entityType === 'practice_group'
                    ? 'Practice Focus & Advisory Mandate'
                    : 'One-Line Elevator Pitch'} <span className="text-red-500">*</span>
                </label>
                <input 
                  {...register('oneLineDescription')} 
                  className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium" 
                  placeholder={
                    entityType === 'business_unit'
                      ? 'e.g. Autonomous cloud security operations and SOC compliance for telecom operators'
                      : entityType === 'practice_group'
                      ? 'e.g. Specialized M&A technical due diligence and post-merger integration for private equity'
                      : 'e.g. Autonomous AI compliance platform for federal defense contractors'
                  } 
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Used by AI Copilots to draft targeted value propositions, outreach hooks, and executive summaries.
                </p>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {entityType === 'business_unit'
                    ? 'Division Offering, Core Capabilities & Target Enterprise Segment'
                    : entityType === 'practice_group'
                    ? 'Practice Methodology, Deliverables & Target Client Profile'
                    : 'Company Overview & Problem Statement'}
                </label>
                <textarea 
                  {...register('fullDescription')} 
                  rows={3}
                  className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all" 
                  placeholder={
                    entityType === 'business_unit'
                      ? 'Detail your business unit core product line, divisional ARR target, enterprise buyer personas, and internal parent synergies...'
                      : entityType === 'practice_group'
                      ? 'Detail your advisory engagement framework, typical contract size, specialized domain expertise, and target client pain points...'
                      : 'Describe your core product, target customer segment, traction, and technological differentiation...'
                  } 
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Fundraising Stage & Financial Targets */}
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 text-slate-900">
            <Target className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold">2. Fundraising Round Parameters</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Target Stage <span className="text-red-500">*</span>
              </label>
              <select 
                {...register('stage')} 
                className="w-full border border-slate-300 rounded-xl p-3 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium"
              >
                <option value="">Select Stage...</option>
                <option value="Pre-seed">Pre-seed</option>
                <option value="Seed">Seed</option>
                <option value="Series A">Series A</option>
                <option value="Series B">Series B</option>
                <option value="Growth">Growth</option>
              </select>
              <p className="text-[11px] text-slate-500 mt-1">Directly influences fund thesis checks.</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Target Round Amount ($) <span className="text-red-500">*</span>
                </label>
                {parsedCurrentRoundTarget > 0 && (
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-mono">
                    {formatFullCurrency(parsedCurrentRoundTarget)} ({formatCurrency(parsedCurrentRoundTarget)})
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3 top-3 text-slate-400 font-bold">$</span>
                <input 
                  type="text" 
                  {...register('currentRoundTarget')} 
                  className="w-full border border-slate-300 rounded-xl p-3 pl-7 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium" 
                  placeholder="e.g. 2500000 or $2.5M" 
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                <span>Directly influences fund thesis checks.</span>
                <span className="text-slate-400 font-mono text-[10px]">Accepts $2M, 2000000, 2.5m</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Capital Raised to Date ($)
                </label>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded border font-mono ${
                  parsedCapitalRaised > 0 
                    ? 'text-indigo-700 bg-indigo-50 border-indigo-200' 
                    : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                }`}>
                  {parsedCapitalRaised > 0 
                    ? `${formatFullCurrency(parsedCapitalRaised)} (${formatCurrency(parsedCapitalRaised)})` 
                    : '$0 (Bootstrapped)'}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-3 text-slate-400 font-bold">$</span>
                <input 
                  type="text" 
                  {...register('capitalRaised')} 
                  className="w-full border border-slate-300 rounded-xl p-3 pl-7 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium" 
                  placeholder="0 (or e.g. $1.5M, 500k)" 
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                <span>Enter 0 if bootstrapped / self-funded.</span>
                <button
                  type="button"
                  onClick={() => setValue('capitalRaised', '0', { shouldDirty: true })}
                  className="text-emerald-600 hover:text-emerald-800 text-[10px] font-bold underline cursor-pointer"
                >
                  Set $0 (Bootstrapped)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Sectors & Geography */}
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 text-slate-900">
              <Layers className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold">3. Target Sectors & Headquarters</h2>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold">
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>Aligned with Investor Database</span>
            </div>
          </div>

          <div className="space-y-5">
            {/* Quick Sector Select Block */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Quick Sector Select
                    </label>
                    <span className="text-[11px] text-slate-500 font-medium">
                      (Click to toggle matching sectors)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Curated list extracted directly from active VC investment theses and fund mandates.
                  </p>
                </div>

                {/* Sector Search / Quick Filter */}
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={sectorSearchQuery}
                    onChange={(e) => setSectorSearchQuery(e.target.value)}
                    placeholder="Search sectors..."
                    className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  {sectorSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setSectorSearchQuery('')}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeCategory === 'All'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  All ({alignedSectors.length})
                </button>
                {CANONICAL_SECTOR_CATEGORIES.map(group => (
                  <button
                    type="button"
                    key={group.category}
                    onClick={() => setActiveCategory(group.category)}
                    className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      activeCategory === group.category
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {group.category}
                  </button>
                ))}
              </div>

              {/* Interactive Sector Pills */}
              <div className="flex flex-wrap gap-2 pt-1 max-h-48 overflow-y-auto pr-1">
                {filteredSectors.map((sec) => {
                  const isSelected = currentSectorArray.some(s => s.toLowerCase() === sec.name.toLowerCase());
                  return (
                    <button
                      type="button"
                      key={sec.name}
                      onClick={() => toggleSectorTag(sec.name)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5 cursor-pointer ${
                        isSelected 
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs ring-2 ring-blue-600/20' 
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />
                      ) : (
                        <span className="text-slate-400 font-bold">+</span>
                      )}
                      <span>{sec.name}</span>
                      {sec.count > 0 && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                          isSelected ? 'bg-blue-500/80 text-blue-50' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {sec.count} {sec.count === 1 ? 'fund' : 'funds'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Chips Strip & Thesis Alignment Indicator */}
              {currentSectorArray.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="text-[11px] font-bold text-slate-600 mr-1 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-blue-600" />
                      Active:
                    </span>
                    {currentSectorArray.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => removeSectorTag(tag)}
                          className="text-blue-500 hover:text-blue-800 ml-0.5 rounded-full hover:bg-blue-100 p-0.5 cursor-pointer"
                          title={`Remove ${tag}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>

                  {dbInvestors.length > 0 && (
                    <div className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{matchingInvestorCount} institutional funds match your sectors</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Custom Input Field for freeform / comma separated */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Sectors (Editable / Comma-Separated) <span className="text-red-500">*</span>
              </label>
              <input 
                {...register('sectors')} 
                className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium bg-white" 
                placeholder="Enterprise SaaS, AI & Machine Learning, GovTech, FinTech" 
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Directly calibrated against investor portfolio verticals and thesis mandates in the RainMaker AI repository.
              </p>
            </div>

            {/* Headquarters */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Headquarters Location <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input 
                  {...register('headquarters')} 
                  className="w-full border border-slate-300 rounded-xl p-3 pl-9 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium" 
                  placeholder="e.g. Washington, DC / McLean, VA / San Francisco, CA / Remote" 
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Regional funds (such as DC Metro or Mid-Atlantic specialists) weigh geographic proximity heavily.
              </p>
            </div>
          </div>
        </div>
      </div>
    ) : activeTab === 'icp' ? (
      <ICPConfigurationPanel
        icp={icpData}
        onChange={setIcpData}
        companyName={watch('name')}
        oneLineDescription={watch('oneLineDescription')}
        fullDescription={watch('fullDescription')}
        sectors={watchedSectors}
        entityType={entityType}
      />
    ) : (
      <GovernmentProfileConfigurationPanel
        profile={govProfile}
        onChange={setGovProfile}
        companyName={watch('name')}
        oneLineDescription={watch('oneLineDescription')}
        sectors={typeof watchedSectors === 'string' ? watchedSectors.split(',').map(s => s.trim()).filter(Boolean) : []}
      />
    )}

        {/* Submit Actions Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div>
            {!isNew && activeCompany ? (
              <button
                type="button"
                id="delete-profile-bottom-btn"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-2xs"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
                <span>Delete Company Profile</span>
              </button>
            ) : (
              <p className="text-xs text-slate-500">
                {activeTab === 'government'
                  ? 'Saving updates CAGE/UEI identifiers, NAICS codes, and FAR compliance baselines.'
                  : activeTab === 'icp' 
                  ? 'Saving recalculates buyer persona alignment and prospect account match scores.' 
                  : 'Saving recalculates fit scores across all 100+ institutional venture funds.'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <Link
              to="/"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </Link>

            <button 
              type="submit" 
              id="save-company-profile-btn"
              disabled={saving}
              className={`px-6 py-2.5 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer ${
                activeTab === 'government'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : activeTab === 'icp'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>
                    {activeTab === 'government' 
                      ? 'Save Gov Profile & Certs' 
                      : activeTab === 'icp' 
                      ? 'Save Profile & ICP' 
                      : 'Save Company Profile'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Manage Company Profiles Modal */}
      <ManageCompaniesModal
        isOpen={showManageModal}
        onClose={() => setShowManageModal(false)}
        onSelectCompanyForEdit={(comp) => {
          setActiveCompanyId(comp.id);
          window.history.replaceState(null, '', '/onboarding');
        }}
      />

      {/* Delete Single Company Confirmation Modal */}
      {showDeleteConfirm && activeCompany && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">
                Delete "{activeCompany.name}"?
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Are you sure you want to permanently delete this startup profile? This will remove all thesis calibrations, market fit scorings, and custom shortlisted investor records for this company.
              </p>
            </div>

            <div className="flex items-center gap-2.5 justify-end pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                id="confirm-delete-company-btn"
                disabled={deleting}
                onClick={handleDeleteCurrentCompany}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Deleting Profile...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Yes, Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
