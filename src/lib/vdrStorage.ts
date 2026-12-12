import { 
  collection, doc, getDocs, getDoc, setDoc, deleteDoc, writeBatch 
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  VDRDocument, VDRTrackableLink, VDRViewingSession, VDRSlide, VDRAIReview, VDRSlideHeatmapItem 
} from '../types/vdr';

// High-impact initial pitch deck for default company profile
export const DEFAULT_SERIES_A_SLIDES: VDRSlide[] = [
  {
    slideNumber: 1,
    title: "Apex AI Technologies",
    subtitle: "Enterprise Autonomous AI Compliance & Security Intelligence",
    slideType: "title",
    mockVisualType: "hero",
    keyHighlights: [
      "Series A Investment Presentation — $12.0M Target Raise",
      "Founded by enterprise AI and cybersecurity alumni from MIT & Palantir",
      "Protecting 40+ Fortune 500 banks, healthcare systems, and defense contractors"
    ],
    metrics: [
      { label: "ARR Run-Rate", value: "$3.8M", change: "+240% YoY" },
      { label: "Target Round", value: "$12.0M", subtext: "Series A" },
      { label: "Net Retention", value: "142%", subtext: "Enterprise Tier" }
    ],
    speakerNotes: "Opening slide: Anchor on our proprietary autonomy engine and explosive enterprise traction in regulated AI governance."
  },
  {
    slideNumber: 2,
    title: "The Enterprise AI Dilemma",
    subtitle: "Every CIO wants LLMs; Every CISO and Regulated Board is Terrified",
    slideType: "problem",
    mockVisualType: "problem_grid",
    keyHighlights: [
      "Unbounded Model Hallucinations: Critical failure in financial reporting and clinical workflows.",
      "Data Leakage & PII Exfiltration: Employee prompt logs exposing intellectual property to third-party model providers.",
      "Regulatory Deadlines: EU AI Act & SEC Cybersecurity disclosure rules imposing $35M+ non-compliance penalties."
    ],
    metrics: [
      { label: "Compliance Risk", value: "$4.2T", subtext: "Regulated Tech TAM" },
      { label: "Blocked AI Projects", value: "68%", subtext: "Gartner 2025 Study" }
    ],
    speakerNotes: "Explain that enterprise AI adoption is bottlenecked not by model intelligence, but by deterministic governance and safety guardrails."
  },
  {
    slideNumber: 3,
    title: "The Apex Autonomy Engine",
    subtitle: "Real-Time Neural Firewall & Deterministic Verification Kernel",
    slideType: "solution",
    mockVisualType: "diagram",
    keyHighlights: [
      "Zero-Latency Interception: Inspects prompts and completions in <4.8ms before reaching foundational models.",
      "Synthetic Red-Teaming: Continuous automated adversarial attacks to stress-test internal agentic workflows.",
      "Air-Gapped Sovereign Deployment: Fully deployable inside customer VPC (AWS, Azure GovCloud, On-Premise Kubernetes)."
    ],
    metrics: [
      { label: "Latency Overhead", value: "<4.8ms", subtext: "Industry Best" },
      { label: "False Positive Rate", value: "0.012%", subtext: "Patented Kernel" }
    ],
    speakerNotes: "Highlight our 3 granted US patents on deterministic model output verification."
  },
  {
    slideNumber: 4,
    title: "Enormous & Expanding Market Wedge",
    subtitle: "$32B Enterprise AI Security & Governance Market by 2028",
    slideType: "market_size",
    mockVisualType: "market_circles",
    keyHighlights: [
      "TAM: $32.4B Global Enterprise AI Governance & Security market (48% CAGR).",
      "SAM: $8.9B Tier-1 Regulated Banking, Healthcare, and Defense institutions in North America & EU.",
      "SOM: $1.8B Immediate replacement market for legacy DLP and custom internal proxy wrappers."
    ],
    metrics: [
      { label: "Total TAM", value: "$32.4B", subtext: "48% CAGR" },
      { label: "Serviceable SAM", value: "$8.9B", subtext: "Regulated Verticals" }
    ],
    speakerNotes: "Position Apex as the indispensable cyber layer for all enterprise agent deployments."
  },
  {
    slideNumber: 5,
    title: "Explosive Enterprise Traction",
    subtitle: "$3.8M ARR with 240% YoY Growth & 142% Net Revenue Retention",
    slideType: "traction",
    mockVisualType: "metrics_grid",
    keyHighlights: [
      "Customer Base: 42 Tier-1 Enterprise customers (Avg ACV $92,000/yr).",
      "Velocity: Zero to $3.8M ARR in 18 months post-Seed.",
      "Expansion Engine: Top 10 customers expanded contract size by 2.8x within 9 months of initial pilot."
    ],
    metrics: [
      { label: "Current ARR", value: "$3.8M", change: "+240% YoY" },
      { label: "Avg Contract ACV", value: "$92K", change: "+65% YoY" },
      { label: "Gross Margin", value: "86%", subtext: "Pure SaaS Model" },
      { label: "CAC Payback", value: "6.2 Mo", subtext: "Top Decile" }
    ],
    speakerNotes: "Our land-and-expand motion starts with 1 internal agent and expands to company-wide LLM deployments."
  },
  {
    slideNumber: 6,
    title: "Competitive Moat & Defensibility",
    subtitle: "Patented Verification Kernel vs. Fragile Heuristic Wrappers",
    slideType: "competition",
    mockVisualType: "table",
    keyHighlights: [
      "Proprietary Guardrail IP: 3 awarded US patents covering real-time token stream verification.",
      "Enterprise Certifications: SOC2 Type II, FedRAMP In-Process, ISO 27001, HIPAA compliant.",
      "High Switching Costs: Deeply embedded as the proxy layer in all corporate CI/CD and agent runtimes."
    ],
    metrics: [
      { label: "Awarded Patents", value: "3", subtext: "4 Pending" },
      { label: "Security Tier", value: "SOC2 + FedRAMP", subtext: "Enterprise Ready" }
    ],
    speakerNotes: "Contrast our kernel architecture against shallow prompt-filter wrappers that fail multi-turn jailbreaks."
  },
  {
    slideNumber: 7,
    title: "World-Class Team of Operators & Ph.Ds",
    subtitle: "Deep Domain Mastery from MIT, DARPA, Palantir, and CrowdStrike",
    slideType: "team",
    mockVisualType: "team_cards",
    keyHighlights: [
      "Robert Williams (CEO): Former VP of Security at CloudSecure (Acquired for $480M); Stanford CS.",
      "Dr. Elena Rostova (CTO): Ex-MIT CSAIL Lead Researcher; 14 AI publications; 5 granted patents.",
      "Marcus Vance (Head of Enterprise GTM): Scaled Palantir Commercial GTM from $10M to $120M."
    ],
    metrics: [
      { label: "Core Team", value: "24", subtext: "16 Engineers & Researchers" },
      { label: "Prior Exits", value: "3", subtext: "Combined $1.2B Value" }
    ],
    speakerNotes: "The team has built and scaled enterprise security infrastructure through multiple economic cycles."
  },
  {
    slideNumber: 8,
    title: "Financial Projections & Unit Economics",
    subtitle: "Path to $30M ARR by 2028 with Rule of 60 Capital Efficiency",
    slideType: "financials",
    mockVisualType: "bar_chart",
    keyHighlights: [
      "2026 Forecast: $9.4M ARR (+147% YoY) driven by expanded 12-person outbound enterprise sales pod.",
      "2027 Forecast: $21.0M ARR (+123% YoY) with international expansion into EMEA.",
      "2028 Target: $38.5M ARR with positive operating cash flow."
    ],
    metrics: [
      { label: "2025 (Actual)", value: "$3.8M", subtext: "Base" },
      { label: "2026 (Target)", value: "$9.4M", subtext: "Projected" },
      { label: "2027 (Target)", value: "$21.0M", subtext: "Projected" },
      { label: "2028 (Target)", value: "$38.5M", subtext: "Scale" }
    ],
    speakerNotes: "Investors consistently spend the most time studying our CAC payback and net expansion math on this slide."
  },
  {
    slideNumber: 9,
    title: "The Round & Use of Funds",
    subtitle: "$12.0M Series A to Solidify Category Leadership",
    slideType: "the_ask",
    mockVisualType: "timeline",
    keyHighlights: [
      "Round Size: $12,000,000 Series A Preferred Equity / SAFE conversion.",
      "55% Engineering & Research: Accelerate multi-modal agent red-teaming kernel.",
      "35% Enterprise Go-To-Market: Scale US East/West enterprise account executive team.",
      "10% Security Certifications: Complete FedRAMP High and global sovereign compliance."
    ],
    metrics: [
      { label: "Target Raise", value: "$12.0M", subtext: "Series A" },
      { label: "Runway", value: "28 Months", subtext: "Post-Close" },
      { label: "Existing Co-Investors", value: "$4.5M Seed", subtext: "Pro-Rata Committed" }
    ],
    speakerNotes: "Closing ask: Seeking a lead partner with deep enterprise SaaS and AI infrastructure network."
  }
];

