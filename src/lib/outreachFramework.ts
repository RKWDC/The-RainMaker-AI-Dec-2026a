export interface TouchFrameworkRubric {
  hasObservationHook: boolean;
  observationHookSnippet?: string;
  hasProblemAgony: boolean;
  problemAgonySnippet?: string;
  hasProofMetric: boolean;
  proofMetricSnippet?: string;
  hasInterestCta: boolean;
  interestCtaSnippet?: string;
  wordCount: number;
  wordCountOptimal: boolean;
  frameworkGrade: 'A+' | 'A' | 'B' | 'Needs Refinement';
  researchGuidance: string;
}

export interface FrameworkPrinciple {
  step: number;
  name: string;
  benchmarkStat: string;
  researchSource: string;
  description: string;
  formula: string;
  badExample: string;
  goodExample: string;
  tagColor: string;
}

export const B2B_FRAMEWORK_PRINCIPLES: FrameworkPrinciple[] = [
  {
    step: 1,
    name: 'Observation Hook (The Trigger)',
    benchmarkStat: '+230% Response Lift',
    researchSource: 'Gong & Lavender Cold Outreach Study (3.4M Emails)',
    description: 'The first sentence must be an objective observation about the recipient, their company milestone, tech stack, or verified buying trigger. Never start with "Hope you are doing well" or "My name is X and I work at Y".',
    formula: 'Reference [Verified Signal / Tech Stack / Executive Priority] + [Observation of Growth or Transition]',
    badExample: 'Hope you are having a productive week! I am reaching out from Acme Corp to introduce our platform.',
    goodExample: 'Noticed your team recently expanded its AWS GovCloud infrastructure following your Series B milestone.',
    tagColor: 'text-amber-700 bg-amber-50 border-amber-200'
  },
  {
    step: 2,
    name: 'Quantified Agony (The Problem)',
    benchmarkStat: '+48% Conversion Over Feature Lists',
    researchSource: 'Josh Braun & Chris Orlob Outbound Research',
    description: 'B2B executives do not buy software features; they buy relief from operational friction, regulatory risk, or runaway costs. State the specific operational agony relevant to their title in 1 concise sentence.',
    formula: 'Highlight the unseen drag, latency spike, manual bottleneck, or compliance liability in their workflow.',
    badExample: 'We offer an automated end-to-end multi-agent AI pipeline with 50+ integrations and real-time dashboards.',
    goodExample: 'Rapid infrastructure scaling often introduces compliance review latency and friction across developer release cycles.',
    tagColor: 'text-rose-700 bg-rose-50 border-rose-200'
  },
  {
    step: 3,
    name: 'Peer Credibility & Proof Metric',
    benchmarkStat: '+46% Credibility Lift',
    researchSource: 'Chili Piper & Salesloft Benchmark Report',
    description: 'Vague claims ("we help teams save time") trigger skepticism. Concrete metrics and peer references validate that your solution works in production.',
    formula: 'Concrete peer archetype + Quantifiable outcome metric (e.g. % faster, hours saved, $ cost reduced).',
    badExample: 'Our customers love our platform and report significant improvements across all their workflows.',
    goodExample: 'We helped peer infrastructure teams reduce compliance review cycles from three weeks to four hours with zero refactoring.',
    tagColor: 'text-blue-700 bg-blue-50 border-blue-200'
  },
  {
    step: 4,
    name: 'Low-Friction Interest CTA',
    benchmarkStat: '2.1x Higher Meeting Booking Rate',
    researchSource: 'Gong Lab Analysis: Specific CTAs vs. Interest-Based CTAs',
    description: 'Asking for 30 minutes of executive calendar time on Touch 1 creates high cognitive load and resistance. Replace commitment asks with interest-based questions ("Worth a look?", "Open to seeing the teardown?").',
    formula: 'Zero-pressure, curiosity-driven question asking if the problem is worth exploring, not demanding time.',
    badExample: 'Do you have 30 minutes next Tuesday at 2:00 PM EST for a quick discovery call and demo?',
    goodExample: 'Worth a brief exchange to see how the architecture benchmarks compare with your current stack?',
    tagColor: 'text-emerald-700 bg-emerald-50 border-emerald-200'
  }
];

