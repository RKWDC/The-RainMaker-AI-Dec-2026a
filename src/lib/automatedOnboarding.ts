import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Company, CompanyICP, CustomerAccount, EntityType, Investor } from '../types';
import { EMPTY_ICP } from './demoData';
import { safeJsonParse } from './jsonUtils';
import { parseCurrencyInput } from './currencyUtils';
import { mergeInvestorCatalogs } from './investorStorage';
import { calculateMatchScore } from './scoring';
import { getStoredCompanyAccounts, saveStoredCompanyAccounts } from './customerAccountStorage';
import { BattlecardData, saveCompanyBattlecards } from './battlecardsStorage';
import { resolveHqZipCodeAsync } from './geoUtils';

export interface OnboardingSourceDocument {
  id: string;
  name: string;
  size: number;
  type: string;
  base64?: string;
  text?: string;
}

export interface ExtractedProfileBundle {
  company: Partial<Company>;
  icp: CompanyICP;
  hqZipCode: string;
  sourceLabel: string;
}

export type AutomationStepId =
  | 'extract'
  | 'save_profile'
  | 'find_matches'
  | 'add_crm'
  | 'align_and_research'
  | 'prep_outreach_and_intel';

export interface AutomationStepStatus {
  id: AutomationStepId;
  title: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'warning';
  detail?: string;
}

export interface AutomatedOnboardingResult {
  mode: 'capital' | 'customer';
  company: Company;
  matchedCount: number;
  crmAddedCount: number;
  personasAlignedCount?: number;
  researchedAccountsCount?: number;
  draftedCampaignsCount: number;
  battlecardsCount: number;
  messagesSentCount: 0;
  topMatchNames: string[];
  summaryHeadline: string;
}

export const STANDARD_ONBOARDING_DRAFT_KEY = 'rm_standard_onboarding_draft';

export function buildSampleDocument(mode: 'capital' | 'customer'): OnboardingSourceDocument {
  if (mode === 'customer') {
    return {
      id: `sample-sales-sheet-${Date.now()}`,
      name: 'Meridian-Cloud-Enterprise-Sales-Sheet.txt',
      size: 3840,
      type: 'text/plain',
      text: `MERIDIAN CLOUD SECURITY — ENTERPRISE SALES SHEET & DIVISIONAL GTM BRIEF
Company / Division: Meridian Cloud Security (Cloud Compliance Division)
Domain: https://meridiancloud.io
Headquarters: Boston, MA
Sectors: Cybersecurity, Enterprise SaaS, Cloud Infrastructure, AI & Machine Learning

CORE VALUE PROPOSITION:
Meridian Cloud Security automates continuous SOC 2, ISO 27001, and HIPAA posture enforcement across AWS, GCP, and Kubernetes environments—cutting compliance engineering time by 70% and eliminating misconfiguration drift before audit windows.

TARGET IDEAL CUSTOMER PROFILE (ICP):
- Target Industries: FinTech, HealthTech, Regulated Enterprise SaaS, Digital Banking
- Target Company Sizes: 51-200, 201-1000, 1000+ employees
- Target Annual Contract Value (ACV): $55,000
- Typical Sales Cycle: 3 months
- Tech Stack Dependencies: AWS, Google Cloud, Kubernetes, Terraform, Okta, Datadog
- Primary Buyer Personas:
  1. Chief Information Security Officer (CISO) — C-Level, Security. Pains: Audit delays blocking enterprise deals, alert fatigue across multi-cloud accounts.
  2. VP of Engineering / Cloud Infrastructure — VP, Engineering. Pains: Engineers pulled off product roadmap to write manual compliance scripts.
  3. Director of Security Compliance — Director, GRC. Pains: Fragmented evidence collection and last-minute audit gaps.
- Buying Signals: Recent Series A/B funding, hiring security compliance engineers, expanding into regulated healthcare or financial accounts, SOC 2 Type II or FedRAMP announcements.`
    };
  }

  return {
    id: `sample-pitch-deck-${Date.now()}`,
    name: 'Vanguard-Cyber-SeriesA-PitchDeck.txt',
    size: 4620,
    type: 'text/plain',
    text: `VANGUARD CYBER INC. — INVESTOR PITCH DECK & EXECUTIVE SUMMARY
Company: Vanguard Cyber Inc.
Website: https://vanguardcyber.io
Fundraising Stage: Series A
Target Round Size: $10,000,000
Prior Capital Raised: $2,500,000
Headquarters: Arlington, VA
Sectors: Cybersecurity, Enterprise SaaS, AI & Machine Learning, GovTech

ONE-LINE PITCH:
Autonomous agentic Security Operations Center (SOC) that triages cloud threats and automates compliance remediation in under 2 seconds.

PROBLEM & SOLUTION:
Enterprise security teams face alert overload and manual compliance drag across multi-cloud environments. Vanguard Cyber deploys deterministic multi-modal security agents that isolate compromised cloud workloads, remediate IAM misconfigurations, and maintain continuous SOC 2 and FedRAMP audit readiness with zero manual scripting.

TRACTION & TARGET CUSTOMERS:
- $2.1M ARR growing 3.2x YoY across 34 regulated enterprise and defense-adjacent customers.
- Average Contract Value (ACV): $65,000 with 132% net dollar retention.
- Ideal Buyers: CISO, VP of Security Operations, Director of Cloud Security at 200-5,000 employee companies running AWS, GCP, CrowdStrike, and Kubernetes.`
  };
}