export const DEFAULT_AI_REVIEW: VDRAIReview = {
  ventureGrade: "A (Top 5% Series A Readiness)",
  gradeScore: 95,
  executiveTeaser: "Apex AI Technologies is the deterministic neural firewall for enterprise generative AI. With $3.8M ARR (+240% YoY), 142% NRR, and 42 Fortune 500 contracts, Apex solves the critical hallucination, PII leakage, and regulatory bottlenecks preventing enterprise agent deployment.",
  strengths: [
    "Elite 142% Net Revenue Retention proves extraordinary enterprise product-market fit and low churn.",
    "True defensibility with 3 granted US patents rather than shallow API wrapper mechanics.",
    "Exceptional capital efficiency ($3.8M ARR off $4.5M seed capital with 6.2 month CAC payback)."
  ],
  diligenceObjections: [
    {
      objection: "Will hyperscalers (OpenAI, Microsoft, AWS) build native guardrails into their frontier models?",
      counterPitch: "Enterprises demand a vendor-agnostic, third-party governance layer. Customers will not allow Microsoft to audit Google Gemini or OpenAI models. Apex sits as the neutral sovereign proxy."
    },
    {
      objection: "Is the ACV expansion reliant on custom services or pure software subscriptions?",
      counterPitch: "86% pure software gross margin. Expansion is 100% usage-based token tier licensing and additional department seat licenses."
    }
  ],
  talkingPoints: [
    "Lead with the $3.8M ARR and 142% NRR to establish immediate top-decile traction.",
    "Stress the 3 granted patents to neutralize the 'shallow AI wrapper' skepticism.",
    "Highlight customer logos in banking and defense to prove high switching barriers."
  ],
  narrativeFlowTips: [
    "Slide 5 (Traction) is your strongest anchor — spend 40% of the pitch time here.",
    "Ensure the transition from Problem (Slide 2) to Solution (Slide 3) highlights the <4.8ms zero-latency benchmark."
  ],
  evaluatedAt: new Date().toISOString()
};

