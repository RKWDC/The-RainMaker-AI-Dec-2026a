import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  Target,
  Globe,
  UploadCloud,
  FileText,
  X,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  SlidersHorizontal,
  Zap,
  ShieldCheck,
  Building2,
  Layers,
  Briefcase,
  AlertCircle,
  Users,
  Swords,
  MailCheck,
  Sparkles,
  FileUp,
  UserSearch,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { useOnboarding } from '../lib/onboardingContext';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { useCompany } from '../lib/companyContext';
import { useAuth } from '../lib/auth';
import { EntityType } from '../types';
import {
  AutomatedOnboardingResult,
  AutomationStepId,
  AutomationStepStatus,
  OnboardingSourceDocument,
  STANDARD_ONBOARDING_DRAFT_KEY,
  buildSampleDocument,
  extractProfileFromInputs,
  readBrowserFilesToDocuments,
  runAutomatedOnboardingPipeline,
} from '../lib/automatedOnboarding';

const INITIAL_AUTOMATION_STEPS = (mode: 'capital' | 'customer'): AutomationStepStatus[] => [
  {
    id: 'extract',
    title: 'Analyze Source & Build Profile',
    description:
      mode === 'customer'
        ? 'Extracting company fundamentals, value proposition, ICP & target buyer personas.'
        : 'Extracting startup fundamentals, stage, round target, sectors & investment thesis.',
    status: 'pending',
  },
  {
    id: 'save_profile',
    title: 'Save & Activate Profile',
    description: 'Saving your profile to your RainMaker workspace and calibrating scoring.',
    status: 'pending',
  },
  {
    id: 'find_matches',
    title: mode === 'customer' ? 'Find Ideal Customer Accounts' : 'Find Ideal Institutional Investors',
    description:
      mode === 'customer'
        ? 'Discovering high-fit accounts with verified decision makers & buying signals.'
        : 'Scoring active funds by thesis fit, stage alignment, and check size.',
    status: 'pending',
  },
  {
    id: 'add_crm',
    title: mode === 'customer' ? 'Populate Sales Pipeline' : 'Populate Fundraising CRM Pipeline',
    description: 'Adding matched records into your CRM board ready for tracking.',
    status: 'pending',
  },
  ...(mode === 'customer'
    ? [
        {
          id: 'align_and_research' as AutomationStepId,
          title: 'Align ICP Buyer Personas & Run Account Research',
          description:
            'Auto-aligning executive buyer personas to your ICP and generating AI Outbound Pitch & Briefs for every account.',
          status: 'pending' as const,
        },
      ]
    : []),
  {
    id: 'prep_outreach_and_intel',
    title: 'Draft Outreach & Battlecards (No Messages Sent)',
    description: 'Drafting personalized outreach sequences & competitive battlecards. Zero messages sent.',
    status: 'pending',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function OnboardingTourModal() {
  const { isOpen, activeStep, prefill, closeTour, goToStep, completeTour, clearPrefill } = useOnboarding();
  const { mode: workspaceMode, setMode } = useWorkspaceMode();
  const { saveCompany, updateCompany } = useCompany();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Step 1: Focus & Entity Type
  const [selectedGoal, setSelectedGoal] = useState<'capital' | 'customer'>(
    workspaceMode === 'capital' ? 'capital' : 'customer'
  );
  const [entityType, setEntityType] = useState<EntityType>('company');

  // Step 2: Domain Name or Documents
  const [domainInput, setDomainInput] = useState('');
  const [documents, setDocuments] = useState<OnboardingSourceDocument[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3 / Execution states
  const [isRunningStandard, setIsRunningStandard] = useState(false);
  const [isRunningAutomated, setIsRunningAutomated] = useState(false);
  const [automationSteps, setAutomationSteps] = useState<AutomationStepStatus[]>(() =>
    INITIAL_AUTOMATION_STEPS('customer')
  );
  const [automationResult, setAutomationResult] = useState<AutomatedOnboardingResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync defaults when modal opens or receives prefill
  useEffect(() => {
    if (!isOpen) return;

    setErrorMsg(null);
    setAutomationResult(null);
    setIsRunningStandard(false);
    setIsRunningAutomated(false);

    if (prefill) {
      const nextGoal = prefill.mode || (workspaceMode === 'capital' ? 'capital' : 'customer');
      setSelectedGoal(nextGoal);
      setEntityType(prefill.entityType || 'company');
      setDomainInput(prefill.domain || '');
      setDocuments(prefill.documents || []);
      setAutomationSteps(INITIAL_AUTOMATION_STEPS(nextGoal));

      if (prefill.autoStartAutomated && (prefill.domain?.trim() || (prefill.documents && prefill.documents.length > 0))) {
        // Trigger automated flow immediately on open
        setTimeout(() => {
          triggerAutomatedFlow(nextGoal, prefill.entityType || 'company', prefill.domain || '', prefill.documents || []);
        }, 120);
      }
    } else {
      const defaultGoal = workspaceMode === 'capital' ? 'capital' : 'customer';
      setSelectedGoal(defaultGoal);
      setAutomationSteps(INITIAL_AUTOMATION_STEPS(defaultGoal));
    }
  }, [isOpen, prefill]);

  // Escape key closes when not mid-execution
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunningAutomated && !isRunningStandard) {
        closeTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isRunningAutomated, isRunningStandard, closeTour]);

  if (!isOpen) return null;

  const hasSourceInput = Boolean(domainInput.trim() || documents.length > 0);
  const isCapital = selectedGoal === 'capital';

  const handleSelectGoal = (goal: 'capital' | 'customer') => {
    setSelectedGoal(goal);
    setMode(goal);
    setAutomationSteps(INITIAL_AUTOMATION_STEPS(goal));
  };

  const handleFilesAdded = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const parsed = await readBrowserFilesToDocuments(files);
    if (parsed.length > 0) {
      setDocuments((prev) => [...prev, ...parsed]);
    }
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleLoadSample = () => {
    const sample = buildSampleDocument(selectedGoal);
    setDocuments([sample]);
    setErrorMsg(null);
  };

  const handleStandardExperience = async () => {
    setMode(selectedGoal);
    setErrorMsg(null);

    if (!hasSourceInput) {
      await completeTour();
      navigate('/onboarding?new=true');
      return;
    }

    setIsRunningStandard(true);
    try {
      const extracted = await extractProfileFromInputs({
        domain: domainInput,
        documents,
        entityType,
        mode: selectedGoal,
      });

      sessionStorage.setItem(
        STANDARD_ONBOARDING_DRAFT_KEY,
        JSON.stringify({
          company: extracted.company,
          icp: extracted.icp,
          entityType,
          mode: selectedGoal,
          sourceLabel: extracted.sourceLabel,
          createdAt: Date.now(),
        })
      );

      await completeTour();
      navigate('/onboarding?new=true&fromGuided=true');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not extract details from your source. You can continue manually or try again.');
    } finally {
      setIsRunningStandard(false);
    }
  };

  const triggerAutomatedFlow = async (
    goalOverride?: 'capital' | 'customer',
    entityOverride?: EntityType,
    domainOverride?: string,
    docsOverride?: OnboardingSourceDocument[]
  ) => {
    const activeGoal = goalOverride || selectedGoal;
    const activeEntity = entityOverride || entityType;
    const activeDomain = domainOverride !== undefined ? domainOverride : domainInput;
    const activeDocs = docsOverride !== undefined ? docsOverride : documents;

    if (!activeDomain.trim() && activeDocs.length === 0) {
      setErrorMsg('Please enter a domain name or upload a document first so RainMaker can build your profile.');
      goToStep(1);
      return;
    }

    setMode(activeGoal);
    setErrorMsg(null);
    setAutomationResult(null);
    setAutomationSteps(INITIAL_AUTOMATION_STEPS(activeGoal));
    setIsRunningAutomated(true);

    try {
      const result = await runAutomatedOnboardingPipeline({
        mode: activeGoal,
        entityType: activeEntity,
        domain: activeDomain,
        documents: activeDocs,
        userId: user?.uid,
        saveCompany,
        updateCompany,
        onStepUpdate: (stepId: AutomationStepId, status: AutomationStepStatus['status'], detail?: string) => {
          setAutomationSteps((prev) =>
            prev.map((step) =>
              step.id === stepId ? { ...step, status, detail: detail || step.detail } : step
            )
          );
        },
      });

      setAutomationResult(result);

      // Mark onboarding completed in storage so popup doesn't reappear unexpectedly
      if (user) {
        localStorage.setItem(`rm_guided_onboarding_completed_${user.uid}`, 'true');
        localStorage.setItem(`cc_onboarding_completed_${user.uid}`, 'true');
      }

      // Notify permanent right-hand Ideamait Chat panel with the live summary
      window.dispatchEvent(
        new CustomEvent('ideamait-automation-summary', {
          detail: result,
        })
      );
    } catch (err: any) {
      console.error('Automated onboarding error:', err);
      setErrorMsg(err?.message || 'Automated setup encountered an issue. Please review your input or try Standard mode.');
    } finally {
      setIsRunningAutomated(false);
      clearPrefill();
    }
  };

  const showAutomatedRunner = isRunningAutomated || automationResult !== null;

  return (
    <div
      onClick={() => {
        if (!isRunningAutomated && !isRunningStandard) {
          closeTour();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="RainMaker Guided Quick Start"
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Progress Bar */}
        <div className="w-full bg-slate-100 h-1 overflow-hidden">
          <div
            className="h-full bg-slate-900 transition-all duration-300"
            style={{
              width: showAutomatedRunner ? '100%' : `${((activeStep + 1) / 3) * 100}%`,
            }}
          />
        </div>

        {/* Clean Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span>Quick-Start Setup</span>
              <span aria-hidden="true">·</span>
              <span>
                {showAutomatedRunner
                  ? automationResult
                    ? 'Automated Setup Complete'
                    : 'Running Automated Setup'
                  : `Step ${activeStep + 1} of 3`}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-1">
              {showAutomatedRunner
                ? automationResult
                  ? `${automationResult.company.name} Is Ready in RainMaker`
                  : 'Setting Up Your Workspace Automatically'
                : activeStep === 0
                ? 'What are you building pipeline for?'
                : activeStep === 1
                ? isCapital
                  ? 'Add your domain name or pitch deck'
                  : 'Add your domain name, sales sheet, or division doc'
                : 'Choose Standard or Automated setup'}
            </h2>
          </div>

          {!isRunningAutomated && !isRunningStandard && (
            <button
              type="button"
              onClick={closeTour}
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close setup wizard"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          {/* ================= STEP 1: CHOOSE CAPITAL VS CUSTOMER ================= */}
          {!showAutomatedRunner && activeStep === 0 && (
            <div className="space-y-5">
              <p className="text-sm text-slate-600 leading-relaxed">
                Pick your starting workspace so RainMaker tailors your profile, matches, and outreach drafts. You can switch modes anytime from the left sidebar.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Customer Card */}
                <button
                  type="button"
                  onClick={() => handleSelectGoal('customer')}
                  className={`text-left p-5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                    selectedGoal === 'customer'
                      ? 'border-slate-900 bg-slate-50/70 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
                        selectedGoal === 'customer'
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}>
                        <Target className="w-4 h-4" />
                      </div>
                      {selectedGoal === 'customer' && (
                        <CheckCircle2 className="w-4 h-4 text-slate-900" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Customer Mode</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Find ideal B2B/B2C customers, extract your ICP & buyer personas, populate your Sales Pipeline, and draft outreach sequences.
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-medium text-slate-600 pt-2.5 border-t border-slate-200/70">
                    Start with domain, sales sheet, or division doc
                  </div>
                </button>

                {/* Capital Card */}
                <button
                  type="button"
                  onClick={() => handleSelectGoal('capital')}
                  className={`text-left p-5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                    selectedGoal === 'capital'
                      ? 'border-slate-900 bg-slate-50/70 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
                        selectedGoal === 'capital'
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}>
                        <Compass className="w-4 h-4" />
                      </div>
                      {selectedGoal === 'capital' && (
                        <CheckCircle2 className="w-4 h-4 text-slate-900" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Capital Mode</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Calibrate your fundraising thesis, score active institutional VCs, build your Fundraising CRM, and draft partner pitches.
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-medium text-slate-600 pt-2.5 border-t border-slate-200/70">
                    Start with domain, pitch deck, or executive summary
                  </div>
                </button>
              </div>

              {/* Entity Type Selector (Company vs Division / Business Unit vs Practice Group) */}
              <div className="pt-1 space-y-2">
                <label className="text-xs font-medium text-slate-700 block">
                  Profile scope
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'company' as EntityType, label: 'Full Company', icon: Building2 },
                    { id: 'business_unit' as EntityType, label: 'Division / BU', icon: Layers },
                    { id: 'practice_group' as EntityType, label: 'Practice Group', icon: Briefcase },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = entityType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEntityType(opt.id)}
                        className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct Shortcut for Lookup-Only Users */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-2 min-w-0">
                  <UserSearch className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Just need to look up a company or contact without setting up a pipeline?</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await completeTour();
                    navigate('/lookup');
                  }}
                  className="text-slate-900 hover:text-blue-600 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Open Lookup</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 2: ENTER DOMAIN OR UPLOAD DOCUMENT ================= */}
          {!showAutomatedRunner && activeStep === 1 && (
            <div className="space-y-5">
              <p className="text-sm text-slate-600 leading-relaxed">
                {isCapital
                  ? 'Enter your company domain name, upload a pitch deck or company document, or provide both. RainMaker extracts your profile automatically.'
                  : 'Enter your domain name, upload a sales sheet, pitch deck, or division document, or provide both. RainMaker builds your profile and ICP automatically.'}
              </p>

              {/* Domain Name Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-800 block">
                  Company or division domain name
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => {
                      setDomainInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="e.g. stripe.com, anduril.com, or yourcompany.io"
                    className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600 font-mono"
                  />
                  {domainInput && (
                    <button
                      type="button"
                      onClick={() => setDomainInput('')}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px bg-slate-200 flex-1" />
                <span className="font-medium">and / or upload a document</span>
                <div className="h-px bg-slate-200 flex-1" />
              </div>

              {/* Document Upload Dropzone */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.pptx,.ppt,.docx,.doc,.xlsx,.xls,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  if (e.target.files) {
                    handleFilesAdded(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files) {
                    handleFilesAdded(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`p-5 rounded-xl border-2 border-dashed transition-colors cursor-pointer text-center ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/50'
                    : 'border-slate-300 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-400'
                }`}
              >
                <div className="flex flex-col items-center gap-2 max-w-md mx-auto">
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Drop your {isCapital ? 'pitch deck or company brief' : 'sales sheet, pitch deck, or division doc'} here, or{' '}
                      <span className="text-blue-600 underline underline-offset-2">browse</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      PDF, PowerPoint (.pptx), Word (.docx), Excel, CSV, TXT, or images
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLoadSample();
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-blue-600" />
                    <span>
                      Load sample {isCapital ? 'pitch deck' : 'sales sheet'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Staged Documents List */}
              {documents.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-semibold">
                      Attached files ({documents.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setDocuments([])}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {documents.map((docItem) => (
                      <div
                        key={docItem.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="font-medium text-slate-900 truncate">{docItem.name}</span>
                          <span className="text-slate-400 font-mono shrink-0">
                            {formatFileSize(docItem.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDoc(docItem.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 3: STANDARD VS AUTOMATED EXPERIENCE ================= */}
          {!showAutomatedRunner && activeStep === 2 && (
            <div className="space-y-5">
              {/* Source Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-slate-900">
                    {isCapital ? 'Capital Mode' : 'Customer Mode'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="truncate">
                    {domainInput.trim() && documents.length > 0
                      ? `${domainInput.trim()} + ${documents.length} doc(s)`
                      : domainInput.trim()
                      ? domainInput.trim()
                      : documents.length > 0
                      ? documents.map((d) => d.name).join(', ')
                      : 'Manual setup'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="text-blue-600 hover:underline font-semibold cursor-pointer shrink-0"
                >
                  Change source
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Automated Experience (Recommended) */}
                <div className="p-5 rounded-xl border-2 border-slate-900 bg-slate-50/70 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                        <Zap className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-semibold text-emerald-700">
                        Recommended
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Automated Experience
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        RainMaker completes your entire setup automatically—stopping strictly before sending any outreach messages.
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Creates & saves your {isCapital ? 'company profile' : 'profile & ICP'}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          Finds ideal {isCapital ? 'active institutional investors' : 'target customer accounts'}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Adds top matches directly into your CRM pipeline</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>
                          {isCapital
                            ? 'Drafts outreach campaigns & battlecards (0 sent)'
                            : 'Aligns ICP buyer personas, runs account research, & drafts outreach (0 sent)'}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isRunningStandard || isRunningAutomated || !hasSourceInput}
                    onClick={() => triggerAutomatedFlow()}
                    className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Run Automated Setup</span>
                  </button>
                </div>

                {/* Standard Experience */}
                <div className="p-5 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center">
                      <SlidersHorizontal className="w-5 h-5" />
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Standard Experience
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        Extract your profile details first, then review, customize, and save every field manually at your own pace.
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>Pre-fills your profile form from your domain or doc</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>Review and edit every field before saving</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>Choose which {isCapital ? 'investors' : 'customers'} to add manually</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isRunningStandard || isRunningAutomated}
                    onClick={handleStandardExperience}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isRunningStandard ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Extracting Profile...</span>
                      </>
                    ) : (
                      <>
                        <span>Start Standard Setup</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Explicit Safety Guarantee */}
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong className="text-slate-800">Human-in-the-loop guarantee:</strong> Automated mode never sends emails, LinkedIn messages, or outreach on your behalf. Everything is staged as editable drafts in your CRM.
                </span>
              </div>
            </div>
          )}

          {/* ================= LIVE AUTOMATED RUNNER & COMPLETION ================= */}
          {showAutomatedRunner && (
            <div className="space-y-5">
              {/* Step Checklist */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {automationSteps.map((step, idx) => (
                  <div
                    key={step.id}
                    className={`px-4 py-3.5 flex items-start gap-3 transition-colors ${
                      step.status === 'running' ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {step.status === 'completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : step.status === 'running' ? (
                        <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                      ) : step.status === 'warning' ? (
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[10px] font-mono text-slate-400">
                          {idx + 1}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold ${
                          step.status === 'pending' ? 'text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                        {step.detail || step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Completion Summary Metrics */}
              {automationResult && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        Automated Workspace Ready
                      </span>
                      <span className="text-xs font-semibold text-emerald-800 font-mono tabular-nums">
                        0 Messages Sent
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900/90 leading-relaxed">
                      {automationResult.summaryHeadline}
                    </p>
                  </div>

                  {/* Clean Numeric Summary Strip */}
                  <div className={`grid bg-white border border-slate-200 rounded-xl divide-x divide-slate-200 overflow-hidden ${automationResult.mode === 'customer' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                    <div className="p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>Added to CRM</span>
                      </div>
                      <p className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                        {automationResult.crmAddedCount}
                      </p>
                    </div>
                    {automationResult.mode === 'customer' && (
                      <div className="p-3.5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                          <span>Personas & Briefs</span>
                        </div>
                        <p className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                          {Math.max(automationResult.personasAlignedCount || 0, automationResult.researchedAccountsCount || 0)}
                        </p>
                      </div>
                    )}
                    <div className="p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <MailCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>Draft Campaigns</span>
                      </div>
                      <p className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                        {automationResult.draftedCampaignsCount}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Swords className="w-3.5 h-3.5 text-slate-400" />
                        <span>Battlecards</span>
                      </div>
                      <p className="text-xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                        {automationResult.battlecardsCount}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          {!showAutomatedRunner ? (
            <>
              <div className="flex items-center gap-2">
                {activeStep > 0 ? (
                  <button
                    type="button"
                    onClick={() => goToStep(activeStep - 1)}
                    disabled={isRunningStandard}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={completeTour}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    Skip for now
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {activeStep < 2 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeStep === 1 && !hasSourceInput) {
                        setErrorMsg(
                          'Enter a domain name or upload a document to continue, or click "Skip to manual form" below.'
                        );
                        return;
                      }
                      setErrorMsg(null);
                      goToStep(activeStep + 1);
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : null}

                {activeStep === 1 && !hasSourceInput && (
                  <button
                    type="button"
                    onClick={async () => {
                      await completeTour();
                      navigate('/onboarding?new=true');
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
                  >
                    Skip to manual form
                  </button>
                )}
              </div>
            </>
          ) : automationResult ? (
            <>
              <button
                type="button"
                onClick={async () => {
                  await completeTour();
                  navigate('/onboarding');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                View Saved Profile
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await completeTour();
                    navigate('/battlecards');
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Battlecards
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await completeTour();
                    navigate('/crm');
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open CRM & Review Drafts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between text-xs text-slate-500">
              <span>Running real-time profile extraction, matching, and campaign drafting...</span>
              <span className="font-mono text-slate-400">0 messages sent</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
