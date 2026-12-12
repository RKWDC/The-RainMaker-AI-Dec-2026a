import fs from "fs";
import path from "path";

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

export interface RegisteredPlatformUser {
  userId: string;
  userEmail: string;
  userName: string;
  userRole?: string;
  companyName?: string;
  companyId?: string;
  createdAt?: string;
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
  targetGrossMarginPercent: number; // e.g. 80
  baseInfrastructureFixedCostMonthly: number; // e.g. $45 (Cloud Run + Firestore serverless baseline)
  unitCostRates: {
    geminiPromptToken1M: number; // $0.075 per 1M prompt tokens
    geminiOutputToken1M: number; // $0.30 per 1M completion tokens
    googleSearchQuery: number; // $0.035 per search query (with 1,500 free queries/day promo)
    liveAudioMinute: number; // $0.014 per audio minute
    smtpMailboxCheck: number; // $0.008 per verification check
    vdrDocumentParse: number; // $0.025 per document parse
  };
  tiers: PricingTier[];
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_PRICING_MODEL: PricingModelConfig = {
  targetGrossMarginPercent: 85,
  baseInfrastructureFixedCostMonthly: 45, // Real serverless baseline (Cloud Run container + Firestore reads/writes)
  unitCostRates: {
    geminiPromptToken1M: 0.075,
    geminiOutputToken1M: 0.30,
    googleSearchQuery: 0.035,
    liveAudioMinute: 0.014,
    smtpMailboxCheck: 0.008,
    vdrDocumentParse: 0.025,
  },
  tiers: [
    {
      id: "starter",
      name: "Founder Solo",
      monthlyPrice: 79,
      description: "For early-stage founders beginning investor outreach & buyer discovery. High-converting entry price.",
      includedTokens: 1000000, // 1M tokens (~$0.15 COGS)
      includedSearches: 100, // 100 Google searches (~$3.50 COGS)
      includedLiveMinutes: 30, // 30 live voice mins (~$0.42 COGS)
      includedSmtpChecks: 100,
      overagePer1MTokens: 1.20,
      overagePerSearch: 0.07,
      overagePerLiveHour: 5.00,
      overagePerSmtpCheck: 0.02,
      targetSeats: 1,
      recommendedFor: "Pre-seed & Angel round founders (94%+ gross margin)"
    },
    {
      id: "growth",
      name: "Growth Capital & Sales",
      monthlyPrice: 199,
      description: "Full-speed syndication and B2B pipeline execution with automated research.",
      includedTokens: 4000000, // 4M tokens (~$0.60 COGS)
      includedSearches: 350, // 350 Google searches (~$12.25 COGS)
      includedLiveMinutes: 90, // 1.5 hours live voice (~$1.26 COGS)
      includedSmtpChecks: 400,
      overagePer1MTokens: 1.00,
      overagePerSearch: 0.06,
      overagePerLiveHour: 4.50,
      overagePerSmtpCheck: 0.015,
      targetSeats: 3,
      recommendedFor: "Seed & Series A teams, Active GTM (93%+ gross margin)"
    },
    {
      id: "scale",
      name: "Scale & Syndicate Pro",
      monthlyPrice: 499,
      description: "High-volume investor matching, deep intelligence dossiers, unlimited battlecards.",
      includedTokens: 12000000, // 12M tokens (~$1.80 COGS)
      includedSearches: 1000, // 1,000 searches (~$35.00 COGS)
      includedLiveMinutes: 300, // 5 hours live voice (~$4.20 COGS)
      includedSmtpChecks: 1500,
      overagePer1MTokens: 0.80,
      overagePerSearch: 0.05,
      overagePerLiveHour: 3.50,
      overagePerSmtpCheck: 0.01,
      targetSeats: 8,
      recommendedFor: "Series B+ scale-ups, VC studios, Multi-product (92%+ gross margin)"
    },
    {
      id: "enterprise",
      name: "Enterprise Multi-Workspace",
      monthlyPrice: 1499,
      description: "Dedicated cluster limits, custom CRM integrations, bespoke compliance SLAs.",
      includedTokens: 40000000, // 40M tokens (~$6.00 COGS)
      includedSearches: 3000, // 3,000 searches (~$105.00 COGS)
      includedLiveMinutes: 1000, // 16 hours live voice (~$14.00 COGS)
      includedSmtpChecks: 5000,
      overagePer1MTokens: 0.60,
      overagePerSearch: 0.045,
      overagePerLiveHour: 3.00,
      overagePerSmtpCheck: 0.008,
      targetSeats: 25,
      recommendedFor: "Accelerators, Private Equity sponsors, Corporate Venturing (91%+ gross margin)"
    }
  ],
  updatedAt: new Date().toISOString(),
  updatedBy: "system"
};

// Known mock persona blacklist to filter out from any display or reporting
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

// Real-world exact cost calculation utility
export function calculateEventCost(params: {
  promptTokens?: number;
  completionTokens?: number;
  searchGroundingQueries?: number;
  audioMinutes?: number;
  smtpChecks?: number;
  vdrParses?: number;
}): number {
  const pTokens = params.promptTokens || 0;
  const cTokens = params.completionTokens || 0;
  const searches = params.searchGroundingQueries || 0;
  const audioMins = params.audioMinutes || 0;
  const smtps = params.smtpChecks || 0;
  const vdrs = params.vdrParses || 0;

  // Real Gemini Flash pricing: $0.075 / 1M prompt, $0.30 / 1M completion
  const tokenCost = (pTokens * (DEFAULT_PRICING_MODEL.unitCostRates.geminiPromptToken1M / 1000000)) +
                    (cTokens * (DEFAULT_PRICING_MODEL.unitCostRates.geminiOutputToken1M / 1000000));
  // Real Google Search Grounding: $0.035 / query
  const searchCost = searches * DEFAULT_PRICING_MODEL.unitCostRates.googleSearchQuery;
  // Real Gemini Live Audio: $0.014 / minute
  const audioCost = audioMins * DEFAULT_PRICING_MODEL.unitCostRates.liveAudioMinute;
  const smtpCost = smtps * DEFAULT_PRICING_MODEL.unitCostRates.smtpMailboxCheck;
  const vdrCost = vdrs * DEFAULT_PRICING_MODEL.unitCostRates.vdrDocumentParse;
  const baseCloudCost = 0.0001; // Real serverless compute invocation fraction

  return Number((tokenCost + searchCost + audioCost + smtpCost + vdrCost + baseCloudCost).toFixed(5));
}

const USAGE_CACHE_FILE = path.join(process.cwd(), '.aistudio', 'usage_telemetry_cache.json');

class UsageTelemetryManager {
  private events: UsageEvent[] = [];
  private pricingModel: PricingModelConfig = DEFAULT_PRICING_MODEL;
  private registeredUsers: Map<string, RegisteredPlatformUser> = new Map([
    ["robertkwilliams.dc@gmail.com", {
      userId: "usr_robert_superadmin",
      userEmail: "RobertKWilliams.DC@gmail.com",
      userName: "Robert Williams",
      userRole: "system_admin",
      companyName: "RainMaker AI Platform",
    }],
    ["robert@capitalcompass.ai", {
      userId: "usr_robert_cc",
      userEmail: "robert@capitalcompass.ai",
      userName: "Robert Williams",
      userRole: "system_admin",
      companyName: "Capital Compass",
    }],
    ["jenni@explorewhatif.com", {
      userId: "usr_jenni",
      userEmail: "jenni@explorewhatif.com",
      userName: "Jenni",
      userRole: "founder",
      companyName: "Explore What If",
    }]
  ]);