export const DEFAULT_DOCUMENTS: VDRDocument[] = [
  {
    id: 'doc-apex-pitch-deck-2026',
    companyId: 'company-apex-demo',
    title: 'Apex AI Series A Pitch Deck (Q1 2026)',
    description: 'Primary 9-slide investor presentation detailing $12M Series A round, $3.8M ARR traction, enterprise architecture, and financial model.',
    category: 'pitch_deck',
    fileType: 'slides',
    fileName: 'Apex_AI_Series_A_Deck_2026.pdf',
    fileSize: '4.8 MB',
    version: 'v2.4 (Partner Final)',
    pageCount: DEFAULT_SERIES_A_SLIDES.length,
    uploadedAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-02T14:30:00.000Z',
    isPrimaryPitchDeck: true,
    slides: DEFAULT_SERIES_A_SLIDES,
    aiReview: DEFAULT_AI_REVIEW,
    confidentialityLevel: 'Confidential'
  },
  {
    id: 'doc-apex-financial-model',
    companyId: 'company-apex-demo',
    title: 'Financial Projections & Unit Economics 2026-2029',
    description: 'Complete 3-statement financial model, headcount projections, revenue waterfall by cohort, and CAC/LTV payback dynamics.',
    category: 'financials',
    fileType: 'spreadsheet',
    fileName: 'Apex_Financial_Model_2026_2029.xlsx',
    fileSize: '2.1 MB',
    version: 'v1.8',
    pageCount: 6,
    uploadedAt: '2026-03-01T11:15:00.000Z',
    updatedAt: '2026-03-01T11:15:00.000Z',
    isPrimaryPitchDeck: false,
    slides: [
      {
        slideNumber: 1,
        title: "Executive Financial Summary & KPI Summary",
        subtitle: "Key operating metrics and headcount overview",
        slideType: "financials",
        mockVisualType: "metrics_grid",
        keyHighlights: ["$3.8M Current ARR", "86% Gross Margin", "142% Net Revenue Retention"]
      },
      {
        slideNumber: 2,
        title: "Monthly Revenue Waterfall & Cohort Retention",
        subtitle: "Gross churn <0.4% per month with 18-month expansion curve",
        slideType: "financials",
        mockVisualType: "bar_chart",
        keyHighlights: ["Cohort net expansion exceeds 160% by Month 12", "Negative net churn across all customer tiers"]
      }
    ],
    sheets: [
      {
        name: "Executive Financial Summary & KPIs",
        headers: ["Metric", "FY2024 Actual", "FY2025 Actual", "FY2026 Forecast", "FY2027 Projected"],
        rows: [
          ["Ending ARR", "$1.1M", "$3.8M", "$11.4M", "$28.5M"],
          ["YoY Growth Rate", "+280%", "+245%", "+200%", "+150%"],
          ["Gross Profit Margin", "81.2%", "86.4%", "87.5%", "88.0%"],
          ["Net Revenue Retention", "128%", "142%", "145%", "140%"],
          ["Gross Revenue Retention", "96.5%", "98.2%", "98.5%", "98.5%"],
          ["CAC Payback Period", "8.5 Mo", "6.2 Mo", "5.8 Mo", "5.5 Mo"],
          ["Net Burn Multiple", "1.6x", "0.9x", "0.6x", "0.3x"]
        ],
        summaryMetrics: [
          { label: "Current ARR", value: "$3.8M", subtext: "+240% YoY" },
          { label: "Gross Margin", value: "86.4%", subtext: "Enterprise SaaS" },
          { label: "Net Retention", value: "142%", subtext: "Top Decile" },
          { label: "CAC Payback", value: "6.2 Mo", subtext: "Best-in-class" }
        ]
      },
      {
        name: "Cohort Revenue Waterfall",
        headers: ["Cohort Year", "Initial ACV", "Month 6", "Month 12", "Month 18", "Net Expansion"],
        rows: [
          ["2024 H1 Enterprise", "$65,000", "$92,000", "$148,000", "$195,000", "300%"],
          ["2024 H2 Enterprise", "$78,000", "$110,000", "$172,000", "$220,000", "282%"],
          ["2025 H1 Enterprise", "$92,000", "$135,000", "$210,000", "$275,000", "298%"],
          ["2025 H2 Enterprise", "$105,000", "$152,000", "$240,000", "$310,000", "295%"]
        ]
      }
    ],
    confidentialityLevel: 'Confidential'
  },
  {
    id: 'doc-apex-diligence-memo',
    companyId: 'company-apex-demo',
    title: 'Enterprise Customer Case Studies & Diligence Memo',
    description: 'Technical benchmark studies, SOC2 compliance reports, and verified ROI case studies from Global 500 banks.',
    category: 'diligence',
    fileType: 'memo',
    fileName: 'Apex_Enterprise_Diligence_Pack.pdf',
    fileSize: '3.6 MB',
    version: 'v1.2',
    pageCount: 3,
    uploadedAt: '2026-03-01T12:00:00.000Z',
    updatedAt: '2026-03-01T12:00:00.000Z',
    isPrimaryPitchDeck: false,
    slides: [
      {
        slideNumber: 1,
        title: "Tier 1 Banking Case Study: Autonomous Loan Decisioning",
        subtitle: "Prevented 100% of hallucinations across 2.4M customer interactions",
        slideType: "traction",
        mockVisualType: "hero",
        keyHighlights: ["Customer expanded contract from $60K pilot to $280K enterprise deployment"]
      },
      {
        slideNumber: 2,
        title: "SOC2 Type II Audit Certification & Security Architecture",
        subtitle: "Zero security incidents and full air-gapped sovereign VPC compliance",
        slideType: "traction",
        mockVisualType: "diagram",
        keyHighlights: ["Third-party accredited audit completed by top tier cybersecurity firm"]
      },
      {
        slideNumber: 3,
        title: "Intellectual Property, Patents & Regulatory Alignment",
        subtitle: "3 granted US patents on deterministic model output verification",
        slideType: "solution",
        mockVisualType: "hero",
        keyHighlights: ["EU AI Act and SEC compliance verification ready for institutional audit"]
      }
    ],
    sections: [
      {
        pageNumber: 1,
        title: "Tier 1 Banking Case Study: Autonomous Loan Decisioning",
        subtitle: "Prevented 100% of model hallucinations across 2.4M customer interactions",
        clauseNumber: "DIL-01",
        content: "A Global Tier-1 commercial bank deployed the platform as a real-time neural verification firewall preceding customer-facing underwriting models. Over a 9-month audit window covering 2,400,000 loan decisions, the platform flagged and neutralized 14,200 hallucinated compliance anomalies with zero false positives.",
        keyPoints: [
          "Customer expanded annual contract value from a $60,000 pilot to a $280,000 multi-year production rollout.",
          "Net underwriting processing latency decreased by 84% compared to manual compliance review.",
          "Full compliance with CFPB algorithmic disclosure requirements."
        ]
      },
      {
        pageNumber: 2,
        title: "SOC2 Type II Audit Certification & Security Architecture",
        subtitle: "Zero security incidents and full air-gapped sovereign VPC compliance",
        clauseNumber: "DIL-02",
        content: "The company maintains active SOC2 Type II compliance covering Security, Availability, and Confidentiality trust service criteria. Continuous automated penetration testing and third-party red-teaming verify that tenant prompt data is never ingested into foundational training models.",
        keyPoints: [
          "Clean audit opinion delivered with zero exceptions by leading cyber accounting firm.",
          "End-to-end customer-managed KMS encryption across all data at rest and in transit.",
          "Automated GDPR, CCPA, and HIPAA compliance enforcement filters."
        ]
      },
      {
        pageNumber: 3,
        title: "Intellectual Property, Patents & Regulatory Alignment",
        subtitle: "3 granted US patents on deterministic model output verification",
        clauseNumber: "DIL-03",
        content: "The company has secured 3 granted US utility patents and 4 pending patent applications covering low-latency deterministic model inspection, synthetic prompt adversarial verification, and cryptographically verified audit trails.",
        keyPoints: [
          "US Patent #11,842,109: Low-latency neural firewall verification kernel.",
          "US Patent #11,928,344: Deterministic compliance assertion for multi-agent workflows.",
          "Direct regulatory alignment with EU AI Act High-Risk system documentation guidelines."
        ]
      }
    ],
    confidentialityLevel: 'Strict NDA'
  }
];

