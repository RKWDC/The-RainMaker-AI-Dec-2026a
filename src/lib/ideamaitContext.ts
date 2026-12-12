import { Company, Investor, LinkedInConnection, CustomerAccount } from '../types';
import { loadCompanyVDRDocuments } from './vdrStorage';
import { loadUserLinkedInConnections } from './linkedInUtils';
import { DEMO_COMPANY, getStoredDemoCompany } from './demoData';
import { getStoredCompanyAccounts } from './customerAccountStorage';
import { getMigratedStorageItem } from './storageMigration';
import { loadCompanyBattlecards } from './battlecardsStorage';

export interface IdeamaitContextSummary {
  companyName: string;
  stage: string;
  currentRoundTarget: number;
  capitalRaised: number;
  sectors: string[];
  gtmModel: 'B2B' | 'B2C' | 'Hybrid';
  targetAcv: number;
  hasPitchDeck: boolean;
  pitchDeckTitle?: string;
  pitchDeckSlideCount: number;
  shortlistedInvestorsCount: number;
  customerAccountsCount: number;
  totalPipelineAcv: number;
  competitorsAnalyzedCount: number;
  teamConnectionsCount: number;
  workspaceMode: 'capital' | 'customer';
}

export interface IdeamaitContextResult {
  formattedContext: string;
  summary: IdeamaitContextSummary;
  quickPrompts: string[];
}

/**
 * Gathers and formats all internal platform-generated data for Ideamait AI advisor.
 * This gives Ideamait full visibility into the company's real-time state:
 * Profile, ICP targeting, VDR Pitch Deck & AI Review, Fundraising Pipeline,
 * Customer Accounts & Sales Pipeline, Battlecards, and Team Network.
 */
