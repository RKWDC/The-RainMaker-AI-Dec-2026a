import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export const MOCK_PERSONA_EMAILS = new Set([
  'sarah.chen@vanguardai.io',
  'marcus.vance@apexcap.com',
  'elena.rostova@hyperionbiotech.com',
  'david.kim@nexuscloud.com',
  'alex.torres@acquisitions.org'
]);

export function isMockPersonaEmail(email?: string): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  if (MOCK_PERSONA_EMAILS.has(clean)) return true;
  if (
    clean.endsWith('@vanguardai.io') ||
    clean.endsWith('@apexcap.com') ||
    clean.endsWith('@hyperionbiotech.com') ||
    clean.endsWith('@nexuscloud.com') ||
    clean.endsWith('@acquisitions.org')
  ) {
    return true;
  }
  return false;
}

export interface UsageEvent {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  userRole?: string;
  companyId?: string;
  companyName?: string;
  feature: string;
  category: 'AI_SEARCH_GROUNDING' | 'AI_TEXT_GENERATION' | 'LIVE_VOICE' | 'SMTP_VERIFICATION' | 'VDR_PROCESSING' | 'DATABASE_OPS';
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  searchGroundingQueries: number;
  audioMinutes: number;
  smtpChecks: number;
  estimatedCostUsd: number;
  latencyMs: number;
  timestamp: string;
  status: 'success' | 'warning' | 'error';
  endpoint?: string;
}

export interface UserUsageSummary {
  userId: string;
  userEmail: string;
  userName: string;
  userRole: string;
  companyName: string;
  totalCostUsd: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  searchGroundingQueries: number;
  audioMinutes: number;
  smtpChecks: number;
  requestCount: number;
  lastActive: string;
  featuresUsed: Record<string, number>;
  suggestedTier: string;
  topFeature: string;
}

export interface FeatureCostBreakdown {
  feature: string;
  category: string;
  calls: number;
  costUsd: number;
  tokens: number;
  searchQueries: number;
}

export interface DailyUsageMetric {
  date: string;
  costUsd: number;
  requests: number;
  tokens: number;
  searchQueries: number;
}

export interface PricingTier {
  id: string;
  name: string;
  monthlyPrice: number;
  description: string;
  includedTokens: number;
  includedSearches: number;
  includedLiveMinutes: number;
  includedSmtpChecks: number;
  overagePer1MTokens: number;
  overagePerSearch: number;
  overagePerLiveHour: number;
  overagePerSmtpCheck: number;
  targetSeats: number;
  recommendedFor: string;
}

export interface PricingModelConfig {
  targetGrossMarginPercent: number;
  baseInfrastructureFixedCostMonthly: number;
  unitCostRates: {
    geminiPromptToken1M: number;
    geminiOutputToken1M: number;
    googleSearchQuery: number;
    liveAudioMinute: number;
    smtpMailboxCheck: number;
    vdrDocumentParse: number;
  };
  tiers: PricingTier[];
  updatedAt: string;
  updatedBy: string;
}

export interface PlatformUsageOverview {
  periodDays: number;
  totalCostUsd: number;
  totalTokens: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalSearchGroundingQueries: number;
  totalAudioMinutes: number;
  totalSmtpChecks: number;
  totalRequests: number;
  activeUserCount: number;
  averageCostPerUserUsd: number;
  percentiles: {
    p50: number;
    p75: number;
    p90: number;
    p99: number;
  };
  users: UserUsageSummary[];
  features: FeatureCostBreakdown[];
  daily: DailyUsageMetric[];
  pricingModel: PricingModelConfig;
}

// Fetch aggregated usage overview from API
export async function fetchPlatformUsageSummary(days: number = 30): Promise<PlatformUsageOverview> {
  const res = await fetch(`/api/admin/usage-summary?days=${days}`);
  if (!res.ok) {
    throw new Error(`Failed to load usage summary: ${res.statusText}`);
  }
  return await res.json();
}