export const DEFAULT_TRACKABLE_LINKS: VDRTrackableLink[] = [
  {
    id: 'vdr-link-sequoia-chen',
    documentId: 'doc-apex-pitch-deck-2026',
    documentTitle: 'Apex AI Series A Pitch Deck (Q1 2026)',
    companyId: 'company-apex-demo',
    name: 'Sarah Chen @ Sequoia Capital',
    recipientName: 'Sarah Chen',
    recipientEmail: 'schen@sequoiacap.com',
    recipientFirm: 'Sequoia Capital',
    associatedInvestorId: 'demo-inv-sequoia',
    slug: 'seq-apex-schen',
    createdAt: '2026-03-01T14:00:00.000Z',
    isActive: true,
    requireEmail: true,
    allowDownload: false,
    watermarkEnabled: true,
    customWatermarkText: 'CONFIDENTIAL — PREPARED FOR SEQUOIA CAPITAL',
    totalViews: 6,
    uniqueViewers: 3,
    totalTimeSpentSeconds: 480,
    averageCompletionPercentage: 94,
    lastViewedAt: '2026-03-03T09:42:00.000Z',
    forwardingDetected: true,
    viewerEmailsRecorded: ['schen@sequoiacap.com', 'mgupta@sequoiacap.com', 'analyst-associate@sequoiacap.com']
  },
  {
    id: 'vdr-link-a16z-kramer',
    documentId: 'doc-apex-pitch-deck-2026',
    documentTitle: 'Apex AI Series A Pitch Deck (Q1 2026)',
    companyId: 'company-apex-demo',
    name: 'David Kramer @ Andreessen Horowitz',
    recipientName: 'David Kramer',
    recipientEmail: 'dkramer@a16z.com',
    recipientFirm: 'Andreessen Horowitz (a16z)',
    associatedInvestorId: 'demo-inv-a16z',
    slug: 'a16z-apex-kramer',
    createdAt: '2026-03-02T10:00:00.000Z',
    isActive: true,
    requireEmail: true,
    allowDownload: false,
    watermarkEnabled: true,
    customWatermarkText: 'CONFIDENTIAL — a16z DEAL TEAM',
    totalViews: 4,
    uniqueViewers: 2,
    totalTimeSpentSeconds: 365,
    averageCompletionPercentage: 88,
    lastViewedAt: '2026-03-02T16:18:00.000Z',
    forwardingDetected: false,
    viewerEmailsRecorded: ['dkramer@a16z.com', 'dealflow@a16z.com']
  },
  {
    id: 'vdr-link-bessemer-vogel',
    documentId: 'doc-apex-pitch-deck-2026',
    documentTitle: 'Apex AI Series A Pitch Deck (Q1 2026)',
    companyId: 'company-apex-demo',
    name: 'Alex Vogel @ Bessemer Venture Partners',
    recipientName: 'Alex Vogel',
    recipientEmail: 'avogel@bvp.com',
    recipientFirm: 'Bessemer Venture Partners',
    associatedInvestorId: 'demo-inv-bessemer',
    slug: 'bvp-apex-vogel',
    createdAt: '2026-03-02T15:30:00.000Z',
    isActive: true,
    requireEmail: true,
    allowDownload: false,
    watermarkEnabled: true,
    customWatermarkText: 'CONFIDENTIAL — BESSEMER VENTURE PARTNERS',
    totalViews: 2,
    uniqueViewers: 1,
    totalTimeSpentSeconds: 220,
    averageCompletionPercentage: 77,
    lastViewedAt: '2026-03-03T08:15:00.000Z',
    forwardingDetected: false,
    viewerEmailsRecorded: ['avogel@bvp.com']
  }
];

