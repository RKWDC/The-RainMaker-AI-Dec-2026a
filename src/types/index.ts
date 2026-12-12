export type Role = 'owner' | 'editor' | 'viewer';
export type UserType = 'founder' | 'founder_team' | 'admin' | 'system_admin';

export interface User {
  id: string;
  email: string;
  displayName: string;
  organizationIds: string[];
  role: UserType;
}

export interface BuyerPersona {
  id: string;
  title: string;
  department: string;
  seniority: 'Manager' | 'Director' | 'VP' | 'C-Level' | 'Head';
  keyResponsibilities?: string;
  corePains?: string;
}

export interface CompanyICP {
  gtmModel?: 'B2B' | 'B2C' | 'Hybrid';
  // B2B fields (existing)
  targetIndustries: string[];
  companySizes: ('1-10' | '11-50' | '51-200' | '201-1000' | '1000+')[];
  targetBuyerPersonas: BuyerPersona[];
  coreValueProposition: string;
  painPointsSolved: string[];
  targetACV: number; // e.g. 35000 ($35k ARR)
  techStackDependencies?: string[];
  salesCycleMonths?: number;
  willingnessToPaySignals?: string[];
  
  // B2C fields (new)
  targetAOV?: number;
  targetLTV?: number;
  b2cDemographics?: {
    ageRange?: string;
    incomeLevel?: string;
    locations?: string[];
  };
  b2cPsychographics?: string[];
  b2cValueProposition?: string;
  b2cAcquisitionChannels?: string[];
  b2cBuyingTriggers?: string[];

  // Weights (existing)
  weightIndustry?: number;
  weightHeadcount?: number;
  weightTechStack?: number;
  weightDealSize?: number;
  weightSignals?: number;
}

export type EntityType = 'company' | 'business_unit' | 'practice_group';

export interface Company {
  id: string;
  organizationId: string;
  name: string;
  entityType?: EntityType;
  parentOrganization?: string;
  divisionLead?: string;
  website?: string;
  oneLineDescription: string;
  fullDescription?: string;
  stage: string;
  capitalRaised: number;
  currentRoundTarget: number;
  sectors: string[];
  headquarters: string;
  contactEmail?: string;
  phone?: string;
  shortlistedInvestors?: string[];
  pipelineStages?: Record<string, string>;
  icp?: CompanyICP;
}

export interface HistoricalInvestment {
  companyName: string;
  year?: number;
  stage?: string;
  roundSize?: string;
  leadInvestor?: boolean;
  coInvestors?: string[];
  sector?: string;
  status?: 'Active' | 'Exited (IPO)' | 'Exited (Acquisition)' | 'Unicorn' | 'Decacorn';
  exitValuation?: string;
  description?: string;
  pressReleaseUrl?: string;
}

export interface FundVintage {
  fundName: string;
  vintageYear: number;
  fundSize: string;
  status: 'Active Investing' | 'Harvesting' | 'Fully Deployed';
}

export interface HistoricalExit {
  company: string;
  year: number;
  type: 'IPO' | 'Acquisition';
  acquirerOrTicker?: string;
  multipleOrValuation?: string;
}

export interface HistoricalSummary {
  totalDealsTracked?: number;
  activePortfolioCount?: number;
  totalExitsCount?: number;
  totalIposCount?: number;
  unicornCount?: number;
  leadRoundRatio?: number; // e.g. 75 (%)
  avgHoldingPeriodYears?: number;
  primaryHistoricalStages?: string[];
  topCoInvestors?: { name: string; sharedDeals: number }[];
  fundVintages?: FundVintage[];
  exitTrackRecord?: HistoricalExit[];
}

export interface InvestorPartner {
  id?: string;
  name: string;
  title: string;
  focusAreas?: string[];
  stages?: string[];
  email?: string;
  emailPattern?: string; // e.g. "{first}@sequoiacap.com"
  linkedInUrl?: string;
  linkedInVerified?: boolean;
  linkedInConfidence?: 'HIGH' | 'MEDIUM' | 'UNVERIFIED';
  twitterHandle?: string;
  bio?: string;
  notableInvestments?: string[];
  fitReason?: string;
  isLeadPartner?: boolean;
  notes?: string;
}

export interface Investor {
  id: string;
  canonicalName: string;
  name?: string;
  investorTypes: string[];
  website?: string;
  description?: string;
  pitchAngle?: string;
  headquarters: string;
  activeDeploymentClassification: 'Active' | 'Inactive' | 'Unknown';
  activityScore: number;
  stages: string[];
  sectors: string[];
  initialCheckMin?: number;
  initialCheckMax?: number;
  notes?: string;
  latestAnnouncement?: string;
  aiResearchSummary?: string;
  aiResearchInsights?: string[];
  aiResearchDate?: string;
  auditStatus?: 'Pending' | 'Reviewed' | 'Flagged';
  lastAuditedAt?: string;
  addedAt?: string;
  addedDateTime?: string;
  lastCleanedUp?: string;
  lastAnnouncementResearch?: string;
  foundedYear?: number;
  totalAUM?: string;
  leadPreference?: 'High (Lead / Co-Lead)' | 'Flexible' | 'Follower';
  notablePortfolio?: string[];
  notableExits?: string[];
  emailPattern?: string;
  partners?: InvestorPartner[];
  historicalInvestments?: HistoricalInvestment[];
  historicalSummary?: HistoricalSummary;
  savedCampaign?: any;
}