// Record a client-initiated usage event to API and Firestore
export async function recordClientUsageEvent(event: {
  userId: string;
  userEmail: string;
  userName?: string;
  userRole?: string;
  companyId?: string;
  companyName?: string;
  feature: string;
  category: UsageEvent['category'];
  promptTokens?: number;
  completionTokens?: number;
  searchGroundingQueries?: number;
  audioMinutes?: number;
  smtpChecks?: number;
  latencyMs?: number;
  status?: 'success' | 'warning' | 'error';
  endpoint?: string;
}): Promise<void> {
  const payload = {
    ...event,
    timestamp: new Date().toISOString()
  };

  // 1. Post to backend telemetry
  try {
    fetch('/api/admin/usage-telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(err => console.warn("Failed to push telemetry event:", err));
  } catch (e) {}

  // 2. Persist to Firestore platformUsageLogs
  try {
    await addDoc(collection(db, 'platformUsageLogs'), {
      ...payload,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    // Firestore rules or offline
  }
}

// Save updated pricing model configuration
export async function updatePlatformPricingModel(
  config: Partial<PricingModelConfig>,
  updatedBy: string
): Promise<PricingModelConfig> {
  const res = await fetch('/api/admin/pricing-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config, updatedBy })
  });
  if (!res.ok) {
    throw new Error(`Failed to update pricing model: ${res.statusText}`);
  }
  const data = await res.json();
  return data.pricingModel;
}

// Calculate user economics under a given pricing tier
export function calculateUserEconomicsUnderTier(
  user: UserUsageSummary,
  tier: PricingTier,
  rates: PricingModelConfig['unitCostRates']
) {
  // Check included vs overage
  const tokenOverage = Math.max(0, user.totalTokens - tier.includedTokens);
  const searchOverage = Math.max(0, user.searchGroundingQueries - tier.includedSearches);
  const liveAudioOverageMins = Math.max(0, user.audioMinutes - tier.includedLiveMinutes);
  const smtpOverage = Math.max(0, user.smtpChecks - tier.includedSmtpChecks);

  // Overage fees billed to customer
  const tokenOverageBilled = (tokenOverage / 1000000) * tier.overagePer1MTokens;
  const searchOverageBilled = searchOverage * tier.overagePerSearch;
  const liveAudioOverageBilled = (liveAudioOverageMins / 60) * tier.overagePerLiveHour;
  const smtpOverageBilled = smtpOverage * tier.overagePerSmtpCheck;

  const totalBilledToUser = tier.monthlyPrice + tokenOverageBilled + searchOverageBilled + liveAudioOverageBilled + smtpOverageBilled;
  const actualPlatformCogs = user.totalCostUsd;
  const grossProfit = totalBilledToUser - actualPlatformCogs;
  const grossMarginPercent = totalBilledToUser > 0 ? (grossProfit / totalBilledToUser) * 100 : 0;

  return {
    tierId: tier.id,
    tierName: tier.name,
    baseSubscriptionBilled: tier.monthlyPrice,
    overageBilled: Number((tokenOverageBilled + searchOverageBilled + liveAudioOverageBilled + smtpOverageBilled).toFixed(2)),
    totalBilledToUser: Number(totalBilledToUser.toFixed(2)),
    actualPlatformCogs: Number(actualPlatformCogs.toFixed(2)),
    grossProfit: Number(grossProfit.toFixed(2)),
    grossMarginPercent: Number(grossMarginPercent.toFixed(1)),
    isProfitable: grossProfit > 0,
    overages: {
      tokens: { count: tokenOverage, billed: Number(tokenOverageBilled.toFixed(2)) },
      searches: { count: searchOverage, billed: Number(searchOverageBilled.toFixed(2)) },
      audioMins: { count: liveAudioOverageMins, billed: Number(liveAudioOverageBilled.toFixed(2)) },
      smtp: { count: smtpOverage, billed: Number(smtpOverageBilled.toFixed(2)) }
    }
  };
}

// Export User Usage & Cost Analysis to CSV
export function exportUsageToCsv(users: UserUsageSummary[], tiers: PricingTier[]) {
  const headers = [
    "User Name",
    "Email",
    "Company",
    "Role",
    "Total COGS ($)",
    "Requests",
    "Prompt Tokens",
    "Completion Tokens",
    "Total Tokens",
    "Search Grounding Queries",
    "Live Audio (Mins)",
    "SMTP Checks",
    "Top Feature",
    "Suggested Tier",
    "Last Active"
  ];

  const rows = users.map(u => [
    `"${u.userName.replace(/"/g, '""')}"`,
    `"${u.userEmail}"`,
    `"${u.companyName.replace(/"/g, '""')}"`,
    `"${u.userRole}"`,
    u.totalCostUsd.toFixed(2),
    u.requestCount,
    u.promptTokens,
    u.completionTokens,
    u.totalTokens,
    u.searchGroundingQueries,
    u.audioMinutes.toFixed(1),
    u.smtpChecks,
    `"${u.topFeature}"`,
    `"${u.suggestedTier}"`,
    `"${u.lastActive}"`
  ]);

  const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `rainmaker_user_usage_price_model_${new Date().toISOString().substring(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Sync real users from Firestore to server telemetry
export async function syncRealUsersWithServer(
  users: Array<{ id: string; email: string; displayName?: string; role?: string; companyName?: string }>
): Promise<{ success: boolean; count: number }> {
  try {
    const formatted = users.map(u => ({
      userId: u.id,
      userEmail: u.email,
      userName: u.displayName || u.email.split('@')[0],
      userRole: u.role || 'founder',
      companyName: u.companyName || 'Client Workspace'
    }));

    const res = await fetch('/api/admin/sync-real-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users: formatted })
    });
    return await res.json();
  } catch (e) {
    console.warn("Failed to sync real users with telemetry server:", e);
    return { success: false, count: 0 };
  }
}

// Register a beta tester directly from the Usage & Pricing admin
export async function registerBetaTester(user: {
  userEmail: string;
  userName?: string;
  userRole?: string;
  companyName?: string;
}): Promise<{ success: boolean; user?: any }> {
  const res = await fetch('/api/admin/register-beta-tester', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user })
  });
  if (!res.ok) {
    throw new Error('Failed to register beta tester');
  }
  return await res.json();
}

// Clear mock users from server cache
export async function clearMockUsersFromServer(): Promise<{ success: boolean; removedCount: number }> {
  const res = await fetch('/api/admin/clear-mock-users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  return await res.json();
}
