import { ADDITIONAL_INVESTORS } from './additionalInvestors';
import { DMV_INVESTORS } from './dmvInvestors';
import { US_VERIFIED_VENTURE_CAPITAL } from './usVentureCapitalCatalog';
import { US_PRIVATE_EQUITY_BATCH_1 } from './usPrivateEquityBatch1';
import { US_PRIVATE_EQUITY_BATCH_2 } from './usPrivateEquityBatch2';
import { US_PRIVATE_EQUITY_BATCH_3 } from './usPrivateEquityBatch3';
import { US_PRIVATE_EQUITY_BATCH_4 } from './usPrivateEquityBatch4';
import { Company, CompanyICP, Investor, LinkedInConnection } from '../types';
import { UserProfile } from './auth';

export const EMPTY_ICP: CompanyICP = {
  gtmModel: 'B2B',
  targetIndustries: [],
  companySizes: [],
  targetBuyerPersonas: [],
  coreValueProposition: '',
  painPointsSolved: [],
  targetACV: 0,
  techStackDependencies: [],
  salesCycleMonths: undefined,
  willingnessToPaySignals: [],
  targetAOV: 0,
  targetLTV: 0,
  b2cDemographics: {
    ageRange: '',
    incomeLevel: '',
    locations: []
  },
  b2cPsychographics: [],
  b2cValueProposition: '',
  b2cAcquisitionChannels: [],
  b2cBuyingTriggers: [],
  weightIndustry: 25,
  weightHeadcount: 20,
  weightTechStack: 20,
  weightDealSize: 20,
  weightSignals: 15
};

export const DEMO_USER_ID = 'demo-evaluator-user';

export const DEMO_USER = {
  uid: DEMO_USER_ID,
  email: 'demo@capitalcompass.ai',
  displayName: 'Demo User',
  photoURL: '',
  emailVerified: true,
  isAnonymous: false,
  phoneNumber: null,
  providerId: 'demo',
  tenantId: null,
  metadata: {
    creationTime: new Date().toISOString(),
    lastSignInTime: new Date().toISOString(),
  },
  providerData: [],
  refreshToken: 'demo-refresh-token',
  delete: async () => {},
  getIdToken: async () => 'demo-token',
  getIdTokenResult: async () => ({} as any),
  reload: async () => {},
  toJSON: () => ({}),
} as any;

export const DEMO_USER_PROFILE: UserProfile = {
  id: DEMO_USER_ID,
  email: 'demo@capitalcompass.ai',
  displayName: 'Demo User',
  role: 'system_admin',
  organizationIds: ['demo-org-1'],
  lastActive: new Date().toISOString(),
  hasSeenOnboarding: true,
};

export const DEMO_COMPANY: Company = {
  id: 'demo-company-apex',
  name: 'Apex AI Technologies',
  website: 'https://apexai.tech',
  oneLineDescription: 'Enterprise Multi-Modal Retrieval & Autonomous AI Agent Infrastructure for Regulated Sectors',
  fullDescription: 'Apex AI provides SOC2 and HIPAA compliant neural retrieval architectures, verifiable memory systems, and autonomous agent orchestration pipelines for Fortune 500 healthcare, financial services, and defense institutions.',
  stage: 'Series A',
  sectors: ['Artificial Intelligence', 'B2B SaaS', 'Enterprise Software', 'FinTech', 'Cybersecurity'],
  headquarters: 'San Francisco, CA',
  organizationId: DEMO_USER_ID,
  currentRoundTarget: 12000000,
  capitalRaised: 4500000,
  shortlistedInvestors: [],
  icp: {
    targetIndustries: ['Healthcare & HealthTech', 'Financial Services', 'Cybersecurity', 'Defense & Aerospace', 'Enterprise Software'],
    companySizes: ['51-200', '201-1000', '1000+'],
    targetBuyerPersonas: [
      {
        id: 'persona-vpe',
        title: 'VP of Engineering / Head of Infrastructure',
        department: 'Engineering & Platform',
        seniority: 'VP',
        keyResponsibilities: 'Scalable cloud infrastructure, ML pipeline throughput, and developer productivity',
        corePains: 'Managing bespoke vector database clusters, unpredictable API latency, and LLM inference cost overruns'
      },
      {
        id: 'persona-ciso',
        title: 'Chief Information Security Officer (CISO)',
        department: 'Information Security & Compliance',
        seniority: 'C-Level',
        keyResponsibilities: 'Data privacy, compliance certifications (SOC2 Type II, HIPAA, FedRAMP), third-party vendor audits',
        corePains: 'Critical intellectual property leakage through consumer LLM gateways, unverified retrieval access control'
      },
      {
        id: 'persona-ai-lead',
        title: 'Head of Product / AI Platform Lead',
        department: 'Product & AI Solutions',
        seniority: 'Director',
        keyResponsibilities: 'Customer-facing generative workflows, multi-modal search accuracy, verifiable output quality',
        corePains: 'Unpredictable agent hallucinations in regulated customer workflows causing compliance and brand risks'
      }
    ],
    coreValueProposition: 'SOC2 & HIPAA-compliant multi-modal retrieval infrastructure that allows enterprise platform teams to orchestrate autonomous AI agents with zero data leakage and 99.9% verifiable provenance.',
    painPointsSolved: [
      'Unpredictable LLM hallucinations in customer-facing workflows',
      'Complex SOC2/HIPAA compliance hurdles with raw third-party LLM APIs',
      'Proprietary data leakage risks with public cloud AI endpoints',
      'High latency and prohibitive GPU inference costs for internal knowledge retrieval',
      'Lack of granular role-based access control (RBAC) across vector embeddings'
    ],
    targetACV: 48000,
    techStackDependencies: ['Kubernetes', 'AWS GovCloud', 'Datadog', 'Snowflake', 'PostgreSQL', 'Terraform'],
    salesCycleMonths: 3,
    willingnessToPaySignals: [
      'Active enterprise hiring for AI Infrastructure & LLMOps engineers',
      'Recently failed or postponed public cloud AI deployment due to infosec blockers',
      'Annual cloud spend exceeding $250k on AWS or Azure'
    ]
  },
};