export interface LinkedInConnection {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  url?: string;
  email?: string;
  company: string;
  position: string;
  connectedOn?: string;
  ownerName?: string; // e.g. "Robert Williams", "Sarah Chen", "Marcus Vance"
  ownerRole?: string; // e.g. "Founder & CEO", "CTO", "Advisor"
  ownerEmail?: string;
  uploadedAt?: string;
  notes?: string;
  sourceFileName?: string;
  isMasterShared?: boolean;
}

export interface NetworkAccessConfig {
  globalAccessAllUsers: boolean;
  permittedEmails: string[];
  permittedUserIds: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface ColleagueProfile {
  name: string;
  role?: string;
  email?: string;
  count: number;
  lastUploadedAt?: string;
}

export interface MatchScore {
  investorId: string;
  fitScore: number;
  readinessScore: number;
  deploymentActivityScore: number;
  accessScore: number;
  evidenceConfidenceScore: number;
  likelihoodIndex: number;
  hardDisqualifiers: string[];
  warnings: string[];
  reasons: string[];
}

export interface CustomerContact {
  id: string;
  name: string;
  title: string;
  personaType: 'Decision Maker' | 'Champion' | 'Technical Evaluator' | 'Economic Buyer' | 'Influencer';
  department?: string;
  email?: string;
  phone?: string;
  linkedIn?: string;
  linkedInVerified?: boolean;
  linkedInConfidence?: 'HIGH' | 'MEDIUM' | 'UNVERIFIED';
  notes?: string;
}

export interface CustomerBuyingSignal {
  id: string;
  title: string;
  category?: 'Hiring' | 'Tech Adoption' | 'Executive Move' | 'Regulatory & Compliance' | 'Funding' | 'Earnings' | 'Hiring Surge' | 'Cloud Migration' | 'Leadership Hire' | 'Vendor Consolidation' | 'Product Launch' | 'Expansion' | string;
  type?: string;
  date: string;
  description?: string;
  summary?: string;
  urgencyLevel?: 'High' | 'Medium' | 'Low';
  sourceUrl?: string;
  sourcePublisher?: string;
}

export interface BaseEntity {
  id: string;
  name: string;
  description: string;
  contacts: CustomerContact[];
  signals: CustomerBuyingSignal[];
  shortlisted?: boolean;
  pipelineStage?: 'Lead' | 'Discovery Scheduled' | 'Demo Completed' | 'POC / Trial' | 'Contract Sent' | 'Closed Won' | 'Disqualified';
  notes?: string;
  aiGtmBrief?: string;
  aiPitchAngle?: string;
  lastResearchedAt?: string;
  savedCampaign?: any;
}

export interface B2BAccount extends BaseEntity {
  gtmModel?: 'B2B';
  domain: string;
  industry: string;
  subIndustry?: string;
  employeeCount: '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';
  employeeExact?: number;
  headquarters: string;
  estimatedARR?: string;
  estimatedACV: number;
  salesCycleMonths?: number;
  techStack: string[];
  painPoints: string[];
}

export interface B2CConsumer extends BaseEntity {
  gtmModel: 'B2C';
  ageRange: string;
  location: string;
  incomeLevel: string;
  targetAOV: number;
  targetLTV: number;
  affinities: string[];
  acquisitionChannels: string[];
  buyingTriggers: string[];
}

export type DirectoryEntity = B2BAccount | B2CConsumer;
export type CustomerAccount = DirectoryEntity;

export interface CustomerMatchScore {
  accountId: string;
  overallScore: number;
  industryScore: number;
  headcountScore: number;
  techStackScore: number;
  dealSizeScore: number;
  signalsScore: number;
  matchTier: 'Strong ICP Fit' | 'Moderate ICP Fit' | 'Low ICP Fit' | 'Disqualified';
  strengths: string[];
  gaps: string[];
  hardDisqualifiers: string[];
  recommendedPersona: string;
  suggestedHook: string;
}

// SMTP Handshake Verification & Mailbox Checking Types
export interface SmtpHandshakeStep {
  step: 'DNS_MX' | 'CONNECT' | 'HELO' | 'MAIL_FROM' | 'RCPT_TO' | 'QUIT' | 'SELF_HOSTED' | 'WEB_INTEL' | 'CONFIDENCE';
  command?: string;
  response?: string;
  code?: number;
  timestamp: string;
  latencyMs?: number;
  status: 'ok' | 'error' | 'info' | 'warn';
  description: string;
}

export interface EmailMultiSignalEvidence {
  confidenceScore: number; // 0 - 100
  confidenceTier: 'HIGH' | 'MEDIUM' | 'LOW' | 'INVALID';
  verificationMethod: 'SELF_HOSTED_SMTP' | 'DIRECT_SMTP' | 'MULTI_SIGNAL_INTELLIGENCE';
  summary: string;
  detectedPattern?: string;
  patternMatchesEmail?: boolean | null;
  executiveConfirmed?: boolean | null;
  publicEmailFound?: boolean;
  suggestedEmail?: string;
  roleAccount?: boolean;
  evidenceItems: {
    label: string;
    status: 'pass' | 'warn' | 'fail' | 'info';
    detail: string;
  }[];
  sources?: { title: string; url: string }[];
  selfHostedConfigured?: boolean;
}

export interface SmtpVerificationResult {
  email: string;
  user: string;
  domain: string;
  status: 'DELIVERABLE' | 'INVALID' | 'CATCH_ALL' | 'GREYLISTED' | 'TIMEOUT' | 'UNKNOWN';
  mailboxExists: boolean | null;
  syntaxValid: boolean;
  isDisposable: boolean;
  isCatchAll: boolean;
  hasMxRecords: boolean;
  primaryMx?: string;
  mxRecords: { exchange: string; priority: number }[];
  spfConfigured?: boolean;
  dmarcConfigured?: boolean;
  providerDetected?: 'Google Workspace' | 'Microsoft 365' | 'ProtonMail' | 'Zoho' | 'Custom / Self-Hosted' | 'Unknown';
  handshakeCompleted: boolean;
  noMessageSent: boolean; // strictly true: connection terminated at/before RCPT TO, no DATA command
  transcript: SmtpHandshakeStep[];
  latencyMs: number;
  verifiedAt: string;
  rawResponse?: string;
  errorMessage?: string;
  intelligence?: EmailMultiSignalEvidence;
}

// LinkedIn Profile Live Verification Result Types
export interface LinkedInVerificationResult {
  linkedInUrl: string;
  originalUrl?: string;
  status: 'VERIFIED' | 'CANDIDATE_FOUND' | 'NOT_FOUND' | 'INVALID_FORMAT' | 'MANUAL_REQUIRED';
  confidenceScore: number; // 0 - 100
  confidenceLabel: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNVERIFIED';
  contactName: string;
  contactTitle: string;
  companyName: string;
  matchedName?: string;
  matchedHeadline?: string;
  matchedCompany?: string;
  matchedLocation?: string;
  publicIdentifier?: string;
  isCompanyMatch: boolean;
  googleSearchQueryUrl: string;
  verifiedAt: string;
  verificationNotes: string;
  alternateCandidates?: {
    name: string;
    title: string;
    url: string;
    company?: string;
    headline?: string;
  }[];
}

// Connected Services & Email/Calendar Integrations
export type EmailServiceProvider = 'gmail' | 'outlook' | 'smtp';
export type CalendarServiceProvider = 'google' | 'outlook' | 'ical';

export interface SmtpConfiguration {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  verified?: boolean;
  lastTestedAt?: string;
}

export interface OutlookConfiguration {
  connected: boolean;
  email?: string;
  displayName?: string;
  connectedAt?: string;
  syncCalendar?: boolean;
  syncEmail?: boolean;
}

export interface ICalConfiguration {
  connected: boolean;
  feedUrl: string;
  name?: string;
  lastSyncedAt?: string;
}

export interface ConnectedServicesState {
  email: {
    activeProvider: EmailServiceProvider;
    gmail: {
      connected: boolean;
      email?: string;
      scopes?: string[];
      lastSync?: string;
    };
    outlook: OutlookConfiguration;
    customSmtp: SmtpConfiguration;
  };
  calendar: {
    activeProvider: CalendarServiceProvider;
    googleCalendar: {
      connected: boolean;
      email?: string;
      scopes?: string[];
      lastSync?: string;
    };
    outlookCalendar: OutlookConfiguration;
    icalFeed: ICalConfiguration;
  };
}

// Dynamic Messaging Campaign & Recipient Response State Types
export type CampaignStatus = 'active' | 'halted_opt_out' | 'positive_adjusted' | 'question_objection' | 'completed';

export interface RecipientReaction {
  id: string;
  reactionType: 'OPT_OUT' | 'POSITIVE_INTEREST' | 'QUESTION_OBJECTION' | 'CUSTOM';
  responseText: string;
  loggedAt: string;
  haltTouchKey?: string; // e.g. 'touch1', 'touch2'
  channel?: string;
  classificationSummary?: string;
  adjustedTouch?: {
    channel: string;
    subject: string;
    body: string;
    timing: string;
    actionType: 'CONFIRM_OPT_OUT' | 'SCHEDULE_MEETING' | 'ANSWER_OBJECTION';
    meetingSlots?: string[];
    vdrLink?: string;
  };
  notes?: string;
}

export interface CampaignDynamicState {
  status: CampaignStatus;
  reactions: RecipientReaction[];
  lastReaction?: RecipientReaction;
  optedOutAt?: string;
  positiveConvertedAt?: string;
  suppressDownstream?: boolean;
  suppressionReason?: string;
  haltTouchKey?: string;
}
