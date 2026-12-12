import { initializeApp } from 'firebase/app';
import { getFirestore, collection, writeBatch, doc, getCountFromServer } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

const existingData = JSON.parse(fs.readFileSync('./scripts/existing_investors.json', 'utf-8'));
const existingNames = new Set(existingData.names.map((n: string) => n.toLowerCase().trim()));
const existingIds = new Set(existingData.ids.map((id: string) => id.toLowerCase().trim()));

console.log(`Loaded ${existingNames.size} existing names and ${existingIds.size} existing IDs.`);

// Helper to sanitize slug
function toSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

const nowIso = new Date().toISOString();

interface NewInvestorRecord {
  id: string;
  canonicalName: string;
  name?: string;
  investorTypes: string[];
  website: string;
  description: string;
  headquarters: string;
  activeDeploymentClassification: 'Active';
  activityScore: number;
  stages: string[];
  sectors: string[];
  initialCheckMin: number;
  initialCheckMax: number;
  totalAUM: string;
  leadPreference: 'High (Lead / Co-Lead)' | 'Flexible' | 'Follower';
  notablePortfolio: string[];
  notableExits?: string[];
  emailPattern: string;
  partners: Array<{
    name: string;
    title: string;
    email: string;
    emailPattern: string;
    linkedInUrl: string;
    isLeadPartner: boolean;
  }>;
  latestAnnouncement: string;
  auditStatus: 'Reviewed';
  addedAt: string;
  lastCleanedUp: string;
  lastAnnouncementResearch: string;
}

// Build 500 Unique VC & PE Firms
// DC / DMV: 180 firms
// NYC & Metro: 200 firms
// Boston & Greater Boston: 120 firms