export const DEMO_INVESTORS: Investor[] = [
  {
    id: 'demo-inv-activate-capital',
    canonicalName: 'Activate Capital',
    headquarters: 'San Francisco, CA',
    foundedYear: 2017,
    totalAUM: '$1.2 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Series B', 'Series C', 'Growth Stage'],
    sectors: ['ClimateTech', 'Energy Transition', 'Industrial Technology', 'Mobility', 'Advanced Manufacturing', 'Supply Chain', 'Enterprise Software'],
    investorTypes: ['Venture Capital', 'Growth Equity'],
    initialCheckMin: 10000000,
    initialCheckMax: 40000000,
    website: 'https://www.activatecap.com',
    emailPattern: '{first_initial}{last}@activatecap.com',
    activeDeploymentClassification: 'Active',
    activityScore: 92,
    latestAnnouncement: 'Actively deploying Fund II into resilient industrial transformation, grid autonomy, and commercial decarbonization.',
    notes: 'Premier growth equity & venture firm investing in the transformation of critical industries, energy transition, and climate resilience.',
    aiResearchSummary: 'Top-tier growth-stage venture and growth equity investor focused on high-conviction Series B through pre-IPO companies across ClimateTech, digital industrial software, grid technology, and sustainable mobility. Highly regarded for operational value-add and commercial customer introductions.',
    aiResearchInsights: [
      'Focuses on Series B, Series C, and Growth rounds with commercial revenue ($5M–$50M+ ARR)',
      'Check size range: $10M–$40M with lead or significant co-lead capacity',
      'Strong enterprise customer co-investment network across energy, transportation, and industrial operators'
    ],
    aiResearchDate: '2026-03-15T12:00:00.000Z',
    notablePortfolio: ['Element Biosciences', 'Fictiv', 'Voltus', 'Stem', 'Romeo Power', 'Commonwealth Fusion Systems', 'PosiGen', 'Deliverr', 'Ridecell', 'BrightNight'],
    notableExits: ['Stem (NYSE: STEM)', 'Deliverr (Acquired by Shopify for $2.1B)', 'Romeo Power (NYSE: RMO)', 'Enlighted (Acquired by Siemens)'],
    partners: [
      {
        id: 'act-p1',
        name: 'David Lincoln',
        title: 'Managing Director & Co-Founder',
        focusAreas: ['Energy Transition', 'ClimateTech', 'Industrial Technology'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'dlincoln@activatecap.com',
        emailPattern: '{first_initial}{last}@activatecap.com',
        linkedInUrl: 'https://www.linkedin.com/in/david-lincoln-activate',
        bio: 'Co-founder of Activate Capital; over 25 years investing in energy, environmental, and industrial technology growth equity.',
        notableInvestments: ['Stem', 'Voltus', 'PosiGen', 'BrightNight'],
        fitReason: 'Lead decision maker for energy transition, smart grid resilience, and enterprise infrastructure.',
        isLeadPartner: true
      },
      {
        id: 'act-p2',
        name: 'Ed Feo',
        title: 'Managing Director & Co-Founder',
        focusAreas: ['Energy Infrastructure', 'ClimateTech', 'Advanced Manufacturing'],
        stages: ['Series B', 'Growth Stage'],
        email: 'efeo@activatecap.com',
        emailPattern: '{first_initial}{last}@activatecap.com',
        linkedInUrl: 'https://www.linkedin.com/in/edward-feo',
        bio: 'Senior managing director and co-founder; veteran legal and capital architect of multi-billion dollar energy transition assets.',
        notableInvestments: ['Commonwealth Fusion Systems', 'Romeo Power'],
        fitReason: 'Senior partner for large-scale industrial project finance and growth equity syndication.',
        isLeadPartner: true
      },
      {
        id: 'act-p3',
        name: 'Paul Silitsky',
        title: 'Managing Director & Co-Founder',
        focusAreas: ['Industrial Technology', 'Mobility', 'Supply Chain Software'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'psilitsky@activatecap.com',
        emailPattern: '{first_initial}{last}@activatecap.com',
        linkedInUrl: 'https://www.linkedin.com/in/paulsilitsky',
        bio: 'Co-founder of Activate; leads enterprise industrial tech, supply chain automation, and intelligent mobility investments.',
        notableInvestments: ['Fictiv', 'Deliverr', 'Ridecell'],
        fitReason: 'Ideal partner for B2B supply chain SaaS, digital manufacturing, and logistics technology.',
        isLeadPartner: true
      },
      {
        id: 'act-p4',
        name: 'Jon Berke',
        title: 'Managing Director',
        focusAreas: ['ClimateTech', 'Software & Data Platforms', 'Energy'],
        stages: ['Series B', 'Series C'],
        email: 'jberke@activatecap.com',
        emailPattern: '{first_initial}{last}@activatecap.com',
        linkedInUrl: 'https://www.linkedin.com/in/jonathanberke',
        bio: 'Managing Director focused on high-growth software and hardware solutions powering the global industrial transition.',
        notableInvestments: ['Element Biosciences', 'Voltus'],
        fitReason: 'Decision maker for software platforms enabling digital decarbonization and industrial analytics.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 65,
      activePortfolioCount: 38,
      totalExitsCount: 16,
      totalIposCount: 4,
      unicornCount: 9,
      leadRoundRatio: 78,
      avgHoldingPeriodYears: 5.2,
      primaryHistoricalStages: ['Series B (45%)', 'Growth Stage (35%)', 'Series C (20%)'],
      topCoInvestors: [
        { name: 'Khosla Ventures', sharedDeals: 12 },
        { name: 'Breakthrough Energy Ventures', sharedDeals: 9 },
        { name: 'Energy Impact Partners', sharedDeals: 8 }
      ],
      fundVintages: [
        { fundName: 'Activate Capital Partners II', vintageYear: 2022, fundSize: '$500M', status: 'Active Investing' },
        { fundName: 'Activate Capital Partners I', vintageYear: 2018, fundSize: '$500M', status: 'Harvesting' }
      ],
      exitTrackRecord: [
        { company: 'Stem', year: 2021, type: 'IPO', acquirerOrTicker: 'NYSE: STEM', multipleOrValuation: '$1.3B SPAC/IPO' },
        { company: 'Deliverr', year: 2022, type: 'Acquisition', acquirerOrTicker: 'Shopify', multipleOrValuation: '$2.1B Acquisition' },
        { company: 'Romeo Power', year: 2020, type: 'IPO', acquirerOrTicker: 'NYSE: RMO', multipleOrValuation: '$1.4B IPO' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Deliverr',
        year: 2020,
        stage: 'Series C',
        roundSize: '$40M',
        leadInvestor: true,
        coInvestors: ['Brookfield Technology Partners', '8VC'],
        sector: 'Supply Chain',
        status: 'Exited (Acquisition)',
        exitValuation: '$2.1B Acquisition by Shopify',
        description: 'Next-day e-commerce fulfillment and intelligent multi-channel logistics orchestration network.',
        pressReleaseUrl: 'https://www.activatecap.com'
      },
      {
        companyName: 'Voltus',
        year: 2021,
        stage: 'Series B',
        roundSize: '$31M',
        leadInvestor: true,
        coInvestors: ['Prelude Ventures', 'NGP Energy Technology'],
        sector: 'ClimateTech',
        status: 'Active',
        exitValuation: '$1.0B+ Valuation',
        description: 'Distributed energy resource management platform monetizing commercial & industrial battery load flexibility.',
        pressReleaseUrl: 'https://voltus.co'
      },
      {
        companyName: 'Commonwealth Fusion Systems',
        year: 2021,
        stage: 'Series B',
        roundSize: '$1.8B',
        leadInvestor: false,
        coInvestors: ['Tiger Global', 'Bill Gates', 'Soros Fund Management'],
        sector: 'Energy Transition',
        status: 'Decacorn',
        exitValuation: '$5.0B+ Valuation',
        description: 'High-temperature superconducting fusion energy reactor commercialization from MIT research.',
        pressReleaseUrl: 'https://cfs.energy'
      }
    ]
  },
  {
    id: 'demo-inv-bond-capital',
    canonicalName: 'BOND (Bond Capital)',
    headquarters: 'San Francisco, CA',
    foundedYear: 2018,
    totalAUM: '$5.5 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Series B', 'Series C', 'Series D', 'Growth Stage'],
    sectors: ['Enterprise Software', 'Artificial Intelligence', 'B2B SaaS', 'FinTech', 'Consumer Internet', 'Healthcare Tech'],
    investorTypes: ['Venture Capital', 'Growth Equity'],
    initialCheckMin: 20000000,
    initialCheckMax: 100000000,
    website: 'https://www.bondcap.com',
    emailPattern: '{first_initial}{last}@bondcap.com',
    activeDeploymentClassification: 'Active',
    activityScore: 96,
    latestAnnouncement: 'Deploying BOND Capital Fund III ($2.0B) into generational AI workflow platforms, autonomous enterprise compute, and global fintech rails.',
    notes: 'Legendary growth fund founded by Mary Meeker, Mood Rowghani, Noah Knauf, and Juliet de Baubigny, spun out of Kleiner Perkins Digital Growth Fund.',
    aiResearchSummary: 'Premier global growth equity firm leading high-conviction Series B through pre-IPO rounds for market-defining software and AI companies. World-renowned for macro market research (Mary Meeker Internet & AI Trends), governance rigor, and scaling startups from $20M ARR to tens of billions in public market value.',
    aiResearchInsights: [
      'Focuses on breakout technology leaders with proven product-market fit and hyper-efficient net revenue retention (>120%)',
      'Target check size: $25M–$100M+ for meaningful growth equity ownership (10–18%)',
      'Unrivaled executive recruitment and late-stage capital syndication across public and crossover asset managers'
    ],
    aiResearchDate: '2026-03-20T12:00:00.000Z',
    notablePortfolio: ['Stripe', 'Canva', 'OpenAI', 'Uber', 'Brex', 'Ironclad', 'Plaid', 'Applied Intuition', 'Figure AI', 'Anyscale', 'Hipcamp', 'Checkr', 'Glossier'],
    notableExits: ['Uber (NYSE: UBER)', 'Nextdoor (NYSE: KIND)', 'Airbnb (NASDAQ: ABNB)', 'Spotify (NYSE: SPOT)', 'DocuSign (NASDAQ: DOCU)', 'Ring (Acquired by Amazon)'],
    partners: [
      {
        id: 'bond-p1',
        name: 'Mary Meeker',
        title: 'General Partner & Co-Founder',
        focusAreas: ['Artificial Intelligence', 'Internet Infrastructure', 'Enterprise Software', 'FinTech'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'mmeeker@bondcap.com',
        emailPattern: '{first_initial}{last}@bondcap.com',
        linkedInUrl: 'https://www.linkedin.com/in/mary-meeker-bond',
        bio: 'Legendary venture investor and tech analyst; author of the renowned Internet & AI Trends Report; former lead partner of Kleiner Perkins Digital Growth Fund.',
        notableInvestments: ['OpenAI', 'Canva', 'Stripe', 'Uber', 'Airbnb', 'Spotify'],
        fitReason: 'Iconic technology growth investor and visionary partner for generational AI and platform market leaders.',
        isLeadPartner: true
      },
      {
        id: 'bond-p2',
        name: 'Mood Rowghani',
        title: 'General Partner & Co-Founder',
        focusAreas: ['Enterprise Software', 'B2B SaaS', 'FinTech'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'mrowghani@bondcap.com',
        emailPattern: '{first_initial}{last}@bondcap.com',
        linkedInUrl: 'https://www.linkedin.com/in/moodrowghani',
        bio: 'Co-founder of BOND; former General Partner at Kleiner Perkins Digital Growth Fund; leads investments in core enterprise SaaS and automation.',
        notableInvestments: ['Stripe', 'Brex', 'Ironclad', 'Checkr', 'Plaid'],
        fitReason: 'Top lead partner for enterprise software architectures, contracting workflows, and fintech balance sheets.',
        isLeadPartner: true
      },
      {
        id: 'bond-p3',
        name: 'Noah Knauf',
        title: 'General Partner & Co-Founder',
        focusAreas: ['Healthcare Tech', 'Enterprise Software', 'BioTech'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'nknauf@bondcap.com',
        emailPattern: '{first_initial}{last}@bondcap.com',
        linkedInUrl: 'https://www.linkedin.com/in/noahknauf',
        bio: 'Co-founder of BOND; specializes in digital health platforms, life sciences software, and enterprise business models.',
        notableInvestments: ['Livongo', 'Guardant Health', 'Modern Health'],
        fitReason: 'Primary decision maker for regulated enterprise tech and healthcare platforms.',
        isLeadPartner: true
      },
      {
        id: 'bond-p4',
        name: 'Juliet de Baubigny',
        title: 'General Partner & Co-Founder',
        focusAreas: ['Executive Talent', 'Board Governance', 'Consumer & Enterprise'],
        stages: ['Series B', 'Growth Stage'],
        email: 'jdebaubigny@bondcap.com',
        emailPattern: '{first_initial}{last}@bondcap.com',
        linkedInUrl: 'https://www.linkedin.com/in/juliet-de-baubigny',
        bio: 'Co-founder of BOND; premier Silicon Valley talent architect who has built C-suites and boards for iconic companies over two decades.',
        notableInvestments: ['Canva', 'Hipcamp', 'Glossier'],
        fitReason: 'Unmatched leadership advisor for late-stage executive scaling, C-suite hiring, and pre-IPO board composition.',
        isLeadPartner: false
      },
      {
        id: 'bond-p5',
        name: 'Daegwon Chae',
        title: 'General Partner',
        focusAreas: ['Artificial Intelligence', 'Applied Robotics', 'Enterprise Infrastructure'],
        stages: ['Series B', 'Series C', 'Growth Stage'],
        email: 'dchae@bondcap.com',
        emailPattern: '{first_initial}{last}@bondcap.com',
        linkedInUrl: 'https://www.linkedin.com/in/daegwon-chae-22288019',
        bio: 'General Partner at BOND; leads investments across frontier AI models, physical AI/robotics, and scalable data systems.',
        notableInvestments: ['Figure AI', 'Applied Intuition', 'Anyscale'],
        fitReason: 'Direct lead partner for embodied AI, compute frameworks, and mission-critical enterprise autonomy.',
        isLeadPartner: true
      }
    ],
    historicalSummary: {
      totalDealsTracked: 110,
      activePortfolioCount: 48,
      totalExitsCount: 32,
      totalIposCount: 18,
      unicornCount: 42,
      leadRoundRatio: 84,
      avgHoldingPeriodYears: 4.8,
      primaryHistoricalStages: ['Series B (40%)', 'Series C (38%)', 'Growth Stage (22%)'],
      topCoInvestors: [
        { name: 'Sequoia Capital', sharedDeals: 24 },
        { name: 'Andreessen Horowitz', sharedDeals: 22 },
        { name: 'Thrive Capital', sharedDeals: 18 },
        { name: 'Coatue', sharedDeals: 16 }
      ],
      fundVintages: [
        { fundName: 'BOND Capital Fund III', vintageYear: 2023, fundSize: '$2.0B', status: 'Active Investing' },
        { fundName: 'BOND Capital Fund II', vintageYear: 2021, fundSize: '$2.0B', status: 'Harvesting' },
        { fundName: 'BOND Capital Fund I', vintageYear: 2019, fundSize: '$1.25B', status: 'Fully Deployed' }
      ],
      exitTrackRecord: [
        { company: 'Uber', year: 2019, type: 'IPO', acquirerOrTicker: 'NYSE: UBER', multipleOrValuation: '$82B IPO' },
        { company: 'DocuSign', year: 2018, type: 'IPO', acquirerOrTicker: 'NASDAQ: DOCU', multipleOrValuation: '$6B IPO' },
        { company: 'Spotify', year: 2018, type: 'IPO', acquirerOrTicker: 'NYSE: SPOT', multipleOrValuation: '$26B Direct Listing' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Canva',
        year: 2019,
        stage: 'Series B / Growth',
        roundSize: '$85M',
        leadInvestor: true,
        coInvestors: ['General Catalyst', 'Felicis', 'Sequoia China'],
        sector: 'Enterprise Software',
        status: 'Decacorn',
        exitValuation: '$26B Valuation',
        description: 'Visual communication and enterprise collaborative design suite with over 170M monthly active users.',
        pressReleaseUrl: 'https://www.bondcap.com'
      },
      {
        companyName: 'Stripe',
        year: 2019,
        stage: 'Growth Round',
        roundSize: '$100M',
        leadInvestor: true,
        coInvestors: ['Sequoia Capital', 'Andreessen Horowitz', 'General Catalyst'],
        sector: 'FinTech',
        status: 'Decacorn',
        exitValuation: '$70B+ Valuation',
        description: 'Global economic infrastructure, financial APIs, payment processing, and billing management for the internet.',
        pressReleaseUrl: 'https://stripe.com'
      },
      {
        companyName: 'Applied Intuition',
        year: 2021,
        stage: 'Series C',
        roundSize: '$175M',
        leadInvestor: true,
        coInvestors: ['Andreessen Horowitz', 'Lux Capital', 'General Catalyst'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$6.0B Valuation',
        description: 'Autonomous vehicle and defense simulation software platform accelerating mission software deployment.',
        pressReleaseUrl: 'https://appliedintuition.com'
      }
    ]
  },
  {
    id: 'demo-inv-sequoia',
    canonicalName: 'Sequoia Capital',
    headquarters: 'Menlo Park, CA',
    foundedYear: 1972,
    totalAUM: '$85 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['Artificial Intelligence', 'Enterprise Software', 'B2B SaaS', 'FinTech', 'Cybersecurity', 'ClimateTech'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 2000000,
    initialCheckMax: 25000000,
    website: 'https://www.sequoiacap.com',
    emailPattern: '{first_initial}{last}@sequoiacap.com',
    activeDeploymentClassification: 'Active',
    activityScore: 98,
    latestAnnouncement: 'Announced $195M seed & early-stage AI cohort deployments across enterprise infrastructure.',
    notes: 'Premier top-tier firm with dedicated enterprise AI and compute infrastructure focus.',
    aiResearchSummary: 'Active tier-1 fund leading Seed through Series B rounds with heavy thesis concentration in enterprise AI workflows, LLM orchestration, and dev-tools. High board engagement with typical 15-20% target ownership.',
    aiResearchInsights: ['Target: 15–20% ownership in lead rounds', 'Active $2.8B Fund XXI deployer', 'Dedicated AI infrastructure practice'],
    aiResearchDate: '2026-03-01T12:00:00.000Z',
    notablePortfolio: ['OpenAI', 'Harvey AI', 'LangChain', 'Linear', 'Glean', 'Dust', 'Stripe', 'Figma', 'Notion'],
    notableExits: ['Apple', 'Google', 'WhatsApp', 'Airbnb', 'Snowflake', 'DoorDash', 'Palo Alto Networks', 'ServiceNow', 'Cisco'],
    partners: [
      {
        id: 'seq-p1',
        name: 'Pat Grady',
        title: 'Partner — Enterprise Software & Generative AI',
        focusAreas: ['Artificial Intelligence', 'Enterprise Software', 'B2B SaaS'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'pgrady@sequoiacap.com',
        emailPattern: '{first_initial}{last}@sequoiacap.com',
        linkedInUrl: 'https://www.linkedin.com/in/patrick-grady-4034873',
        twitterHandle: '@patgrady',
        bio: 'Leads Sequoia’s investments across enterprise SaaS, generative infrastructure, and intelligent workflow applications.',
        notableInvestments: ['Snowflake', 'OpenAI', 'Linear', 'Harvey AI', 'Glean'],
        fitReason: 'Top lead partner for enterprise AI infrastructure and Series A B2B platforms.',
        isLeadPartner: true
      },
      {
        id: 'seq-p2',
        name: 'Roelof Botha',
        title: 'Managing Partner — FinTech & Enterprise Infrastructure',
        focusAreas: ['FinTech', 'Enterprise Software', 'Cybersecurity'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'rbotha@sequoiacap.com',
        emailPattern: '{first_initial}{last}@sequoiacap.com',
        linkedInUrl: 'https://www.linkedin.com/in/roelof-botha-909778',
        twitterHandle: '@roelofbotha',
        bio: 'Senior steward of Sequoia Capital; led landmark investments across developer platforms, payments, and enterprise data.',
        notableInvestments: ['Square / Block', 'MongoDB', 'Eventbrite', 'Evernote'],
        fitReason: 'Primary decision-maker for regulated infrastructure and FinTech/SaaS expansion.',
        isLeadPartner: true
      },
      {
        id: 'seq-p3',
        name: 'Shaun Maguire',
        title: 'Partner — DeepTech, AI & DefenseTech',
        focusAreas: ['Artificial Intelligence', 'DeepTech', 'Cybersecurity', 'DefenseTech'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'smaguire@sequoiacap.com',
        emailPattern: '{first_initial}{last}@sequoiacap.com',
        linkedInUrl: 'https://www.linkedin.com/in/shaun-maguire-5182a45',
        twitterHandle: '@shaunmmaguire',
        bio: 'Physics PhD focused on high-conviction deep technical moats, defense autonomy, and frontier neural architectures.',
        notableInvestments: ['SpaceX', 'LangChain', 'Retool', 'The Boring Company'],
        fitReason: 'Ideal partner for deep technical defensibility and high-throughput AI systems.',
        isLeadPartner: false
      },
      {
        id: 'seq-p4',
        name: 'Stephanie Zhan',
        title: 'Partner — Seed & Early-Stage AI / DevTools',
        focusAreas: ['Artificial Intelligence', 'Developer Tools', 'B2B SaaS'],
        stages: ['Seed', 'Series A'],
        email: 'szhan@sequoiacap.com',
        emailPattern: '{first_initial}{last}@sequoiacap.com',
        linkedInUrl: 'https://www.linkedin.com/in/stephaniezhan',
        twitterHandle: '@stephaniezhan',
        bio: 'Spearheads early-stage AI toolchain, security, and developer productivity software at Sequoia.',
        notableInvestments: ['Cursor AI (Anysphere)', 'Retool', 'Linear', 'Vanta'],
        fitReason: 'Direct lead for developer-first AI tools and early Series A rounds.',
        isLeadPartner: false
      },
      {
        id: 'seq-p5',
        name: 'Bryan Schreier',
        title: 'Partner — Seed & Series A Enterprise SaaS',
        focusAreas: ['Enterprise Software', 'B2B SaaS', 'Cloud Infrastructure'],
        stages: ['Seed', 'Series A'],
        email: 'bschreier@sequoiacap.com',
        emailPattern: '{first_initial}{last}@sequoiacap.com',
        linkedInUrl: 'https://www.linkedin.com/in/bryanschreier',
        twitterHandle: '@bryanschreier',
        bio: 'Former Google executive leading seed and early Series A investments in modern SaaS platforms.',
        notableInvestments: ['Dropbox', 'Zoom', 'Qualtrics', 'Huddle'],
        fitReason: 'Veteran board partner for scalable enterprise sales and GTM mechanics.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 1240,
      activePortfolioCount: 380,
      totalExitsCount: 365,
      totalIposCount: 142,
      unicornCount: 95,
      leadRoundRatio: 82,
      avgHoldingPeriodYears: 6.2,
      primaryHistoricalStages: ['Series A (46%)', 'Seed (34%)', 'Series B (15%)', 'Growth (5%)'],
      topCoInvestors: [
        { name: 'Andreessen Horowitz', sharedDeals: 74 },
        { name: 'Benchmark', sharedDeals: 58 },
        { name: 'Founders Fund', sharedDeals: 42 },
        { name: 'Greylock Partners', sharedDeals: 39 },
        { name: 'Khosla Ventures', sharedDeals: 36 }
      ],
      fundVintages: [
        { fundName: 'Sequoia Capital Fund XXI', vintageYear: 2024, fundSize: '$2.8B', status: 'Active Investing' },
        { fundName: 'Sequoia US Early Stage Fund X', vintageYear: 2023, fundSize: '$950M', status: 'Active Investing' },
        { fundName: 'Sequoia Capital Global Growth IV', vintageYear: 2021, fundSize: '$8.0B', status: 'Harvesting' },
        { fundName: 'Sequoia Capital US Seed IV', vintageYear: 2022, fundSize: '$250M', status: 'Active Investing' },
        { fundName: 'Sequoia Capital Fund XIX', vintageYear: 2019, fundSize: '$1.8B', status: 'Fully Deployed' }
      ],
      exitTrackRecord: [
        { company: 'Snowflake', year: 2020, type: 'IPO', acquirerOrTicker: 'NYSE: SNOW', multipleOrValuation: '$70.4B Market Cap' },
        { company: 'WhatsApp', year: 2014, type: 'Acquisition', acquirerOrTicker: 'Meta / Facebook', multipleOrValuation: '$19B Cash/Stock (50x+ Multiple)' },
        { company: 'Airbnb', year: 2020, type: 'IPO', acquirerOrTicker: 'NASDAQ: ABNB', multipleOrValuation: '$47B Market Cap' },
        { company: 'DoorDash', year: 2020, type: 'IPO', acquirerOrTicker: 'NYSE: DASH', multipleOrValuation: '$39B Market Cap' },
        { company: 'Palo Alto Networks', year: 2012, type: 'IPO', acquirerOrTicker: 'NASDAQ: PANW', multipleOrValuation: '$2.6B Initial IPO ($110B+ Today)' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'OpenAI',
        year: 2021,
        stage: 'Growth',
        roundSize: '$100M+ Secondary / Syndicate',
        leadInvestor: true,
        coInvestors: ['Andreessen Horowitz', 'Founders Fund', 'Thrive Capital', 'Khosla Ventures'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$157B Valuation (2024)',
        description: 'Frontier AI research and commercial deployment platform developing GPT models and autonomous reasoning agents.',
        pressReleaseUrl: 'https://www.sequoiacap.com'
      },
      {
        companyName: 'Harvey AI',
        year: 2023,
        stage: 'Series A',
        roundSize: '$21M',
        leadInvestor: true,
        coInvestors: ['OpenAI Startup Fund', 'Kleiner Perkins'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$1.5B Valuation',
        description: 'Generative AI platform built for elite legal institutions, enterprise contracts, and regulatory advisory.',
        pressReleaseUrl: 'https://techcrunch.com'
      },
      {
        companyName: 'Glean',
        year: 2021,
        stage: 'Series B',
        roundSize: '$40M',
        leadInvestor: true,
        coInvestors: ['General Catalyst', 'Lightspeed', 'Kleiner Perkins'],
        sector: 'Enterprise Software',
        status: 'Unicorn',
        exitValuation: '$4.6B Valuation',
        description: 'Enterprise AI search and work assistant connected to internal SaaS and enterprise databases.',
        pressReleaseUrl: 'https://www.glean.com'
      },
      {
        companyName: 'Linear',
        year: 2020,
        stage: 'Seed',
        roundSize: '$4.2M',
        leadInvestor: true,
        coInvestors: ['Slack Fund', 'Accel'],
        sector: 'Enterprise SaaS',
        status: 'Active',
        exitValuation: '$400M+ Valuation',
        description: 'High-performance issue tracking, product roadmap, and engineering workflow platform.',
        pressReleaseUrl: 'https://linear.app'
      },
      {
        companyName: 'LangChain',
        year: 2023,
        stage: 'Seed',
        roundSize: '$10M',
        leadInvestor: true,
        coInvestors: ['Benchmark', 'Amjad Masad', 'Guillermo Rauch'],
        sector: 'Artificial Intelligence',
        status: 'Active',
        exitValuation: '$200M+ Valuation',
        description: 'Framework and observability suite (LangSmith) for building context-aware agent applications with LLMs.',
        pressReleaseUrl: 'https://www.langchain.com'
      },
      {
        companyName: 'Stripe',
        year: 2011,
        stage: 'Series A',
        roundSize: '$18M',
        leadInvestor: true,
        coInvestors: ['Andreessen Horowitz', 'General Catalyst', 'Peter Thiel'],
        sector: 'FinTech',
        status: 'Decacorn',
        exitValuation: '$65B+ Valuation',
        description: 'Global financial infrastructure and programmable payment processing suite for internet businesses.',
        pressReleaseUrl: 'https://stripe.com'
      },
      {
        companyName: 'Snowflake',
        year: 2018,
        stage: 'Series D',
        roundSize: '$263M',
        leadInvestor: true,
        coInvestors: ['Sutter Hill Ventures', 'Altimeter Capital', 'Redpoint'],
        sector: 'Enterprise Software',
        status: 'Exited (IPO)',
        exitValuation: '$70.4B at IPO (NYSE: SNOW)',
        description: 'Cloud data warehousing and enterprise telemetry platform architected for multi-cloud queries.',
        pressReleaseUrl: 'https://snowflake.com'
      },
      {
        companyName: 'Wiz',
        year: 2020,
        stage: 'Series A',
        roundSize: '$100M',
        leadInvestor: true,
        coInvestors: ['Index Ventures', 'Cyberstarts', 'Insight Partners'],
        sector: 'Cybersecurity',
        status: 'Decacorn',
        exitValuation: '$12B+ Valuation',
        description: 'Cloud security posture management and graph-based threat detection for enterprise workloads.',
        pressReleaseUrl: 'https://wiz.io'
      }
    ]
  },
  {
    id: 'demo-inv-a16z',
    canonicalName: 'Andreessen Horowitz',
    headquarters: 'San Francisco, CA',
    foundedYear: 2009,
    totalAUM: '$42 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A', 'Series B', 'Series C', 'Growth'],
    sectors: ['Artificial Intelligence', 'Enterprise SaaS', 'Cybersecurity', 'FinTech', 'GovTech', 'DeepTech'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 3000000,
    initialCheckMax: 35000000,
    website: 'https://a16z.com',
    emailPattern: '{first}@a16z.com',
    activeDeploymentClassification: 'Active',
    activityScore: 99,
    latestAnnouncement: 'Deployed $7.2B across AI enterprise infrastructure, applications, and American Dynamism funds.',
    notes: 'Large platform team with dedicated customer introduction networks and executive briefing centers.',
    aiResearchSummary: 'Leading global venture franchise with multi-stage capacity from $3M Seed to $35M+ Series B/C lead checks. Deep focus on AI systems, enterprise applications, and sovereign infrastructure.',
    aiResearchInsights: ['Massive executive GTM briefing network', 'Leads Series A rounds with 18–22% target', 'Active American Dynamism & Apps funds'],
    aiResearchDate: '2026-03-01T12:00:00.000Z',
    notablePortfolio: ['OpenAI', 'Mistral AI', 'Databricks', 'Ramp', 'Anduril', 'ElevenLabs', 'Cursor AI (Anysphere)', 'Shield AI', 'Samsara'],
    notableExits: ['GitHub', 'Slack', 'Coinbase', 'Instagram', 'Affirm', 'Pinterest', 'PagerDuty', 'Okta'],
    partners: [
      {
        id: 'a16z-p1',
        name: 'Martin Casado',
        title: 'General Partner — Enterprise Infrastructure & AI Systems',
        focusAreas: ['Artificial Intelligence', 'Enterprise SaaS', 'Cloud Infrastructure'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'martin@a16z.com',
        emailPattern: '{first}@a16z.com',
        linkedInUrl: 'https://www.linkedin.com/in/martincasado',
        twitterHandle: '@martin_casado',
        bio: 'Pioneer of software-defined networking (Nicira founder); leads a16z enterprise infrastructure and neural compute investments.',
        notableInvestments: ['Databricks', 'Pinecone', 'Modal Labs', 'Mistral AI', 'Fivetran'],
        fitReason: 'Top target partner for core enterprise AI infrastructure and data pipelines.',
        isLeadPartner: true
      },
      {
        id: 'a16z-p2',
        name: 'David Ulevitch',
        title: 'General Partner — Enterprise Security, GovTech & American Dynamism',
        focusAreas: ['Cybersecurity', 'GovTech', 'Enterprise SaaS', 'DefenseTech'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'dulevitch@a16z.com',
        emailPattern: '{first_initial}{last}@a16z.com',
        linkedInUrl: 'https://www.linkedin.com/in/ulevitch',
        twitterHandle: '@davidu',
        bio: 'OpenDNS founder and former Cisco SVP; leads security, compliance, and American Dynamism venture rounds.',
        notableInvestments: ['Anduril', 'Shield AI', 'Samsara', 'Apex'],
        fitReason: 'Primary partner for regulated compliance, security moats, and public sector scale.',
        isLeadPartner: true
      },
      {
        id: 'a16z-p3',
        name: 'Marc Andreessen',
        title: 'Co-Founder & General Partner',
        focusAreas: ['Artificial Intelligence', 'Enterprise SaaS', 'DeepTech'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'marc@a16z.com',
        emailPattern: '{first}@a16z.com',
        linkedInUrl: 'https://www.linkedin.com/in/marcandreessen',
        twitterHandle: '@pmarca',
        bio: 'Co-founder of Netscape, Opsware, and a16z; champions software ate the world and techno-optimist AI thesis.',
        notableInvestments: ['GitHub', 'OpenAI', 'Substack', 'Facebook'],
        fitReason: 'Firm founder backing transformative platform-level AI shifts.',
        isLeadPartner: false
      },
      {
        id: 'a16z-p4',
        name: 'David George',
        title: 'General Partner — Growth & Scaled AI Platforms',
        focusAreas: ['Artificial Intelligence', 'FinTech', 'Enterprise SaaS'],
        stages: ['Series B', 'Series C', 'Growth'],
        email: 'dgeorge@a16z.com',
        emailPattern: '{first_initial}{last}@a16z.com',
        linkedInUrl: 'https://www.linkedin.com/in/david-george-7191141',
        twitterHandle: '@dgeorgea16z',
        bio: 'Leads growth stage investments in high-velocity category winners with demonstrable revenue acceleration.',
        notableInvestments: ['Databricks', 'Figma', 'Stripe', 'Anduril', 'Ramp'],
        fitReason: 'Key partner for scaling growth rounds and enterprise distribution.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 1120,
      activePortfolioCount: 420,
      totalExitsCount: 290,
      totalIposCount: 68,
      unicornCount: 84,
      leadRoundRatio: 78,
      avgHoldingPeriodYears: 5.9,
      primaryHistoricalStages: ['Series A (42%)', 'Seed (30%)', 'Growth (18%)', 'Series B (10%)'],
      topCoInvestors: [
        { name: 'Sequoia Capital', sharedDeals: 74 },
        { name: 'Founders Fund', sharedDeals: 52 },
        { name: 'Lightspeed Venture Partners', sharedDeals: 46 },
        { name: 'General Catalyst', sharedDeals: 38 },
        { name: 'Khosla Ventures', sharedDeals: 35 }
      ],
      fundVintages: [
        { fundName: 'a16z American Dynamism Fund II', vintageYear: 2024, fundSize: '$600M', status: 'Active Investing' },
        { fundName: 'a16z Enterprise AI Fund IX', vintageYear: 2024, fundSize: '$1.25B', status: 'Active Investing' },
        { fundName: 'a16z Growth IV', vintageYear: 2024, fundSize: '$3.75B', status: 'Active Investing' },
        { fundName: 'a16z Fund VII', vintageYear: 2020, fundSize: '$1.3B', status: 'Fully Deployed' }
      ],
      exitTrackRecord: [
        { company: 'GitHub', year: 2018, type: 'Acquisition', acquirerOrTicker: 'Microsoft', multipleOrValuation: '$7.5B Acquisition' },
        { company: 'Slack', year: 2021, type: 'Acquisition', acquirerOrTicker: 'Salesforce', multipleOrValuation: '$27.7B Acquisition' },
        { company: 'Coinbase', year: 2021, type: 'IPO', acquirerOrTicker: 'NASDAQ: COIN', multipleOrValuation: '$85.8B Direct Listing' },
        { company: 'Instagram', year: 2012, type: 'Acquisition', acquirerOrTicker: 'Facebook', multipleOrValuation: '$1.0B Acquisition (312x Seed Return)' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Anduril Industries',
        year: 2018,
        stage: 'Series A',
        roundSize: '$41M',
        leadInvestor: true,
        coInvestors: ['Founders Fund', 'General Catalyst', 'Lux Capital'],
        sector: 'GovTech',
        status: 'Decacorn',
        exitValuation: '$14.0B Valuation (2024)',
        description: 'Autonomous defense hardware and Lattice OS command and control systems for national security.',
        pressReleaseUrl: 'https://a16z.com'
      },
      {
        companyName: 'Mistral AI',
        year: 2023,
        stage: 'Seed / Series A',
        roundSize: '$113M Seed & €385M Series A',
        leadInvestor: true,
        coInvestors: ['Lightspeed', 'General Catalyst', 'Bpifrance'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$6.0B Valuation',
        description: 'Open-weight frontier foundation models and enterprise reasoning weights tailored for private compute.',
        pressReleaseUrl: 'https://a16z.com'
      },
      {
        companyName: 'ElevenLabs',
        year: 2023,
        stage: 'Series A',
        roundSize: '$19M',
        leadInvestor: true,
        coInvestors: ['Nat Friedman', 'Daniel Gross', 'SV Angel'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$1.1B Valuation',
        description: 'Hyper-realistic neural voice cloning, multi-lingual audio synthesis, and real-time Conversational AI.',
        pressReleaseUrl: 'https://elevenlabs.io'
      },
      {
        companyName: 'Cursor AI (Anysphere)',
        year: 2024,
        stage: 'Series A',
        roundSize: '$60M',
        leadInvestor: true,
        coInvestors: ['OpenAI Startup Fund', 'Nat Friedman', 'Patrick Collison'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$2.5B Valuation',
        description: 'AI-first code editor and autonomous codebase reasoning environment.',
        pressReleaseUrl: 'https://cursor.com'
      },
      {
        companyName: 'Ramp',
        year: 2021,
        stage: 'Series C',
        roundSize: '$300M',
        leadInvestor: true,
        coInvestors: ['Founders Fund', 'D1 Capital Partners', 'Coatue'],
        sector: 'FinTech',
        status: 'Decacorn',
        exitValuation: '$7.65B Valuation',
        description: 'Corporate cards, automated expense reconciliation, procurement, and bill payment platform.',
        pressReleaseUrl: 'https://ramp.com'
      },
      {
        companyName: 'Databricks',
        year: 2014,
        stage: 'Series B',
        roundSize: '$33M',
        leadInvestor: true,
        coInvestors: ['NEA', 'Tiger Global', 'Coatue'],
        sector: 'Enterprise Software',
        status: 'Decacorn',
        exitValuation: '$43B Valuation',
        description: 'Unified lakehouse architecture, Apache Spark data processing, and Enterprise Mosaic AI platform.',
        pressReleaseUrl: 'https://databricks.com'
      }
    ]
  },
  {
    id: 'demo-inv-bessemer',
    canonicalName: 'Bessemer Venture Partners',
    headquarters: 'San Francisco, CA',
    foundedYear: 1911,
    totalAUM: '$20 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Early Stage', 'Series A', 'Series B'],
    sectors: ['Enterprise Software', 'B2B SaaS', 'Artificial Intelligence', 'HealthTech', 'Cybersecurity', 'Cloud Infrastructure'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 1500000,
    initialCheckMax: 20000000,
    website: 'https://www.bvp.com',
    emailPattern: '{first}@bvp.com',
    activeDeploymentClassification: 'Active',
    activityScore: 94,
    latestAnnouncement: 'Published State of the Cloud 2026 report and allocated $1B AI infrastructure mandate.',
    notes: 'Strong metric-driven investment methodology with focus on Net Revenue Retention and unit economics.',
    notablePortfolio: ['Shopify', 'Twilio', 'PagerDuty', 'Procore', 'Toast', 'ServiceTitan', 'EvenUp', 'Perplexity AI', 'DeepL'],
    notableExits: ['LinkedIn', 'Shopify', 'Twilio', 'SendGrid', 'DocuSign', 'Wix', 'Pinterest', 'Auth0'],
    partners: [
      {
        id: 'bvp-p1',
        name: 'Byron Deeter',
        title: 'Partner — Cloud & Enterprise B2B SaaS',
        focusAreas: ['Enterprise Software', 'B2B SaaS', 'Cloud Infrastructure'],
        stages: ['Early Stage', 'Series A', 'Series B'],
        email: 'byron@bvp.com',
        emailPattern: '{first}@bvp.com',
        linkedInUrl: 'https://www.linkedin.com/in/byrondeeter',
        twitterHandle: '@bdeeter',
        bio: 'Author of Bessemer Cloud 100; led investments in 10+ cloud IPOs and standard-setting SaaS models.',
        notableInvestments: ['Twilio', 'Box', 'SendGrid', 'DocuSign', 'ServiceTitan'],
        fitReason: 'Ultimate authority on B2B SaaS unit economics and public market readiness.',
        isLeadPartner: true
      },
      {
        id: 'bvp-p2',
        name: 'Sameer Dholakia',
        title: 'Partner — Enterprise DevTools & AI Infrastructure',
        focusAreas: ['Artificial Intelligence', 'Developer Tools', 'Enterprise Software'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'sdholakia@bvp.com',
        emailPattern: '{first_initial}{last}@bvp.com',
        linkedInUrl: 'https://www.linkedin.com/in/sameerdholakia',
        twitterHandle: '@samdholakia',
        bio: 'Former SendGrid CEO (IPO & $3B acquisition); advises founders on developer ecosystems and AI scale.',
        notableInvestments: ['DeepL', 'Perplexity AI', 'LaunchDarkly'],
        fitReason: 'Top partner for AI search, retrieval models, and developer distribution.',
        isLeadPartner: true
      },
      {
        id: 'bvp-p3',
        name: 'Alex Ferrara',
        title: 'Partner — Cybersecurity & FinTech Infrastructure',
        focusAreas: ['Cybersecurity', 'FinTech', 'Enterprise SaaS'],
        stages: ['Series A', 'Series B'],
        email: 'aferrara@bvp.com',
        emailPattern: '{first_initial}{last}@bvp.com',
        linkedInUrl: 'https://www.linkedin.com/in/alexferrara',
        twitterHandle: '@alexferrara',
        bio: 'Veteran cloud investor behind Shopify and Auth0 with deep focus on compliance and enterprise security.',
        notableInvestments: ['Shopify', 'Auth0', 'PagerDuty', 'BigID'],
        fitReason: 'Key partner for security verification and enterprise identity.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 950,
      activePortfolioCount: 290,
      totalExitsCount: 210,
      totalIposCount: 135,
      unicornCount: 65,
      leadRoundRatio: 76,
      avgHoldingPeriodYears: 6.8,
      primaryHistoricalStages: ['Series A (50%)', 'Series B (26%)', 'Seed (18%)', 'Growth (6%)'],
      topCoInvestors: [
        { name: 'Greylock Partners', sharedDeals: 34 },
        { name: 'Sequoia Capital', sharedDeals: 32 },
        { name: 'Lightspeed Venture Partners', sharedDeals: 28 },
        { name: 'Index Ventures', sharedDeals: 25 }
      ],
      fundVintages: [
        { fundName: 'Bessemer Venture Partners XII', vintageYear: 2023, fundSize: '$3.85B', status: 'Active Investing' },
        { fundName: 'Bessemer Century II Growth Fund', vintageYear: 2022, fundSize: '$780M', status: 'Active Investing' },
        { fundName: 'Bessemer India Early Stage Fund', vintageYear: 2022, fundSize: '$220M', status: 'Active Investing' }
      ],
      exitTrackRecord: [
        { company: 'Shopify', year: 2015, type: 'IPO', acquirerOrTicker: 'NYSE: SHOP', multipleOrValuation: '$1.27B IPO ($100B+ Peak)' },
        { company: 'Twilio', year: 2016, type: 'IPO', acquirerOrTicker: 'NYSE: TWLO', multipleOrValuation: '$1.23B IPO' },
        { company: 'SendGrid', year: 2019, type: 'Acquisition', acquirerOrTicker: 'Twilio', multipleOrValuation: '$3.0B Acquisition' },
        { company: 'Auth0', year: 2021, type: 'Acquisition', acquirerOrTicker: 'Okta', multipleOrValuation: '$6.5B Acquisition' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'DeepL',
        year: 2023,
        stage: 'Series B',
        roundSize: '$100M',
        leadInvestor: true,
        coInvestors: ['IVP', 'Atomico', 'WiL'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$2.0B Valuation',
        description: 'Advanced neural language translation and generative communication engine for global enterprises.',
        pressReleaseUrl: 'https://bvp.com'
      },
      {
        companyName: 'Perplexity AI',
        year: 2023,
        stage: 'Series A',
        roundSize: '$25.6M',
        leadInvestor: true,
        coInvestors: ['NEA', 'Jeff Bezos', 'Elad Gil', 'Nvidia'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$9.0B Valuation (2024)',
        description: 'Conversational search engine answering real-time questions with direct citation verification.',
        pressReleaseUrl: 'https://techcrunch.com'
      },
      {
        companyName: 'EvenUp',
        year: 2023,
        stage: 'Series B',
        roundSize: '$50.5M',
        leadInvestor: true,
        coInvestors: ['SignalFire', 'Bain Capital Ventures', 'Clio'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$1.0B+ Valuation',
        description: 'AI claims intelligence engine generating demand packages and economic assessments for personal injury law.',
        pressReleaseUrl: 'https://evenup.com'
      },
      {
        companyName: 'ServiceTitan',
        year: 2015,
        stage: 'Series A',
        roundSize: '$18M',
        leadInvestor: true,
        coInvestors: ['ICONIQ Capital', 'Index Ventures', 'Battery Ventures'],
        sector: 'B2B SaaS',
        status: 'Exited (IPO)',
        exitValuation: '$9.0B IPO (NASDAQ: TTAN)',
        description: 'Vertical ERP software and financial operating system for residential trade contractors.',
        pressReleaseUrl: 'https://servicetitan.com'
      }
    ]
  },
  {
    id: 'demo-inv-greylock',
    canonicalName: 'Greylock Partners',
    headquarters: 'Menlo Park, CA',
    foundedYear: 1965,
    totalAUM: '$10 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Artificial Intelligence', 'Enterprise SaaS', 'Cybersecurity', 'B2B Marketplaces', 'Developer Tools'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 2500000,
    initialCheckMax: 20000000,
    website: 'https://greylock.com',
    emailPattern: '{first}@greylock.com',
    activeDeploymentClassification: 'Active',
    activityScore: 96,
    latestAnnouncement: 'Led multiple Series A enterprise agent infrastructure rounds with active board seats.',
    notes: 'Hands-on early partner model with dedicated go-to-market and enterprise customer introduction engine.',
    notablePortfolio: ['Figma', 'Discord', 'Rubrik', 'Abnormal Security', 'Adept AI', 'Baseten', 'Snorkel AI', 'Coda'],
    notableExits: ['LinkedIn', 'Workday', 'Palo Alto Networks', 'Facebook', 'Roblox', 'Airbnb', 'AppDynamics'],
    partners: [
      {
        id: 'grey-p1',
        name: 'Saam Motamedi',
        title: 'General Partner — Enterprise AI & Data Infrastructure',
        focusAreas: ['Artificial Intelligence', 'Enterprise SaaS', 'Cybersecurity'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'saam@greylock.com',
        emailPattern: '{first}@greylock.com',
        linkedInUrl: 'https://www.linkedin.com/in/saammotamedi',
        twitterHandle: '@saammotamedi',
        bio: 'Leads Greylock’s enterprise AI and security practice; boards include Abnormal Security, Baseten, and Snorkel AI.',
        notableInvestments: ['Abnormal Security', 'Baseten', 'Snorkel AI', 'Cresta'],
        fitReason: 'Top domain partner for enterprise AI agent systems, security, and GPU infra.',
        isLeadPartner: true
      },
      {
        id: 'grey-p2',
        name: 'Reid Hoffman',
        title: 'Partner — AI Platforms & Foundation Models',
        focusAreas: ['Artificial Intelligence', 'Enterprise SaaS', 'B2B Marketplaces'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'reid@greylock.com',
        emailPattern: '{first}@greylock.com',
        linkedInUrl: 'https://www.linkedin.com/in/reidhoffman',
        twitterHandle: '@reidhoffman',
        bio: 'LinkedIn Co-Founder, former OpenAI board member, and architect of modern network effect strategies.',
        notableInvestments: ['OpenAI', 'Inflection AI', 'Airbnb', 'Aurora', 'Coda'],
        fitReason: 'Legendary board partner for AI platform scaling and enterprise ecosystems.',
        isLeadPartner: false
      },
      {
        id: 'grey-p3',
        name: 'Asheem Chandna',
        title: 'General Partner — Cybersecurity & Cloud Infrastructure',
        focusAreas: ['Cybersecurity', 'Enterprise SaaS', 'Cloud Infrastructure'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'asheem@greylock.com',
        emailPattern: '{first}@greylock.com',
        linkedInUrl: 'https://www.linkedin.com/in/asheem',
        twitterHandle: '@asheemc',
        bio: 'Prolific cybersecurity investor backing Palo Alto Networks, Rubrik, and Sumo Logic from seed.',
        notableInvestments: ['Palo Alto Networks', 'Rubrik', 'Sumo Logic', 'Imperva'],
        fitReason: 'Primary partner for enterprise cybersecurity moats and data resilience.',
        isLeadPartner: true
      }
    ],
    historicalSummary: {
      totalDealsTracked: 620,
      activePortfolioCount: 180,
      totalExitsCount: 185,
      totalIposCount: 82,
      unicornCount: 52,
      leadRoundRatio: 84,
      avgHoldingPeriodYears: 5.7,
      primaryHistoricalStages: ['Series A (54%)', 'Seed (32%)', 'Series B (14%)'],
      topCoInvestors: [
        { name: 'Sequoia Capital', sharedDeals: 39 },
        { name: 'Benchmark', sharedDeals: 31 },
        { name: 'Bessemer Venture Partners', sharedDeals: 34 },
        { name: 'Lightspeed Venture Partners', sharedDeals: 26 }
      ],
      fundVintages: [
        { fundName: 'Greylock 17 Early Stage Fund', vintageYear: 2023, fundSize: '$1.0B', status: 'Active Investing' },
        { fundName: 'Greylock 16', vintageYear: 2021, fundSize: '$1.0B', status: 'Harvesting' }
      ],
      exitTrackRecord: [
        { company: 'Workday', year: 2012, type: 'IPO', acquirerOrTicker: 'NASDAQ: WDAY', multipleOrValuation: '$4.5B IPO ($65B+ Today)' },
        { company: 'LinkedIn', year: 2016, type: 'Acquisition', acquirerOrTicker: 'Microsoft', multipleOrValuation: '$26.2B Acquisition' },
        { company: 'Rubrik', year: 2024, type: 'IPO', acquirerOrTicker: 'NYSE: RBRK', multipleOrValuation: '$5.6B IPO' },
        { company: 'AppDynamics', year: 2017, type: 'Acquisition', acquirerOrTicker: 'Cisco', multipleOrValuation: '$3.7B Acquisition on Eve of IPO' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Abnormal Security',
        year: 2019,
        stage: 'Series A',
        roundSize: '$24M',
        leadInvestor: true,
        coInvestors: ['Wellington Management', 'Menlo Ventures'],
        sector: 'Cybersecurity',
        status: 'Decacorn',
        exitValuation: '$5.1B Valuation',
        description: 'AI-native email security and behavioral anomaly defense stopping zero-day phishing attacks.',
        pressReleaseUrl: 'https://greylock.com'
      },
      {
        companyName: 'Figma',
        year: 2015,
        stage: 'Series A',
        roundSize: '$14M',
        leadInvestor: true,
        coInvestors: ['Index Ventures', 'Sequoia Capital', 'Kleiner Perkins'],
        sector: 'Enterprise SaaS',
        status: 'Decacorn',
        exitValuation: '$12.5B Valuation ($20B Adobe Bid)',
        description: 'Collaborative browser-first design and prototyping operating system.',
        pressReleaseUrl: 'https://greylock.com'
      },
      {
        companyName: 'Baseten',
        year: 2022,
        stage: 'Seed / Series A',
        roundSize: '$20M',
        leadInvestor: true,
        coInvestors: ['Spark Capital', 'Lachy Groom'],
        sector: 'Artificial Intelligence',
        status: 'Active',
        exitValuation: '$250M+ Valuation',
        description: 'High-speed model inference infrastructure and serverless GPU execution platform for production LLMs.',
        pressReleaseUrl: 'https://baseten.co'
      }
    ]
  },
  {
    id: 'demo-inv-khosla',
    canonicalName: 'Khosla Ventures',
    headquarters: 'Menlo Park, CA',
    foundedYear: 2004,
    totalAUM: '$15 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Pre-seed', 'Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['Artificial Intelligence', 'DeepTech', 'Robotics & Automation', 'HealthTech', 'FinTech', 'DefenseTech'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 1000000,
    initialCheckMax: 30000000,
    website: 'https://www.khoslaventures.com',
    emailPattern: '{first}@khoslaventures.com',
    activeDeploymentClassification: 'Active',
    activityScore: 97,
    latestAnnouncement: 'Closed $3.1B in fresh commitments for frontier deep technology and breakthrough AI systems.',
    notes: 'High conviction in foundational technological breakthroughs and technical founder teams.',
    notablePortfolio: ['OpenAI', 'DoorDash', 'Stripe', 'Block (Square)', 'Instacart', 'Cognition (Devin)', 'Figure AI', 'Vicarious Medical'],
    notableExits: ['Square / Block', 'Affirm', 'Big Switch Networks', 'Climate Corporation', 'GitLab'],
    partners: [
      {
        id: 'khos-p1',
        name: 'Vinod Khosla',
        title: 'Founder & Managing Partner',
        focusAreas: ['Artificial Intelligence', 'DeepTech', 'Robotics & Automation'],
        stages: ['Seed', 'Series A', 'Series B', 'Growth'],
        email: 'vinod@khoslaventures.com',
        emailPattern: '{first}@khoslaventures.com',
        linkedInUrl: 'https://www.linkedin.com/in/vinodkhosla',
        twitterHandle: '@vkhosla',
        bio: 'Sun Microsystems co-founder; first institutional check into OpenAI; backs audacious 10x technical breakthroughs.',
        notableInvestments: ['OpenAI', 'DoorDash', 'Figure AI', 'Stripe', 'Block'],
        fitReason: 'Ultimate champion for high-risk, paradigm-shifting AI breakthroughs.',
        isLeadPartner: true
      },
      {
        id: 'khos-p2',
        name: 'Kanu Gulati',
        title: 'Partner — Enterprise AI & Systems',
        focusAreas: ['Artificial Intelligence', 'Enterprise SaaS', 'Developer Tools'],
        stages: ['Seed', 'Series A'],
        email: 'kgulati@khoslaventures.com',
        emailPattern: '{first_initial}{last}@khoslaventures.com',
        linkedInUrl: 'https://www.linkedin.com/in/kanugulati',
        twitterHandle: '@kanugulati',
        bio: 'Former Intel engineer with Stanford PhD; leads seed and Series A investments in applied LLMs and autonomous agents.',
        notableInvestments: ['Cognition (Devin)', 'Contextual AI', 'Tome'],
        fitReason: 'Top target lead for autonomous agent systems and enterprise reasoning.',
        isLeadPartner: true
      },
      {
        id: 'khos-p3',
        name: 'Keith Rabois',
        title: 'General Partner — FinTech, SaaS & DefenseTech',
        focusAreas: ['FinTech', 'Enterprise SaaS', 'DefenseTech'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'keith@khoslaventures.com',
        emailPattern: '{first}@khoslaventures.com',
        linkedInUrl: 'https://www.linkedin.com/in/keith',
        twitterHandle: '@rabois',
        bio: 'PayPal Mafia veteran and OpenStore CEO; backs exceptional product velocity and rigorous founder-led execution.',
        notableInvestments: ['Stripe', 'Square', 'Affirm', 'Ramp', 'OpenStore'],
        fitReason: 'Key partner for product velocity, market expansion, and defensible economics.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 740,
      activePortfolioCount: 260,
      totalExitsCount: 160,
      totalIposCount: 54,
      unicornCount: 58,
      leadRoundRatio: 80,
      avgHoldingPeriodYears: 7.1,
      primaryHistoricalStages: ['Seed (44%)', 'Series A (38%)', 'Series B (14%)', 'Growth (4%)'],
      topCoInvestors: [
        { name: 'Founders Fund', sharedDeals: 38 },
        { name: 'Sequoia Capital', sharedDeals: 36 },
        { name: 'Andreessen Horowitz', sharedDeals: 35 },
        { name: 'Lux Capital', sharedDeals: 29 }
      ],
      fundVintages: [
        { fundName: 'Khosla Ventures VIII', vintageYear: 2024, fundSize: '$1.6B', status: 'Active Investing' },
        { fundName: 'Khosla Ventures Seed F', vintageYear: 2024, fundSize: '$500M', status: 'Active Investing' },
        { fundName: 'Khosla Ventures Opportunity Fund II', vintageYear: 2024, fundSize: '$1.0B', status: 'Active Investing' }
      ],
      exitTrackRecord: [
        { company: 'Square / Block', year: 2015, type: 'IPO', acquirerOrTicker: 'NYSE: XYZ', multipleOrValuation: '$2.9B Initial IPO' },
        { company: 'Climate Corporation', year: 2013, type: 'Acquisition', acquirerOrTicker: 'Monsanto', multipleOrValuation: '$1.0B All-Cash Acquisition' },
        { company: 'Affirm', year: 2021, type: 'IPO', acquirerOrTicker: 'NASDAQ: AFRM', multipleOrValuation: '$12B Direct Listing' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'OpenAI',
        year: 2019,
        stage: 'Seed / First Institutional Check',
        roundSize: '$50M First Institutional Fund Check',
        leadInvestor: true,
        coInvestors: ['Reid Hoffman', 'Peter Thiel'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$157B Valuation',
        description: 'First institutional venture capital fund check backing OpenAI for for-profit research scaling.',
        pressReleaseUrl: 'https://khoslaventures.com'
      },
      {
        companyName: 'Cognition (Devin)',
        year: 2024,
        stage: 'Series A',
        roundSize: '$21M',
        leadInvestor: false,
        coInvestors: ['Founders Fund', 'Elad Gil', 'Nat Friedman'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$2.0B Valuation',
        description: 'Autonomous AI software engineer capable of complex end-to-end repository code execution.',
        pressReleaseUrl: 'https://cognition.ai'
      },
      {
        companyName: 'Figure AI',
        year: 2023,
        stage: 'Series A',
        roundSize: '$70M',
        leadInvestor: true,
        coInvestors: ['Parkway Venture Capital', 'Jeff Bezos', 'Nvidia', 'OpenAI Startup Fund'],
        sector: 'Robotics & Automation',
        status: 'Unicorn',
        exitValuation: '$2.6B Valuation',
        description: 'General-purpose humanoid bipedal robotics integrated with neural perception brains for logistics.',
        pressReleaseUrl: 'https://figure.ai'
      }
    ]
  },
  {
    id: 'demo-inv-lightspeed',
    canonicalName: 'Lightspeed Venture Partners',
    headquarters: 'Menlo Park, CA',
    foundedYear: 2000,
    totalAUM: '$25 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Early Stage', 'Series A', 'Series B', 'Growth'],
    sectors: ['Enterprise Software', 'Artificial Intelligence', 'FinTech', 'Cybersecurity', 'B2B SaaS', 'Cloud Infrastructure'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 2000000,
    initialCheckMax: 25000000,
    website: 'https://lsvp.com',
    emailPattern: '{first}@lsvp.com',
    activeDeploymentClassification: 'Active',
    activityScore: 95,
    latestAnnouncement: 'Announced expansion of dedicated Enterprise Generative AI investment syndicate.',
    notes: 'Global venture platform with extensive enterprise customer councils and executive networks.',
    notablePortfolio: ['Snapchat', 'MuleSoft', 'AppDynamics', 'Nutanix', 'Affirm', 'Mistral AI', 'Pika Labs', 'Glean', 'Arctic Wolf'],
    notableExits: ['Snap', 'MuleSoft', 'AppDynamics', 'Nutanix', 'Grubhub', 'Osprey', 'Zscaler'],
    partners: [
      {
        id: 'lsvp-p1',
        name: 'Gaurav Gupta',
        title: 'Partner — AI Infrastructure & Data Systems',
        focusAreas: ['Artificial Intelligence', 'Enterprise Software', 'Cloud Infrastructure'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'ggupta@lsvp.com',
        emailPattern: '{first_initial}{last}@lsvp.com',
        linkedInUrl: 'https://www.linkedin.com/in/gaurav-gupta-07a8292',
        twitterHandle: '@gaurav_g',
        bio: 'Leads AI infrastructure, enterprise search, and neural compute platforms at Lightspeed.',
        notableInvestments: ['Glean', 'Mistral AI', 'Pika Labs', 'Grafana'],
        fitReason: 'Top lead partner for enterprise AI search, models, and data pipelines.',
        isLeadPartner: true
      },
      {
        id: 'lsvp-p2',
        name: 'Arif Janmohamed',
        title: 'Partner — Enterprise IT, AI & Cloud Security',
        focusAreas: ['Cybersecurity', 'Enterprise Software', 'B2B SaaS'],
        stages: ['Early Stage', 'Series A', 'Series B'],
        email: 'arif@lsvp.com',
        emailPattern: '{first}@lsvp.com',
        linkedInUrl: 'https://www.linkedin.com/in/arifjanmohamed',
        twitterHandle: '@arifj',
        bio: 'Focuses on cloud infrastructure, security, and autonomous enterprise systems; board member across high-scale IT platforms.',
        notableInvestments: ['Netskope', 'Moveworks', 'Arctic Wolf', 'Qwilt'],
        fitReason: 'Ideal partner for enterprise IT security and enterprise GTM councils.',
        isLeadPartner: true
      }
    ],
    historicalSummary: {
      totalDealsTracked: 890,
      activePortfolioCount: 310,
      totalExitsCount: 195,
      totalIposCount: 62,
      unicornCount: 64,
      leadRoundRatio: 79,
      avgHoldingPeriodYears: 5.6,
      primaryHistoricalStages: ['Series A (48%)', 'Seed (32%)', 'Series B (15%)', 'Growth (5%)'],
      topCoInvestors: [
        { name: 'Andreessen Horowitz', sharedDeals: 46 },
        { name: 'Sequoia Capital', sharedDeals: 38 },
        { name: 'Bessemer Venture Partners', sharedDeals: 28 },
        { name: 'Greylock Partners', sharedDeals: 26 }
      ],
      fundVintages: [
        { fundName: 'Lightspeed Venture Partners XV', vintageYear: 2024, fundSize: '$1.98B', status: 'Active Investing' },
        { fundName: 'Lightspeed Select VI Growth', vintageYear: 2024, fundSize: '$2.26B', status: 'Active Investing' },
        { fundName: 'Lightspeed Opportunity Fund II', vintageYear: 2022, fundSize: '$2.36B', status: 'Harvesting' }
      ],
      exitTrackRecord: [
        { company: 'Snap Inc.', year: 2017, type: 'IPO', acquirerOrTicker: 'NYSE: SNAP', multipleOrValuation: '$24B IPO (Over 200x return on initial $485K seed check)' },
        { company: 'MuleSoft', year: 2018, type: 'Acquisition', acquirerOrTicker: 'Salesforce', multipleOrValuation: '$6.5B Acquisition' },
        { company: 'Nutanix', year: 2016, type: 'IPO', acquirerOrTicker: 'NASDAQ: NTNX', multipleOrValuation: '$2.2B IPO' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Mistral AI',
        year: 2023,
        stage: 'Seed / Series A',
        roundSize: '€105M Seed & €385M Series A',
        leadInvestor: true,
        coInvestors: ['a16z', 'General Catalyst', 'Eric Schmidt'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$6.0B Valuation',
        description: 'Leading European open weights and frontier reasoning LLMs for on-premise enterprise deployment.',
        pressReleaseUrl: 'https://lsvp.com'
      },
      {
        companyName: 'Pika Labs',
        year: 2023,
        stage: 'Seed / Series A',
        roundSize: '$35M',
        leadInvestor: true,
        coInvestors: ['Homebrew', 'Conviction Partners', 'Adam D’Angelo'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$500M+ Valuation',
        description: 'Idea-to-video diffusion models and multi-modal generative cinematography engine.',
        pressReleaseUrl: 'https://pika.art'
      },
      {
        companyName: 'Snapchat',
        year: 2012,
        stage: 'First Institutional Seed',
        roundSize: '$485K Seed',
        leadInvestor: true,
        coInvestors: ['Benchmark', 'IVP', 'General Catalyst'],
        sector: 'Consumer',
        status: 'Exited (IPO)',
        exitValuation: '$24B at IPO (NYSE: SNAP)',
        description: 'First institutional seed investor backing Evan Spiegel and Bobby Murphy.',
        pressReleaseUrl: 'https://lsvp.com'
      }
    ]
  },
  {
    id: 'demo-inv-benchmark',
    canonicalName: 'Benchmark',
    headquarters: 'San Francisco, CA',
    foundedYear: 1995,
    totalAUM: '$5 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A'],
    sectors: ['Enterprise SaaS', 'Artificial Intelligence', 'B2B Marketplaces', 'Open Source', 'Developer Tools'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 5000000,
    initialCheckMax: 20000000,
    website: 'https://www.benchmark.com',
    emailPattern: '{last}@benchmark.com',
    activeDeploymentClassification: 'Active',
    activityScore: 93,
    latestAnnouncement: 'Leading high-conviction early Series A rounds with equal partner representation.',
    notes: 'Equal partnership structure, no junior associates, takes active board seats on all investments.',
    notablePortfolio: ['LangChain', 'Cerebras Systems', 'HeyGen', 'Modal Labs', 'Docker', 'Elastic', 'Zendesk', 'Uber', 'Twitter / X'],
    notableExits: ['eBay', 'Uber', 'Twitter', 'Snap', 'Zendesk', 'Elastic', 'New Relic', 'Red Hat (via Cygnus)'],
    partners: [
      {
        id: 'bench-p1',
        name: 'Chetan Puttagunta',
        title: 'General Partner — Modern Enterprise Software & AI',
        focusAreas: ['Enterprise SaaS', 'Artificial Intelligence', 'Open Source'],
        stages: ['Seed', 'Series A'],
        email: 'chetan@benchmark.com',
        emailPattern: '{first}@benchmark.com',
        linkedInUrl: 'https://www.linkedin.com/in/chetanp',
        twitterHandle: '@chetanp',
        bio: 'Equal partner at Benchmark; led investments in MuleSoft, Elastic, Modern Treasury, and Modal Labs.',
        notableInvestments: ['Elastic', 'MuleSoft', 'Modern Treasury', 'Modal Labs', 'LangChain'],
        fitReason: 'Top lead partner for enterprise software, agent framework infrastructure, and APIs.',
        isLeadPartner: true
      },
      {
        id: 'bench-p2',
        name: 'Peter Fenton',
        title: 'General Partner — Open Source & Enterprise Infrastructure',
        focusAreas: ['Enterprise SaaS', 'Open Source', 'Developer Tools'],
        stages: ['Series A'],
        email: 'fenton@benchmark.com',
        emailPattern: '{last}@benchmark.com',
        linkedInUrl: 'https://www.linkedin.com/in/peterfenton',
        twitterHandle: '@peterfenton',
        bio: 'Ranked among top VC investors globally; took Docker, Elastic, New Relic, Twitter, and Yelp public.',
        notableInvestments: ['Docker', 'Elastic', 'Zendesk', 'Twitter', 'New Relic'],
        fitReason: 'Legendary board partner for category-defining infrastructure and developer adoption.',
        isLeadPartner: true
      },
      {
        id: 'bench-p3',
        name: 'Miles Grimshaw',
        title: 'General Partner — AI & Developer Platforms',
        focusAreas: ['Artificial Intelligence', 'Developer Tools', 'B2B SaaS'],
        stages: ['Seed', 'Series A'],
        email: 'miles@benchmark.com',
        emailPattern: '{first}@benchmark.com',
        linkedInUrl: 'https://www.linkedin.com/in/milesgrimshaw',
        twitterHandle: '@milesgrimshaw',
        bio: 'Former Thrive Capital partner; led early bets in LangChain, HeyGen, Benchling, and Airtable.',
        notableInvestments: ['LangChain', 'HeyGen', 'Benchling', 'Airtable'],
        fitReason: 'Key partner for developer tools and generative multimodal systems.',
        isLeadPartner: false
      }
    ],
    historicalSummary: {
      totalDealsTracked: 410,
      activePortfolioCount: 95,
      totalExitsCount: 175,
      totalIposCount: 65,
      unicornCount: 42,
      leadRoundRatio: 94,
      avgHoldingPeriodYears: 6.4,
      primaryHistoricalStages: ['Series A (68%)', 'Seed (30%)', 'Series B (2%)'],
      topCoInvestors: [
        { name: 'Sequoia Capital', sharedDeals: 58 },
        { name: 'Greylock Partners', sharedDeals: 31 },
        { name: 'Founders Fund', sharedDeals: 24 }
      ],
      fundVintages: [
        { fundName: 'Benchmark Capital Fund XI', vintageYear: 2023, fundSize: '$425M', status: 'Active Investing' },
        { fundName: 'Benchmark Capital Fund X', vintageYear: 2020, fundSize: '$425M', status: 'Fully Deployed' }
      ],
      exitTrackRecord: [
        { company: 'Uber', year: 2019, type: 'IPO', acquirerOrTicker: 'NYSE: UBER', multipleOrValuation: '$82.4B IPO (12,000x Return on $12M Series A)' },
        { company: 'eBay', year: 1998, type: 'IPO', acquirerOrTicker: 'NASDAQ: EBAY', multipleOrValuation: '$1.9B Initial IPO (Landmark 400x Return)' },
        { company: 'Elastic', year: 2018, type: 'IPO', acquirerOrTicker: 'NYSE: ESTC', multipleOrValuation: '$2.5B IPO' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'HeyGen',
        year: 2024,
        stage: 'Series A',
        roundSize: '$60M',
        leadInvestor: true,
        coInvestors: ['Thrive Capital', 'Bond Capital', 'Conviction'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$500M+ Valuation',
        description: 'AI video generation and enterprise dynamic avatar localization studio.',
        pressReleaseUrl: 'https://heygen.com'
      },
      {
        companyName: 'Modal Labs',
        year: 2023,
        stage: 'Series A',
        roundSize: '$16M',
        leadInvestor: true,
        coInvestors: ['Amplify Partners', 'Lux Capital'],
        sector: 'Artificial Intelligence',
        status: 'Active',
        exitValuation: '$200M+ Valuation',
        description: 'Serverless cloud container infrastructure optimized for instantaneous cold-start AI training & inference.',
        pressReleaseUrl: 'https://modal.com'
      },
      {
        companyName: 'Cerebras Systems',
        year: 2016,
        stage: 'Series A',
        roundSize: '$27M',
        leadInvestor: true,
        coInvestors: ['Foundation Capital', 'Coatue', 'Altimeter'],
        sector: 'DeepTech',
        status: 'Decacorn',
        exitValuation: '$7.0B+ Valuation / IPO Filing (2024)',
        description: 'Wafer-scale compute engines built for high-throughput LLM training and ultra-low latency inference.',
        pressReleaseUrl: 'https://cerebras.ai'
      }
    ]
  },
  {
    id: 'demo-inv-foundersfund',
    canonicalName: 'Founders Fund',
    headquarters: 'San Francisco, CA',
    foundedYear: 2005,
    totalAUM: '$12 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A', 'Series B', 'Series C', 'Growth'],
    sectors: ['Artificial Intelligence', 'DefenseTech', 'DeepTech', 'GovTech', 'Aerospace', 'FinTech'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 3000000,
    initialCheckMax: 50000000,
    website: 'https://foundersfund.com',
    emailPattern: '{first}@foundersfund.com',
    activeDeploymentClassification: 'Active',
    activityScore: 97,
    latestAnnouncement: 'Doubling down on mission-critical national security, defense technology, and AI pipelines.',
    notes: 'Known for founder-friendly governance and backing audacious, high-impact technological bets.',
    notablePortfolio: ['SpaceX', 'Palantir', 'Anduril', 'OpenAI', 'Cognition', 'Ramp', 'Scale AI', 'Neuralink', 'Figma'],
    notableExits: ['Facebook / Meta', 'Palantir', 'Airbnb', 'Affirm', 'Spotify', 'Stemcentrx', 'Oculus VR'],
    partners: [
      {
        id: 'ff-p1',
        name: 'Trae Stephens',
        title: 'Partner — DefenseTech, GovTech & Autonomy',
        focusAreas: ['DefenseTech', 'GovTech', 'Artificial Intelligence', 'DeepTech'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'trae@foundersfund.com',
        emailPattern: '{first}@foundersfund.com',
        linkedInUrl: 'https://www.linkedin.com/in/traestephens',
        twitterHandle: '@traestephens',
        bio: 'Co-Founder & Chairman of Anduril Industries; former Palantir executive leading mission-critical government autonomy investments.',
        notableInvestments: ['Anduril', 'Scale AI', 'Hadrian', 'Applied Intuition'],
        fitReason: 'The premier Silicon Valley partner for national security, defense, and regulated autonomy.',
        isLeadPartner: true
      },
      {
        id: 'ff-p2',
        name: 'Peter Thiel',
        title: 'Founding Partner',
        focusAreas: ['Artificial Intelligence', 'DeepTech', 'FinTech'],
        stages: ['Series A', 'Series B', 'Growth'],
        email: 'peter@foundersfund.com',
        emailPattern: '{first}@foundersfund.com',
        linkedInUrl: 'https://www.linkedin.com/in/peterthiel',
        twitterHandle: '@peterthiel',
        bio: 'Co-founder of PayPal & Palantir; author of Zero to One; backs monopoly-scale vertical breakthroughs.',
        notableInvestments: ['Facebook', 'Palantir', 'SpaceX', 'Founders Fund I-VIII'],
        fitReason: 'Macro visionary backing transformative 0-to-1 technological monopolies.',
        isLeadPartner: false
      },
      {
        id: 'ff-p3',
        name: 'Delian Asparouhov',
        title: 'Partner — Aerospace, Healthcare & Applied AI',
        focusAreas: ['Aerospace', 'DeepTech', 'Artificial Intelligence', 'FinTech'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'delian@foundersfund.com',
        emailPattern: '{first}@foundersfund.com',
        linkedInUrl: 'https://www.linkedin.com/in/delian',
        twitterHandle: '@zebulgar',
        bio: 'Co-Founder of Varda Space Industries; backs daring physical tech and high-conviction software ventures.',
        notableInvestments: ['Varda Space', 'Neuralink', 'Ramp', 'Cognition'],
        fitReason: 'High-energy partner backing bold founder teams and autonomous agents.',
        isLeadPartner: true
      }
    ],
    historicalSummary: {
      totalDealsTracked: 680,
      activePortfolioCount: 220,
      totalExitsCount: 165,
      totalIposCount: 48,
      unicornCount: 72,
      leadRoundRatio: 81,
      avgHoldingPeriodYears: 6.9,
      primaryHistoricalStages: ['Series A (40%)', 'Seed (28%)', 'Series B (20%)', 'Growth (12%)'],
      topCoInvestors: [
        { name: 'Andreessen Horowitz', sharedDeals: 52 },
        { name: 'Sequoia Capital', sharedDeals: 42 },
        { name: 'Khosla Ventures', sharedDeals: 38 },
        { name: 'Lux Capital', sharedDeals: 28 }
      ],
      fundVintages: [
        { fundName: 'Founders Fund VIII', vintageYear: 2023, fundSize: '$1.9B', status: 'Active Investing' },
        { fundName: 'Founders Fund Growth II', vintageYear: 2022, fundSize: '$3.4B', status: 'Active Investing' }
      ],
      exitTrackRecord: [
        { company: 'Palantir Technologies', year: 2020, type: 'IPO', acquirerOrTicker: 'NYSE: PLTR', multipleOrValuation: '$21B Direct Listing ($130B+ Today)' },
        { company: 'Facebook / Meta', year: 2012, type: 'IPO', acquirerOrTicker: 'NASDAQ: META', multipleOrValuation: '$104B IPO (Peter Thiel First Angel $500K)' },
        { company: 'Oculus VR', year: 2014, type: 'Acquisition', acquirerOrTicker: 'Facebook', multipleOrValuation: '$2.0B Acquisition' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'SpaceX',
        year: 2008,
        stage: 'Series B',
        roundSize: '$20M',
        leadInvestor: true,
        coInvestors: ['Valor Equity Partners', 'Fidelity', 'Google'],
        sector: 'Aerospace',
        status: 'Decacorn',
        exitValuation: '$210B Valuation (2024)',
        description: 'Commercial aerospace, reusable Starship rocket architecture, and Starlink global constellation.',
        pressReleaseUrl: 'https://foundersfund.com'
      },
      {
        companyName: 'Anduril Industries',
        year: 2017,
        stage: 'Seed / Series A',
        roundSize: '$17.5M Series A',
        leadInvestor: true,
        coInvestors: ['a16z', '8VC', 'General Catalyst'],
        sector: 'DefenseTech',
        status: 'Decacorn',
        exitValuation: '$14B Valuation',
        description: 'Defense autonomy platform integrating air defense interceptors, underwater drones, and Lattice OS.',
        pressReleaseUrl: 'https://anduril.com'
      },
      {
        companyName: 'Scale AI',
        year: 2019,
        stage: 'Series C',
        roundSize: '$100M',
        leadInvestor: true,
        coInvestors: ['Index Ventures', 'Tiger Global', 'Coatue', 'Greenoaks'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$13.8B Valuation (2024)',
        description: 'Data engine and RLHF human-in-the-loop evaluation infrastructure powering foundation models.',
        pressReleaseUrl: 'https://scale.com'
      }
    ]
  },
  {
    id: 'demo-inv-lux',
    canonicalName: 'Lux Capital',
    headquarters: 'New York, NY',
    foundedYear: 2000,
    totalAUM: '$5 Billion',
    leadPreference: 'High (Lead / Co-Lead)',
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['DeepTech', 'Artificial Intelligence', 'Robotics & Automation', 'DefenseTech', 'Biotechnology', 'Space'],
    investorTypes: ['Venture Capital'],
    initialCheckMin: 1500000,
    initialCheckMax: 25000000,
    website: 'https://www.luxcapital.com',
    emailPattern: '{first}@luxcapital.com',
    activeDeploymentClassification: 'Active',
    activityScore: 96,
    latestAnnouncement: 'Closed $1.15B Lux 8 fund to back sci-fi inspired physical and digital intelligence.',
    notes: 'Specialists in frontier technology, autonomous hardware, defense, and deep neural models.',
    notablePortfolio: ['Anduril', 'Applied Intuition', 'Hugging Face', 'Runway AI', 'Eikon Therapeutics', 'Hadrian', 'Aeva', 'Desktop Metal'],
    notableExits: ['Aurinia Pharma', 'Kala Pharma', 'Aeva', 'Desktop Metal', 'Matterport', 'Zoox (via Amazon)'],
    partners: [
      {
        id: 'lux-p1',
        name: 'Josh Wolfe',
        title: 'Co-Founder & Managing Partner — DeepTech & Defense',
        focusAreas: ['DeepTech', 'DefenseTech', 'Artificial Intelligence', 'Robotics & Automation'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'josh@luxcapital.com',
        emailPattern: '{first}@luxcapital.com',
        linkedInUrl: 'https://www.linkedin.com/in/joshwolfe',
        twitterHandle: '@wolfejosh',
        bio: 'Co-founder of Lux Capital; invests at the edge of science, physical autonomy, neural defense, and frontier computing.',
        notableInvestments: ['Anduril', 'Applied Intuition', 'Hadrian', 'Desktop Metal'],
        fitReason: 'Top lead partner for sci-fi turned reality, deeptech defensibility, and defense software.',
        isLeadPartner: true
      },
      {
        id: 'lux-p2',
        name: 'Grace Isford',
        title: 'Partner — Applied AI & Data Infrastructure',
        focusAreas: ['Artificial Intelligence', 'Developer Tools', 'Enterprise Software'],
        stages: ['Seed', 'Series A', 'Series B'],
        email: 'grace@luxcapital.com',
        emailPattern: '{first}@luxcapital.com',
        linkedInUrl: 'https://www.linkedin.com/in/grace-isford',
        twitterHandle: '@graceisford',
        bio: 'Leads AI foundation model and applied intelligence investments; boards include Runway, Hugging Face, and Sakana AI.',
        notableInvestments: ['Runway AI', 'Hugging Face', 'Sakana AI', 'LangChain'],
        fitReason: 'Primary decision-maker for applied foundation models and AI developer infra.',
        isLeadPartner: true
      }
    ],
    historicalSummary: {
      totalDealsTracked: 480,
      activePortfolioCount: 160,
      totalExitsCount: 110,
      totalIposCount: 38,
      unicornCount: 36,
      leadRoundRatio: 82,
      avgHoldingPeriodYears: 6.7,
      primaryHistoricalStages: ['Series A (50%)', 'Seed (38%)', 'Series B (12%)'],
      topCoInvestors: [
        { name: 'Khosla Ventures', sharedDeals: 29 },
        { name: 'Founders Fund', sharedDeals: 28 },
        { name: 'Andreessen Horowitz', sharedDeals: 26 }
      ],
      fundVintages: [
        { fundName: 'Lux 8 Special Opportunities', vintageYear: 2023, fundSize: '$1.15B', status: 'Active Investing' },
        { fundName: 'Lux 7', vintageYear: 2021, fundSize: '$675M', status: 'Harvesting' }
      ],
      exitTrackRecord: [
        { company: 'Zoox', year: 2020, type: 'Acquisition', acquirerOrTicker: 'Amazon', multipleOrValuation: '$1.2B Acquisition' },
        { company: 'Matterport', year: 2024, type: 'Acquisition', acquirerOrTicker: 'CoStar Group', multipleOrValuation: '$1.6B Acquisition' }
      ]
    },
    historicalInvestments: [
      {
        companyName: 'Runway AI',
        year: 2020,
        stage: 'Series A',
        roundSize: '$8.5M',
        leadInvestor: true,
        coInvestors: ['Amplify Partners', 'Coatue', 'Felicis'],
        sector: 'Artificial Intelligence',
        status: 'Unicorn',
        exitValuation: '$1.5B Valuation',
        description: 'Gen-2 and Gen-3 multimodal video foundation models for film production and creative storytelling.',
        pressReleaseUrl: 'https://runwayml.com'
      },
      {
        companyName: 'Applied Intuition',
        year: 2019,
        stage: 'Series B',
        roundSize: '$40M',
        leadInvestor: true,
        coInvestors: ['a16z', 'General Catalyst', 'Porsche Ventures'],
        sector: 'Robotics & Automation',
        status: 'Decacorn',
        exitValuation: '$6.0B Valuation (2024)',
        description: 'Vehicle software engineering and autonomous simulation operating systems for automotive and defense.',
        pressReleaseUrl: 'https://appliedintuition.com'
      },
      {
        companyName: 'Hugging Face',
        year: 2019,
        stage: 'Series A',
        roundSize: '$15M',
        leadInvestor: true,
        coInvestors: ['Addition', 'Coatue', 'Betaworks'],
        sector: 'Artificial Intelligence',
        status: 'Decacorn',
        exitValuation: '$4.5B Valuation',
        description: 'The open-source repository and collaborative home for machine learning models, datasets, and apps.',
        pressReleaseUrl: 'https://huggingface.co'
      }
    ]
  },
  ...ADDITIONAL_INVESTORS,
  ...DMV_INVESTORS,
  ...US_VERIFIED_VENTURE_CAPITAL,
  ...US_PRIVATE_EQUITY_BATCH_1,
  ...US_PRIVATE_EQUITY_BATCH_2,
  ...US_PRIVATE_EQUITY_BATCH_3,
  ...US_PRIVATE_EQUITY_BATCH_4
];

export const DEMO_LINKEDIN_CONNECTIONS: LinkedInConnection[] = [];

// Helper to get or set stored demo companies
export function getStoredDemoCompanies(): Company[] {
  try {
    const sanitizeComp = (c: Company): Company => {
      if (c.name && c.name.toLowerCase().includes('foundrie')) {
        const hasCyber = (c.sectors || []).some(s => s.toLowerCase().includes('cyber') || s.toLowerCase().includes('security'));
        if (hasCyber) {
          const cleaned = (c.sectors || []).filter(s => !s.toLowerCase().includes('cyber') && !s.toLowerCase().includes('security'));
          return {
            ...c,
            sectors: cleaned.length > 0 ? cleaned : ['Generative AI', 'AI Venture Studio', 'Enterprise Software'],
            icp: c.icp || EMPTY_ICP
          };
        }
      }
      return {
        ...c,
        icp: c.icp || EMPTY_ICP
      };
    };

    const saved = localStorage.getItem('cc_demo_companies');
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.map(sanitizeComp);
      }
    }
    // Check legacy single company key
    const single = localStorage.getItem('cc_demo_company');
    if (single) {
      const parsedSingle = JSON.parse(single);
      if (parsedSingle && parsedSingle.name) {
        const list = [sanitizeComp(parsedSingle)];
        localStorage.setItem('cc_demo_companies', JSON.stringify(list));
        return list;
      }
    }
  } catch (e) {
    console.warn('Error reading stored demo companies:', e);
  }
  return [];
}

export function getStoredDemoCompany(id?: string): Company | null {
  const companies = getStoredDemoCompanies();
  if (id) {
    const found = companies.find(c => c.id === id);
    if (found) return found;
  }
  return companies[0] || null;
}

export function saveStoredDemoCompany(company: Partial<Company>, forceNew: boolean = false): Company {
  const companies = getStoredDemoCompanies();
  const targetId = forceNew ? `comp-${Date.now()}` : (company.id || (companies[0] ? companies[0].id : `comp-${Date.now()}`));
  
  let exists = false;
  let updatedCompany: Company;

  const updatedList = (!forceNew && company.id)
    ? companies.map(c => {
        if (c.id === company.id) {
          exists = true;
          updatedCompany = {
            ...c,
            ...company,
            id: c.id,
            organizationId: company.organizationId || DEMO_USER_ID,
          };
          return updatedCompany;
        }
        return c;
      })
    : [...companies];

  if (!exists) {
    const newCompany: Company = {
      id: targetId,
      name: company.name || 'Untitled Startup',
      entityType: company.entityType || 'company',
      website: company.website || '',
      oneLineDescription: company.oneLineDescription || '',
      fullDescription: company.fullDescription || '',
      stage: company.stage || 'Seed',
      sectors: company.sectors || [],
      headquarters: company.headquarters || '',
      capitalRaised: company.capitalRaised || 0,
      currentRoundTarget: company.currentRoundTarget || 0,
      organizationId: company.organizationId || DEMO_USER_ID,
      parentOrganization: company.parentOrganization || '',
      divisionLead: company.divisionLead || '',
      icp: company.icp || EMPTY_ICP,
      ...company,
    };
    updatedList.unshift(newCompany);
    updatedCompany = newCompany;
  } else {
    updatedCompany = updatedList.find(c => c.id === targetId) || updatedList[0];
  }

  try {
    localStorage.setItem('cc_demo_companies', JSON.stringify(updatedList));
    localStorage.setItem('cc_demo_company', JSON.stringify(updatedCompany));
  } catch (e) {
    console.warn('Error saving demo company:', e);
  }
  return updatedCompany;
}

export function deleteStoredDemoCompany(id: string): Company[] {
  const companies = getStoredDemoCompanies();
  const remaining = companies.filter(c => c.id !== id);
  try {
    localStorage.setItem('cc_demo_companies', JSON.stringify(remaining));
    if (remaining.length > 0) {
      localStorage.setItem('cc_demo_company', JSON.stringify(remaining[0]));
    } else {
      localStorage.removeItem('cc_demo_company');
    }
  } catch (e) {
    console.warn('Error deleting demo company:', e);
  }
  return remaining;
}

export function deleteMultipleStoredDemoCompanies(ids: string[]): Company[] {
  const idsSet = new Set(ids);
  const companies = getStoredDemoCompanies();
  const remaining = companies.filter(c => !idsSet.has(c.id));
  try {
    localStorage.setItem('cc_demo_companies', JSON.stringify(remaining));
    if (remaining.length > 0) {
      localStorage.setItem('cc_demo_company', JSON.stringify(remaining[0]));
    } else {
      localStorage.removeItem('cc_demo_company');
    }
  } catch (e) {
    console.warn('Error deleting multiple demo companies:', e);
  }
  return remaining;
}

export function resetDemoData() {
  try {
    localStorage.removeItem('cc_demo_companies');
    localStorage.removeItem('cc_demo_company');
    localStorage.removeItem('cc_demo_investors');
    localStorage.removeItem('cc_demo_connections');
    localStorage.setItem('cc_demo_mode', 'true');
  } catch (e) {
    console.warn('Error resetting demo data:', e);
  }
}