export const DEFAULT_VIEWING_SESSIONS: VDRViewingSession[] = [
  {
    id: 'sess-seq-01',
    linkId: 'vdr-link-sequoia-chen',
    documentId: 'doc-apex-pitch-deck-2026',
    companyId: 'company-apex-demo',
    viewerEmail: 'schen@sequoiacap.com',
    viewerName: 'Sarah Chen (Partner)',
    viewerFirm: 'Sequoia Capital',
    location: 'Menlo Park, CA',
    device: 'Mac / Safari 18',
    startedAt: '2026-03-03T09:35:00.000Z',
    endedAt: '2026-03-03T09:42:00.000Z',
    totalDurationSeconds: 420,
    completionPercentage: 100,
    slidesViewedCount: 9,
    slideDwellTimes: {
      1: 15,
      2: 32,
      3: 54,
      4: 28,
      5: 110, // Spent nearly 2 mins on Traction!
      6: 45,
      7: 38,
      8: 68, // Studied Financial Projections
      9: 30
    },
    downloaded: false
  },
  {
    id: 'sess-seq-02',
    linkId: 'vdr-link-sequoia-chen',
    documentId: 'doc-apex-pitch-deck-2026',
    companyId: 'company-apex-demo',
    viewerEmail: 'mgupta@sequoiacap.com',
    viewerName: 'Manish Gupta (Principal)',
    viewerFirm: 'Sequoia Capital',
    location: 'San Francisco, CA',
    device: 'Mac / Chrome 124',
    startedAt: '2026-03-03T10:15:00.000Z',
    endedAt: '2026-03-03T10:21:00.000Z',
    totalDurationSeconds: 360,
    completionPercentage: 100,
    slidesViewedCount: 9,
    slideDwellTimes: {
      1: 10,
      2: 24,
      3: 65,
      4: 20,
      5: 95,
      6: 50,
      7: 30,
      8: 48,
      9: 18
    },
    downloaded: false
  },
  {
    id: 'sess-a16z-01',
    linkId: 'vdr-link-a16z-kramer',
    documentId: 'doc-apex-pitch-deck-2026',
    companyId: 'company-apex-demo',
    viewerEmail: 'dkramer@a16z.com',
    viewerName: 'David Kramer (Partner)',
    viewerFirm: 'Andreessen Horowitz (a16z)',
    location: 'Menlo Park, CA',
    device: 'Mac / Chrome 124',
    startedAt: '2026-03-02T16:10:00.000Z',
    endedAt: '2026-03-02T16:18:00.000Z',
    totalDurationSeconds: 365,
    completionPercentage: 88,
    slidesViewedCount: 8,
    slideDwellTimes: {
      1: 12,
      2: 28,
      3: 72,
      4: 25,
      5: 85,
      6: 40,
      7: 35,
      8: 68
    },
    downloaded: false
  }
];