  constructor() {
    this.init();
  }

  private init() {
    try {
      if (fs.existsSync(USAGE_CACHE_FILE)) {
        const raw = fs.readFileSync(USAGE_CACHE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.events)) {
          // Filter out any mock persona events
          this.events = parsed.events.filter(
            (e: UsageEvent) => !isMockPersonaEmail(e.userEmail)
          );
        }
        if (parsed.pricingModel) {
          this.pricingModel = parsed.pricingModel;
        }
        if (Array.isArray(parsed.registeredUsers)) {
          for (const u of parsed.registeredUsers) {
            if (u.userEmail && !isMockPersonaEmail(u.userEmail)) {
              this.registeredUsers.set(u.userEmail.toLowerCase().trim(), u);
            }
          }
        }
      }
    } catch (e) {
      console.warn("Could not load usage telemetry cache:", e);
    }

    // Purge any lingering mock persona users
    for (const [key] of this.registeredUsers.entries()) {
      if (isMockPersonaEmail(key)) {
        this.registeredUsers.delete(key);
      }
    }

    this.persist();
  }

  private persist() {
    try {
      const dir = path.dirname(USAGE_CACHE_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // Guarantee only non-mock events are persisted
      const cleanEvents = this.events
        .filter(e => !isMockPersonaEmail(e.userEmail))
        .slice(-10000);
      const cleanUsers = Array.from(this.registeredUsers.values())
        .filter(u => !isMockPersonaEmail(u.userEmail));

      fs.writeFileSync(USAGE_CACHE_FILE, JSON.stringify({
        events: cleanEvents,
        pricingModel: this.pricingModel,
        registeredUsers: cleanUsers
      }, null, 2), 'utf-8');
    } catch (e) {
      console.warn("Failed to persist usage telemetry cache:", e);
    }
  }

  public record(event: Omit<UsageEvent, 'id' | 'estimatedCostUsd'>): UsageEvent {
    // If somehow a mock email was sent, drop immediately
    if (isMockPersonaEmail(event.userEmail)) {
      return {
        ...event,
        id: `mock_dropped`,
        estimatedCostUsd: 0
      };
    }

    const cost = calculateEventCost({
      promptTokens: event.promptTokens,
      completionTokens: event.completionTokens,
      searchGroundingQueries: event.searchGroundingQueries,
      audioMinutes: event.audioMinutes,
      smtpChecks: event.smtpChecks
    });

    const fullEvent: UsageEvent = {
      ...event,
      id: `use_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      estimatedCostUsd: cost,
    };

    // Auto-register user if not present
    const emailKey = event.userEmail.toLowerCase().trim();
    if (!this.registeredUsers.has(emailKey) && !isMockPersonaEmail(emailKey)) {
      this.registeredUsers.set(emailKey, {
        userId: event.userId,
        userEmail: event.userEmail,
        userName: event.userName || event.userEmail.split('@')[0],
        userRole: event.userRole || 'founder',
        companyName: event.companyName || 'Client Workspace'
      });
    }

    this.events.push(fullEvent);
    this.persist();
    return fullEvent;
  }

  public syncRealUsers(users: RegisteredPlatformUser[]) {
    for (const u of users) {
      if (u.userEmail) {
        const cleanEmail = u.userEmail.toLowerCase().trim();
        if (!isMockPersonaEmail(cleanEmail)) {
          this.registeredUsers.set(cleanEmail, {
            userId: u.userId || `usr_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
            userEmail: u.userEmail.trim(),
            userName: u.userName || u.userEmail.split('@')[0],
            userRole: u.userRole || 'founder',
            companyName: u.companyName || 'Client Workspace',
            createdAt: u.createdAt || new Date().toISOString()
          });
        }
      }
    }
    // Purge any mock events and users
    this.events = this.events.filter(e => !isMockPersonaEmail(e.userEmail));
    for (const [key] of this.registeredUsers.entries()) {
      if (isMockPersonaEmail(key)) {
        this.registeredUsers.delete(key);
      }
    }
    this.persist();
  }

  public registerRealBetaTester(user: RegisteredPlatformUser): RegisteredPlatformUser {
    const cleanEmail = user.userEmail.toLowerCase().trim();
    const entry: RegisteredPlatformUser = {
      userId: user.userId || `beta_${Date.now()}`,
      userEmail: user.userEmail.trim(),
      userName: user.userName || user.userEmail.split('@')[0],
      userRole: user.userRole || 'founder',
      companyName: user.companyName || 'Beta Workspace',
      createdAt: user.createdAt || new Date().toISOString()
    };
    this.registeredUsers.set(cleanEmail, entry);
    this.persist();
    return entry;
  }

  public clearMockData(): { removedCount: number } {
    const before = this.events.length;
    this.events = this.events.filter(e => !isMockPersonaEmail(e.userEmail));
    for (const [key] of this.registeredUsers.entries()) {
      if (isMockPersonaEmail(key)) {
        this.registeredUsers.delete(key);
      }
    }
    this.persist();
    return { removedCount: before - this.events.length };
  }

  public getPricingModel(): PricingModelConfig {
    return this.pricingModel;
  }

  public updatePricingModel(newConfig: Partial<PricingModelConfig>, updatedBy: string): PricingModelConfig {
    this.pricingModel = {
      ...this.pricingModel,
      ...newConfig,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || "admin"
    };
    this.persist();
    return this.pricingModel;
  }

  public getSummary(filterPeriodDays: number = 30) {
    const cutoff = new Date(Date.now() - filterPeriodDays * 86400000).toISOString();
    
    // Only real events within the cutoff
    const activeEvents = this.events.filter(
      e => e.timestamp >= cutoff && !isMockPersonaEmail(e.userEmail)
    );

    let totalCostUsd = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalSearchGroundingQueries = 0;
    let totalAudioMinutes = 0;
    let totalSmtpChecks = 0;
    let totalRequests = activeEvents.length;

    const userMap = new Map<string, {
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
    }>();

    // 1. Initialize userMap with all registered real users (even with 0 calls)
    for (const [emailKey, regUser] of this.registeredUsers.entries()) {
      if (!isMockPersonaEmail(emailKey)) {
        userMap.set(emailKey, {
          userId: regUser.userId,
          userEmail: regUser.userEmail,
          userName: regUser.userName,
          userRole: regUser.userRole || 'founder',
          companyName: regUser.companyName || 'Client Workspace',
          totalCostUsd: 0,
          totalTokens: 0,
          promptTokens: 0,
          completionTokens: 0,
          searchGroundingQueries: 0,
          audioMinutes: 0,
          smtpChecks: 0,
          requestCount: 0,
          lastActive: 'No API calls yet',
          featuresUsed: {},
          suggestedTier: 'starter'
        });
      }
    }

    const featureBreakdown: Record<string, {
      feature: string;
      category: string;
      calls: number;
      costUsd: number;
      tokens: number;
      searchQueries: number;
    }> = {};

    const dailyBreakdown: Record<string, {
      date: string;
      costUsd: number;
      requests: number;
      tokens: number;
      searchQueries: number;
    }> = {};

    for (const ev of activeEvents) {
      const emailKey = (ev.userEmail || '').toLowerCase().trim();
      if (isMockPersonaEmail(emailKey)) continue;

      totalCostUsd += ev.estimatedCostUsd;
      totalPromptTokens += ev.promptTokens;
      totalCompletionTokens += ev.completionTokens;
      totalSearchGroundingQueries += ev.searchGroundingQueries;
      totalAudioMinutes += ev.audioMinutes;
      totalSmtpChecks += ev.smtpChecks;

      // User aggregation
      if (!userMap.has(emailKey)) {
        userMap.set(emailKey, {
          userId: ev.userId,
          userEmail: ev.userEmail,
          userName: ev.userName,
          userRole: ev.userRole || 'founder',
          companyName: ev.companyName || 'RainMaker Enterprise',
          totalCostUsd: 0,
          totalTokens: 0,
          promptTokens: 0,
          completionTokens: 0,
          searchGroundingQueries: 0,
          audioMinutes: 0,
          smtpChecks: 0,
          requestCount: 0,
          lastActive: ev.timestamp,
          featuresUsed: {},
          suggestedTier: 'starter'
        });
      }

      const u = userMap.get(emailKey)!;
      u.totalCostUsd += ev.estimatedCostUsd;
      u.totalTokens += ev.totalTokens;
      u.promptTokens += ev.promptTokens;
      u.completionTokens += ev.completionTokens;
      u.searchGroundingQueries += ev.searchGroundingQueries;
      u.audioMinutes += ev.audioMinutes;
      u.smtpChecks += ev.smtpChecks;
      u.requestCount += 1;
      if (ev.timestamp > u.lastActive || u.lastActive.includes('No API calls')) {
        u.lastActive = ev.timestamp;
      }
      u.featuresUsed[ev.feature] = (u.featuresUsed[ev.feature] || 0) + 1;

      // Feature aggregation
      if (!featureBreakdown[ev.feature]) {
        featureBreakdown[ev.feature] = {
          feature: ev.feature,
          category: ev.category,
          calls: 0,
          costUsd: 0,
          tokens: 0,
          searchQueries: 0
        };
      }
      const f = featureBreakdown[ev.feature];
      f.calls += 1;
      f.costUsd += ev.estimatedCostUsd;
      f.tokens += ev.totalTokens;
      f.searchQueries += ev.searchGroundingQueries;

      // Daily aggregation (YYYY-MM-DD)
      const day = ev.timestamp.substring(0, 10);
      if (!dailyBreakdown[day]) {
        dailyBreakdown[day] = {
          date: day,
          costUsd: 0,
          requests: 0,
          tokens: 0,
          searchQueries: 0
        };
      }
      const d = dailyBreakdown[day];
      d.costUsd += ev.estimatedCostUsd;
      d.requests += 1;
      d.tokens += ev.totalTokens;
      d.searchQueries += ev.searchGroundingQueries;
    }

    // Determine suggested tiers based on usage volume
    const usersList = Array.from(userMap.values()).map(u => {
      // Find top feature
      let topFeature = u.requestCount > 0 ? "AI Intelligence" : "No usage recorded yet";
      let maxCount = 0;
      for (const [feat, cnt] of Object.entries(u.featuresUsed)) {
        if (cnt > maxCount) {
          maxCount = cnt;
          topFeature = feat;
        }
      }

      // Tier matching
      let tier = "starter";
      if (u.searchGroundingQueries > 600 || u.totalTokens > 8000000 || u.audioMinutes > 150) {
        tier = "scale";
      } else if (u.searchGroundingQueries > 150 || u.totalTokens > 1500000 || u.audioMinutes > 30) {
        tier = "growth";
      }

      return {
        ...u,
        totalCostUsd: Number(u.totalCostUsd.toFixed(2)),
        suggestedTier: tier,
        topFeature
      };
    }).sort((a, b) => b.totalCostUsd - a.totalCostUsd);

    // Calculate percentiles
    const activeCosts = usersList.filter(u => u.requestCount > 0).map(u => u.totalCostUsd).sort((a, b) => a - b);
    const p50 = activeCosts.length ? activeCosts[Math.floor(activeCosts.length * 0.5)] : 0;
    const p75 = activeCosts.length ? activeCosts[Math.floor(activeCosts.length * 0.75)] : 0;
    const p90 = activeCosts.length ? activeCosts[Math.floor(activeCosts.length * 0.9)] : 0;
    const p99 = activeCosts.length ? activeCosts[activeCosts.length - 1] : 0;

    return {
      periodDays: filterPeriodDays,
      totalCostUsd: Number(totalCostUsd.toFixed(2)),
      totalTokens: totalPromptTokens + totalCompletionTokens,
      totalPromptTokens,
      totalCompletionTokens,
      totalSearchGroundingQueries,
      totalAudioMinutes: Number(totalAudioMinutes.toFixed(1)),
      totalSmtpChecks,
      totalRequests,
      activeUserCount: usersList.filter(u => u.requestCount > 0).length,
      totalRegisteredUsers: usersList.length,
      averageCostPerUserUsd: usersList.filter(u => u.requestCount > 0).length 
        ? Number((totalCostUsd / usersList.filter(u => u.requestCount > 0).length).toFixed(2)) 
        : 0,
      percentiles: {
        p50,
        p75,
        p90,
        p99
      },
      users: usersList,
      features: Object.values(featureBreakdown).sort((a, b) => b.costUsd - a.costUsd),
      daily: Object.values(dailyBreakdown).sort((a, b) => a.date.localeCompare(b.date)),
      pricingModel: this.pricingModel
    };
  }
}

export const telemetry = new UsageTelemetryManager();