export async function readBrowserFilesToDocuments(files: FileList | File[]): Promise<OnboardingSourceDocument[]> {
  const fileList = Array.from(files);
  const docs: OnboardingSourceDocument[] = [];

  for (const file of fileList) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isDocx = ext === 'docx' || file.type.includes('word');
    const isPdf = ext === 'pdf' || file.type === 'application/pdf';
    const isText =
      file.type.startsWith('text/') ||
      ['txt', 'md', 'markdown', 'json', 'csv', 'rtf', 'tsv'].includes(ext);

    if (isText && !isDocx) {
      try {
        const text = await file.text();
        docs.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'text/plain',
          text,
        });
        continue;
      } catch {
        // fall through to base64
      }
    }

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = reader.result as string;
          resolve(res.includes(',') ? res.split(',')[1] : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Also attempt server-side text extraction for Office docs (pptx, xlsx, docx) if needed
      let extractedText: string | undefined;
      const isOfficeDoc = ['pptx', 'ppt', 'xlsx', 'xls', 'docx', 'doc'].includes(ext);
      if (isOfficeDoc) {
        try {
          const parseRes = await fetch('/api/gemini/parse-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: file.name, type: file.type, base64: `data:${file.type || 'application/octet-stream'};base64,${base64}` }),
          });
          if (parseRes.ok) {
            const parsedData = await parseRes.json();
            if (parsedData?.text) extractedText = parsedData.text;
          }
        } catch {
          // continue with base64
        }
      }

      docs.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: file.name,
        size: file.size,
        type:
          file.type ||
          (isPdf
            ? 'application/pdf'
            : isDocx
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'application/octet-stream'),
        base64,
        text: extractedText,
      });
    } catch (err) {
      console.warn(`Could not read uploaded file ${file.name}:`, err);
    }
  }

  return docs;
}

function normalizeDomainUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function deriveNameFromDomain(raw: string): string {
  try {
    const url = new URL(normalizeDomainUrl(raw));
    const host = url.hostname.replace(/^www\./i, '');
    const stem = host.split('.')[0] || 'Company';
    return stem.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  } catch {
    return raw.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[./]/)[0] || 'New Profile';
  }
}

/**
 * Extracts a structured Company profile + ICP from a domain name, uploaded documents, or both.
 */
