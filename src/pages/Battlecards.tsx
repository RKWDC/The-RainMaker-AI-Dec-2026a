import React, { useState, useEffect } from 'react';
import { Link } from 'react-router';
import {
  Search,
  CheckCircle2,
  Zap,
  AlertTriangle,
  Loader2,
  Sparkles,
  Copy,
  Check,
  Trash2,
  RefreshCw,
  ShieldCheck,
  FolderLock,
  ExternalLink,
} from 'lucide-react';
import { useCompany } from '../lib/companyContext';
import { useAuth } from '../lib/auth';
import { useWorkspaceMode } from '../lib/workspaceModeContext';
import { saveCompanyVDRDocument } from '../lib/vdrStorage';
import { VDRDocument } from '../types/vdr';
import { 
  BattlecardData, 
  loadCompanyBattlecards, 
  saveCompanyBattlecards, 
  clearCompanyBattlecards,
  fetchCompanyBattlecardsFromFirestore 
} from '../lib/battlecardsStorage';

export type { BattlecardData };

export function resolveCompanyIndustry(company: any): string {
  if (!company) return 'Artificial Intelligence & Software';
  
  const nameLower = (company.name || '').toLowerCase();
  
  // High-priority company context to prevent cross-profile contamination
  if (nameLower.includes('foundrie')) {
    // Check if company has genuine non-cybersecurity sectors specified
    const rawSectors = Array.isArray(company.sectors) 
      ? company.sectors 
      : (typeof company.sectors === 'string' ? company.sectors.split(',') : []);
      
    const validFoundrieSectors = rawSectors
      .map((s: any) => (typeof s === 'string' ? s.trim() : ''))
      .filter((s: string) => Boolean(s) && !s.toLowerCase().includes('cyber') && !s.toLowerCase().includes('security'));
      
    if (validFoundrieSectors.length > 0) {
      return validFoundrieSectors.join(', ');
    }
    return 'Generative AI & AI Venture Studio';
  }
  
  if (nameLower.includes('eartha')) {
    return 'Climate Tech & Sustainable Intelligence';
  }

  // 1. Standard schema: sectors array
  if (Array.isArray(company.sectors) && company.sectors.length > 0 && company.sectors[0]) {
    const filtered = company.sectors.filter(Boolean);
    if (filtered.length > 0) return filtered.join(', ');
  }
  // 2. Direct string fields
  if (typeof company.industry === 'string' && company.industry.trim()) {
    return company.industry.trim();
  }
  if (typeof company.sector === 'string' && company.sector.trim()) {
    return company.sector.trim();
  }
  // 3. Alternative industries array
  if (Array.isArray(company.industries) && company.industries.length > 0 && company.industries[0]) {
    const filtered = company.industries.filter(Boolean);
    if (filtered.length > 0) return filtered.join(', ');
  }
  // 4. ICP target industries
  if (Array.isArray(company.icp?.targetIndustries) && company.icp.targetIndustries.length > 0) {
    const filtered = company.icp.targetIndustries.filter(Boolean);
    if (filtered.length > 0) return filtered.join(', ');
  }

  return 'Artificial Intelligence & Enterprise Software';
}

export function resolveCompanyThesis(company: any): string {
  if (!company) return 'Autonomous AI platforms and intelligent software workflows';
  
  const nameLower = (company.name || '').toLowerCase();
  if (nameLower.includes('foundrie')) {
    const desc = company.oneLineDescription || company.description || '';
    if (desc && !desc.toLowerCase().includes('cyber') && !desc.toLowerCase().includes('security')) {
      return desc.trim();
    }
    return 'Next-generation AI venture development and enterprise venture builder studio';
  }
  if (nameLower.includes('eartha')) {
    return 'Automated supply chain decarbonization and environmental intelligence SaaS';
  }

  if (typeof company.oneLineDescription === 'string' && company.oneLineDescription.trim()) {
    return company.oneLineDescription.trim();
  }
  if (typeof company.description === 'string' && company.description.trim()) {
    return company.description.trim();
  }
  if (typeof company.fullDescription === 'string' && company.fullDescription.trim()) {
    return company.fullDescription.slice(0, 160).trim();
  }
  return `${company.name || 'Enterprise'} software platform`;
}