// ----------------------------------------------------
// STORAGE & FIRESTORE CRUD OPERATIONS
// ----------------------------------------------------

export async function loadCompanyVDRDocuments(companyId: string | null | undefined): Promise<VDRDocument[]> {
  const cid = companyId || 'default';
  const storageKey = `vdr_docs_${cid}`;

  // First check local storage
  try {
    const local = localStorage.getItem(storageKey);
    if (local) {
      const parsed: VDRDocument[] = JSON.parse(local);
      if (parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn("Local storage read error for VDR docs:", e);
  }

  // If demo company, avoid unauthenticated Firestore query
  if (companyId.startsWith('company-apex') || companyId === 'default' || companyId.startsWith('demo-')) {
    const seeded = DEFAULT_DOCUMENTS.map(d => ({ ...d, companyId: cid }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(seeded));
    } catch (e) {
      console.warn(e);
    }
    return seeded;
  }

  // Try Firestore for real authenticated companies
  if (companyId && db) {
    try {
      const snap = await getDocs(collection(db, 'companies', companyId, 'vdrDocuments'));
      const list: VDRDocument[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as VDRDocument));
      if (list.length > 0) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(list));
        } catch (e) {
          console.warn("Storage quota exceeded", e);
        }
        return list;
      }
    } catch (err) {
      console.warn("Firestore VDR docs fetch note:", err);
    }
  }

  // Seed default baseline
  const seeded = DEFAULT_DOCUMENTS.map(d => ({ ...d, companyId: cid }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(seeded));
  } catch (e) {
    console.warn(e);
  }
  return seeded;
}

