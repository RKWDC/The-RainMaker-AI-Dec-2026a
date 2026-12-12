import { Company, Investor, MatchScore } from '../types';
import { matchesStage } from './stageUtils';

export function calculateMatchScore(company: Company, investor: Investor): MatchScore {
  let fitScore = 0;
  const warnings: string[] = [];
  const hardDisqualifiers: string[] = [];
  const reasons: string[] = [];

  // 1. Stage Match (20%)
  const isStageMatch = matchesStage(investor.stages, company.stage || '');
  if (isStageMatch) {
    fitScore += 20;
    reasons.push(`Investor actively targets ${company.stage} stage.`);
  } else {
    warnings.push(`Mismatch: Investor typically targets ${(investor.stages || []).join(', ')}.`);
  }

  // 2. Sector Match (15%)
  const companySectors = (company.sectors || []).filter(Boolean);
  const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]/g, '');

  const sharedSectors: string[] = [];
  companySectors.forEach(cs => {
    const cleanCS = normalize(cs);
    if (!cleanCS) return;
    const matchedInvestorSector = investor.sectors?.find(is => {
      const cleanIS = normalize(is);
      if (!cleanIS) return false;
      return (
        cleanCS === cleanIS ||
        (cleanCS.length >= 3 && cleanIS.includes(cleanCS)) ||
        (cleanIS.length >= 3 && cleanCS.includes(cleanIS))
      );
    });
    if (matchedInvestorSector && !sharedSectors.includes(matchedInvestorSector)) {
      sharedSectors.push(matchedInvestorSector);
    }
  });

  if (sharedSectors.length > 0) {
    fitScore += 15;
    reasons.push(`Sector alignment in: ${sharedSectors.join(', ')}.`);
  } else {
    warnings.push(`No direct sector overlap detected.`);
  }

  // 3. Deployment Activity (15%)
  let deploymentScore = 0;
  if (investor.activeDeploymentClassification === 'Active') {
    fitScore += 15;
    deploymentScore = 90;
    reasons.push(`Investor shows recent, active capital deployment.`);
  } else if (investor.activeDeploymentClassification === 'Inactive') {
    hardDisqualifiers.push('Investor is currently inactive or not deploying new capital.');
  } else {
    fitScore += 7.5; // Unknown
    deploymentScore = 50;
    warnings.push(`Recent deployment activity is unknown.`);
  }

  // 4. Check Size Match (20%)
  if (investor.initialCheckMax && company.currentRoundTarget > investor.initialCheckMax * 3) {
      warnings.push(`Your target raise ($${company.currentRoundTarget}) is significantly larger than their typical check.`);
  } else if (investor.initialCheckMin && company.currentRoundTarget < investor.initialCheckMin) {
      hardDisqualifiers.push(`Your target raise is below their minimum check size.`);
  } else {
      fitScore += 20;
      reasons.push(`Target raise fits within historical check parameters.`);
  }

  // 5. Geography Match (7%) - DC Metro bias
  const dcMetro = ['washington, dc', 'arlington, va', 'alexandria, va', 'bethesda, md', 'tysons, va'];
  const companyHQ = (company.headquarters || '').toLowerCase();
  const investorHQ = (investor.headquarters || '').toLowerCase();
  if (dcMetro.some(loc => companyHQ.includes(loc) && investorHQ.includes(loc))) {
    fitScore += 7;
    reasons.push(`Strong geographic alignment in the DC Metro area.`);
  }

  // Calculate Dynamic Readiness Score
  let readinessScore = 40; // Base baseline
  if (company.website && company.website.length > 5) readinessScore += 15;
  if (company.fullDescription && company.fullDescription.length > 50) readinessScore += 25;
  if (company.capitalRaised > 0 || (company.icp?.targetACV && company.icp.targetACV > 0)) {
    readinessScore += 10;
  }
  if (company.sectors && company.sectors.length > 0) readinessScore += 10;
  readinessScore = Math.min(100, readinessScore);

  // Calculate Dynamic Access Score (Proxy for contactability)
  let accessScore = 30; // Base baseline for cold outreach
  if (investor.emailPattern) accessScore += 20;
  if (investor.partners && investor.partners.length > 0) {
    accessScore += Math.min(30, investor.partners.length * 10);
  }
  if (investor.activeDeploymentClassification === 'Active') accessScore += 20;
  accessScore = Math.min(100, accessScore);

  const evidenceConfidenceScore = investor.aiResearchSummary ? 95 : 60;

  let likelihoodIndex = (fitScore * 0.45) + (readinessScore * 0.25) + (deploymentScore * 0.15) + (accessScore * 0.10);
  
  if (hardDisqualifiers.length > 0) {
    likelihoodIndex = 0;
  }

  return {
    investorId: investor.id,
    fitScore: Math.round(fitScore),
    readinessScore,
    deploymentActivityScore: deploymentScore,
    accessScore,
    evidenceConfidenceScore,
    likelihoodIndex: Math.round(likelihoodIndex),
    hardDisqualifiers,
    warnings,
    reasons
  };
}
