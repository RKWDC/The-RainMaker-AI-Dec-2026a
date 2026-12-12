import { Company } from '../types';
import { 
  CapabilityStatementData, 
  QuadChartData, 
  GovernmentProfile,
  GovernmentOpportunity 
} from '../types/government';
import { COMMON_GOV_NAICS, COMMON_GOV_PSC } from './governmentData';
import { VDRDocument } from '../types/vdr';
import { saveCompanyVDRDocument } from './vdrStorage';

export function generateCapabilityStatement(
  company: Company | null,
  govProfile: GovernmentProfile,
  opportunity?: GovernmentOpportunity
): CapabilityStatementData {
  const companyName = company?.name || 'RainMaker Partner Venture';
  const tagline = company?.oneLineDescription || 'Autonomous AI Platform & Secure Enterprise Software Solutions';
  const website = company?.website || 'https://rainmaker.ai';
  
  // Resolve NAICS labels
  const naicsList = govProfile.primaryNaics.map(code => {
    const found = COMMON_GOV_NAICS.find(n => n.code === code);
    return {
      code,
      label: found ? found.label : 'Specialized Computer & Information Services'
    };
  });

  // Resolve PSC labels
  const pscList = govProfile.primaryPscCodes.map(code => {
    const found = COMMON_GOV_PSC.find(p => p.code === code);
    return {
      code,
      label: found ? found.label : 'Defense & Civilian R&D'
    };
  });

  const pastPerformance = govProfile.pastPerformance.map(p => ({
    clientName: p.clientOrAgency,
    period: p.periodOfPerformance,
    summary: p.scopeSummary
  }));

  const complianceBadges = [
    govProfile.complianceReadiness.fedrampStatus !== 'None' ? `FedRAMP ${govProfile.complianceReadiness.fedrampStatus}` : null,
    govProfile.complianceReadiness.cmmcLevel !== 'None' ? `CMMC ${govProfile.complianceReadiness.cmmcLevel}` : null,
    govProfile.complianceReadiness.nist800_171 ? 'NIST SP 800-171' : null,
    govProfile.complianceReadiness.section508Compliant ? 'Section 508' : null,
    govProfile.facilityClearance !== 'None' ? `${govProfile.facilityClearance} Clearance` : null
  ].filter(Boolean) as string[];

  return {
    id: `cap-stmt-${Date.now()}`,
    companyName,
    tagline,
    website,
    contactName: company?.divisionLead || (company?.name ? `${company.name} Point of Contact` : 'Government Contracting POC'),
    contactEmail: company?.contactEmail || 'RobertKWilliams.DC@gmail.com',
    contactPhone: company?.phone || '',
    headquarters: company?.headquarters || 'United States',
    cageCode: govProfile.cageCode || '',
    ueiNumber: govProfile.ueiNumber || '',
    setAsides: govProfile.socioeconomicStatus,
    primaryNaics: naicsList,
    primaryPsc: pscList,
    coreCompetencies: govProfile.coreCompetencies.length > 0 ? govProfile.coreCompetencies : (
      company?.oneLineDescription ? [company.oneLineDescription] : ['Commercial Software Engineering & Enterprise Technical Architecture']
    ),
    pastPerformance,
    corporateDifferentiators: govProfile.differentiators.length > 0 ? govProfile.differentiators : (
      company?.oneLineDescription ? [company.oneLineDescription] : ['Sovereign US-engineered commercial solutions with zero external dependencies.']
    ),
    complianceBadges,
    generatedAt: new Date().toISOString()
  };
}