export const CADENCE_TOUCH_GOALS: Record<string, { goal: string; optimalChannel: string; timing: string; wordLimit: number; psychology: string }> = {
  touch1: {
    goal: 'Observation Hook & Problem Agony',
    optimalChannel: 'Email',
    timing: 'Day 1',
    wordLimit: 75,
    psychology: 'Establishes peer credibility and pattern interruption without triggering immediate sales defense.'
  },
  touch2: {
    goal: 'Executive Velocity & Micro-Touch',
    optimalChannel: 'LinkedIn DM / Social Touch',
    timing: 'Day 3',
    wordLimit: 45,
    psychology: 'Multi-channel presence builds familiarity without "pitch-slapping" or flooding their inbox.'
  },
  touch3: {
    goal: 'Quantified Social Proof & Differentiator',
    optimalChannel: 'Email (Threaded Reply to Touch 1)',
    timing: 'Day 6-7',
    wordLimit: 80,
    psychology: 'Provides a second logical data point while preserving email thread context.'
  },
  touch4: {
    goal: 'Omnichannel Pivot / Permission-less Teardown',
    optimalChannel: 'Phone / 20-Sec Voicemail or Video Teardown',
    timing: 'Day 10-12',
    wordLimit: 60,
    psychology: 'Human voice and multi-modal touchpoint increases subsequent email reply likelihood by up to 31%.'
  },
  touch5: {
    goal: 'Respectful Breakup & Permission-to-Close',
    optimalChannel: 'Email (Threaded Reply)',
    timing: 'Day 14-16',
    wordLimit: 65,
    psychology: 'Triggers psychological loss aversion and releases pressure; accounts for ~30% of total cadence positive replies.'
  }
};

/**
 * Deterministically analyzes any outreach email body/script against the 4-part B2B research rubric
 */
