import { CustomerAccount, CustomerMatchScore, CompanyICP } from '../types';

/**
 * Calculates a multidimensional Ideal Customer Profile (ICP) match score (0-100)
 * for a B2B Customer Account against the startup's calibrated ICP criteria.
 */
export function calculateCustomerMatchScore(
  account: CustomerAccount,
  icp?: CompanyICP
): CustomerMatchScore {
  // Default ICP fallback if none configured yet
  const targetIndustries = icp?.targetIndustries || ['Enterprise Software', 'Cybersecurity', 'Financial Services', 'Healthcare'];
  const targetSizes = icp?.companySizes || ['51-200', '201-1000', '1000+'];
  const techStackDeps = icp?.techStackDependencies || ['Kubernetes', 'AWS', 'PostgreSQL', 'Datadog'];
  const targetACV = icp?.targetACV || 35000;
  const buyerPersonas = icp?.targetBuyerPersonas || [];

  const strengths: string[] = [];
  const gaps: string[] = [];
  const hardDisqualifiers: string[] = [];

  // 1. Industry Fit (Weight: 25%)
  let industryScore = 50;
  const accountIndLower = (account as any).industry.toLowerCase();
  const matchedInd = targetIndustries.find(ind => {
    const indLower = ind.toLowerCase();
    return accountIndLower.includes(indLower) || indLower.includes(accountIndLower) ||
      ((account as any).subIndustry && (account as any).subIndustry.toLowerCase().includes(indLower));
  });

  if (matchedInd) {
    industryScore = 100;
    strengths.push(`Direct vertical match in ${matchedInd}`);
  } else {
    // Check adjacent industries
    const isAdjacent = ['software', 'technology', 'saas', 'cloud', 'ai', 'platform'].some(kw => 
      accountIndLower.includes(kw)
    );
    if (isAdjacent) {
      industryScore = 75;
      strengths.push(`Adjacent high-growth tech industry (${(account as any).industry})`);
    } else {
      industryScore = 30;
      gaps.push(`Outside primary targeted verticals (${targetIndustries.slice(0, 2).join(', ')})`);
    }
  }

  // 2. Headcount / Sizing Fit (Weight: 25%)
  let headcountScore = 40;
  if (targetSizes.includes((account as any).employeeCount)) {
    headcountScore = 100;
    strengths.push(`Optimal headcount tier: ${(account as any).employeeCount} employees`);
  } else {
    // Check if close
    if ((account as any).employeeCount === '1000+' && targetSizes.includes('201-1000')) {
      headcountScore = 75;
      strengths.push(`Enterprise scale (${(account as any).employeeCount} employees)`);
    } else if ((account as any).employeeCount === '1-10' && !targetSizes.includes('1-10')) {
      headcountScore = 15;
      hardDisqualifiers.push(`Early headcount (${(account as any).employeeCount} employees) may lack budget for $${(targetACV / 1000).toFixed(0)}k ACV`);
    } else {
      headcountScore = 50;
      gaps.push(`Employee tier (${(account as any).employeeCount}) differs from core target (${targetSizes.join(', ')})`);
    }
  }

  // 3. Tech Stack Compatibility (Weight: 20%)
  let techStackScore = 50;
  const matchedTech: string[] = [];
  if ((account as any).techStack && (account as any).techStack.length > 0) {
    (account as any).techStack.forEach(t => {
      const match = techStackDeps.find(dep => dep.toLowerCase() === t.toLowerCase() || t.toLowerCase().includes(dep.toLowerCase()));
      if (match && !matchedTech.includes(match)) {
        matchedTech.push(match);
      }
    });

    if (matchedTech.length >= 2) {
      techStackScore = 100;
      strengths.push(`Compatible stack: uses ${matchedTech.join(', ')}`);
    } else if (matchedTech.length === 1) {
      techStackScore = 80;
      strengths.push(`Integrates with ${matchedTech[0]}`);
    } else {
      techStackScore = 45;
      gaps.push(`None of priority integrations (${techStackDeps.slice(0, 3).join(', ')}) confirmed`);
    }
  }

  // 4. Budget & Deal Size Alignment (Weight: 15%)
  let dealSizeScore = 70;
  const acvRatio = (account as any).estimatedACV / (targetACV || 35000);
  if (acvRatio >= 0.8 && acvRatio <= 3.0) {
    dealSizeScore = 95;
    strengths.push(`Estimated deal size ($${((account as any).estimatedACV / 1000).toFixed(0)}k) matches targeted ACV`);
  } else if (acvRatio > 3.0) {
    dealSizeScore = 85;
    strengths.push(`High ACV upside potential ($${((account as any).estimatedACV / 1000).toFixed(0)}k deal ceiling)`);
  } else if (acvRatio < 0.5) {
    dealSizeScore = 35;
    gaps.push(`Estimated budget ($${((account as any).estimatedACV / 1000).toFixed(0)}k) is below target $${(targetACV / 1000).toFixed(0)}k ACV`);
  } else {
    dealSizeScore = 65;
  }

  // 5. Buying Signals & Urgency (Weight: 15%)
  let signalsScore = 40;
  if (account.signals && account.signals.length > 0) {
    const highUrgencyCount = account.signals.filter(s => s.urgencyLevel === 'High').length;
    if (highUrgencyCount >= 2) {
      signalsScore = 100;
      strengths.push(`${account.signals.length} active buying triggers detected (${highUrgencyCount} high-urgency)`);
    } else if (highUrgencyCount === 1) {
      signalsScore = 85;
      strengths.push(`Active high-intent trigger: ${account.signals[0].title}`);
    } else {
      signalsScore = 65;
      strengths.push(`${account.signals.length} market expansion signals identified`);
    }
  } else {
    signalsScore = 30;
    gaps.push('No recent external hiring or compliance buying signals verified');
  }

  // Calculate Weighted Overall Score
  const wInd = icp?.weightIndustry ?? 25;
  const wHead = icp?.weightHeadcount ?? 25;
  const wTech = icp?.weightTechStack ?? 20;
  const wDeal = icp?.weightDealSize ?? 15;
  const wSig = icp?.weightSignals ?? 15;

  const totalWeight = wInd + wHead + wTech + wDeal + wSig;
  const normInd = wInd / totalWeight;
  const normHead = wHead / totalWeight;
  const normTech = wTech / totalWeight;
  const normDeal = wDeal / totalWeight;
  const normSig = wSig / totalWeight;

  let overallScore = Math.round(
    industryScore * normInd +
    headcountScore * normHead +
    techStackScore * normTech +
    dealSizeScore * normDeal +
    signalsScore * normSig
  );

  // Penalty if hard disqualifiers exist
  if (hardDisqualifiers.length > 0) {
    overallScore = Math.min(overallScore, 48);
  }

  // Determine Tier
  let matchTier: CustomerMatchScore['matchTier'] = 'Moderate ICP Fit';
  if (hardDisqualifiers.length > 0 || overallScore < 50) {
    matchTier = hardDisqualifiers.length > 0 ? 'Disqualified' : 'Low ICP Fit';
  } else if (overallScore >= 80) {
    matchTier = 'Strong ICP Fit';
  }

  // Recommended Persona & Pitch Hook
  let recommendedPersona = 'Head of Platform / VP of Engineering';
  const isGovAccount = (account as any).industry?.toLowerCase().includes('government') || (account as any).subIndustry?.toLowerCase().includes('government') || (account as any).subIndustry?.toLowerCase().includes('municipal') || (account as any).subIndustry?.toLowerCase().includes('defense');
  
  if (isGovAccount) {
    recommendedPersona = 'Government Chief Information Officer (CIO) / Chief Procurement Officer';
  } else if (buyerPersonas.length > 0) {
    // Pick the most relevant persona
    if ((account as any).industry.toLowerCase().includes('security') || (account as any).painPoints?.some((p: string) => p.toLowerCase().includes('compliance') || p.toLowerCase().includes('soc2') || p.toLowerCase().includes('audit'))) {
      const secPersona = buyerPersonas.find(p => p.department.toLowerCase().includes('security') || p.title.toLowerCase().includes('ciso'));
      if (secPersona) recommendedPersona = secPersona.title;
    } else {
      recommendedPersona = buyerPersonas[0].title;
    }
  }

  const primaryPain = (account as any).painPoints?.[0] || 'manual infrastructure toil and cloud overhead';
  const suggestedHook = `Lead with ${account.name}'s acute challenge regarding ${primaryPain}. Reference recent ${account.signals?.[0]?.category.toLowerCase() || 'infrastructure'} signal and offer benchmarks against peer ${(account as any).industry} deployments.`;

  return {
    accountId: account.id,
    overallScore,
    industryScore,
    headcountScore,
    techStackScore,
    dealSizeScore,
    signalsScore,
    matchTier,
    strengths,
    gaps,
    hardDisqualifiers,
    recommendedPersona,
    suggestedHook,
  };
}