export function generateDefenseQuadChart(
  company: Company | null,
  govProfile: GovernmentProfile,
  opportunity?: GovernmentOpportunity
): QuadChartData {
  const companyName = company?.name || 'Venture Technologies';
  const oppTitle = opportunity ? opportunity.title : 'Autonomous Mission Intelligence & Decision Support';

  return {
    id: `quad-${Date.now()}`,
    title: oppTitle,
    companyName,
    tagline: company?.oneLineDescription || 'Next-Gen Mission Architecture & Dual-Use Solutions',
    pointOfContact: company?.divisionLead || `${companyName} Executive Office`,
    contactEmail: company?.contactEmail || 'RobertKWilliams.DC@gmail.com',
    cageCode: govProfile.cageCode || '',
    ueiNumber: govProfile.ueiNumber || '',
    quad1OperationalChallenge: {
      headline: 'The Operational Gap & Warfighter Friction',
      bulletPoints: [
        'Tactical operators face acute alert fatigue and multi-sensor data fragmentation.',
        'Existing cloud AI models cannot operate in air-gapped, GPS-denied, or contested edge environments.',
        'Commercial foundation models risk proprietary mission data leakage and unverified hallucinations.'
      ]
    },
    quad2TechnicalApproach: {
      headline: 'The Technological Solution & Architecture',
      bulletPoints: [
        'Deterministic edge agent architecture operating inside sovereign containerized VPCs.',
        'Sub-4.8ms verifiable retrieval pipeline with 99.9% verifiable source citation.',
        'Lightweight, quantized neural firewall filtering adversarial prompts and jailbreak attempts.'
      ],
      trlLevel: 6 // Technology Readiness Level 6 (System/subsystem model or prototype demonstration in a relevant environment)
    },
    quad3WarfighterCostBenefit: {
      headline: 'Operational Impact & Measurable Benefits',
      bulletPoints: [
        '85% reduction in analyst triage latency for high-priority SIGINT/IMINT feeds.',
        'Zero-trust cryptographic provenance on every AI-generated decision recommendation.',
        'Non-proprietary modular open systems approach (MOSA) eliminating costly vendor lock-in.'
      ]
    },
    quad4MilestonesAndTeaming: {
      headline: 'Schedule, TRL Transition & Teaming',
      bulletPoints: [
        'Phase I (Months 1-3): Architecture containerization & edge sandbox validation (TRL 6 ➔ 7).',
        'Phase II (Months 4-9): Live field integration trial with operational PEO / Strike Group.',
        'Teaming Partners: Booz Allen Hamilton, General Dynamics IT, Lockheed Martin.'
      ],
      targetAgencies: [
        opportunity?.agency || 'DoD / CDAO',
        'Air Force Research Lab (AFRL)',
        'Defense Innovation Unit (DIU)'
      ]
    }
  };
}

export async function exportCapabilityStatementToVDR(
  companyId: string,
  capabilityData: CapabilityStatementData
): Promise<VDRDocument> {
  const doc: VDRDocument = {
    id: `vdr-gov-capstmt-${Date.now()}`,
    companyId,
    title: `Federal Capability Statement — ${capabilityData.companyName} (CAGE: ${capabilityData.cageCode})`,
    description: `Official 1-page Federal Capability Statement specifying NAICS, PSC, Core Competencies, Past Performance, and socioeconomic set-asides.`,
    category: 'diligence',
    fileType: 'pdf',
    fileName: `Capability_Statement_${capabilityData.companyName.replace(/\s+/g, '_')}_CAGE_${capabilityData.cageCode}.pdf`,
    fileSize: '480 KB',
    version: '1.0',
    pageCount: 1,
    slides: [],
    uploadedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    confidentialityLevel: 'Public Teaser'
  };

  await saveCompanyVDRDocument(companyId, doc);
  return doc;
}

export async function exportQuadChartToVDR(
  companyId: string,
  quadData: QuadChartData
): Promise<VDRDocument> {
  const doc: VDRDocument = {
    id: `vdr-defense-quad-${Date.now()}`,
    companyId,
    title: `Defense Quad Chart: ${quadData.title}`,
    description: `Standard DoD / DIU 4-Quadrant mission pitch chart detailing operational challenge, technical approach, TRL, warfighter benefit, and milestones.`,
    category: 'diligence',
    fileType: 'slides',
    fileName: `Defense_Quad_Chart_${quadData.companyName.replace(/\s+/g, '_')}.slides`,
    fileSize: '1.2 MB',
    version: '1.0',
    pageCount: 1,
    slides: [],
    uploadedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    confidentialityLevel: 'Confidential'
  };

  await saveCompanyVDRDocument(companyId, doc);
  return doc;
}