export async function extractProfileFromInputs(params: {
  domain?: string;
  documents?: OnboardingSourceDocument[];
  entityType: EntityType;
  mode: 'capital' | 'customer';
  onProgress?: (detail: string) => void;
}): Promise<ExtractedProfileBundle> {
  const cleanDomain = (params.domain || '').trim();
  const docs = params.documents || [];
  const canonicalUrl = cleanDomain ? normalizeDomainUrl(cleanDomain) : '';

  let extractedComp: any = {};
  let extractedIcp: Partial<CompanyICP> = {};
  let sourceLabel = '';

  // 1. Document extraction (if files were provided)
  if (docs.length > 0) {
    sourceLabel = docs.map((d) => d.name).join(', ');
    params.onProgress?.(`Analyzing ${docs.length} uploaded document(s)...`);
    const res = await fetch('/api/gemini/autofill-from-documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        documents: docs.map((d) => ({
          name: d.name,
          type: d.type,
          base64: d.base64,
          text: d.text,
        })),
      }),
    });

    const rawText = await res.text();
    let parsed: any = null;
    try {
      const jsonBody = JSON.parse(rawText);
      parsed = jsonBody.result !== undefined ? jsonBody.result : jsonBody;
    } catch {
      parsed = safeJsonParse(rawText);
      if (parsed?.result !== undefined) parsed = parsed.result;
    }

    if (!res.ok && !parsed?.company) {
      throw new Error(parsed?.error || 'Could not extract profile details from the uploaded document(s).');
    }

    if (parsed?.company) extractedComp = { ...parsed.company };
    if (parsed?.customer) extractedIcp = { ...parsed.customer };
  }

  // 2. Domain extraction (if domain was provided and either no docs or missing core fields)
  if (canonicalUrl && (!extractedComp.name || !extractedComp.oneLineDescription)) {
    sourceLabel = sourceLabel ? `${canonicalUrl} + ${sourceLabel}` : canonicalUrl;
    params.onProgress?.(`Researching ${cleanDomain} & extracting brand intelligence...`);
    const res = await fetch('/api/gemini/autofill-company', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ url: canonicalUrl }),
    });
    const rawText = await res.text();
    let parsed: any = null;
    let errorText = '';
    try {
      const jsonBody = JSON.parse(rawText);
      if (jsonBody?.error) errorText = jsonBody.error;
      parsed = jsonBody.result !== undefined ? jsonBody.result : jsonBody;
    } catch {
      parsed = safeJsonParse(rawText);
      if (parsed?.result !== undefined) parsed = parsed.result;
    }

    if (typeof parsed === 'string') {
      parsed = safeJsonParse(parsed);
    }

    if (!res.ok && (!parsed || !parsed.name)) {
      if (docs.length === 0) {
        throw new Error(errorText || `Could not extract company intelligence from ${cleanDomain}. Please verify the domain or upload a company document.`);
      }
    } else if (parsed && typeof parsed === 'object') {
      extractedComp = {
        ...parsed,
        ...extractedComp,
        name: extractedComp.name || parsed.name,
        website: extractedComp.website || parsed.website || canonicalUrl,
        oneLineDescription: extractedComp.oneLineDescription || parsed.oneLineDescription,
        fullDescription: extractedComp.fullDescription || parsed.fullDescription,
        headquarters: extractedComp.headquarters || parsed.headquarters,
      };
    }
  }

  // Normalize sectors
  let sectorsList: string[] = [];
  if (Array.isArray(extractedComp.sectors)) {
    sectorsList = extractedComp.sectors.filter(Boolean);
  } else if (typeof extractedComp.sectors === 'string') {
    sectorsList = extractedComp.sectors
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);
  }
  if (sectorsList.length === 0) {
    sectorsList = ['Enterprise SaaS', 'AI & Machine Learning'];
  }

  const resolvedName =
    extractedComp.name?.trim() ||
    (canonicalUrl ? deriveNameFromDomain(canonicalUrl) : docs[0]?.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')) ||
    'New Company Profile';

  // 3. Cascade AI Call: Generate rich Ideal Customer Profile (ICP) & Buyer Personas + Resolve HQ ZIP Code in parallel
  const hasIcpIndustries = Array.isArray(extractedIcp.targetIndustries) && extractedIcp.targetIndustries.length > 0;
  const hasIcpPersonas = Array.isArray(extractedIcp.targetBuyerPersonas) && extractedIcp.targetBuyerPersonas.length > 0;

  params.onProgress?.(`Calibrating ICP, buyer personas & HQ location for ${resolvedName}...`);

  const hqLocation = extractedComp.headquarters || 'Washington, DC';

  const [icpOutcome, hqZipCode] = await Promise.all([
    (!hasIcpIndustries || !hasIcpPersonas)
      ? fetch('/api/gemini/generate-icp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: resolvedName,
            oneLineDescription: extractedComp.oneLineDescription || '',
            fullDescription: extractedComp.fullDescription || '',
            sectors: sectorsList,
          }),
        })
          .then(async (icpRes) => {
            if (!icpRes.ok) return null;
            const icpBody = await icpRes.json();
            return typeof icpBody.result === 'string' ? safeJsonParse(icpBody.result) : icpBody.result;
          })
          .catch((err) => {
            console.warn('[AutomatedOnboarding] ICP enrichment note:', err);
            return null;
          })
      : Promise.resolve(null),
    resolveHqZipCodeAsync(hqLocation),
  ]);

  if (icpOutcome && typeof icpOutcome === 'object') {
    extractedIcp = {
      ...icpOutcome,
      ...extractedIcp,
      targetIndustries: hasIcpIndustries ? extractedIcp.targetIndustries : icpOutcome.targetIndustries,
      targetBuyerPersonas: hasIcpPersonas ? extractedIcp.targetBuyerPersonas : icpOutcome.targetBuyerPersonas,
    };
  }

  const finalIcp: CompanyICP = {
    ...EMPTY_ICP,
    gtmModel: extractedIcp.gtmModel || 'B2B',
    targetIndustries:
      Array.isArray(extractedIcp.targetIndustries) && extractedIcp.targetIndustries.length > 0
        ? extractedIcp.targetIndustries
        : sectorsList,
    companySizes:
      Array.isArray(extractedIcp.companySizes) && extractedIcp.companySizes.length > 0
        ? extractedIcp.companySizes
        : ['51-200', '201-1000'],
    targetBuyerPersonas:
      Array.isArray(extractedIcp.targetBuyerPersonas) && extractedIcp.targetBuyerPersonas.length > 0
        ? extractedIcp.targetBuyerPersonas.map((p: any, idx: number) => ({
            id: p.id || `persona-${Date.now()}-${idx}`,
            title: p.title || 'VP of Operations',
            department: p.department || 'Operations',
            seniority: p.seniority || 'VP',
            keyResponsibilities: p.keyResponsibilities || '',
            corePains: p.corePains || '',
          }))
        : [
            {
              id: `persona-${Date.now()}-0`,
              title: 'VP of Operations',
              department: 'Operations',
              seniority: 'VP',
              corePains: 'Operational bottlenecks and manual workflows',
            },
          ],
    coreValueProposition:
      extractedIcp.coreValueProposition ||
      extractedComp.oneLineDescription ||
      `${resolvedName} accelerates enterprise workflow execution and measurable ROI.`,
    painPointsSolved:
      Array.isArray(extractedIcp.painPointsSolved) && extractedIcp.painPointsSolved.length > 0
        ? extractedIcp.painPointsSolved
        : ['Manual operational workflows', 'Fragmented visibility across teams'],
    targetACV: typeof extractedIcp.targetACV === 'number' && extractedIcp.targetACV > 0 ? extractedIcp.targetACV : 45000,
    techStackDependencies: Array.isArray(extractedIcp.techStackDependencies) ? extractedIcp.techStackDependencies : [],
    salesCycleMonths: typeof extractedIcp.salesCycleMonths === 'number' ? extractedIcp.salesCycleMonths : 3,
    willingnessToPaySignals: Array.isArray(extractedIcp.willingnessToPaySignals)
      ? extractedIcp.willingnessToPaySignals
      : [],
  };

  const companyProfile: Partial<Company> = {
    name: resolvedName,
    entityType: params.entityType,
    website: extractedComp.website || canonicalUrl || '',
    oneLineDescription:
      extractedComp.oneLineDescription ||
      finalIcp.coreValueProposition ||
      `${resolvedName} platform.`,
    fullDescription:
      extractedComp.fullDescription ||
      extractedComp.oneLineDescription ||
      `${resolvedName} provides specialized solutions for ${sectorsList.join(', ')}.`,
    stage: extractedComp.stage || 'Seed',
    currentRoundTarget: parseCurrencyInput(extractedComp.currentRoundTarget) || 3000000,
    capitalRaised: parseCurrencyInput(extractedComp.capitalRaised) || 0,
    sectors: sectorsList,
    headquarters: hqLocation,
    icp: finalIcp,
  };

  return {
    company: companyProfile,
    icp: finalIcp,
    hqZipCode,
    sourceLabel: sourceLabel || resolvedName,
  };
}