export function analyzeTouchFramework(rawBody: string, channel: string = 'Email'): TouchFrameworkRubric {
  if (!rawBody || !rawBody.trim()) {
    return {
      hasObservationHook: false,
      hasProblemAgony: false,
      hasProofMetric: false,
      hasInterestCta: false,
      wordCount: 0,
      wordCountOptimal: false,
      frameworkGrade: 'Needs Refinement',
      researchGuidance: 'Draft is empty. Generate or compose an outreach message to inspect framework metrics.'
    };
  }

  const cleanText = rawBody.replace(/[*#]/g, '').trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const isLinkedIn = channel.toLowerCase().includes('linkedin');
  const optimalWordLimit = isLinkedIn ? 50 : 85;
  const wordCountOptimal = wordCount > 15 && wordCount <= optimalWordLimit;

  // 1. Observation Hook Detection
  const observationRegex = /(?:noticed|saw|congrat|following|recent|tracking|scaling|expansion|milestone|initiative|stack|deploy|growth|update|read your|announcement)/i;
  const sentences = cleanText.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
  const firstFewSentences = sentences.slice(0, 2).join(' ');
  const hasObservationHook = observationRegex.test(firstFewSentences);
  const observationMatch = firstFewSentences.match(/[^.!?]*(?:noticed|saw|congrat|following|recent|tracking|scaling|expansion|milestone|initiative|stack|deploy|growth|update|read your)[^.!?]*/i);
  const observationHookSnippet = observationMatch ? observationMatch[0].trim() : undefined;

  // 2. Problem / Agony Detection
  const problemRegex = /(?:friction|bottleneck|latency|overhead|compliance|drag|challenge|audit|vulnerability|risk|inefficien|manual|cost|slow|downtime|gap|spikes|struggle)/i;
  const hasProblemAgony = problemRegex.test(cleanText);
  const problemMatch = cleanText.match(/[^.!?]*(?:friction|bottleneck|latency|overhead|compliance|drag|challenge|audit|vulnerability|risk|inefficien|manual|cost|slow|downtime|gap|spikes|struggle)[^.!?]*/i);
  const problemAgonySnippet = problemMatch ? problemMatch[0].trim() : undefined;

  // 3. Proof Metric Detection (numbers with %, ms, days, hours, $, x, or comparative terms)
  const metricRegex = /(?:\d+(?:\.\d+)?%|\$\d+(?:[kKmMbB])?|\d+(?:x|X)|\d+\s*(?:ms|hours|days|weeks|months|minutes|sec)|\b(?:reduced|cut|decreased|accelerated|saved|delivered)\b)/i;
  const hasProofMetric = metricRegex.test(cleanText);
  const metricMatch = cleanText.match(/[^.!?]*(?:\d+(?:\.\d+)?%|\$\d+(?:[kKmMbB])?|\d+(?:x|X)|\d+\s*(?:ms|hours|days|weeks|months|minutes|sec)|\b(?:reduced|cut|decreased|accelerated|saved|delivered)\b)[^.!?]*/i);
  const proofMetricSnippet = metricMatch ? metricMatch[0].trim() : undefined;

  // 4. Low-Friction Interest CTA Detection
  const interestCtaRegex = /(?:worth a|open to|opposed to|curious if|explore|compare|take a look|glance|teardown|brief exchange|thoughts on|helpful\?|\?)/i;
  const hardCommitmentRegex = /(?:30 min|15 min|schedule a call|book a time|hop on a call|calendar link|calendly)/i;
  const lastSentence = sentences.length > 0 ? sentences[sentences.length - 1] : '';
  const secondToLast = sentences.length > 1 ? sentences[sentences.length - 2] : '';
  const ctaSearchArea = `${secondToLast} ${lastSentence}`;

  const hasInterestCta = interestCtaRegex.test(ctaSearchArea) && !hardCommitmentRegex.test(ctaSearchArea);
  const ctaMatch = ctaSearchArea.match(/[^.!?]*(?:worth a|open to|opposed to|curious if|explore|compare|take a look|glance|teardown|brief exchange|thoughts on)[^.!?]*\??/i);
  const interestCtaSnippet = ctaMatch ? ctaMatch[0].trim() : (lastSentence.endsWith('?') ? lastSentence : undefined);

  // Grade calculation
  let score = 0;
  if (hasObservationHook) score++;
  if (hasProblemAgony) score++;
  if (hasProofMetric) score++;
  if (hasInterestCta) score++;
  if (wordCountOptimal) score += 0.5;

  let frameworkGrade: 'A+' | 'A' | 'B' | 'Needs Refinement' = 'Needs Refinement';
  let researchGuidance = '';

  if (score >= 4) {
    frameworkGrade = 'A+';
    researchGuidance = 'Masterclass execution: Follows all 4 B2B research principles with optimal word count brevity.';
  } else if (score >= 3) {
    frameworkGrade = 'A';
    researchGuidance = 'Strong alignment: Covers key hooks; consider tightening word count or sharpening the interest CTA.';
  } else if (score >= 2) {
    frameworkGrade = 'B';
    researchGuidance = 'Moderate alignment: Missing either observation anchor, concrete proof metric, or interest-based CTA.';
  } else {
    frameworkGrade = 'Needs Refinement';
    researchGuidance = 'Lacks proven B2B framework elements. Use quick adjustment chips below to align with research benchmarks.';
  }

  return {
    hasObservationHook,
    observationHookSnippet,
    hasProblemAgony,
    problemAgonySnippet,
    hasProofMetric,
    proofMetricSnippet,
    hasInterestCta,
    interestCtaSnippet,
    wordCount,
    wordCountOptimal,
    frameworkGrade,
    researchGuidance
  };
}