export async function saveCompanyVDRDocument(companyId: string, docData: VDRDocument): Promise<void> {
  const cid = companyId || 'default';
  const storageKey = `vdr_docs_${cid}`;

  // Update local storage
  const current = await loadCompanyVDRDocuments(cid);
  const index = current.findIndex(d => d.id === docData.id);
  let updated: VDRDocument[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = docData;
  } else {
    updated = [docData, ...current];
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated));
  } catch (e) {
    console.warn("Storage quota exceeded", e);
  }

  // Sync to Firestore
  if (companyId && db) {
    try {
      const cleanData = JSON.parse(JSON.stringify(docData));
      await setDoc(doc(db, 'companies', companyId, 'vdrDocuments', docData.id), cleanData, { merge: true });
    } catch (e) {
      console.warn("Firestore save VDR doc error:", e);
    }
  }
}

export async function deleteCompanyVDRDocument(companyId: string, documentId: string): Promise<void> {
  const cid = companyId || 'default';
  const storageKey = `vdr_docs_${cid}`;

  const current = await loadCompanyVDRDocuments(cid);
  const filtered = current.filter(d => d.id !== documentId);
  try {
    localStorage.setItem(storageKey, JSON.stringify(filtered));
  } catch (e) {
    console.warn("Storage quota exceeded", e);
  }

  if (companyId && db) {
    try {
      await deleteDoc(doc(db, 'companies', companyId, 'vdrDocuments', documentId));
    } catch (e) {
      console.warn("Firestore delete VDR doc error:", e);
    }
  }
}

export async function loadCompanyVDRLinks(companyId: string | null | undefined): Promise<VDRTrackableLink[]> {
  const cid = companyId || 'default';
  const storageKey = `vdr_links_${cid}`;

  try {
    const local = localStorage.getItem(storageKey);
    if (local) {
      const parsed: VDRTrackableLink[] = JSON.parse(local);
      if (parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn(e);
  }

  if (companyId && db) {
    try {
      const snap = await getDocs(collection(db, 'companies', companyId, 'vdrLinks'));
      const list: VDRTrackableLink[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as VDRTrackableLink));
      if (list.length > 0) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(list));
        } catch (e) {
          console.warn("Storage quota exceeded", e);
        }
        return list;
      }
    } catch (err) {
      console.warn(err);
    }
  }

  const seeded = DEFAULT_TRACKABLE_LINKS.map(l => ({ ...l, companyId: cid }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(seeded));
  } catch (e) {
    console.warn(e);
  }
  return seeded;
}

export async function saveCompanyVDRLink(companyId: string, linkData: VDRTrackableLink): Promise<void> {
  const cid = companyId || 'default';
  const storageKey = `vdr_links_${cid}`;

  const current = await loadCompanyVDRLinks(cid);
  const index = current.findIndex(l => l.id === linkData.id);
  let updated: VDRTrackableLink[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = linkData;
  } else {
    updated = [linkData, ...current];
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated));
  } catch (e) {
    console.warn("Storage quota exceeded", e);
  }

  if (companyId && db) {
    try {
      await setDoc(doc(db, 'companies', companyId, 'vdrLinks', linkData.id), linkData, { merge: true });
    } catch (e) {
      console.warn(e);
    }
  }
}

