export type GovernmentTier = 'federal_defense' | 'federal_civilian' | 'state_local' | 'sbir_sttr';

export type ContractVehicle = 'SBIR_STTR' | 'OTA' | 'BPA' | 'IDIQ' | 'FIRM_FIXED_PRICE' | 'TIME_MATERIALS' | 'COMMERCIAL_SOLUTIONS_OPENING' | 'GRANT';

export type SocioeconomicSetAside = 
  | 'Small Business'
  | '8(a) Small Disadvantaged'
  | 'Service-Disabled Veteran-Owned (SDVOSB)'
  | 'Women-Owned Small Business (WOSB)'
  | 'Economically Disadvantaged WOSB (EDWOSB)'
  | 'HUBZone'
  | 'Total Small Business'
  | 'Unrestricted / Full & Open';

export interface GovernmentOpportunity {
  id: string;
  solicitationNumber: string;
  title: string;
  agency: string;
  subAgency?: string;
  tier: GovernmentTier;
  naicsCode: string;
  naicsTitle: string;
  pscCode?: string;
  contractVehicle: ContractVehicle;
  setAside: SocioeconomicSetAside;
  estimatedValueUsd: number;
  formattedValue: string;
  responseDeadline: string;
  daysRemaining: number;
  placeOfPerformance: string;
  description: string;
  keyRequirements: string[];
  evaluationCriteria: string[];
  clearanceRequired: 'None' | 'Public Trust' | 'Secret' | 'Top Secret' | 'TS/SCI';
  targetTechStack: string[];
  pointOfContact: {
    name: string;
    title: string;
    email: string;
    phone?: string;
  };
  samGovUrl?: string;
  portalUrl?: string;
  officialPortalTitle?: string;
  sbirPhase?: 'Phase I' | 'Phase II' | 'Direct-to-Phase-II' | 'Phase III';
  teamingOpportunity?: boolean;
  matchScore?: number;
  isAiDiscovered?: boolean;
}

export interface PrimeContractor {
  id: string;
  name: string;
  canonicalDomain: string;
  headquarters: string;
  annualFederalRevenue: string;
  tierRank: number; // e.g. 1 for Top 100
  focusAgencies: string[];
  primaryNaics: string[];
  smallBusinessGoals: {
    overallPercentage: number;
    sdvosbPercentage?: number;
    wosbPercentage?: number;
    hubzonePercentage?: number;
    disadvantagedPercentage?: number;
  };
  mentorProtégéProgram: boolean;
  activeSubcontractingVehicles: string[];
  overview: string;
  preferredStartupTechnologies: string[];
  sbloContact: {
    name: string;
    title: string;
    email: string;
    linkedInUrl?: string;
    portalUrl?: string;
  };
  samplePastPrimeContracts: string[];
  isAiDiscovered?: boolean;
}

export interface GovernmentAgency {
  id: string;
  name: string;
  acronym: string;
  parentDepartment: string;
  annualProcurementBudget: string;
  headquarters: string;
  primaryMission: string;
  keyInnovationPrograms: string[];
  preferredContractVehicles: string[];
  topNaicsCodes: string[];
  smallBusinessOfficeUrl: string;
  activeInitiatives: string[];
  isAiDiscovered?: boolean;
}

export interface GovernmentProfile {
  companyId: string;
  cageCode?: string;
  ueiNumber?: string;
  primaryNaics: string[];
  secondaryNaics: string[];
  primaryPscCodes: string[];
  socioeconomicStatus: SocioeconomicSetAside[];
  facilityClearance: 'None' | 'Secret' | 'Top Secret' | 'TS/SCI';
  complianceReadiness: {
    fedrampStatus: 'None' | 'In Process' | 'Ready' | 'Authorized';
    cmmcLevel: 'None' | 'Level 1' | 'Level 2' | 'Level 3';
    nist800_171: boolean;
    itarRegistered: boolean;
    section508Compliant: boolean;
  };
  pastPerformance: {
    clientOrAgency: string;
    contractValue: number;
    periodOfPerformance: string;
    scopeSummary: string;
    relevanceRating: 'High' | 'Moderate';
  }[];
  coreCompetencies: string[];
  differentiators: string[];
}

export interface CapabilityStatementData {
  id: string;
  companyName: string;
  tagline: string;
  website: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  headquarters: string;
  cageCode: string;
  ueiNumber: string;
  setAsides: string[];
  primaryNaics: { code: string; label: string }[];
  primaryPsc: { code: string; label: string }[];
  coreCompetencies: string[];
  pastPerformance: {
    clientName: string;
    period: string;
    summary: string;
  }[];
  corporateDifferentiators: string[];
  complianceBadges: string[];
  generatedAt: string;
}

export interface QuadChartData {
  id: string;
  title: string;
  companyName: string;
  tagline: string;
  pointOfContact: string;
  contactEmail: string;
  cageCode: string;
  ueiNumber: string;
  quad1OperationalChallenge: {
    headline: string;
    bulletPoints: string[];
  };
  quad2TechnicalApproach: {
    headline: string;
    bulletPoints: string[];
    trlLevel: number; // Technology Readiness Level 1-9
  };
  quad3WarfighterCostBenefit: {
    headline: string;
    bulletPoints: string[];
  };
  quad4MilestonesAndTeaming: {
    headline: string;
    bulletPoints: string[];
    targetAgencies: string[];
  };
}

export interface GovernmentPipelineDeal {
  id: string;
  opportunityId: string;
  solicitationTitle: string;
  solicitationNumber: string;
  agency: string;
  stage: 'rfi_sources_sought' | 'teaming_agreement' | 'rfp_drafting' | 'proposal_submitted' | 'awarded' | 'closed_lost';
  contractValueUsd: number;
  winProbabilityPercent: number;
  submissionDeadline: string;
  primePartner?: string;
  notes?: string;
  lastUpdated: string;
}

export interface SamGovSavedSearch {
  id: string;
  name: string;
  keyword?: string;
  naicsCodes?: string[];
  agencies?: string[];
  setAside?: string;
  enabled: boolean;
  frequency: 'daily' | 'realtime';
  lastCheckedAt?: string;
  lastFoundCount?: number;
  unseenCount: number;
  seenNoticeIds: string[];
  recentMatches?: GovernmentOpportunity[];
  createdAt: string;
}
