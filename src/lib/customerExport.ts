import {
  Company,
  CustomerAccount,
  CustomerContact,
  CustomerMatchScore,
  LinkedInConnection,
  SmtpVerificationResult
} from '../types';
import { calculateCustomerMatchScore } from './customerScoring';
import { isDirectFirmMatch } from './linkedInUtils';

export interface CustomerExportOptions {
  accounts: CustomerAccount[];
  company?: Company | null;
  scoresMap?: Map<string, CustomerMatchScore>;
  verifiedMailboxes?: Record<string, SmtpVerificationResult>;
  connections?: LinkedInConnection[];
  filePrefix?: string;
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return `"${str.replace(/"/g, '""')}"`;
}

function formatEmailVerificationLabel(v?: SmtpVerificationResult | null): string {
  if (!v) return 'Not Verified Yet';
  if (v.status === 'DELIVERABLE' && v.mailboxExists === true) return 'Deliverable (250 OK)';
  if (v.status === 'INVALID' || v.mailboxExists === false) return 'Invalid (550 Unknown)';
  if (v.status === 'CATCH_ALL') return 'Catch-All Domain (Mailbox Unconfirmed)';
  return 'Domain Active • Individual Mailbox Unverified (Caution: May Bounce)';
}

function loadVerifiedMailboxesFallback(): Record<string, SmtpVerificationResult> {
  if (typeof window === 'undefined') return {};
  try {
    const saved = localStorage.getItem('rm_verified_mailboxes');
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

function getGovInfo(acc: any): { isGov: boolean; level: string } {
  const isGov = Boolean(
    acc.isGovernment ||
    acc.id?.startsWith('gov-') ||
    acc.industry?.toLowerCase().includes('government') ||
    acc.subIndustry?.toLowerCase().includes('government') ||
    acc.domain?.endsWith('.gov') ||
    acc.domain?.endsWith('.mil')
  );
  if (!isGov) return { isGov: false, level: '' };
  if (acc.governmentLevel) return { isGov: true, level: acc.governmentLevel };
  const sub = (acc.subIndustry || '').toLowerCase();
  const desc = (acc.description || '').toLowerCase();
  const name = (acc.name || '').toLowerCase();
  if (sub.includes('local') || sub.includes('municipal') || sub.includes('city') || sub.includes('county') || desc.includes('municipal') || desc.includes('city') || name.includes('city of')) {
    return { isGov: true, level: 'local' };
  }
  if (sub.includes('state') || desc.includes('state') || desc.includes('commonwealth') || name.includes('department of information')) {
    return { isGov: true, level: 'state' };
  }
  if (sub.includes('federal') || sub.includes('defense') || sub.includes('dod') || desc.includes('federal') || desc.includes('defense') || acc.domain?.endsWith('.mil') || name.includes('gsa') || name.includes('cisa') || name.includes('disa')) {
    return { isGov: true, level: 'federal' };
  }
  return { isGov: true, level: 'state' };
}

function formatContactSummary(c: CustomerContact, vResult?: SmtpVerificationResult | null): string {
  const parts: string[] = [
    `${c.name || 'Unnamed'} — ${c.title || 'Contact'}`,
    `Role: ${c.personaType || 'Stakeholder'}`,
  ];
  if (c.department) parts.push(`Dept: ${c.department}`);
  if (c.email) parts.push(`Email: ${c.email} [${formatEmailVerificationLabel(vResult)}]`);
  if (c.phone) parts.push(`Phone: ${c.phone}`);
  if (c.linkedIn) parts.push(`LinkedIn: ${c.linkedIn}${c.linkedInVerified ? ' (Verified)' : ''}`);
  if ((c as any).signatureAuthority) parts.push(`Signature Authority: ${(c as any).signatureAuthority}`);
  if ((c as any).procurementRole) parts.push(`Procurement Role: ${(c as any).procurementRole}`);
  if (c.notes) parts.push(`Notes: ${c.notes}`);
  return parts.join(' | ');
}

function formatSignalSummary(s: any): string {
  const category = s.category || s.type || 'Signal';
  const urgency = s.urgencyLevel ? ` | Urgency: ${s.urgencyLevel}` : '';
  const desc = s.description || s.summary || '';
  const src = s.sourcePublisher || s.sourceUrl ? ` | Source: ${[s.sourcePublisher, s.sourceUrl].filter(Boolean).join(' - ')}` : '';
  return `[${s.date || 'Undated'}] (${category}${urgency}) ${s.title || ''}${desc ? ` — ${desc}` : ''}${src}`;
}

function triggerBlobDownload(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports all Customer accounts including calibrated Company ICP, Overview & ICP Fit breakdown,
 * all Buyer Personas & full contact details (email, verification status, phone, LinkedIn, notes),
 * Buying Signals, AI Outbound Pitch & Brief, and saved Sales Copilot campaigns to CSV.
 */
export function exportCustomerAccountsToCSV(options: CustomerExportOptions): { exportedCount: number; totalContacts: number } {
  const {
    accounts,
    company,
    scoresMap,
    verifiedMailboxes = loadVerifiedMailboxesFallback(),
    connections = [],
    filePrefix = 'customer_database_full_export'
  } = options;

  const icp = company?.icp;
  const maxContacts = Math.max(1, ...accounts.map(a => (a.contacts || []).length));
  const maxSignals = Math.max(1, ...accounts.map(a => ((a as any).signals || (a as any).buyingSignals || []).length));

  // Determine highest touch number saved across all accounts (1..7)
  const touchKeys = ['touch1', 'touch2', 'touch3', 'touch4', 'touch5', 'touch6', 'touch7'] as const;
  const activeTouchKeys = touchKeys.filter(tk =>
    accounts.some(a => Boolean((a as any).savedCampaign?.[tk]))
  );

  // Calibrated Company ICP summary strings (repeated cleanly per row for spreadsheet filtering)
  const icpTargetPersonasText = (icp?.targetBuyerPersonas || [])
    .map(p => `${p.title} (${p.seniority} - ${p.department})${p.keyResponsibilities ? ` | Resp: ${p.keyResponsibilities}` : ''}${p.corePains ? ` | Pains: ${p.corePains}` : ''}`)
    .join('\n');

  const icpWeightsText = icp
    ? `Industry: ${icp.weightIndustry ?? 25}%, Headcount: ${icp.weightHeadcount ?? 25}%, Tech Stack: ${icp.weightTechStack ?? 20}%, Deal Size: ${icp.weightDealSize ?? 15}%, Signals: ${icp.weightSignals ?? 15}%`
    : 'Default (Industry 25%, Headcount 25%, Tech 20%, Deal Size 15%, Signals 15%)';

  const hasAnyB2C = accounts.some(a => (a as any).gtmModel === 'B2C' || (a as any).isB2C) || icp?.gtmModel === 'B2C' || icp?.gtmModel === 'Hybrid';

  const headers: string[] = [
    // Account Header & Overview Tab
    'Account ID',
    'Account Name',
    'GTM Model',
    'Website / Domain',
    'Industry',
    'Sub-Industry',
    'Headcount Tier',
    'Exact Headcount',
    'Headquarters',
    'Global Region',
    'Country',
    'Government Account',
    'Government Level',
    'Compliance Badges',
    'Pipeline Stage',
    'Shortlisted',
    'Account Description',
    'Target Deal Size / Est ACV ($)',
    'Estimated Revenue / Budget (ARR)',
    'Expected Sales Cycle (Months)',
    'Deployed Tech Stack',
    'Acute Operational Pains',

    // B2C Segment Fields (when B2C/Hybrid applies)
    ...(hasAnyB2C ? [
      'B2C Age Range',
      'B2C Location',
      'B2C Income Level',
      'B2C Target AOV ($)',
      'B2C Target LTV ($)',
      'B2C Primary Affinities',
      'B2C Acquisition Channels',
      'B2C Behavioral Triggers'
    ] : []),

    // ICP Fit Breakdown Tab (Overview & ICP Fit)
    'ICP Overall Fit Score (%)',
    'ICP Match Tier',
    'ICP Industry Fit Score (%)',
    'ICP Headcount / Scale Fit Score (%)',
    'ICP Tech Compatibility Score (%)',
    'ICP Deal Size Fit Score (%)',
    'ICP Signals / Urgency Fit Score (%)',
    'ICP Match Strengths',
    'ICP Match Gaps',
    'ICP Hard Disqualifiers',
    'ICP Recommended Buyer Persona',
    'ICP Suggested Pitch Hook',

    // Buyer Personas Tab (Summary + Full Per-Contact Columns)
    'Buyer Personas Count',
    'All Buyer Personas (Full Details)',
    ...Array.from({ length: maxContacts }, (_, i) => {
      const idx = i + 1;
      return [
        `Contact ${idx} Name`,
        `Contact ${idx} Title`,
        `Contact ${idx} Persona Type / Buying Role`,
        `Contact ${idx} Department`,
        `Contact ${idx} Email`,
        `Contact ${idx} Email Verification Status`,
        `Contact ${idx} Mail Provider`,
        `Contact ${idx} Phone`,
        `Contact ${idx} LinkedIn URL`,
        `Contact ${idx} LinkedIn Verified`,
        `Contact ${idx} LinkedIn Confidence`,
        `Contact ${idx} Notes`
      ];
    }).flat(),

    // Buying Signals Tab (Summary + Per-Signal Columns)
    'Buying Signals Count',
    'All Buying Signals (Full Details)',
    ...Array.from({ length: maxSignals }, (_, i) => {
      const idx = i + 1;
      return [
        `Signal ${idx} Title`,
        `Signal ${idx} Category / Type`,
        `Signal ${idx} Date`,
        `Signal ${idx} Urgency`,
        `Signal ${idx} Description / Summary`,
        `Signal ${idx} Source Publisher`,
        `Signal ${idx} Source URL`
      ];
    }).flat(),

    // AI Outbound Pitch & Brief Tab
    'Last AI Researched At',
    'Strategic Account Brief',
    'Recommended Outbound Hook',
    'Account Sales Notes & Action Items',

    // Sales Copilot Tab
    'Warm LinkedIn Insiders Count',
    'Warm LinkedIn Insiders',
    'Sales Copilot Campaign Status',
    'Sales Copilot Strategic Thesis',
    'Sales Copilot Forwardable / Warm Blurb',
    'Sales Copilot Recipient Reactions',
    'Sales Copilot Adjusted Next Step',
    'Sales Copilot Full Sequence Summary',
    ...activeTouchKeys.flatMap((tk, idx) => {
      const num = tk.replace('touch', '') || String(idx + 1);
      return [
        `Copilot Touch ${num} Channel`,
        `Copilot Touch ${num} Timing`,
        `Copilot Touch ${num} Subject`,
        `Copilot Touch ${num} Body`
      ];
    }),

    // Active Company Profile & Calibrated ICP Definition
    'Workspace Company Name',
    'Company ICP GTM Model',
    'Company ICP Target Industries',
    'Company ICP Target Company Sizes',
    'Company ICP Target ACV ($)',
    'Company ICP Target AOV ($)',
    'Company ICP Target LTV ($)',
    'Company ICP Core Value Proposition',
    'Company ICP Pain Points Solved',
    'Company ICP Tech Stack Dependencies',
    'Company ICP Target Buyer Personas',
    'Company ICP Willingness-to-Pay Signals',
    'Company ICP Calibration Weights'
  ];

  let totalContacts = 0;

  const rows = accounts.map(acc => {
    const anyAcc = acc as any;
    const score = scoresMap?.get(acc.id) || calculateCustomerMatchScore(acc, icp);
    const contacts: CustomerContact[] = Array.isArray(acc.contacts) ? acc.contacts : [];
    totalContacts += contacts.length;
    const signals: any[] = Array.isArray(acc.signals)
      ? acc.signals
      : Array.isArray(anyAcc.buyingSignals)
      ? anyAcc.buyingSignals
      : [];

    const gov = getGovInfo(anyAcc);
    const domainRaw = anyAcc.domain || '';
    const domainUrl = domainRaw ? (domainRaw.startsWith('http') ? domainRaw : `https://${domainRaw}`) : '';

    const warmMatches = connections.length > 0
      ? connections.filter(c => isDirectFirmMatch(c, acc.name))
      : [];

    const campaign = anyAcc.savedCampaign;
    const reactionsText = (campaign?.dynamicState?.reactions || [])
      .map((r: any) => `[${r.loggedAt || ''}] ${r.reactionType}: "${r.responseText}" -> ${r.classificationSummary || ''}`)
      .join('\n');

    const adjustedText = campaign?.adjustedNextStep
      ? `[${campaign.adjustedNextStep.actionType || 'NEXT_STEP'} | ${campaign.adjustedNextStep.timing || ''}] Subject: ${campaign.adjustedNextStep.subject || ''}\n${campaign.adjustedNextStep.body || ''}`
      : '';

    const fullSequenceSummary = campaign
      ? touchKeys
          .filter(tk => campaign[tk])
          .map((tk, idx) => {
            const t = campaign[tk];
            return `--- Touch ${idx + 1} (${t.channel || 'Email'} | ${t.timing || ''}) ---\nSubject: ${t.subject || ''}\n${t.croRationale ? `CRO Rationale: ${t.croRationale}\n` : ''}${t.body || ''}`;
          })
          .join('\n\n')
      : '';

    const allContactsSummary = contacts
      .map((c, idx) => {
        const vResult = c.email ? verifiedMailboxes[c.email.toLowerCase()] : null;
        return `[${idx + 1}] ${formatContactSummary(c, vResult)}`;
      })
      .join('\n');

    const allSignalsSummary = signals.map(s => formatSignalSummary(s)).join('\n');

    const cells: unknown[] = [
      // Account Header & Overview Tab
      acc.id || '',
      acc.name || '',
      anyAcc.gtmModel || (anyAcc.isB2C ? 'B2C' : 'B2B'),
      domainUrl,
      anyAcc.industry || '',
      anyAcc.subIndustry || '',
      anyAcc.employeeCount || anyAcc.headcountRange || '',
      anyAcc.employeeExact ?? '',
      anyAcc.headquarters || anyAcc.location || '',
      anyAcc.globalRegion || '',
      anyAcc.country || '',
      gov.isGov ? 'Yes' : 'No',
      gov.level,
      Array.isArray(anyAcc.complianceBadges) ? anyAcc.complianceBadges.join('; ') : '',
      acc.pipelineStage || 'Lead',
      acc.shortlisted ? 'Yes' : 'No',
      acc.description || '',
      anyAcc.estimatedACV ?? '',
      anyAcc.estimatedARR || '',
      anyAcc.salesCycleMonths ?? '',
      Array.isArray(anyAcc.techStack) ? anyAcc.techStack.join('; ') : '',
      Array.isArray(anyAcc.painPoints) ? anyAcc.painPoints.join(' | ') : '',

      // B2C Fields
      ...(hasAnyB2C ? [
        anyAcc.ageRange || '',
        anyAcc.location || anyAcc.headquarters || '',
        anyAcc.incomeLevel || anyAcc.incomeBracket || '',
        anyAcc.targetAOV ?? '',
        anyAcc.targetLTV ?? '',
        Array.isArray(anyAcc.affinities) ? anyAcc.affinities.join('; ') : '',
        Array.isArray(anyAcc.acquisitionChannels) ? anyAcc.acquisitionChannels.join('; ') : '',
        Array.isArray(anyAcc.buyingTriggers) ? anyAcc.buyingTriggers.join('; ') : ''
      ] : []),

      // ICP Fit Breakdown
      score?.overallScore ?? '',
      score?.matchTier || '',
      score?.industryScore ?? '',
      score?.headcountScore ?? '',
      score?.techStackScore ?? '',
      score?.dealSizeScore ?? '',
      score?.signalsScore ?? '',
      (score?.strengths || []).join(' | '),
      (score?.gaps || []).join(' | '),
      (score?.hardDisqualifiers || []).join(' | '),
      score?.recommendedPersona || '',
      score?.suggestedHook || '',

      // Buyer Personas Tab
      contacts.length,
      allContactsSummary,
      ...Array.from({ length: maxContacts }, (_, i) => {
        const c = contacts[i];
        if (!c) return ['', '', '', '', '', '', '', '', '', '', '', ''];
        const vResult = c.email ? verifiedMailboxes[c.email.toLowerCase()] : null;
        const extraGov = [
          (c as any).signatureAuthority ? `Signature Authority: ${(c as any).signatureAuthority}` : '',
          (c as any).procurementRole ? `Procurement Role: ${(c as any).procurementRole}` : '',
          (c as any).officialBioUrl ? `Official Bio: ${(c as any).officialBioUrl}` : ''
        ].filter(Boolean).join(' | ');
        const fullNotes = [c.notes, extraGov].filter(Boolean).join(' | ');

        return [
          c.name || '',
          c.title || '',
          c.personaType || '',
          c.department || '',
          c.email || '',
          c.email ? formatEmailVerificationLabel(vResult) : '',
          vResult?.providerDetected || '',
          c.phone || '',
          c.linkedIn || '',
          c.linkedIn ? (c.linkedInVerified ? 'Verified' : 'Unverified') : '',
          c.linkedInConfidence || '',
          fullNotes
        ];
      }).flat(),

      // Buying Signals Tab
      signals.length,
      allSignalsSummary,
      ...Array.from({ length: maxSignals }, (_, i) => {
        const s = signals[i];
        if (!s) return ['', '', '', '', '', '', ''];
        return [
          s.title || '',
          s.category || s.type || '',
          s.date || '',
          s.urgencyLevel || '',
          s.description || s.summary || '',
          s.sourcePublisher || '',
          s.sourceUrl || ''
        ];
      }).flat(),

      // AI Outbound Pitch & Brief Tab
      acc.lastResearchedAt || '',
      acc.aiGtmBrief || '',
      acc.aiPitchAngle || score?.suggestedHook || '',
      acc.notes || '',

      // Sales Copilot Tab
      warmMatches.length,
      warmMatches.map(w => `${w.fullName} (${w.position}${w.email ? ` - ${w.email}` : ''}${w.url ? ` - ${w.url}` : ''})`).join('; '),
      campaign?.dynamicState?.status || (campaign ? 'generated' : 'not_generated'),
      campaign?.strategicThesis || campaign?.strategySummary || '',
      campaign?.forwardableBlurb || campaign?.warmIntroBlurb || '',
      reactionsText,
      adjustedText,
      fullSequenceSummary,
      ...activeTouchKeys.flatMap(tk => {
        const t = campaign?.[tk];
        if (!t) return ['', '', '', ''];
        return [
          t.channel || 'Email',
          t.timing || '',
          t.subject || '',
          t.body || ''
        ];
      }),

      // Workspace Company ICP Definition
      company?.name || '',
      icp?.gtmModel || 'B2B',
      (icp?.targetIndustries || []).join('; '),
      (icp?.companySizes || []).join('; '),
      icp?.targetACV ?? '',
      icp?.targetAOV ?? '',
      icp?.targetLTV ?? '',
      icp?.coreValueProposition || icp?.b2cValueProposition || company?.oneLineDescription || '',
      (icp?.painPointsSolved || []).join(' | '),
      (icp?.techStackDependencies || []).join('; '),
      icpTargetPersonasText,
      (icp?.willingnessToPaySignals || []).join(' | '),
      icpWeightsText
    ];

    return cells.map(escapeCsvCell).join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(csvContent, 'text/csv;charset=utf-8;', `${filePrefix}_${dateStamp}.csv`);

  return { exportedCount: accounts.length, totalContacts };
}

/**
 * Exports a complete, lossless JSON package containing the active company profile & ICP config,
 * all accounts, full ICP fit breakdowns, enriched contacts + mailbox verification data,
 * buying signals, AI research briefs/notes, warm LinkedIn paths, and saved Sales Copilot campaigns.
 */
export function exportCustomerAccountsToJSON(options: CustomerExportOptions): { exportedCount: number; totalContacts: number } {
  const {
    accounts,
    company,
    scoresMap,
    verifiedMailboxes = loadVerifiedMailboxesFallback(),
    connections = [],
    filePrefix = 'customer_database_complete'
  } = options;

  let totalContacts = 0;

  const enrichedAccounts = accounts.map(acc => {
    const score = scoresMap?.get(acc.id) || calculateCustomerMatchScore(acc, company?.icp);
    const contacts = (acc.contacts || []).map(c => {
      totalContacts++;
      const vResult = c.email ? verifiedMailboxes[c.email.toLowerCase()] || null : null;
      return {
        ...c,
        emailVerification: vResult
          ? {
              status: vResult.status,
              statusLabel: formatEmailVerificationLabel(vResult),
              mailboxExists: vResult.mailboxExists,
              providerDetected: vResult.providerDetected,
              primaryMx: vResult.primaryMx,
              verifiedAt: vResult.verifiedAt
            }
          : null
      };
    });

    const warmLinkedInInsiders = connections.length > 0
      ? connections.filter(c => isDirectFirmMatch(c, acc.name))
      : [];

    return {
      ...acc,
      icpMatchScore: score,
      contacts,
      warmLinkedInInsiders
    };
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    workspace: company
      ? {
          id: company.id,
          name: company.name,
          entityType: company.entityType,
          parentOrganization: company.parentOrganization,
          website: company.website,
          oneLineDescription: company.oneLineDescription,
          headquarters: company.headquarters,
          icp: company.icp || null
        }
      : null,
    summary: {
      totalAccounts: enrichedAccounts.length,
      totalBuyerPersonaContacts: totalContacts
    },
    accounts: enrichedAccounts
  };

  const jsonContent = JSON.stringify(payload, null, 2);
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(jsonContent, 'application/json;charset=utf-8;', `${filePrefix}_${dateStamp}.json`);

  return { exportedCount: accounts.length, totalContacts };
}