export async function buildIdeamaitCompanyContext(
  company: Company | null | undefined,
  workspaceMode: 'capital' | 'customer' = 'customer',
  userId?: string
): Promise<IdeamaitContextResult> {
  // 1. Resolve active company with fallbacks
  const activeComp: Company = company || getStoredDemoCompany() || DEMO_COMPANY;
  const icp = activeComp.icp || DEMO_COMPANY.icp;
  const companyId = activeComp.id || 'default';

  // 2. Fetch VDR documents & primary pitch deck
  let vdrDocuments = [];
  try {
    vdrDocuments = await loadCompanyVDRDocuments(companyId);
  } catch (err) {
    console.warn('[Ideamait Context] Could not load VDR documents:', err);
  }

  const primaryDeck = vdrDocuments.find(d => d.isPrimaryPitchDeck) || vdrDocuments[0];
  const primaryAiReview = primaryDeck?.aiReview;
  const primarySlides = primaryDeck?.slides || [];

  // Extract key metrics from slides
  const slideMetrics: string[] = [];
  primarySlides.forEach(s => {
    if (s.metrics && s.metrics.length > 0) {
      s.metrics.forEach(m => {
        slideMetrics.push(`${m.label}: ${m.value}${m.change ? ` (${m.change})` : ''}${m.subtext ? ` [${m.subtext}]` : ''}`);
      });
    }
  });

  // 3. Customer Accounts & Sales Pipeline
  const customerAccounts: CustomerAccount[] = getStoredCompanyAccounts(activeComp.id, activeComp.name);

  const accountsByStage: Record<string, number> = {};
  let totalPipelineAcv = 0;
  let closedWonAcv = 0;

  customerAccounts.forEach((acc: any) => {
    const stage = acc.pipelineStage || 'Lead';
    accountsByStage[stage] = (accountsByStage[stage] || 0) + 1;
    const val = Number(acc.estimatedAcv) || 0;
    if (stage === 'Closed Won') {
      closedWonAcv += val;
    } else if (stage !== 'Disqualified') {
      totalPipelineAcv += val;
    }
  });

  // 4. Battlecards & Competitors
  let battlecards: any[] = [];
  try {
    const companyCards = loadCompanyBattlecards(activeComp?.id, activeComp?.name);
    battlecards = companyCards.cards;
  } catch (e) {
    console.warn('[Ideamait Context] Could not load company battlecards:', e);
  }

  // 5. LinkedIn Network Connections
  let connections: LinkedInConnection[] = [];
  if (userId) {
    try {
      connections = await loadUserLinkedInConnections(userId);
    } catch (e) {
      console.warn('[Ideamait Context] Could not load LinkedIn connections:', e);
    }
  }

  // 6. Fundraising Pipeline
  const shortlistedCount = activeComp.shortlistedInvestors?.length || 0;
  const pipelineStages = activeComp.pipelineStages || {};
  const investorStagesCount: Record<string, number> = {};
  Object.values(pipelineStages).forEach(st => {
    investorStagesCount[st] = (investorStagesCount[st] || 0) + 1;
  });

  // 7. Format currency helpers
  const formatCurrency = (val?: number) => {
    if (!val) return '$0';
    if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
    return `$${val.toLocaleString()}`;
  };

  // Build the structured Markdown text for LLM Context
  let context = `=== PLATFORM COMPANY INTELLIGENCE FOR IDEAMAIT ===\n\n`;

  context += `## 1. ACTIVE COMPANY PROFILE
- Company Name: ${activeComp.name}
- Stage: ${activeComp.stage || 'Seed'}
- Headquarters: ${activeComp.headquarters || 'Mid-Atlantic (DMV)'}
- Sectors / Verticals: ${activeComp.sectors?.join(', ') || 'Enterprise SaaS, AI'}
- Capital Raised To Date: ${formatCurrency(activeComp.capitalRaised)}
- Current Round Target: ${formatCurrency(activeComp.currentRoundTarget)}
- Website: ${activeComp.website || 'N/A'}
- One-Line Value Proposition: "${activeComp.oneLineDescription || 'N/A'}"
- Executive Overview / Problem & Thesis:
  ${activeComp.fullDescription || 'N/A'}\n\n`;

  if (icp) {
    context += `## 2. IDEAL CUSTOMER PROFILE (ICP) & GTM CONFIGURATION
- GTM Model: ${icp.gtmModel || 'B2B'}
- Target Industries: ${icp.targetIndustries?.join(', ') || 'Enterprise Software'}
- Target Account Sizes: ${icp.companySizes?.join(', ') || '51-200, 201-1000'}
- Target Annual Contract Value (ACV): ${formatCurrency(icp.targetACV)}
- Expected Sales Cycle: ${icp.salesCycleMonths || 3} months
- Core Value Proposition: "${icp.coreValueProposition || activeComp.oneLineDescription || 'High-efficiency enterprise platform'}"
- Pain Points Solved:
${icp.painPointsSolved?.map(p => `  * ${p}`).join('\n') || '  * Regulatory compliance and model latency'}
- Tech Stack Compatibility / Dependencies: ${icp.techStackDependencies?.join(', ') || 'AWS, Kubernetes, Snowflake'}
- Buying Signals Monitored: ${icp.willingnessToPaySignals?.join(', ') || 'Hiring surges, executive turnover, tech adoption'}
- Target Buyer Personas:
${icp.targetBuyerPersonas?.map(b => `  * ${b.title} (${b.department} - ${b.seniority}): Pains: ${b.corePains || 'N/A'} | Focus: ${b.keyResponsibilities || 'N/A'}`).join('\n') || '  * VP Engineering & CISO'}\n\n`;

    if (icp.gtmModel === 'B2C' || icp.gtmModel === 'Hybrid') {
      context += `## 2B. B2C CONSUMER TARGETING
- Target Average Order Value (AOV): ${formatCurrency(icp.targetAOV)} | Target LTV: ${formatCurrency(icp.targetLTV)}
- Target Demographics: ${icp.b2cDemographics?.ageRange || '25-45'}, ${icp.b2cDemographics?.incomeLevel || '$75k+'}
- Acquisition Channels: ${icp.b2cAcquisitionChannels?.join(', ') || 'Direct, Paid Social, SEO'}
- Buying Triggers: ${icp.b2cBuyingTriggers?.join(', ') || 'Life transitions, seasonal needs'}\n\n`;
    }
  }

  if (primaryDeck) {
    context += `## 3. VIRTUAL DATA ROOM (VDR) & PITCH MATERIALS
- Primary Pitch Presentation: "${primaryDeck.title}" (Version: ${primaryDeck.version || 'v1.0'}, ${primarySlides.length} slides)
- Deck Description: ${primaryDeck.description || 'Enterprise investment presentation'}
- Traction & Operational Metrics Tracked in Deck:
${slideMetrics.length > 0 ? slideMetrics.map(m => `  * ${m}`).join('\n') : '  * Top decile ARR growth and enterprise retention'}`;

    if (primaryAiReview) {
      context += `\n- AI Pitch Deck Evaluation Score: ${primaryAiReview.overallScore || 88}/100
- Pitch Strengths:
${primaryAiReview.strengths?.map(s => `  * ${s.title}: ${s.description}`).join('\n')}
- Diligence Questions Expected from Lead Investors:
${primaryAiReview.toughQuestionsExpected?.map(q => `  * [${q.category}] ${q.question} (Suggested response: ${q.recommendedResponseAngle})`).join('\n')}
- Recommended Talking Points:
${primaryAiReview.talkingPoints?.map(t => `  * ${t}`).join('\n')}`;
    }

    const otherDocs = vdrDocuments.filter(d => !d.isPrimaryPitchDeck);
    if (otherDocs.length > 0) {
      context += `\n- Additional Data Room Collateral: ${otherDocs.map(d => `${d.title} (${d.category})`).join(', ')}`;
    }
    context += `\n\n`;
  }

  context += `## 4. FUNDRAISING CRM PIPELINE
- Shortlisted Investors in Pipeline: ${shortlistedCount} funds
- Stage Distribution: ${Object.entries(investorStagesCount).map(([stage, count]) => `${stage}: ${count}`).join(', ') || 'Leads: ' + shortlistedCount}\n\n`;

  context += `## 5. CUSTOMER ACCOUNTS & SALES CRM PIPELINE
- Active Accounts Tracked: ${customerAccounts.length}
- Total Unweighted Pipeline ACV: ${formatCurrency(totalPipelineAcv)}
- Closed Won ACV: ${formatCurrency(closedWonAcv)}
- Pipeline Stage Breakdown: ${Object.entries(accountsByStage).map(([stage, count]) => `${stage}: ${count}`).join(', ')}
- Priority Accounts in Evaluation:
${customerAccounts.slice(0, 5).map((a: any) => `  * ${a.name} (${a.industry || 'Tech'}, ${a.companySize || 'Enterprise'}): Stage: ${a.pipelineStage || 'Lead'}, ACV: ${formatCurrency(a.estimatedAcv || 0)}, Active Signals: ${a.signals?.length || 0}`).join('\n')}\n\n`;

  if (battlecards.length > 0) {
    context += `## 6. COMPETITOR BATTLECARDS & DEFENSIVE MOATS
${battlecards.map(b => `- Competitor: ${b.competitorName}
  * Our Advantage: ${b.ourAdvantage}
  * Competitor Weakness: ${b.weaknesses?.join(', ')}
  * Common Objection: "${b.objections?.[0]?.objection || 'Pricing/Lock-in'}" -> Rebuttal: "${b.objections?.[0]?.response || 'Superior deterministic architecture'}"`).join('\n')}\n\n`;
  }

  if (connections.length > 0) {
    context += `## 7. TEAM NETWORK & WARM PATHS
- Total 1st-Degree LinkedIn Connections: ${connections.length} across team
- Warm Path Capability: Direct introductions available into enterprise accounts and venture partner networks.\n\n`;
  }

  context += `## 8. CURRENT PLATFORM FOCUS
- Active Workspace Mode: ${workspaceMode === 'customer' ? 'Customer Mode (Sales Execution, Outbound Sequences, Customer ICP Matching)' : 'Capital Mode (Fundraising Intelligence, Investor Diligence, Term Sheets)'}
=== END PLATFORM INTELLIGENCE ===`;

  // Summary object
  const summary: IdeamaitContextSummary = {
    companyName: activeComp.name,
    stage: activeComp.stage || 'Seed',
    currentRoundTarget: activeComp.currentRoundTarget || 0,
    capitalRaised: activeComp.capitalRaised || 0,
    sectors: activeComp.sectors || [],
    gtmModel: icp?.gtmModel || 'B2B',
    targetAcv: icp?.targetACV || 35000,
    hasPitchDeck: Boolean(primaryDeck),
    pitchDeckTitle: primaryDeck?.title,
    pitchDeckSlideCount: primarySlides.length,
    shortlistedInvestorsCount: shortlistedCount,
    customerAccountsCount: customerAccounts.length,
    totalPipelineAcv,
    competitorsAnalyzedCount: battlecards.length,
    teamConnectionsCount: connections.length,
    workspaceMode
  };

  // Tailored dynamic prompt suggestions based on actual platform data
  const quickPrompts: string[] = [];
  const primaryPersona = icp?.targetBuyerPersonas?.[0]?.title || 'Chief Information Security Officer (CISO)';
  const primarySector = activeComp.sectors?.[0] || 'AI & Enterprise Software';

  if (workspaceMode === 'customer') {
    quickPrompts.push(`How should I pitch ${activeComp.name} to our target ${primaryPersona}?`);
    quickPrompts.push(`Which customer accounts in our pipeline show the strongest buying signals?`);
    quickPrompts.push(`How do we position against our competitors regarding model latency & security?`);
  } else {
    quickPrompts.push(`How do our metrics align with ${activeComp.stage} venture expectations?`);
    quickPrompts.push(`What tough investor questions should we prepare for in partner meetings?`);
    quickPrompts.push(`Who are top matched funds in the DMV for ${primarySector}?`);
  }

  return {
    formattedContext: context,
    summary,
    quickPrompts
  };
}