export default function Battlecards() {
  const { activeCompany } = useCompany();
  const { user, isSuperAdmin } = useAuth();
  const { isCustomerMode, isGovernmentMode } = useWorkspaceMode();
  
  const [generationMode, setGenerationMode] = useState<'autogenerate' | 'manual'>('autogenerate');
  const [competitorInput, setCompetitorInput] = useState('');
  const [competitorCount, setCompetitorCount] = useState<number>(3);
  const [loading, setLoading] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [autoStep, setAutoStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedFullCard, setCopiedFullCard] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'autodiscovered' | 'manual'>('all');
  const [isSavingVDR, setIsSavingVDR] = useState(false);
  const [vdrSavedSuccess, setVdrSavedSuccess] = useState<string | null>(null);

  // Competitor discovery exhaustion & notification states
  const [isExhausted, setIsExhausted] = useState(false);
  const [exhaustedNotice, setExhaustedNotice] = useState<string | null>(null);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [recentlyAddedNames, setRecentlyAddedNames] = useState<Set<string>>(new Set());
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Initialize strictly scoped to current active company
  const [marketSummary, setMarketSummary] = useState<string | null>(() => {
    return loadCompanyBattlecards(activeCompany?.id, activeCompany?.name).marketSummary;
  });

  const [history, setHistory] = useState<BattlecardData[]>(() => {
    return loadCompanyBattlecards(activeCompany?.id, activeCompany?.name).cards;
  });

  const [activeCard, setActiveCard] = useState<BattlecardData | null>(() => {
    const initialCards = loadCompanyBattlecards(activeCompany?.id, activeCompany?.name).cards;
    return initialCards.length > 0 ? initialCards[0] : null;
  });

  // Synchronize battlecard state whenever the user switches active company profile
  useEffect(() => {
    setIsExhausted(false);
    setExhaustedNotice(null);
    setAddedNotice(null);
    setRecentlyAddedNames(new Set());
    setError(null);

    const loaded = loadCompanyBattlecards(activeCompany?.id, activeCompany?.name);
    setHistory(loaded.cards);
    setMarketSummary(loaded.marketSummary);
    setActiveCard(loaded.cards.length > 0 ? loaded.cards[0] : null);

    // If company is in Firestore, hydrate asynchronously
    if (activeCompany?.id) {
      fetchCompanyBattlecardsFromFirestore(activeCompany.id).then((cloudData) => {
        if (cloudData && Array.isArray(cloudData.cards) && cloudData.cards.length > 0) {
          const cNameLower = (activeCompany?.name || '').toLowerCase();
          const cloudText = JSON.stringify(cloudData.cards).toLowerCase();
          // Safety check against cross-profile contamination
          if (!cNameLower.includes('eartha') && cloudText.includes('eartha')) {
            return;
          }
          setHistory(cloudData.cards);
          if (cloudData.marketSummary) setMarketSummary(cloudData.marketSummary);
          setActiveCard(cloudData.cards[0]);
          saveCompanyBattlecards(activeCompany.id, cloudData.cards, cloudData.marketSummary);
        }
      }).catch(err => console.warn('[Battlecards] Could not hydrate from Firestore:', err));
    }
  }, [activeCompany?.id, activeCompany?.name]);

  // Keep activeCard synchronized with current history
  useEffect(() => {
    if (!activeCard && history.length > 0) {
      setActiveCard(history[0]);
    } else if (activeCard && !history.some(c => c.competitorName.toLowerCase() === activeCard.competitorName.toLowerCase())) {
      setActiveCard(history.length > 0 ? history[0] : null);
    }
  }, [history, activeCard]);

  // Handle manual generation for a specific competitor
  const generateManualBattlecard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!competitorInput.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/battlecards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          competitorName: competitorInput.trim(),
          companyContext: activeCompany?.oneLineDescription || activeCompany?.fullDescription || 'A fast-growing enterprise startup'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate battlecard. Please check your network or try again.');
      }

      const data: BattlecardData = await response.json();
      data.autoDiscovered = false;
      data.companyId = activeCompany?.id;
      data.companyName = activeCompany?.name;
      setActiveCard(data);
      setHistory(prev => {
        const updated = [data, ...prev.filter(c => c.competitorName.toLowerCase() !== data.competitorName.toLowerCase())];
        saveCompanyBattlecards(activeCompany?.id, updated, marketSummary);
        return updated;
      });
      setCompetitorInput('');
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred while generating the battlecard.');
    } finally {
      setLoading(false);
    }
  };

  // Handle autonomous competitor discovery and generation (No prior research required)
  // Can be pressed multiple times to append newly discovered competitors until the market is exhausted
  const handleAutoDiscoverCompetitors = async (forceRescan: boolean = false) => {
    setAutoLoading(true);
    setError(null);
    setAddedNotice(null);
    if (forceRescan) {
      setIsExhausted(false);
      setExhaustedNotice(null);
    }

    const companyName = activeCompany?.name || 'Company Profile';
    const companyIndustry = resolveCompanyIndustry(activeCompany);
    const companyThesis = resolveCompanyThesis(activeCompany);

    const currentCount = history.length;
    setAutoStep(
      currentCount === 0
        ? `Analyzing category landscape for ${companyName}...`
        : `Scanning market for new & unmapped competitors (Excluding ${currentCount} existing)...`
    );

    const stepTimer1 = setTimeout(() => {
      setAutoStep(
        currentCount === 0
          ? 'Uncovering direct competitors and emerging challengers...'
          : 'Searching for indirect rivals, adjacent incumbents, and emerging startups...'
      );
    }, 2800);

    const stepTimer2 = setTimeout(() => {
      setAutoStep('Synthesizing offensive battlecards and objection handling scripts...');
    }, 5600);

    try {
      const response = await fetch('/api/battlecards/auto-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          industry: companyIndustry,
          description: companyThesis,
          fullDescription: activeCompany?.fullDescription || '',
          icpData: activeCompany?.icp,
          count: competitorCount,
          existingCompetitors: history.map(c => c.competitorName)
        })
      });

      if (!response.ok) {
        throw new Error('Failed to auto-discover competitors. Please try again.');
      }

      const data = await response.json();
      
      if (data.marketSummary) {
        setMarketSummary(data.marketSummary);
      }

      // Check if exhausted or no competitors returned
      if (data.exhausted || !Array.isArray(data.battlecards) || data.battlecards.length === 0) {
        setIsExhausted(true);
        const reason = data.exhaustedReason || `All direct, indirect, and adjacent competitors for ${activeCompany?.name || 'your company'} have been discovered (${history.length} competitors mapped).`;
        setExhaustedNotice(reason);
        return;
      }

      // Filter out any duplicates against existing history (case-insensitive deduplication)
      const existingNames = new Set(history.map(c => c.competitorName.toLowerCase().trim()));
      const genuinelyNewCards: BattlecardData[] = data.battlecards
        .filter((c: any) => !existingNames.has((c.competitorName || '').toLowerCase().trim()))
        .map((c: any) => ({
          ...c,
          autoDiscovered: true,
          companyId: activeCompany?.id,
          companyName: activeCompany?.name
        }));

      if (genuinelyNewCards.length === 0) {
        setIsExhausted(true);
        setExhaustedNotice(
          data.exhaustedReason || `All direct and indirect competitors for ${activeCompany?.name || 'your company'} have already been added to your matrix (${history.length} total).`
        );
        return;
      }

      // APPEND new cards to existing history without replacing existing cards!
      const updated = [...history, ...genuinelyNewCards];
      setHistory(updated);
      saveCompanyBattlecards(activeCompany?.id, updated, data.marketSummary || marketSummary);

      // Select the first newly added competitor
      setActiveCard(genuinelyNewCards[0]);

      // Highlight the newly added cards
      setRecentlyAddedNames(new Set(genuinelyNewCards.map(c => c.competitorName.toLowerCase().trim())));

      // If backend signaled saturation
      if (data.exhausted) {
        setIsExhausted(true);
        setExhaustedNotice(data.exhaustedReason || `All direct and indirect competitors have now been fully mapped (${updated.length} total).`);
      } else {
        setIsExhausted(false);
      }

      setAddedNotice(
        `Added ${genuinelyNewCards.length} new competitor card${genuinelyNewCards.length > 1 ? 's' : ''}: ${genuinelyNewCards.map(c => c.competitorName).join(', ')}. Matrix now contains ${updated.length} competitors.`
      );
    } catch (err: any) {
      setError(err.message || 'Auto-discovery encountered an issue.');
    } finally {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setAutoLoading(false);
      setAutoStep('');
    }
  };

  const handleClearAll = () => {
    setHistory([]);
    setActiveCard(null);
    setMarketSummary(null);
    setIsExhausted(false);
    setExhaustedNotice(null);
    setAddedNotice(null);
    setRecentlyAddedNames(new Set());
    setShowClearConfirm(false);
    clearCompanyBattlecards(activeCompany?.id);
  };

  const handleCopyObjectionResponse = (response: string, index: number) => {
    navigator.clipboard.writeText(response);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleCopyFullBattlecard = () => {
    if (!activeCard) return;
    const text = `COMPETITOR BATTLECARD: ${activeCard.competitorName}
Threat Level: ${activeCard.threatLevel || 'Direct'}
Market Position: ${activeCard.marketPosition || 'Competitor'}
One-Liner: ${activeCard.oneLiner}
Pricing: ${activeCard.pricing}

THEIR STRENGTHS:
${activeCard.strengths.map(s => `• ${s}`).join('\n')}

THEIR WEAKNESSES:
${activeCard.weaknesses.map(w => `• ${w}`).join('\n')}

HOW WE WIN (OUR ADVANTAGE):
${activeCard.ourAdvantage}

OBJECTION HANDLING SCRIPTS:
${activeCard.objections.map(o => `Q: "${o.objection}"\nA: ${o.response}`).join('\n\n')}`;

    navigator.clipboard.writeText(text);
    setCopiedFullCard(true);
    setTimeout(() => setCopiedFullCard(false), 2000);
  };

  const buildVDRDocForBattlecard = (card: BattlecardData): VDRDocument => {
    const cName = activeCompany?.name || 'Our Company';
    return {
      id: `vdr-battlecard-${Date.now()}-${card.competitorName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      companyId: activeCompany?.id || 'company-apex-demo',
      title: `Competitive Battlecard: ${card.competitorName} vs ${cName}`,
      description: `Executive competitive intelligence, objection handling scripts, and differentiation moats against ${card.competitorName}.`,
      category: 'diligence',
      fileType: 'slides',
      fileName: `Battlecard_${card.competitorName.replace(/\s+/g, '_')}.slides`,
      fileSize: '1.4 MB',
      version: '1.0',
      pageCount: 5,
      uploadedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      confidentialityLevel: 'Confidential',
      slides: [
        {
          slideNumber: 1,
          title: `${card.competitorName} vs ${cName}`,
          subtitle: card.oneLiner,
          slideType: 'competition',
          mockVisualType: 'hero',
          keyHighlights: [
            `Threat Classification: ${card.threatLevel || 'Direct Competitor'}`,
            `Market Position: ${card.marketPosition || 'Category Rival'}`,
            `Pricing Structure: ${card.pricing}`,
            `Core Differentiating Moat: ${card.ourAdvantage}`
          ],
          metrics: [
            { label: 'Threat Level', value: card.threatLevel || 'Direct' },
            { label: 'Pricing Index', value: card.pricing.slice(0, 14) },
            { label: 'Objection Tracks', value: `${card.objections.length} Scripts` }
          ],
          speakerNotes: `Executive positioning: Anchor firmly on our sustainable advantage: ${card.ourAdvantage}`
        },
        {
          slideNumber: 2,
          title: 'Competitor Claims & Strengths',
          subtitle: 'What enterprise buyers hear from their sales reps & marketing',
          slideType: 'solution',
          mockVisualType: 'problem_grid',
          keyHighlights: card.strengths.map((s, idx) => `Claim ${idx + 1}: ${s}`),
          speakerNotes: 'Acknowledge genuine strengths to build buyer trust before pivoting to architectural limitations.'
        },
        {
          slideNumber: 3,
          title: 'Known Vulnerabilities & Technical Debt',
          subtitle: 'Verified operational gaps where this competitor falters in production',
          slideType: 'problem',
          mockVisualType: 'diagram',
          keyHighlights: card.weaknesses.map((w, idx) => `Vulnerability ${idx + 1}: ${w}`),
          speakerNotes: 'Highlight that their legacy architecture creates risk for enterprise scaling and compliance.'
        },
        {
          slideNumber: 4,
          title: 'Battle-Tested Objection Handling Scripts',
          subtitle: 'Prescriptive talk-tracks to re-anchor buyer evaluation criteria',
          slideType: 'solution',
          mockVisualType: 'table',
          keyHighlights: card.objections.map(obj => `Buyer: "${obj.objection}" ➔ Rebuttal: ${obj.response}`),
          speakerNotes: 'Use these scripts to shift conversations from price or familiarity to ROI and risk elimination.'
        },
        {
          slideNumber: 5,
          title: `Our Winning Moat vs ${card.competitorName}`,
          subtitle: activeCompany?.icp?.coreValueProposition || activeCompany?.oneLineDescription || 'Defensible architectural superiority',
          slideType: 'business_model',
          mockVisualType: 'metrics_grid',
          keyHighlights: [
            `Core Moat: ${card.ourAdvantage}`,
            'Sovereign Architecture: Built natively for enterprise security, air-gapped VPCs, and compliance.',
            'Deployment Velocity: Time to initial value under 48 hours.'
          ],
          metrics: [
            { label: 'Target Win Rate', value: '70%+', change: 'vs Rival' },
            { label: 'Deal Velocity', value: '<45 Days', subtext: 'Accelerated' }
          ],
          speakerNotes: 'Conclude with customer testimonials and third-party benchmark proof points.'
        }
      ]
    };
  };

  const handleSaveToVDR = async (card: BattlecardData) => {
    setIsSavingVDR(true);
    try {
      const doc = buildVDRDocForBattlecard(card);
      await saveCompanyVDRDocument(activeCompany?.id || 'company-apex-demo', doc);
      setVdrSavedSuccess(`Battlecard for ${card.competitorName} saved to Data Room!`);
      setTimeout(() => setVdrSavedSuccess(null), 6000);
    } catch (err) {
      console.error('Failed to export battlecard to VDR:', err);
      setError('Could not export to Data Room. Please try again.');
    } finally {
      setIsSavingVDR(false);
    }
  };

  const handleSaveAllToVDR = async () => {
    if (history.length === 0) return;
    setIsSavingVDR(true);
    try {
      const companyId = activeCompany?.id || 'company-apex-demo';
      for (const card of history) {
        const doc = buildVDRDocForBattlecard(card);
        await saveCompanyVDRDocument(companyId, doc);
      }
      setVdrSavedSuccess(`All ${history.length} battlecards exported to Data Room under Diligence Collateral!`);
      setTimeout(() => setVdrSavedSuccess(null), 7000);
    } catch (err) {
      console.error('Failed to export all battlecards to VDR:', err);
      setError('Could not export all battlecards to Data Room.');
    } finally {
      setIsSavingVDR(false);
    }
  };

  const handleDeleteCard = (cardToDelete: BattlecardData) => {
    const updated = history.filter(c => c.competitorName !== cardToDelete.competitorName);
    setHistory(updated);
    saveCompanyBattlecards(activeCompany?.id, updated, marketSummary);
    if (activeCard?.competitorName === cardToDelete.competitorName) {
      setActiveCard(updated.length > 0 ? updated[0] : null);
    }
  };

  const filteredHistory = history.filter(c => {
    if (historyFilter === 'autodiscovered') return c.autoDiscovered;
    if (historyFilter === 'manual') return !c.autoDiscovered;
    return true;
  });

  const companyName = activeCompany?.name || 'Company Profile';
  const companyIndustry = resolveCompanyIndustry(activeCompany);
  const companyThesis = resolveCompanyThesis(activeCompany);

  const modeLabel = isGovernmentMode
    ? 'RFP & Defense Moats'
    : isCustomerMode
    ? 'GTM & Sales'
    : 'Investor Diligence';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Unified Light Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 truncate">
            {isGovernmentMode ? 'RFP Battlecards & Moats' : 'Competitive Battlecards'}
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5 flex-wrap">
            <span className={isGovernmentMode ? 'font-medium text-amber-700' : 'font-medium text-indigo-700'}>
              {modeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">{companyName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-md">{companyIndustry}</span>
          </div>
        </div>

        {/* Clean Single-Line Mode Switcher + Copy Action */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              id="battlecard-mode-autogenerate-tab"
              onClick={() => setGenerationMode('autogenerate')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                generationMode === 'autogenerate'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Auto-Discover
            </button>
            <button
              type="button"
              id="battlecard-mode-manual-tab"
              onClick={() => setGenerationMode('manual')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                generationMode === 'manual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual Search
            </button>
          </div>

          {activeCard && (
            <button
              type="button"
              onClick={handleCopyFullBattlecard}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedFullCard ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-semibold">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy Battlecard</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Generation Controls — Clean Light Surface */}
      <div>
        {generationMode === 'autogenerate' ? (
          <div className="bg-white rounded-xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="max-w-2xl min-w-0">
                <h2 className="text-base font-semibold text-slate-900 tracking-tight">
                  Auto-discover competitors for {companyName}
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Uncover direct rivals and emerging challengers from your sector and thesis, then build offensive battlecards and objection-handling scripts automatically.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{companyIndustry}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-lg text-slate-500">“{companyThesis}”</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
                  <label htmlFor="battlecard-competitor-count" className="text-slate-500 whitespace-nowrap">
                    Count:
                  </label>
                  <select
                    id="battlecard-competitor-count"
                    value={competitorCount}
                    onChange={(e) => setCompetitorCount(Number(e.target.value))}
                    disabled={autoLoading}
                    className="bg-transparent text-slate-900 font-medium focus:outline-none cursor-pointer"
                  >
                    <option value={3}>3 Competitors</option>
                    <option value={4}>4 Competitors</option>
                    <option value={5}>5 Competitors</option>
                  </select>
                </div>

                <button
                  type="button"
                  id="auto-discover-battlecards-btn"
                  onClick={() => handleAutoDiscoverCompetitors(false)}
                  disabled={autoLoading || isExhausted}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isExhausted
                      ? 'bg-emerald-600 cursor-default'
                      : isGovernmentMode
                      ? 'bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 disabled:cursor-not-allowed'
                      : 'bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed'
                  }`}
                >
                  {autoLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Discovering Rivals...</span>
                    </>
                  ) : isExhausted ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span className="tabular-nums">All Competitors Mapped ({history.length})</span>
                    </>
                  ) : history.length > 0 ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="tabular-nums">Add {competitorCount} More ({history.length} mapped)</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="tabular-nums">Generate {competitorCount} Battlecards</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {addedNotice && (
              <div className="px-4 py-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between gap-3 text-indigo-900 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>{addedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAddedNotice(null)}
                  className="text-indigo-700 hover:text-indigo-900 font-medium cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            )}

            {exhaustedNotice && (
              <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-900 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold tabular-nums">
                    Competitive landscape mapped ({history.length} rivals).
                  </span>{' '}
                  <span className="text-emerald-800">{exhaustedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleAutoDiscoverCompetitors(true)}
                  disabled={autoLoading}
                  className="px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 rounded-lg font-medium transition-colors inline-flex items-center gap-1.5 border border-emerald-200 cursor-pointer whitespace-nowrap shrink-0"
                  title="Run a deeper scan to discover niche or indirect alternatives"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Deep Scan Niche Rivals</span>
                </button>
              </div>
            )}

            {autoLoading && (
              <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-slate-700 text-xs">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                <span>{autoStep || 'Scanning competitive landscape...'}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="max-w-2xl">
              <h2 className="font-semibold text-slate-900 text-base">Search for a specific competitor</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter any rival company name to generate differentiation moats and objection-handling scripts for {companyName}.
              </p>
            </div>

            <form onSubmit={generateManualBattlecard} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  type="text"
                  id="manual-competitor-input"
                  value={competitorInput}
                  onChange={(e) => setCompetitorInput(e.target.value)}
                  placeholder="Enter competitor name (e.g., Guardrails AI, Lakera, Palo Alto Networks)..."
                  className="block w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors text-sm"
                  disabled={loading}
                />
              </div>
              <button
                type="submit"
                id="manual-generate-battlecard-btn"
                disabled={loading || !competitorInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>Generate Battlecard</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
              <span>Quick fill:</span>
              {['Guardrails AI', 'Lakera AI', 'Protect AI', 'Robust Intelligence'].map((comp) => (
                <button
                  key={comp}
                  type="button"
                  onClick={() => setCompetitorInput(comp)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors text-xs cursor-pointer whitespace-nowrap"
                >
                  {comp}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Market Category Overview & Quick Competitor Switcher */}
      {marketSummary && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-slate-900">Category Landscape Summary</h2>
            <span className="text-xs text-slate-500 tabular-nums">{history.length} competitors mapped</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {marketSummary}
          </p>

          {history.length > 0 && (
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
              {history.map((card, idx) => {
                const isSelected = activeCard?.competitorName === card.competitorName;
                const isRecentlyAdded = recentlyAddedNames.has(card.competitorName.toLowerCase().trim());
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveCard(card)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{card.competitorName}</span>
                    {isRecentlyAdded && (
                      <span className={isSelected ? 'text-emerald-300 font-semibold' : 'text-emerald-700 font-semibold'}>
                        · New
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Active Battlecard Dossier — Calm Light Surface */}
      {activeCard ? (
        <div className="space-y-6">
          {/* Competitor Header Card */}
          <section className="bg-white rounded-xl p-6 border border-slate-200 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                  <span className="font-medium text-indigo-700">
                    {activeCard.threatLevel || 'Direct Competitor'}
                  </span>
                  {activeCard.marketPosition && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeCard.marketPosition}</span>
                    </>
                  )}
                  {activeCard.autoDiscovered && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Auto-discovered</span>
                    </>
                  )}
                  {activeCard.pricing && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Pricing: {activeCard.pricing}</span>
                    </>
                  )}
                </div>

                <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
                  {activeCard.competitorName}
                </h2>
                <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                  {activeCard.oneLiner}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => handleSaveToVDR(activeCard)}
                    disabled={isSavingVDR}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    title="Export this battlecard as an executive diligence memo & slides to the Data Room"
                  >
                    {isSavingVDR ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderLock className="w-3.5 h-3.5" />}
                    <span>Save to Data Room</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyFullBattlecard}
                  className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg transition-colors text-xs font-medium inline-flex items-center gap-1.5 border border-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                  title="Copy full battlecard"
                >
                  {copiedFullCard ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{copiedFullCard ? 'Copied' : 'Copy All'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteCard(activeCard)}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-slate-200 hover:border-rose-200 cursor-pointer shrink-0"
                  title="Remove battlecard"
                  aria-label={`Remove ${activeCard.competitorName} battlecard`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* VDR Export Confirmation Strip */}
          {isSuperAdmin && vdrSavedSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{vdrSavedSuccess}</span>
              </div>
              <Link
                to="/dataroom"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900 shrink-0 whitespace-nowrap"
              >
                <span>Open Data Room</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Strengths & Weaknesses — Flat Single-Elevation Split */}
          <section className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-px overflow-hidden">
            <div className="bg-white p-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Their Strengths</h3>
                <span className="text-xs text-slate-400">What buyers hear</span>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                {activeCard.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-emerald-600 font-semibold shrink-0" aria-hidden="true">+</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white p-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Their Weaknesses</h3>
                <span className="text-xs text-rose-600">Where they falter</span>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                {activeCard.weaknesses.map((w, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-rose-600 font-semibold shrink-0" aria-hidden="true">−</span>
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* How We Win (Our Advantage) */}
          <section className="bg-indigo-50/50 rounded-xl p-6 border border-indigo-200/80 space-y-2">
            <h3 className="text-sm font-semibold text-indigo-950">
              How {companyName} Wins
            </h3>
            <p className="text-sm sm:text-base text-slate-800 leading-relaxed">
              {activeCard.ourAdvantage}
            </p>
          </section>

          {/* Objection Handling Scripts — Clean Single-Elevation List */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Objection Handling Scripts
              </h3>
              <span className="text-xs text-slate-500">
                Tactical responses when {activeCard.competitorName} comes up in diligence or sales calls
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {activeCard.objections.map((obj, i) => (
                <div
                  key={i}
                  className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="md:col-span-4 space-y-1">
                    <div className="text-xs font-medium text-slate-400">Buyer or investor asks</div>
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">
                      “{obj.objection}”
                    </p>
                  </div>

                  <div className="md:col-span-8 space-y-1.5 md:border-l md:border-slate-100 md:pl-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-indigo-700">Recommended response</span>
                      <button
                        type="button"
                        onClick={() => handleCopyObjectionResponse(obj.response, i)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedIndex === i ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {obj.response}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-14 px-6 bg-white rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">No Battlecards Yet</h3>
          <p className="text-slate-500 text-xs max-w-md mx-auto leading-relaxed">
            Automatically discover your direct competitors based on {companyName}’s profile, or switch to Manual Search to evaluate a specific rival.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleAutoDiscoverCompetitors(false)}
              disabled={autoLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Discover Competitors for {companyName}</span>
            </button>
          </div>
        </div>
      )}

      {/* Saved Battlecard Library */}
      {history.length > 0 && (
        <section className="pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-900 tabular-nums">
                Saved Battlecard Library ({history.length})
              </h3>
              {isExhausted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-medium">Fully mapped</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {showClearConfirm ? (
                <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg text-xs">
                  <span className="text-rose-800 font-medium">Clear all cards?</span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-2 py-0.5 bg-rose-600 text-white rounded font-semibold hover:bg-rose-700 transition-colors cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="px-2.5 py-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Matrix</span>
                </button>
              )}

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={handleSaveAllToVDR}
                  disabled={isSavingVDR || history.length === 0}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg font-medium text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  title="Export all saved battlecards into the Data Room"
                >
                  {isSavingVDR ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderLock className="w-3.5 h-3.5 text-slate-400" />}
                  <span className="tabular-nums">Export All to Data Room ({history.length})</span>
                </button>
              )}

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('all')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    historyFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({history.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('autodiscovered')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    historyFilter === 'autodiscovered' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Auto ({history.filter((c) => c.autoDiscovered).length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('manual')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    historyFilter === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual ({history.filter((c) => !c.autoDiscovered).length})
                </button>
              </div>
            </div>
          </div>

          <div className="bg-slate-200 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px overflow-hidden">
            {filteredHistory.map((h, i) => {
              const isSelected = activeCard?.competitorName === h.competitorName;
              const isRecentlyAdded = recentlyAddedNames.has(h.competitorName.toLowerCase().trim());
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveCard(h)}
                  className={`p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isSelected ? 'bg-indigo-50/60' : 'bg-white hover:bg-slate-50/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 text-sm truncate">
                        {h.competitorName}
                      </span>
                      {isRecentlyAdded && (
                        <span className="text-[11px] font-semibold text-emerald-700 shrink-0">New</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mt-1">
                      {h.oneLiner}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                    {h.threatLevel && <span className="text-slate-600 font-medium">{h.threatLevel}</span>}
                    {h.threatLevel && <span aria-hidden="true">·</span>}
                    <span className="tabular-nums">{h.objections.length} scripts</span>
                    {h.autoDiscovered && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Auto</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