/**
 * Runs the complete Automated RainMaker workflow via seamless cascading AI calls:
 * 1. Extract profile from domain / sales sheet / pitch deck / division doc + calibrate ICP & HQ ZIP
 * 2. Save & activate profile in workspace
 * 3. Find ideal Customers (Local Radius around HQ ZIP + seamless expansion if needed) or Investors
 * 4. Populate CRM pipeline with matched records
 * 5. Draft tailored multi-touch outreach campaigns & competitive battlecards (STRICTLY 0 messages sent)
 */
export async function runAutomatedOnboardingPipeline(params: {
  mode: 'capital' | 'customer';
  entityType: EntityType;
  domain?: string;
  documents?: OnboardingSourceDocument[];
  userId?: string;
  saveCompany: (data: Partial<Company>, forceNew?: boolean) => Promise<Company>;
  updateCompany: (id: string, data: Partial<Company>) => Promise<boolean>;
  onStepUpdate: (stepId: AutomationStepId, status: AutomationStepStatus['status'], detail?: string) => void;
}): Promise<AutomatedOnboardingResult> {
  const { mode, entityType, domain, documents, saveCompany, updateCompany, onStepUpdate } = params;

  // STEP 1: Cascading Profile Extraction + ICP Calibration + HQ ZIP Resolution
  onStepUpdate('extract', 'running', 'Analyzing domain & documents with Gemini AI...');
  const extracted = await extractProfileFromInputs({
    domain,
    documents,
    entityType,
    mode,
    onProgress: (detail) => onStepUpdate('extract', 'running', detail),
  });
  const hqBadge = extracted.company.headquarters
    ? ` · HQ: ${extracted.company.headquarters}${extracted.hqZipCode ? ` (${extracted.hqZipCode})` : ''}`
    : '';
  onStepUpdate(
    'extract',
    'completed',
    `Extracted ${extracted.company.name} (${extracted.company.sectors?.slice(0, 2).join(', ')})${hqBadge}`
  );

  // STEP 2: Save & Activate Profile
  onStepUpdate('save_profile', 'running', `Saving & activating ${extracted.company.name} in your workspace...`);
  const savedCompany = await saveCompany(extracted.company, true);
  try {
    localStorage.setItem('activeCompanyId', savedCompany.id);
    localStorage.setItem('rm_active_company_v2', JSON.stringify({ id: savedCompany.id, name: savedCompany.name }));
  } catch {
    // ignore storage errors
  }
  onStepUpdate('save_profile', 'completed', `Saved & activated "${savedCompany.name}"`);

  // Initialize tracking counts
  let matchedCount = 0;
  let crmAddedCount = 0;
  let draftedCampaignsCount = 0;
  let battlecardsCount = 0;
  let topMatchNames: string[] = [];

  if (mode === 'customer') {
    // STEP 3 (CUSTOMER): Cascading AI Prospecting (Local Radius around HQ ZIP -> seamless national expansion if needed)
    const existingAccounts = getStoredCompanyAccounts(savedCompany.id, savedCompany.name);
    const existingNames = existingAccounts.map((a) => a.name).filter(Boolean);
    const existingDomains = existingAccounts.map((a: any) => a.domain).filter(Boolean);
    const hqZip = extracted.hqZipCode;

    const baseDiscoveryPayload = {
      prospectType: savedCompany.icp?.gtmModel === 'B2C' ? 'B2C' : 'B2B',
      companyName: savedCompany.name,
      companyDescription: savedCompany.fullDescription || savedCompany.oneLineDescription || '',
      coreValueProposition: savedCompany.icp?.coreValueProposition || savedCompany.oneLineDescription || '',
      targetBuyerPersonas: savedCompany.icp?.targetBuyerPersonas || [],
      headquarters: savedCompany.headquarters || '',
      targetIndustries: savedCompany.icp?.targetIndustries || savedCompany.sectors || [],
      companySizes: savedCompany.icp?.companySizes || ['51-200', '201-1000'],
      targetACV: savedCompany.icp?.targetACV || 45000,
      techStack: savedCompany.icp?.techStackDependencies || [],
      b2bTriggers: savedCompany.icp?.willingnessToPaySignals || [],
    };

    let discoveredRaw: any[] = [];
    const targetCount = 6;

    // Pass 1: Local Radius around active company's HQ ZIP code (matching AI Prospector default)
    if (hqZip) {
      onStepUpdate(
        'find_matches',
        'running',
        `Prospecting ideal customers within 50 miles of ${savedCompany.headquarters || hqZip} (${hqZip})...`
      );
      const localRes = await fetch('/api/gemini/discover-customer-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...baseDiscoveryPayload,
          count: targetCount,
          geoScope: 'local_radius',
          nationalGlobal: false,
          zipCode: hqZip,
          radius: 50,
          distanceUnit: 'miles',
          excludedCompanyNames: existingNames,
          excludedDomains: existingDomains,
        }),
      });
      if (localRes.ok) {
        const localData = await localRes.json();
        if (Array.isArray(localData?.result)) {
          discoveredRaw = localData.result;
        }
      }
    }

    // Pass 2 (Seamless Cascade): If local radius returned fewer than 4 accounts or no HQ ZIP was available, expand to US Nationwide
    if (discoveredRaw.length < 4) {
      const remainingNeeded = Math.max(4, targetCount - discoveredRaw.length);
      onStepUpdate(
        'find_matches',
        'running',
        discoveredRaw.length > 0
          ? `Found ${discoveredRaw.length} local matches; expanding search nationwide for ${savedCompany.name}...`
          : `Prospecting ideal US customer accounts aligned with ${savedCompany.name}'s ICP...`
      );

      const excludeNames2 = [...existingNames, ...discoveredRaw.map((a) => a.name).filter(Boolean)];
      const excludeDomains2 = [...existingDomains, ...discoveredRaw.map((a) => a.domain).filter(Boolean)];

      const natRes = await fetch('/api/gemini/discover-customer-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...baseDiscoveryPayload,
          count: remainingNeeded,
          geoScope: 'us_national',
          nationalGlobal: true,
          excludedCompanyNames: excludeNames2,
          excludedDomains: excludeDomains2,
        }),
      });
      if (natRes.ok) {
        const natData = await natRes.json();
        if (Array.isArray(natData?.result)) {
          const seen = new Set(discoveredRaw.map((a) => (a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
          for (const item of natData.result) {
            const norm = (item?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (norm && !seen.has(norm)) {
              seen.add(norm);
              discoveredRaw.push(item);
            }
          }
        }
      }
    }

    const formattedAccounts: CustomerAccount[] = discoveredRaw.slice(0, 8).map((acc: any, idx: number) => {
      const cleanName = acc.name || `Target Account ${idx + 1}`;
      const cleanDomain =
        acc.domain || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;

      const contacts = Array.isArray(acc.contacts) && acc.contacts.length > 0
        ? acc.contacts.map((c: any, cIdx: number) => ({
            id: c.id || `cont-${Date.now()}-${idx}-${cIdx}`,
            name: c.name || 'Executive Buyer',
            title: c.title || savedCompany.icp?.targetBuyerPersonas?.[0]?.title || 'VP of Operations',
            personaType: c.personaType || 'Decision Maker',
            department: c.department || 'Leadership',
            email: c.email || `${(c.name || 'contact').split(' ')[0].toLowerCase()}@${cleanDomain}`,
            phone: c.phone || `+1 (202) 555-01${(20 + idx * 7 + cIdx) % 89}`,
            linkedIn:
              c.linkedIn ||
              `https://www.linkedin.com/in/${(c.name || 'executive').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          }))
        : [
            {
              id: `cont-${Date.now()}-${idx}-0`,
              name: 'Lead Decision Maker',
              title: savedCompany.icp?.targetBuyerPersonas?.[0]?.title || 'VP of Operations',
              personaType: 'Decision Maker' as const,
              email: `leadership@${cleanDomain}`,
              phone: `+1 (202) 555-01${(30 + idx * 5) % 89}`,
              linkedIn: `https://www.linkedin.com/company/${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            },
          ];

      const signals = Array.isArray(acc.signals)
        ? acc.signals.map((s: any, sIdx: number) => ({
            id: s.id || `sig-${Date.now()}-${idx}-${sIdx}`,
            title: s.title || s.summary || 'Active Buying Signal',
            category: s.category || s.type || 'Expansion',
            date: s.date || new Date().toISOString().split('T')[0],
            description: s.description || s.summary || '',
            urgencyLevel: s.urgencyLevel || 'High',
            sourceUrl: s.sourceUrl,
            sourcePublisher: s.sourcePublisher,
          }))
        : [];

      return {
        id: `cust-auto-${Date.now()}-${idx}`,
        gtmModel: 'B2B',
        name: cleanName,
        domain: cleanDomain,
        description: acc.description || `${cleanName} operates in ${acc.industry || savedCompany.sectors[0] || 'Enterprise Tech'}.`,
        industry: acc.industry || savedCompany.icp?.targetIndustries?.[0] || savedCompany.sectors[0] || 'Enterprise SaaS',
        employeeCount: acc.employeeCount || '201-1000',
        headquarters: acc.headquarters || savedCompany.headquarters || 'Washington, DC',
        estimatedACV: Number(acc.estimatedACV) || savedCompany.icp?.targetACV || 45000,
        techStack: Array.isArray(acc.techStack) ? acc.techStack : [],
        painPoints: Array.isArray(acc.painPoints) ? acc.painPoints : [],
        contacts,
        signals,
        shortlisted: true,
        pipelineStage: idx < 3 ? 'Discovery Scheduled' : 'Lead',
        aiGtmBrief: acc.aiGtmBrief || '',
        aiPitchAngle: acc.aiPitchAngle || acc.suggestedHook || '',
        lastResearchedAt: new Date().toISOString(),
      } as CustomerAccount;
    });

    matchedCount = formattedAccounts.length;
    topMatchNames = formattedAccounts.slice(0, 5).map((a) => a.name);
    onStepUpdate(
      'find_matches',
      matchedCount > 0 ? 'completed' : 'warning',
      matchedCount > 0
        ? `Discovered ${matchedCount} ideal customer accounts (${topMatchNames.slice(0, 3).join(', ')})`
        : 'AI prospecting returned no matches right now; you can retry from the AI Account Prospector.'
    );

    // STEP 4 (CUSTOMER): Add Ideal Accounts to CRM Pipeline
    onStepUpdate('add_crm', 'running', 'Adding ideal accounts to your Sales Pipeline...');
    const mergedAccounts = [...formattedAccounts, ...existingAccounts];
    saveStoredCompanyAccounts(savedCompany.id, mergedAccounts);
    crmAddedCount = formattedAccounts.length;
    const totalPipelineAcv = formattedAccounts.reduce((acc, a: any) => acc + (Number(a.estimatedACV) || 0), 0);
    onStepUpdate(
      'add_crm',
      crmAddedCount > 0 ? 'completed' : 'warning',
      crmAddedCount > 0
        ? `Added ${crmAddedCount} accounts ($${Math.round(totalPipelineAcv / 1000)}K estimated pipeline) to CRM`
        : 'No new accounts were added to CRM.'
    );

    // STEP 5 (CUSTOMER): Automatically Align Buyer Personas with ICP & Run AI Outbound Pitch & Brief Research on every discovered account
    let enrichedAccounts: CustomerAccount[] = [...formattedAccounts];
    let personasAlignedCount = 0;
    let researchedAccountsCount = 0;

    if (formattedAccounts.length > 0) {
      const targetPersonas = savedCompany.icp?.targetBuyerPersonas || [];
      const companyValueProp =
        savedCompany.icp?.coreValueProposition || savedCompany.oneLineDescription || '';

      onStepUpdate(
        'align_and_research',
        'running',
        `Aligning ICP buyer personas & running AI Outbound Pitch & Brief research across ${formattedAccounts.length} accounts...`
      );

      let processedCount = 0;
      const concurrency = 3;
      const enrichedById = new Map<string, CustomerAccount>();

      const enrichSingleAccount = async (account: CustomerAccount): Promise<CustomerAccount> => {
        const b2bMeta = account as any;
        const [personaSyncRes, researchRes] = await Promise.allSettled([
          targetPersonas.length > 0
            ? fetch('/api/gemini/sync-account-personas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  account,
                  targetBuyerPersonas: targetPersonas,
                  companyName: savedCompany.name,
                  companyValueProp,
                }),
              }).then(async (r) => {
                if (!r.ok) return null;
                const data = await r.json();
                return Array.isArray(data?.result) && data.result.length > 0 ? data.result : null;
              })
            : Promise.resolve(null),
          fetch('/api/gemini/research-customer-account', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accountName: account.name,
              domain: b2bMeta.domain || '',
              industry: b2bMeta.industry || '',
              headquarters: b2bMeta.headquarters || savedCompany.headquarters || '',
              description: account.description,
              companyName: savedCompany.name,
              companyValueProp,
              targetPersonas,
            }),
          }).then(async (r) => {
            if (!r.ok) return null;
            const data = await r.json();
            return safeJsonParse<any>(data?.result, null);
          }),
        ]);

        let updatedAccount: any = { ...account };

        if (personaSyncRes.status === 'fulfilled' && Array.isArray(personaSyncRes.value) && personaSyncRes.value.length > 0) {
          personasAlignedCount++;
          updatedAccount = {
            ...updatedAccount,
            contacts: personaSyncRes.value,
          };
        }

        if (researchRes.status === 'fulfilled' && researchRes.value && typeof researchRes.value === 'object') {
          const parsed = researchRes.value;
          researchedAccountsCount++;

          const existingSignalTitles = new Set(
            (updatedAccount.signals || []).map((s: any) => (s.title || '').toLowerCase().trim())
          );
          const freshSignals = Array.isArray(parsed.buyingSignals)
            ? parsed.buyingSignals
                .filter((s: any) => s?.title && !existingSignalTitles.has(String(s.title).toLowerCase().trim()))
                .map((s: any, sIdx: number) => ({
                  id: `sig-ai-auto-${Date.now()}-${sIdx}-${Math.random().toString(36).slice(2, 6)}`,
                  title: s.title,
                  category: s.category || 'Strategic Initiative',
                  date: s.date || new Date().toISOString().split('T')[0],
                  description: s.description || '',
                  urgencyLevel: s.urgencyLevel || 'High',
                  sourceUrl: s.sourceUrl,
                  sourcePublisher: s.sourcePublisher,
                }))
            : [];

          updatedAccount = {
            ...updatedAccount,
            aiGtmBrief: parsed.aiGtmBrief || updatedAccount.aiGtmBrief,
            aiPitchAngle: parsed.aiPitchAngle || updatedAccount.aiPitchAngle,
            techStack: Array.from(new Set([...(updatedAccount.techStack || []), ...(Array.isArray(parsed.techStack) ? parsed.techStack : [])])),
            painPoints: Array.from(new Set([...(updatedAccount.painPoints || []), ...(Array.isArray(parsed.painPoints) ? parsed.painPoints : [])])),
            signals: [...freshSignals, ...(updatedAccount.signals || [])],
            lastResearchedAt: new Date().toISOString(),
          };
        }

        processedCount++;
        onStepUpdate(
          'align_and_research',
          'running',
          `Aligned ICP personas & completed AI research on ${processedCount} of ${formattedAccounts.length} accounts...`
        );

        return updatedAccount as CustomerAccount;
      };

      for (let i = 0; i < formattedAccounts.length; i += concurrency) {
        const batch = formattedAccounts.slice(i, i + concurrency);
        const batchResults = await Promise.all(batch.map((acc) => enrichSingleAccount(acc)));
        batchResults.forEach((acc) => enrichedById.set(acc.id, acc));

        // Persist progressively so Customer Database & CRM immediately show enriched accounts
        const progressiveMerged = mergedAccounts.map((acc) => enrichedById.get(acc.id) || acc);
        saveStoredCompanyAccounts(savedCompany.id, progressiveMerged);
      }

      enrichedAccounts = formattedAccounts.map((acc) => enrichedById.get(acc.id) || acc);
      onStepUpdate(
        'align_and_research',
        personasAlignedCount > 0 || researchedAccountsCount > 0 ? 'completed' : 'warning',
        `Aligned ICP personas on ${personasAlignedCount}/${formattedAccounts.length} accounts & completed AI Outbound Pitch & Brief research on ${researchedAccountsCount}/${formattedAccounts.length} accounts`
      );
    } else {
      onStepUpdate(
        'align_and_research',
        'warning',
        'Skipped persona alignment & account research because no accounts were discovered.'
      );
    }

    const enrichedMergedAccounts = [...enrichedAccounts, ...existingAccounts];

    // STEP 6 (CUSTOMER): Draft Outreach Campaigns & Battlecards (NO MESSAGES SENT)
    onStepUpdate(
      'prep_outreach_and_intel',
      'running',
      'Drafting tailored outreach sequences using aligned personas & research briefs (no messages sent)...'
    );

    const topTargets = enrichedAccounts.slice(0, 3);
    const [campaignResults, battlecardsResult] = await Promise.all([
      Promise.allSettled(
        topTargets.map(async (account) => {
          const resp = await fetch('/api/gemini/sales-outreach-strategy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              gtmModel: savedCompany.icp?.gtmModel === 'B2C' ? 'B2C' : 'B2B',
              targetEntity: account,
              companyValueProp: savedCompany.icp?.coreValueProposition || savedCompany.oneLineDescription,
              myCompany: savedCompany.name,
              outreachMode: 'cold',
              targetContact: account.contacts?.[0],
              companyIcp: savedCompany.icp,
              activeCompany: savedCompany,
            }),
          });
          if (!resp.ok) return null;
          const body = await resp.json();
          const parsedStrategy = typeof body.result === 'string' ? safeJsonParse(body.result) : body.result;
          return { accountId: account.id, strategy: parsedStrategy };
        })
      ),
      fetch('/api/battlecards/auto-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: savedCompany.name,
          industry: (savedCompany.sectors || []).join(', ') || 'Enterprise Software',
          description: savedCompany.oneLineDescription,
          fullDescription: savedCompany.fullDescription || '',
          icpData: savedCompany.icp,
          count: 3,
          existingCompetitors: [],
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    // Save drafted campaigns onto enriched customer accounts in CRM (strictly unsent drafts)
    const campaignMap = new Map<string, any>();
    campaignResults.forEach((res) => {
      if (res.status === 'fulfilled' && res.value?.strategy) {
        campaignMap.set(res.value.accountId, {
          ...res.value.strategy,
          generatedAt: new Date().toISOString(),
          autoPrepared: true,
          sentStatus: 'draft_ready_for_review',
        });
      }
    });

    if (campaignMap.size > 0) {
      draftedCampaignsCount = campaignMap.size;
      const updatedWithDrafts = enrichedMergedAccounts.map((acc) =>
        campaignMap.has(acc.id) ? { ...acc, savedCampaign: campaignMap.get(acc.id) } : acc
      );
      saveStoredCompanyAccounts(savedCompany.id, updatedWithDrafts);
    }

    // Save battlecards if generated
    if (battlecardsResult?.battlecards && Array.isArray(battlecardsResult.battlecards)) {
      const cards: BattlecardData[] = battlecardsResult.battlecards.map((c: any) => ({
        ...c,
        autoDiscovered: true,
        companyId: savedCompany.id,
        companyName: savedCompany.name,
      }));
      battlecardsCount = cards.length;
      await saveCompanyBattlecards(savedCompany.id, cards, battlecardsResult.marketSummary || null);
    }

    onStepUpdate(
      'prep_outreach_and_intel',
      draftedCampaignsCount > 0 || battlecardsCount > 0 ? 'completed' : 'warning',
      `Prepared ${draftedCampaignsCount} multi-touch outreach drafts & ${battlecardsCount} battlecards (0 messages sent)`
    );

    return {
      mode: 'customer',
      company: savedCompany,
      matchedCount,
      crmAddedCount,
      personasAlignedCount,
      researchedAccountsCount,
      draftedCampaignsCount,
      battlecardsCount,
      messagesSentCount: 0,
      topMatchNames,
      summaryHeadline: `${savedCompany.name} is fully configured with ${crmAddedCount} ideal customer accounts (${personasAlignedCount} ICP persona-aligned, ${researchedAccountsCount} deeply researched with Outbound Pitch & Briefs), ${draftedCampaignsCount} drafted outreach sequences, and ${battlecardsCount} competitive battlecards—ready for your review before sending.`,
    };
  } else {
    // CAPITAL MODE WORKFLOW
    // STEP 3 (CAPITAL): Score & Find Top Institutional Investors
    onStepUpdate('find_matches', 'running', 'Scoring institutional venture funds against your thesis & stage...');
    let firestoreInvestors: Investor[] = [];
    try {
      const snap = await getDocs(collection(db, 'investors'));
      snap.forEach((d) => firestoreInvestors.push({ id: d.id, ...d.data() } as Investor));
    } catch {
      // fallback to catalog
    }

    const fullCatalog = mergeInvestorCatalogs(firestoreInvestors);
    const allScored = fullCatalog
      .map((investor) => ({
        investor,
        score: calculateMatchScore(savedCompany, investor),
      }))
      .sort((a, b) => b.score.fitScore - a.score.fitScore || b.score.likelihoodIndex - a.score.likelihoodIndex);

    const cleanMatches = allScored.filter((item) => item.score.hardDisqualifiers.length === 0);
    const topInvestors = (cleanMatches.length >= 4 ? cleanMatches : allScored).slice(0, 8);
    matchedCount = topInvestors.length;
    topMatchNames = topInvestors.slice(0, 5).map((item) => item.investor.canonicalName);

    const avgFit =
      topInvestors.length > 0
        ? Math.round(topInvestors.reduce((sum, item) => sum + item.score.fitScore, 0) / topInvestors.length)
        : 0;

    onStepUpdate(
      'find_matches',
      'completed',
      `Matched ${matchedCount} high-fit active investors (avg ${avgFit}% thesis alignment)`
    );

    // STEP 4 (CAPITAL): Add Top Investors to Fundraising CRM Pipeline
    onStepUpdate('add_crm', 'running', 'Shortlisting top investors into your Fundraising CRM...');
    const shortlistedIds = topInvestors.map((t) => t.investor.id);
    const pipelineStages: Record<string, string> = {};
    topInvestors.forEach((t, idx) => {
      pipelineStages[t.investor.id] = idx < 3 ? 'Ready for Outreach' : 'Target';
    });

    await updateCompany(savedCompany.id, {
      shortlistedInvestors: shortlistedIds,
      pipelineStages,
    });
    crmAddedCount = shortlistedIds.length;
    onStepUpdate('add_crm', 'completed', `Added ${crmAddedCount} investors to your Fundraising CRM pipeline`);

    // STEP 5 (CAPITAL): Draft Partner Outreach Strategies & Competitive Battlecards (NO MESSAGES SENT)
    onStepUpdate(
      'prep_outreach_and_intel',
      'running',
      'Drafting investor pitch outreach & competitive battlecards (no messages sent)...'
    );

    const top3Investors = topInvestors.slice(0, 3).map((t) => t.investor);
    const [outreachResults, battlecardsResult] = await Promise.all([
      Promise.allSettled(
        top3Investors.map(async (inv) => {
          const leadPartner = inv.partners?.[0] || { name: 'Managing Partner', title: 'Partner' };
          const resp = await fetch('/api/gemini/outreach-strategy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              investorName: inv.canonicalName,
              companyProfile: savedCompany,
              investorDetails: inv,
              selectedPartner: leadPartner,
            }),
          });
          if (!resp.ok) return null;
          const body = await resp.json();
          const parsedStrategy = typeof body.result === 'string' ? safeJsonParse(body.result) : body.result;
          return { investor: inv, strategy: parsedStrategy };
        })
      ),
      fetch('/api/battlecards/auto-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: savedCompany.name,
          industry: (savedCompany.sectors || []).join(', ') || 'Technology',
          description: savedCompany.oneLineDescription,
          fullDescription: savedCompany.fullDescription || '',
          count: 3,
          existingCompetitors: [],
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    // Persist drafted outreach campaigns onto investors (local cache + Firestore where possible)
    const updatedLocalInvestors: Investor[] = [];
    for (const res of outreachResults) {
      if (res.status === 'fulfilled' && res.value?.strategy) {
        draftedCampaignsCount++;
        const updatedInv: Investor = {
          ...res.value.investor,
          savedCampaign: {
            ...res.value.strategy,
            generatedAt: new Date().toISOString(),
            autoPrepared: true,
            sentStatus: 'draft_ready_for_review',
          },
        };
        updatedLocalInvestors.push(updatedInv);
        try {
          await setDoc(doc(db, 'investors', updatedInv.id), { savedCampaign: updatedInv.savedCampaign }, { merge: true });
        } catch {
          // non-blocking if permissions restrict investor collection writes
        }
      }
    }

    // Merge into local saved investors cache so CRM immediately displays the saved draft
    if (updatedLocalInvestors.length > 0) {
      try {
        const existingLocalRaw = localStorage.getItem('rm_saved_investors') || localStorage.getItem('cc_saved_investors');
        const existingLocal: Investor[] = existingLocalRaw ? JSON.parse(existingLocalRaw) : [];
        const localMap = new Map<string, Investor>();
        existingLocal.forEach((i) => localMap.set(i.id, i));
        updatedLocalInvestors.forEach((i) => localMap.set(i.id, i));
        const mergedLocal = Array.from(localMap.values());
        localStorage.setItem('rm_saved_investors', JSON.stringify(mergedLocal));
        localStorage.setItem('cc_saved_investors', JSON.stringify(mergedLocal));
      } catch {
        // ignore localStorage quota errors
      }
    }

    if (battlecardsResult?.battlecards && Array.isArray(battlecardsResult.battlecards)) {
      const cards: BattlecardData[] = battlecardsResult.battlecards.map((c: any) => ({
        ...c,
        autoDiscovered: true,
        companyId: savedCompany.id,
        companyName: savedCompany.name,
      }));
      battlecardsCount = cards.length;
      await saveCompanyBattlecards(savedCompany.id, cards, battlecardsResult.marketSummary || null);
    }

    onStepUpdate(
      'prep_outreach_and_intel',
      'completed',
      `Prepared ${draftedCampaignsCount} investor pitch drafts & ${battlecardsCount} battlecards (0 messages sent)`
    );

    return {
      mode: 'capital',
      company: savedCompany,
      matchedCount,
      crmAddedCount,
      draftedCampaignsCount,
      battlecardsCount,
      messagesSentCount: 0,
      topMatchNames,
      summaryHeadline: `${savedCompany.name} is saved and calibrated with ${crmAddedCount} high-fit investors added to your CRM, ${draftedCampaignsCount} personalized outreach campaigns drafted, and ${battlecardsCount} competitive battlecards ready—with 0 messages sent.`,
    };
  }
}