export async function loadCompanyVDRSessions(companyId: string | null | undefined): Promise<VDRViewingSession[]> {
  const cid = companyId || 'default';
  const storageKey = `vdr_sessions_${cid}`;

  try {
    const local = localStorage.getItem(storageKey);
    if (local) {
      const parsed: VDRViewingSession[] = JSON.parse(local);
      if (parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn(e);
  }

  if (companyId && db) {
    try {
      const snap = await getDocs(collection(db, 'companies', companyId, 'vdrSessions'));
      const list: VDRViewingSession[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as VDRViewingSession));
      if (list.length > 0) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(list));
        } catch (e) {
          console.warn("Storage quota exceeded", e);
        }
        return list;
      }
    } catch (err) {
      console.warn(err);
    }
  }

  const seeded = DEFAULT_VIEWING_SESSIONS.map(s => ({ ...s, companyId: cid }));
  try {
    localStorage.setItem(storageKey, JSON.stringify(seeded));
  } catch (e) {
    console.warn(e);
  }
  return seeded;
}

export async function recordViewingSessionTelemetry(
  companyId: string,
  sessionData: VDRViewingSession
): Promise<void> {
  const cid = companyId || 'default';
  const storageKey = `vdr_sessions_${cid}`;

  // Update sessions list
  const current = await loadCompanyVDRSessions(cid);
  const index = current.findIndex(s => s.id === sessionData.id);
  let updatedSessions: VDRViewingSession[];
  if (index >= 0) {
    updatedSessions = [...current];
    updatedSessions[index] = sessionData;
  } else {
    updatedSessions = [sessionData, ...current];
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(updatedSessions));
  } catch (e) {
    console.warn("Storage quota exceeded", e);
  }

  // Also update aggregate metrics on the associated trackable link
  const links = await loadCompanyVDRLinks(cid);
  const targetLink = links.find(l => l.id === sessionData.linkId);
  if (targetLink) {
    const linkSessions = updatedSessions.filter(s => s.linkId === targetLink.id);
    const uniqueEmails = new Set<string>();
    let totalSecs = 0;
    let completionSum = 0;

    linkSessions.forEach(s => {
      if (s.viewerEmail) uniqueEmails.add(s.viewerEmail.toLowerCase());
      totalSecs += s.totalDurationSeconds || 0;
      completionSum += s.completionPercentage || 0;
    });

    const isForwarded = uniqueEmails.size > 1;

    const updatedLink: VDRTrackableLink = {
      ...targetLink,
      totalViews: linkSessions.length,
      uniqueViewers: Math.max(1, uniqueEmails.size),
      totalTimeSpentSeconds: totalSecs,
      averageCompletionPercentage: Math.round(completionSum / Math.max(1, linkSessions.length)),
      lastViewedAt: new Date().toISOString(),
      forwardingDetected: isForwarded,
      viewerEmailsRecorded: Array.from(uniqueEmails)
    };

    await saveCompanyVDRLink(cid, updatedLink);
  }

  if (companyId && db) {
    try {
      await setDoc(doc(db, 'companies', companyId, 'vdrSessions', sessionData.id), sessionData, { merge: true });
    } catch (e) {
      console.warn(e);
    }
  }
}

/**
 * Calculates DocSend-grade slide heatmap analytics across all viewing sessions
 */
export function computeSlideHeatmap(
  document: VDRDocument,
  sessions: VDRViewingSession[]
): VDRSlideHeatmapItem[] {
  const docSessions = sessions.filter(s => s.documentId === document.id);
  const totalSessions = Math.max(1, docSessions.length);

  return document.slides.map(slide => {
    let totalDwell = 0;
    let viewCount = 0;

    docSessions.forEach(s => {
      const dwell = s.slideDwellTimes?.[slide.slideNumber] || 0;
      if (dwell > 0) {
        viewCount++;
        totalDwell += dwell;
      }
    });

    const avgTime = viewCount > 0 ? Math.round(totalDwell / viewCount) : 0;
    const dropoffRate = Math.round(((totalSessions - viewCount) / totalSessions) * 100);

    let engagementRating: 'High' | 'Moderate' | 'Skimmed' = 'Moderate';
    if (avgTime > 45) {
      engagementRating = 'High';
    } else if (avgTime < 15) {
      engagementRating = 'Skimmed';
    }

    return {
      slideNumber: slide.slideNumber,
      title: slide.title,
      slideType: slide.slideType,
      averageTimeSeconds: avgTime,
      totalViews: viewCount,
      dropoffRate,
      engagementRating
    };
  });
}