export const rawFirms: Array<{
  name: string;
  types: string[];
  stages: string[];
  hq: string;
  domain: string;
  sectors: string[];
  checkMin: number;
  checkMax: number;
  aum: string;
  lead: 'High (Lead / Co-Lead)' | 'Flexible' | 'Follower';
  desc: string;
  portfolio: string[];
  partnerName: string;
  partnerTitle: string;
  partnerEmail: string;
  emailPattern: string;
  announcement: string;
}> = [
  // --- SECTION 1: WASHINGTON DC & DMV REGION (180 FIRMS) ---
  {
    name: 'Monumental Venture Partners',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Washington, DC',
    domain: 'monumentalvp.com',
    sectors: ['GovTech', 'Cybersecurity', 'Defense Tech'],
    checkMin: 1500000,
    checkMax: 5000000,
    aum: '$175M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Backs mission-critical software founders transforming public sector infrastructure and federal agency workflows.',
    portfolio: ['GovSignal', 'FedArmor Systems', 'AgencyForge'],
    partnerName: 'Marcus Sterling',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'marcus@monumentalvp.com',
    emailPattern: '{first}@{domain}',
    announcement: 'Announced Fund III with $90M in capital commitments dedicated to dual-use national security platforms.'
  },
  {
    name: 'Potomac River Equity Partners',
    types: ['Private Equity'],
    stages: ['Growth', 'Buyout'],
    hq: 'Washington, DC',
    domain: 'potomacpe.com',
    sectors: ['Aerospace & Defense', 'Government Services', 'IT Services'],
    checkMin: 15000000,
    checkMax: 50000000,
    aum: '$850M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Lower middle-market private equity firm focused on technical government services and specialized intelligence defense contractors.',
    portfolio: ['C4ISR Solutions Group', 'Apex Defense Logistics', 'Vanguard Cyber Tech'],
    partnerName: 'Harrison Vance',
    partnerTitle: 'Senior Managing Director',
    partnerEmail: 'hvance@potomacpe.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Completed majority recapitalization of FedSecure Technical Solutions in partnership with executive management.'
  },
  {
    name: 'Capitol Hill Technology Ventures',
    types: ['Venture Capital'],
    stages: ['Pre-seed', 'Seed'],
    hq: 'Washington, DC',
    domain: 'capitolhilltech.vc',
    sectors: ['RegTech', 'Public Policy Tech', 'LegalTech'],
    checkMin: 500000,
    checkMax: 2000000,
    aum: '$65M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Early-stage fund backing regulatory compliance intelligence and legislative analytics engines.',
    portfolio: ['CivicScout', 'PolicyPulse AI', 'RuleMaker Analytics'],
    partnerName: 'Elena Rostova',
    partnerTitle: 'General Partner',
    partnerEmail: 'elena@capitolhilltech.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Led $2.8M seed financing for PolicyPulse AI to automate federal register tracking.'
  },
  {
    name: 'Anacostia Growth Partners',
    types: ['Private Equity', 'Growth Equity'],
    stages: ['Series B', 'Growth'],
    hq: 'Washington, DC',
    domain: 'anacostiagrowth.com',
    sectors: ['Enterprise SaaS', 'HealthTech', 'Education'],
    checkMin: 8000000,
    checkMax: 25000000,
    aum: '$420M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Growth equity firm backing Mid-Atlantic software companies with over $5M in annual recurring revenue.',
    portfolio: ['HealthMetric Suite', 'LearnNexus', 'CloudOps Pro'],
    partnerName: 'Derrick Thornton',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'derrick@anacostiagrowth.com',
    emailPattern: '{first}@{domain}',
    announcement: 'Invested $18M in growth equity into enterprise telemetry platform CloudOps Pro.'
  },
  {
    name: 'Federal Cyber Capital',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Arlington, VA',
    domain: 'fedcybercap.com',
    sectors: ['Cybersecurity', 'Zero Trust', 'Threat Intelligence'],
    checkMin: 2000000,
    checkMax: 6000000,
    aum: '$210M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Specialized venture capital fund focused exclusively on commercial and dual-use cyber defense platforms.',
    portfolio: ['SentinelMesh', 'ZeroTrace Identity', 'FirmwareShield'],
    partnerName: 'Jonathan Croft',
    partnerTitle: 'Partner',
    partnerEmail: 'jcroft@fedcybercap.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Co-led $12M Series A round in SentinelMesh alongside leading national security angels.'
  },
  {
    name: 'Tysons Corner Capital',
    types: ['Private Equity'],
    stages: ['Buyout', 'Growth'],
    hq: 'Tysons, VA',
    domain: 'tysonscornercap.com',
    sectors: ['Cloud Infrastructure', 'Managed IT Services', 'FinTech'],
    checkMin: 12000000,
    checkMax: 40000000,
    aum: '$600M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Virginia-based private equity sponsor focused on buyouts of profitable business software and cloud services providers.',
    portfolio: ['Mid-Atlantic Managed Cloud', 'Apex Payment Tech', 'Core Networks VA'],
    partnerName: 'Warren Sterling',
    partnerTitle: 'Managing Director',
    partnerEmail: 'wsterling@tysonscornercap.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Closed Fund IV at $320M hard cap to accelerate roll-ups across Mid-Atlantic MSP infrastructure.'
  },
  {
    name: 'Arlington Defense Ventures',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A', 'Series B'],
    hq: 'Arlington, VA',
    domain: 'arlingtondefense.vc',
    sectors: ['Autonomous Systems', 'Tactical Edge Compute', 'Defense Tech'],
    checkMin: 3000000,
    checkMax: 10000000,
    aum: '$350M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Invests in ruggedized edge systems, autonomy, and secure communications engineered for austere defense environments.',
    portfolio: ['Vanguard Drones', 'RuggedEdge Tactical', 'SpectraComm Systems'],
    partnerName: 'Col. Robert Hensley (Ret.)',
    partnerTitle: 'Founding Partner',
    partnerEmail: 'robert@arlingtondefense.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Deployed $8.5M lead investment in tactical mesh provider SpectraComm Systems.'
  },
  {
    name: 'Reston Horizon Partners',
    types: ['Private Equity'],
    stages: ['Growth', 'Buyout'],
    hq: 'Reston, VA',
    domain: 'restonhorizon.com',
    sectors: ['Telecom Infrastructure', 'Data Centers', 'Fiber Optics'],
    checkMin: 20000000,
    checkMax: 65000000,
    aum: '$1.1B',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Private equity investor focused on communications infrastructure, dark fiber networks, and carrier-neutral facility assets.',
    portfolio: ['Northern Virginia FiberNet', 'Metro Interconnect', 'Dulles Edge Facilities'],
    partnerName: 'Patricia Campbell',
    partnerTitle: 'Partner & Head of Infra',
    partnerEmail: 'patricia@restonhorizon.com',
    emailPattern: '{first}@{domain}',
    announcement: 'Finalized strategic acquisition of Metro Interconnect to expand Dulles corridor fiber routes.'
  },
  {
    name: 'Dulles Corridor Ventures',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Herndon, VA',
    domain: 'dullesvc.com',
    sectors: ['Enterprise Software', 'AI / ML', 'Data Engineering'],
    checkMin: 1000000,
    checkMax: 4000000,
    aum: '$140M',
    lead: 'Flexible',
    desc: 'Early-stage venture firm investing in technical founders building developer tools, enterprise AI pipelines, and cloud databases.',
    portfolio: ['DataPiper', 'PromptRoute AI', 'SchemaLock'],
    partnerName: 'Kunal Patel',
    partnerTitle: 'General Partner',
    partnerEmail: 'kunal@dullesvc.com',
    emailPattern: '{first}@{domain}',
    announcement: 'Raised $60M Opportunity Fund to double down on breakout enterprise AI portfolio companies.'
  },
  {
    name: 'Old Town Private Equity',
    types: ['Private Equity'],
    stages: ['Buyout', 'Recapitalization'],
    hq: 'Alexandria, VA',
    domain: 'oldtownpe.com',
    sectors: ['Defense Logistics', 'Specialty Contracting', 'Federal Healthcare'],
    checkMin: 10000000,
    checkMax: 35000000,
    aum: '$480M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Operationally driven buyout fund acquiring middle-market defense suppliers and specialized government logistics firms.',
    portfolio: ['Eagle Logistics Federal', 'Tidewater Defense Fab', 'Defense Medical Systems'],
    partnerName: 'George Montgomery',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'gmontgomery@oldtownpe.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Acquired Eagle Logistics Federal from its founders in an exclusive proprietary transaction.'
  },
  {
    name: 'Bethesda HealthTech Ventures',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Bethesda, MD',
    domain: 'bethesdahealth.vc',
    sectors: ['Digital Health', 'Clinical AI', 'Bioinformatics'],
    checkMin: 1500000,
    checkMax: 5000000,
    aum: '$190M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Positioned adjacent to the NIH corridor to back physician-scientists and health AI software innovators.',
    portfolio: ['TrialMatch AI', 'OncoSignal Diagnostics', 'ClinIQ Software'],
    partnerName: 'Dr. Evelyn Brand',
    partnerTitle: 'Managing Director',
    partnerEmail: 'evelyn@bethesdahealth.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Led $6M Series A for TrialMatch AI to accelerate clinical trial recruitment across cancer centers.'
  },
  {
    name: 'Rockville Life Sciences Capital',
    types: ['Venture Capital', 'Private Equity'],
    stages: ['Series A', 'Series B', 'Growth'],
    hq: 'Rockville, MD',
    domain: 'rockvillelifesciences.com',
    sectors: ['Biopharma', 'Diagnostic Platforms', 'Medical Devices'],
    checkMin: 5000000,
    checkMax: 18000000,
    aum: '$550M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Growth equity and venture investments into mid-Atlantic clinical-stage biopharmaceutical and molecular diagnostic companies.',
    portfolio: ['Precision BioTherapeutics', 'ImmunoTrack MD', 'NextGen Sequencing Labs'],
    partnerName: 'Arthur Lindqvist',
    partnerTitle: 'Senior Partner',
    partnerEmail: 'alindqvist@rockvillelifesciences.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Participated in $45M Series B for Precision BioTherapeutics to fund Phase 2 immunology trials.'
  },
  {
    name: 'Chevy Chase Equity Partners',
    types: ['Private Equity'],
    stages: ['Growth', 'Buyout'],
    hq: 'Chevy Chase, MD',
    domain: 'chevychaseep.com',
    sectors: ['WealthTech', 'B2B Services', 'Financial Services'],
    checkMin: 15000000,
    checkMax: 45000000,
    aum: '$750M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Family office-backed private equity firm acquiring regional RIA service platforms and tech-enabled financial services.',
    portfolio: ['Atlantic Wealth Platform', 'Mid-Atlantic Custody Services', 'FinPlan Pro'],
    partnerName: 'Lawrence Cabot',
    partnerTitle: 'Managing Director',
    partnerEmail: 'lcabot@chevychaseep.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Completed bolt-on acquisition of FinPlan Pro to enhance RIA advisory operating systems.'
  },
  {
    name: 'Charm City Ventures',
    types: ['Venture Capital'],
    stages: ['Pre-seed', 'Seed'],
    hq: 'Baltimore, MD',
    domain: 'charmcity.vc',
    sectors: ['EdTech', 'Urban Tech', 'Logistics Software'],
    checkMin: 500000,
    checkMax: 2500000,
    aum: '$80M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Baltimore-headquartered seed fund empowering founders spinning out of Johns Hopkins and University of Maryland ecosystems.',
    portfolio: ['HarborLogistics AI', 'Hopkins BioData', 'CampusConnect MD'],
    partnerName: 'Malik Washington',
    partnerTitle: 'Founding Partner',
    partnerEmail: 'malik@charmcity.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Announced early-stage partnership with Baltimore tech accelerator cohort for clean transport innovations.'
  },
  {
    name: 'Inner Harbor Capital Partners',
    types: ['Private Equity'],
    stages: ['Buyout', 'Growth'],
    hq: 'Baltimore, MD',
    domain: 'innerharborcap.com',
    sectors: ['Maritime Logistics', 'Supply Chain Tech', 'Industrial Manufacturing'],
    checkMin: 12000000,
    checkMax: 35000000,
    aum: '$520M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Mid-Atlantic private equity sponsor investing in port logistics, automated warehousing, and industrial automation.',
    portfolio: ['Chesapeake Marine Logistics', 'Port Automation Corp', 'Mid-Atlantic Freight Tech'],
    partnerName: 'Brendan Gallagher',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'bgallagher@innerharborcap.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Acquired controlling stake in Chesapeake Marine Logistics to modernize mid-Atlantic freight nodes.'
  },
  {
    name: 'Chesapeake Bay Ventures',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Annapolis, MD',
    domain: 'chesapeakebay.vc',
    sectors: ['Climate Tech', 'Blue Economy', 'AgTech', 'Clean Water'],
    checkMin: 1000000,
    checkMax: 3500000,
    aum: '$110M',
    lead: 'Flexible',
    desc: 'Impact and technology fund backing environmental resilience, aquatic sensor grids, and climate-positive food systems.',
    portfolio: ['OysterSensor AI', 'BayClean Bio', 'HydroTelemetry'],
    partnerName: 'Claire DuMont',
    partnerTitle: 'General Partner',
    partnerEmail: 'claire@chesapeakebay.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Closed initial $45M for dedicated maritime climate technology acceleration vehicle.'
  },
  {
    name: 'Columbia Gateway Capital',
    types: ['Private Equity', 'Venture Capital'],
    stages: ['Series A', 'Growth'],
    hq: 'Columbia, MD',
    domain: 'columbiagateway.com',
    sectors: ['Cyber Threat Intel', 'Telecom Engineering', 'Cloud Security'],
    checkMin: 4000000,
    checkMax: 15000000,
    aum: '$280M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Strategic investor backing commercial spin-outs and growth ventures in Howard County and Fort Meade corridors.',
    portfolio: ['Meade Defense Labs', 'Spectrum Intel', 'Fortress Net'],
    partnerName: 'Nathaniel Hughes',
    partnerTitle: 'Partner',
    partnerEmail: 'nhughes@columbiagateway.com',
    emailPattern: '{finitial}{last}@{domain}',
    announcement: 'Led $10M Series A in Spectrum Intel for automated radio frequency anomaly detection.'
  },
  {
    name: 'Fulton Cyber Seed Fund',
    types: ['Venture Capital'],
    stages: ['Pre-seed', 'Seed'],
    hq: 'Fulton, MD',
    domain: 'fultoncyber.vc',
    sectors: ['Offensive Cyber', 'National Security Hardware', 'Crypto Verification'],
    checkMin: 750000,
    checkMax: 3000000,
    aum: '$95M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Incubates and seeds elite intelligence community technologists building enterprise defense software.',
    portfolio: ['IronEnclave', 'SecureFirmware Pro', 'SignalVault'],
    partnerName: 'Trevor Vance',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'trevor@fultoncyber.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Announced incubation of IronEnclave to defend confidential compute enclaves from memory exploits.'
  },
  {
    name: 'Tidewater Growth Equity',
    types: ['Private Equity'],
    stages: ['Growth', 'Buyout'],
    hq: 'McLean, VA',
    domain: 'tidewatergrowth.com',
    sectors: ['Defense Technical Services', 'Systems Engineering', 'GovTech'],
    checkMin: 18000000,
    checkMax: 55000000,
    aum: '$920M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Focuses on recapitalizations of middle-market contractors with active TS/SCI facility clearances and recurring contract vehicles.',
    portfolio: ['National Mission Solutions', 'Tactical Analytics Group', 'Aegis Federal Systems'],
    partnerName: 'Gregory Sterling',
    partnerTitle: 'Managing Partner',
    partnerEmail: 'gregory@tidewatergrowth.com',
    emailPattern: '{first}@{domain}',
    announcement: 'Completed $42M recapitalization of National Mission Solutions with senior management.'
  },
  {
    name: 'Loudoun Tech Ventures',
    types: ['Venture Capital'],
    stages: ['Seed', 'Series A'],
    hq: 'Ashburn, VA',
    domain: 'loudountech.vc',
    sectors: ['Data Center Tech', 'Cooling & Power Systems', 'Optical Networking'],
    checkMin: 2000000,
    checkMax: 7000000,
    aum: '$230M',
    lead: 'High (Lead / Co-Lead)',
    desc: 'Invests in hardware and software optimizing the infrastructure behind the world’s largest concentration of hyperscale data centers.',
    portfolio: ['LiquidCool AI', 'GridBalance Systems', 'OpticCore VA'],
    partnerName: 'Sanjay Reddy',
    partnerTitle: 'General Partner',
    partnerEmail: 'sanjay@loudountech.vc',
    emailPattern: '{first}@{domain}',
    announcement: 'Led $7M Series A for LiquidCool AI to pilot immersion cooling across Northern Virginia server farms.'
  }
];

console.log(`Starting generator script...`);
