import Papa from 'papaparse';
import {
  Company,
  HistoricalInvestment,
  HistoricalSummary,
  Investor,
  InvestorPartner,
} from '../types';
import { normalizeStages } from './stageUtils';

export type InvestorFieldGroup =
  | 'core'
  | 'thesis'
  | 'intelligence'
  | 'contacts'
  | 'audit';

export type InvestorFieldKey =
  | 'id'
  | 'canonicalName'
  | 'name'
  | 'investorTypes'
  | 'headquarters'
  | 'website'
  | 'description'
  | 'pitchAngle'
  | 'foundedYear'
  | 'totalAUM'
  | 'leadPreference'
  | 'emailPattern'
  | 'stages'
  | 'sectors'
  | 'initialCheckMin'
  | 'initialCheckMax'
  | 'activeDeploymentClassification'
  | 'activityScore'
  | 'notablePortfolio'
  | 'notableExits'
  | 'latestAnnouncement'
  | 'aiResearchSummary'
  | 'aiResearchInsights'
  | 'aiResearchDate'
  | 'notes'
  | 'auditStatus'
  | 'lastAuditedAt'
  | 'addedAt'
  | 'lastCleanedUp'
  | 'lastAnnouncementResearch'
  | 'partnersJson'
  | 'partnerName'
  | 'partnerTitle'
  | 'partnerEmail'
  | 'partnerLinkedIn'
  | 'historicalInvestmentsJson'
  | 'historicalSummaryJson'
  | 'savedCampaignJson';

export interface InvestorFieldDefinition {
  key: InvestorFieldKey;
  label: string;
  group: InvestorFieldGroup;
  required?: boolean;
  recommended?: boolean;
  description: string;
  example: string;
  aliases: string[];
}

export const INVESTOR_FIELD_GROUPS: { id: InvestorFieldGroup; label: string; description: string }[] = [
  { id: 'core', label: 'Core Firm Profile', description: 'Identity, location, website, AUM, and firm overview' },
  { id: 'thesis', label: 'Investment Thesis & Checks', description: 'Stages, sectors, check sizes, and deployment status' },
  { id: 'intelligence', label: 'Portfolio, News & AI Intel', description: 'Notable investments, exits, announcements, research, and notes' },
  { id: 'contacts', label: 'Partners & Deal History', description: 'Decision makers, partner contacts, historical deals, and campaigns' },
  { id: 'audit', label: 'Audit & Provenance', description: 'Record IDs, audit status, and timestamps' },
];

export const INVESTOR_FIELD_DEFINITIONS: InvestorFieldDefinition[] = [
  // Core
  {
    key: 'canonicalName',
    label: 'Firm Name',
    group: 'core',
    required: true,
    description: 'Primary institutional name of the investor or fund',
    example: 'Sequoia Capital',
    aliases: ['firm name', 'canonicalname', 'canonical_name', 'firmname', 'investor name', 'investor', 'fund name', 'organization', 'company name', 'name', 'firm', 'entity'],
  },
  {
    key: 'name',
    label: 'Alternate / Display Name',
    group: 'core',
    description: 'Optional short or alternate display name',
    example: 'Sequoia',
    aliases: ['alternatename', 'alternate name', 'display name', 'short name', 'dba'],
  },
  {
    key: 'investorTypes',
    label: 'Investor Types',
    group: 'core',
    recommended: true,
    description: 'Comma or semicolon-separated investor categories (e.g., Venture Capital, Private Equity)',
    example: 'Venture Capital; Growth Equity',
    aliases: ['investor types', 'investortypes', 'investor_types', 'investor type', 'type', 'category', 'firm type', 'fund type', 'asset class'],
  },
  {
    key: 'headquarters',
    label: 'Headquarters',
    group: 'core',
    recommended: true,
    description: 'City, State, and/or Country of main office',
    example: 'Menlo Park, CA, USA',
    aliases: ['headquarters', 'hq', 'location', 'city', 'geography', 'office', 'hq location', 'address'],
  },
  {
    key: 'website',
    label: 'Website URL',
    group: 'core',
    recommended: true,
    description: 'Primary firm domain or homepage URL',
    example: 'https://www.sequoiacap.com',
    aliases: ['website', 'url', 'domain', 'homepage', 'web', 'firm url', 'company url', 'link'],
  },
  {
    key: 'description',
    label: 'Firm Description / Thesis',
    group: 'core',
    description: 'Investment thesis, strategy summary, or firm bio',
    example: 'Global venture firm partnering with founders from seed to growth.',
    aliases: ['description', 'thesis', 'investment thesis', 'overview', 'about', 'bio', 'summary', 'firm description'],
  },
  {
    key: 'pitchAngle',
    label: 'Pitch Angle',
    group: 'core',
    description: 'Recommended positioning or pitch angle for outreach',
    example: 'Highlight category-defining AI infrastructure traction',
    aliases: ['pitch angle', 'pitchangle', 'pitch_angle', 'outreach angle', 'pitch angle / investment thesis'],
  },
  {
    key: 'foundedYear',
    label: 'Founded Year',
    group: 'core',
    description: '4-digit year the firm was founded',
    example: '1972',
    aliases: ['founded year', 'foundedyear', 'founded_year', 'founded', 'year founded', 'established'],
  },
  {
    key: 'totalAUM',
    label: 'Total AUM',
    group: 'core',
    description: 'Assets under management (text or numeric shorthand)',
    example: '$85B',
    aliases: ['total aum', 'totalaum', 'total_aum', 'aum', 'assets under management', 'fund size', 'capital under management'],
  },
  {
    key: 'leadPreference',
    label: 'Lead Preference',
    group: 'core',
    description: 'High (Lead / Co-Lead), Flexible, or Follower',
    example: 'High (Lead / Co-Lead)',
    aliases: ['lead preference', 'leadpreference', 'lead_preference', 'lead role', 'leads rounds', 'lead'],
  },
  {
    key: 'emailPattern',
    label: 'Email Pattern',
    group: 'core',
    description: 'Standard partner email format at the firm',
    example: '{first}@sequoiacap.com',
    aliases: ['email pattern', 'emailpattern', 'email_pattern', 'email format'],
  },

  // Thesis & Checks
  {
    key: 'stages',
    label: 'Investment Stages',
    group: 'thesis',
    recommended: true,
    description: 'Target investment stages (e.g., Pre-Seed, Seed, Series A, Growth, Buyout)',
    example: 'Seed; Series A; Series B',
    aliases: ['stages', 'stage', 'investment stages', 'investment stage', 'round', 'rounds', 'focus stage'],
  },
  {
    key: 'sectors',
    label: 'Target Sectors',
    group: 'thesis',
    recommended: true,
    description: 'Industry verticals and sector focus areas',
    example: 'Enterprise Software; AI; Healthcare',
    aliases: ['sectors', 'sector', 'industries', 'industry', 'verticals', 'vertical', 'focus areas', 'markets', 'themes'],
  },
  {
    key: 'initialCheckMin',
    label: 'Min Check ($)',
    group: 'thesis',
    description: 'Minimum initial check size in USD (supports shorthand like $500K or $2M)',
    example: '1000000',
    aliases: ['initialcheckmin', 'initial_check_min', 'min check', 'min check ($)', 'mincheck', 'minimum check', 'min investment', 'min ticket', 'check min'],
  },
  {
    key: 'initialCheckMax',
    label: 'Max Check ($)',
    group: 'thesis',
    description: 'Maximum initial check size in USD (supports shorthand like $10M or $50M)',
    example: '25000000',
    aliases: ['initialcheckmax', 'initial_check_max', 'max check', 'max check ($)', 'maxcheck', 'maximum check', 'max investment', 'max ticket', 'check max'],
  },
  {
    key: 'activeDeploymentClassification',
    label: 'Deployment Status',
    group: 'thesis',
    description: 'Active, Inactive, or Unknown',
    example: 'Active',
    aliases: ['activedeploymentclassification', 'active_deployment_classification', 'deployment status', 'deployment', 'status', 'active status'],
  },
  {
    key: 'activityScore',
    label: 'Activity Score (0-100)',
    group: 'thesis',
    description: 'Numeric deployment velocity score from 0 to 100',
    example: '92',
    aliases: ['activity score', 'activityscore', 'activity_score', 'score', 'deployment score'],
  },

  // Portfolio & Intelligence
  {
    key: 'notablePortfolio',
    label: 'Notable Portfolio',
    group: 'intelligence',
    description: 'Notable portfolio companies (comma or semicolon-separated)',
    example: 'Stripe; Airbnb; DoorDash',
    aliases: ['notable portfolio', 'notableportfolio', 'notable_portfolio', 'portfolio', 'portfolio companies', 'investments'],
  },
  {
    key: 'notableExits',
    label: 'Notable Exits',
    group: 'intelligence',
    description: 'Notable IPOs or acquisitions (comma or semicolon-separated)',
    example: 'Snowflake; Unity; WhatsApp',
    aliases: ['notable exits', 'notableexits', 'notable_exits', 'exits', 'ipos'],
  },
  {
    key: 'latestAnnouncement',
    label: 'Latest Announcement / News',
    group: 'intelligence',
    description: 'Recent fund close, deal news, or announcement text/source',
    example: 'Closed $1.5B Growth Fund V in Q1 2026',
    aliases: ['latest announcement', 'latestannouncement', 'latest_announcement', 'latest announcement / source', 'news', 'recent news', 'announcement'],
  },
  {
    key: 'aiResearchSummary',
    label: 'AI Research Summary',
    group: 'intelligence',
    description: 'Curated or AI-generated intelligence brief for the firm',
    example: 'Actively deploying out of Fund IX into vertical AI and defense tech.',
    aliases: ['ai research summary', 'airesearchsummary', 'ai_research_summary', 'research summary', 'ai summary'],
  },
  {
    key: 'aiResearchInsights',
    label: 'AI Research Insights',
    group: 'intelligence',
    description: 'Key bullet insights separated by semicolons or pipes',
    example: 'Prefers technical founders; Leads 80% of Series A rounds',
    aliases: ['ai research insights', 'airesearchinsights', 'ai_research_insights', 'research insights', 'insights'],
  },
  {
    key: 'aiResearchDate',
    label: 'AI Research Date',
    group: 'intelligence',
    description: 'ISO date/timestamp of latest research',
    example: '2026-03-15T10:00:00.000Z',
    aliases: ['ai research date', 'airesearchdate', 'ai_research_date', 'research date'],
  },
  {
    key: 'notes',
    label: 'Internal Research Notes',
    group: 'intelligence',
    description: 'Admin or team research notes attached to this investor',
    example: 'Warm intro available through CFO network.',
    aliases: ['notes', 'research notes', 'internal notes', 'comments', 'memo'],
  },

  // Contacts & History
  {
    key: 'partnersJson',
    label: 'Partners (Structured JSON)',
    group: 'contacts',
    description: 'Lossless JSON array of partner objects (used by RainMaker full exports)',
    example: '[{"name":"Jane Doe","title":"Managing Partner","email":"jane@firm.com"}]',
    aliases: ['partnersjson', 'partners_json', 'partners json', 'partners'],
  },
  {
    key: 'partnerName',
    label: 'Primary Partner Name',
    group: 'contacts',
    description: 'Flat column for a decision maker / partner full name (adds or merges partner)',
    example: 'Jane Doe',
    aliases: ['partner name', 'partnername', 'partner_name', 'contact name', 'primary contact', 'decision maker', 'managing partner', 'key contact'],
  },
  {
    key: 'partnerTitle',
    label: 'Primary Partner Title',
    group: 'contacts',
    description: 'Title of the primary partner column',
    example: 'Managing Partner',
    aliases: ['partner title', 'partnertitle', 'partner_title', 'contact title', 'role', 'position'],
  },
  {
    key: 'partnerEmail',
    label: 'Primary Partner Email',
    group: 'contacts',
    description: 'Direct email address for the primary partner column',
    example: 'jane@firm.com',
    aliases: ['partner email', 'partneremail', 'partner_email', 'contact email', 'email'],
  },
  {
    key: 'partnerLinkedIn',
    label: 'Primary Partner LinkedIn',
    group: 'contacts',
    description: 'LinkedIn profile URL for the primary partner column',
    example: 'https://www.linkedin.com/in/janedoe',
    aliases: ['partner linkedin', 'partnerlinkedin', 'partner_linkedin', 'contact linkedin', 'linkedin', 'linkedin url'],
  },
  {
    key: 'historicalInvestmentsJson',
    label: 'Historical Investments (JSON)',
    group: 'contacts',
    description: 'Lossless JSON array of HistoricalInvestment deals',
    example: '[{"companyName":"Acme","year":2024,"stage":"Series A"}]',
    aliases: ['historicalinvestmentsjson', 'historical_investments_json', 'historical investments json', 'historicalinvestments'],
  },
  {
    key: 'historicalSummaryJson',
    label: 'Historical Summary (JSON)',
    group: 'contacts',
    description: 'Lossless JSON object of HistoricalSummary fund vintages and exit stats',
    example: '{"totalDealsTracked":120,"unicornCount":14}',
    aliases: ['historicalsummaryjson', 'historical_summary_json', 'historical summary json', 'historicalsummary'],
  },
  {
    key: 'savedCampaignJson',
    label: 'Saved Outreach Campaign (JSON)',
    group: 'contacts',
    description: 'Lossless JSON object for saved outreach campaign metadata',
    example: '{}',
    aliases: ['savedcampaignjson', 'saved_campaign_json', 'saved campaign json', 'savedcampaign'],
  },

  // Audit & Provenance
  {
    key: 'id',
    label: 'Investor Record ID',
    group: 'audit',
    description: 'Stable RainMaker document ID (matches existing records directly on re-import)',
    example: 'inv-sequoia-capital',
    aliases: ['id', 'investor id', 'investorid', 'investor_id', 'record id', 'recordid'],
  },
  {
    key: 'auditStatus',
    label: 'Audit Status',
    group: 'audit',
    description: 'Pending, Reviewed, or Flagged',
    example: 'Reviewed',
    aliases: ['audit status', 'auditstatus', 'audit_status'],
  },
  {
    key: 'lastAuditedAt',
    label: 'Last Audited At',
    group: 'audit',
    description: 'Timestamp of most recent data audit',
    example: '2026-03-10T12:00:00.000Z',
    aliases: ['last audited at', 'lastauditedat', 'last_audited_at'],
  },
  {
    key: 'addedAt',
    label: 'Added At',
    group: 'audit',
    description: 'Timestamp when the investor was originally added',
    example: '2026-01-15T08:30:00.000Z',
    aliases: ['added at', 'addedat', 'added_at', 'added date and time', 'addeddatetime', 'created at'],
  },
  {
    key: 'lastCleanedUp',
    label: 'Last Cleaned Up',
    group: 'audit',
    description: 'Timestamp of most recent automated cleanup',
    example: '2026-03-12T09:00:00.000Z',
    aliases: ['last cleaned up', 'lastcleanedup', 'last_cleaned_up'],
  },
  {
    key: 'lastAnnouncementResearch',
    label: 'Last Announcement Research',
    group: 'audit',
    description: 'Timestamp of last news/announcement scan',
    example: '2026-03-14T16:00:00.000Z',
    aliases: ['last announcement research', 'lastannouncementresearch', 'last_announcement_research'],
  },
];

// ============================================================================
// FULL-FIDELITY EXPORT ENGINE (BLOB-BASED — SAFE FOR 3,000+ INVESTORS)
// ============================================================================

export interface ExportWorkspaceContext {
  activeCompany?: Company | null;
  exportedByEmail?: string | null;
  scopeLabel?: string;
}

function triggerBlobDownload(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatPartnersSummary(partners?: InvestorPartner[]): string {
  if (!partners || partners.length === 0) return '';
  return partners
    .map((p) => {
      const parts = [p.name];
      if (p.title) parts.push(`(${p.title})`);
      if (p.email) parts.push(`<${p.email}>`);
      if (p.linkedInUrl) parts.push(`[${p.linkedInUrl}]`);
      return parts.join(' ');
    })
    .join('; ');
}

function formatHistoricalInvestmentsSummary(deals?: HistoricalInvestment[]): string {
  if (!deals || deals.length === 0) return '';
  return deals
    .map((d) => {
      const meta = [d.year, d.stage, d.roundSize, d.status].filter(Boolean).join(', ');
      return meta ? `${d.companyName} (${meta})` : d.companyName;
    })
    .join('; ');
}

function formatFundVintagesSummary(summary?: HistoricalSummary): string {
  if (!summary?.fundVintages || summary.fundVintages.length === 0) return '';
  return summary.fundVintages
    .map((v) => `${v.fundName} (${v.vintageYear}, ${v.fundSize}, ${v.status})`)
    .join('; ');
}

function formatExitTrackRecordSummary(summary?: HistoricalSummary): string {
  if (!summary?.exitTrackRecord || summary.exitTrackRecord.length === 0) return '';
  return summary.exitTrackRecord
    .map((e) => {
      const extra = [e.year, e.type, e.acquirerOrTicker, e.multipleOrValuation].filter(Boolean).join(', ');
      return `${e.company} (${extra})`;
    })
    .join('; ');
}

function formatTopCoInvestors(summary?: HistoricalSummary): string {
  if (!summary?.topCoInvestors || summary.topCoInvestors.length === 0) return '';
  return summary.topCoInvestors.map((c) => `${c.name} (${c.sharedDeals})`).join('; ');
}

/**
 * Converts an Investor into a complete, flat, Excel-friendly AND lossless round-trip CSV row.
 * Includes EVERY field rendered anywhere in RainMaker.
 */
export function buildFullInvestorExportRow(
  inv: Investor,
  ctx?: ExportWorkspaceContext
): Record<string, string | number> {
  const company = ctx?.activeCompany;
  const isShortlisted = company?.shortlistedInvestors?.includes(inv.id) ? 'Yes' : 'No';
  const pipelineStage = company?.pipelineStages?.[inv.id] || '';
  const partners = Array.isArray(inv.partners) ? inv.partners : [];
  const deals = Array.isArray(inv.historicalInvestments) ? inv.historicalInvestments : [];
  const hs = inv.historicalSummary;

  return {
    ID: inv.id || '',
    FirmName: inv.canonicalName || '',
    AlternateName: inv.name || '',
    InvestorTypes: (inv.investorTypes || []).join('; '),
    Headquarters: inv.headquarters || '',
    Website: inv.website || '',
    Description: inv.description || '',
    PitchAngle: inv.pitchAngle || '',
    FoundedYear: inv.foundedYear ?? '',
    TotalAUM: inv.totalAUM || '',
    LeadPreference: inv.leadPreference || '',
    EmailPattern: inv.emailPattern || '',
    Stages: (inv.stages || []).join('; '),
    Sectors: (inv.sectors || []).join('; '),
    InitialCheckMin: inv.initialCheckMin ?? '',
    InitialCheckMax: inv.initialCheckMax ?? '',
    ActiveDeploymentClassification: inv.activeDeploymentClassification || '',
    ActivityScore: inv.activityScore ?? '',
    NotablePortfolio: (inv.notablePortfolio || []).join('; '),
    NotableExits: (inv.notableExits || []).join('; '),
    LatestAnnouncement: inv.latestAnnouncement || '',
    AIResearchSummary: inv.aiResearchSummary || '',
    AIResearchInsights: (inv.aiResearchInsights || []).join('; '),
    AIResearchDate: inv.aiResearchDate || '',
    Notes: inv.notes || '',
    AuditStatus: inv.auditStatus || '',
    LastAuditedAt: inv.lastAuditedAt || '',
    AddedAt: inv.addedAt || inv.addedDateTime || '',
    LastCleanedUp: inv.lastCleanedUp || '',
    LastAnnouncementResearch: inv.lastAnnouncementResearch || '',
    PartnersCount: partners.length,
    PartnersSummary: formatPartnersSummary(partners),
    PartnerEmails: partners.map((p) => p.email).filter(Boolean).join('; '),
    PartnerLinkedIns: partners.map((p) => p.linkedInUrl).filter(Boolean).join('; '),
    PartnersJSON: partners.length > 0 ? JSON.stringify(partners) : '',
    HistoricalInvestmentsCount: deals.length,
    HistoricalInvestmentsSummary: formatHistoricalInvestmentsSummary(deals),
    HistoricalInvestmentsJSON: deals.length > 0 ? JSON.stringify(deals) : '',
    TotalDealsTracked: hs?.totalDealsTracked ?? '',
    ActivePortfolioCount: hs?.activePortfolioCount ?? '',
    TotalExitsCount: hs?.totalExitsCount ?? '',
    TotalIposCount: hs?.totalIposCount ?? '',
    UnicornCount: hs?.unicornCount ?? '',
    LeadRoundRatioPct: hs?.leadRoundRatio ?? '',
    AvgHoldingPeriodYears: hs?.avgHoldingPeriodYears ?? '',
    PrimaryHistoricalStages: (hs?.primaryHistoricalStages || []).join('; '),
    TopCoInvestors: formatTopCoInvestors(hs),
    FundVintagesSummary: formatFundVintagesSummary(hs),
    ExitTrackRecordSummary: formatExitTrackRecordSummary(hs),
    HistoricalSummaryJSON: hs ? JSON.stringify(hs) : '',
    HasSavedCampaign: inv.savedCampaign ? 'Yes' : 'No',
    SavedCampaignJSON: inv.savedCampaign ? JSON.stringify(inv.savedCampaign) : '',
    ShortlistedInActiveWorkspace: company ? isShortlisted : '',
    PipelineStageInActiveWorkspace: pipelineStage,
  };
}

export function serializeInvestorsToFullCSV(
  investors: Investor[],
  ctx?: ExportWorkspaceContext
): string {
  const rows = investors.map((inv) => buildFullInvestorExportRow(inv, ctx));
  return '\uFEFF' + Papa.unparse(rows, { quotes: true });
}

export function exportAllInvestorsFullCSV(
  investors: Investor[],
  ctx?: ExportWorkspaceContext
): { filename: string; recordCount: number } {
  const dateStamp = new Date().toISOString().split('T')[0];
  const scopeSlug = (ctx?.scopeLabel || 'all').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const filename = `rainmaker_investors_full_${scopeSlug}_${dateStamp}.csv`;
  const csv = serializeInvestorsToFullCSV(investors, ctx);
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', filename);
  return { filename, recordCount: investors.length };
}

export function exportAllInvestorsFullJSON(
  investors: Investor[],
  ctx?: ExportWorkspaceContext
): { filename: string; recordCount: number } {
  const dateStamp = new Date().toISOString().split('T')[0];
  const scopeSlug = (ctx?.scopeLabel || 'all').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const filename = `rainmaker_investors_complete_${scopeSlug}_${dateStamp}.json`;

  const enrichedRecords = investors.map((inv) => {
    const company = ctx?.activeCompany;
    if (!company) return inv;
    return {
      ...inv,
      _workspaceContext: {
        companyId: company.id,
        companyName: company.name,
        shortlisted: Boolean(company.shortlistedInvestors?.includes(inv.id)),
        pipelineStage: company.pipelineStages?.[inv.id] || null,
      },
    };
  });

  const payload = {
    schemaVersion: '2.0',
    platform: 'RainMaker',
    exportedAt: new Date().toISOString(),
    exportedBy: ctx?.exportedByEmail || 'admin',
    scope: ctx?.scopeLabel || 'all',
    totalInvestors: investors.length,
    totalPartners: investors.reduce((sum, i) => sum + (i.partners?.length || 0), 0),
    totalHistoricalDeals: investors.reduce((sum, i) => sum + (i.historicalInvestments?.length || 0), 0),
    investors: enrichedRecords,
  };

  triggerBlobDownload(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;', filename);
  return { filename, recordCount: investors.length };
}

export function exportInvestorPartnersCSV(
  investors: Investor[],
  scopeLabel = 'all'
): { filename: string; partnerCount: number } {
  const dateStamp = new Date().toISOString().split('T')[0];
  const scopeSlug = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const filename = `rainmaker_investor_partners_${scopeSlug}_${dateStamp}.csv`;

  const partnerRows: Record<string, string | number | boolean>[] = [];
  for (const inv of investors) {
    const partners = Array.isArray(inv.partners) ? inv.partners : [];
    for (const p of partners) {
      partnerRows.push({
        InvestorID: inv.id,
        FirmName: inv.canonicalName || '',
        InvestorTypes: (inv.investorTypes || []).join('; '),
        Headquarters: inv.headquarters || '',
        Website: inv.website || '',
        PartnerID: p.id || '',
        PartnerName: p.name || '',
        Title: p.title || '',
        Email: p.email || '',
        EmailPattern: p.emailPattern || inv.emailPattern || '',
        LinkedInUrl: p.linkedInUrl || '',
        LinkedInVerified: p.linkedInVerified ? 'Yes' : 'No',
        LinkedInConfidence: p.linkedInConfidence || '',
        TwitterHandle: p.twitterHandle || '',
        FocusAreas: (p.focusAreas || []).join('; '),
        Stages: (p.stages || []).join('; '),
        NotableInvestments: (p.notableInvestments || []).join('; '),
        IsLeadPartner: p.isLeadPartner ? 'Yes' : 'No',
        FitReason: p.fitReason || '',
        Bio: p.bio || '',
        Notes: p.notes || '',
      });
    }
  }

  const csv = '\uFEFF' + Papa.unparse(partnerRows, { quotes: true });
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', filename);
  return { filename, partnerCount: partnerRows.length };
}

export function downloadInvestorImportTemplateCSV(): void {
  const sampleRow: Record<string, string | number> = {
    FirmName: 'Acme Growth Partners',
    InvestorTypes: 'Private Equity; Growth Equity',
    Headquarters: 'New York, NY, USA',
    Website: 'https://www.acmegrowth.com',
    Description: 'Lower-middle-market software and healthcare buyout firm.',
    PitchAngle: 'Emphasize recurring enterprise revenue and EBITDA expansion.',
    FoundedYear: 2012,
    TotalAUM: '$2.4B',
    LeadPreference: 'High (Lead / Co-Lead)',
    EmailPattern: '{first}.{last}@acmegrowth.com',
    Stages: 'Growth; Buyout',
    Sectors: 'Enterprise Software; Healthcare IT; FinTech',
    InitialCheckMin: 15000000,
    InitialCheckMax: 75000000,
    ActiveDeploymentClassification: 'Active',
    ActivityScore: 88,
    NotablePortfolio: 'CloudMed; FinLedger',
    NotableExits: 'DataPulse (Acquired)',
    LatestAnnouncement: 'Closed Fund IV at $1.2B in Jan 2026',
    Notes: 'Actively seeking profitable B2B SaaS platforms >$10M ARR.',
    PartnerName: 'Alex Morgan',
    PartnerTitle: 'Managing Partner',
    PartnerEmail: 'alex.morgan@acmegrowth.com',
    PartnerLinkedIn: 'https://www.linkedin.com/in/alexmorgan',
  };

  const csv = '\uFEFF' + Papa.unparse([sampleRow], { quotes: true });
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', 'rainmaker_investor_upload_template.csv');
}

// ============================================================================
// FILE PARSER (CSV, TSV, JSON) + SMART AUTO FIELD MAPPER
// ============================================================================

export interface ParsedInvestorUpload {
  fileName: string;
  fileFormat: 'csv' | 'tsv' | 'json';
  headers: string[];
  rows: Record<string, any>[];
}

export async function parseInvestorUploadFile(file: File): Promise<ParsedInvestorUpload> {
  const fileName = file.name;
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const list: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.investors)
        ? parsed.investors
        : Array.isArray(parsed?.partners)
          ? parsed.partners
          : Array.isArray(parsed?.contacts)
            ? parsed.contacts
            : Array.isArray(parsed?.data)
              ? parsed.data
              : [];

    if (list.length === 0) {
      throw new Error('JSON file does not contain an array of records.');
    }

    // Flatten objects so every top-level key can be mapped via field mapping
    const normalizedRows: Record<string, any>[] = list.map((item) => {
      const flat: Record<string, any> = {};
      for (const [key, val] of Object.entries(item || {})) {
        if (key === '_workspaceContext') continue;
        if (val === null || val === undefined) {
          flat[key] = '';
        } else if (key === 'partners' || key === 'historicalInvestments' || key === 'historicalSummary' || key === 'savedCampaign') {
          flat[key] = typeof val === 'string' ? val : JSON.stringify(val);
        } else if (Array.isArray(val)) {
          flat[key] = val.every((v) => typeof v === 'string' || typeof v === 'number')
            ? val.join('; ')
            : JSON.stringify(val);
        } else if (typeof val === 'object') {
          flat[key] = JSON.stringify(val);
        } else {
          flat[key] = String(val);
        }
      }
      return flat;
    });

    const headerSet = new Set<string>();
    normalizedRows.forEach((r) => Object.keys(r).forEach((k) => headerSet.add(k)));

    return {
      fileName,
      fileFormat: 'json',
      headers: Array.from(headerSet),
      rows: normalizedRows,
    };
  }

  // CSV or TSV via PapaParse
  return new Promise<ParsedInvestorUpload>((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      delimiter: lower.endsWith('.tsv') ? '\t' : undefined,
      complete: (results) => {
        const headers = (results.meta.fields || []).map((h) => h.replace(/^\uFEFF/, '').trim()).filter(Boolean);
        const rows = (results.data as Record<string, any>[])
          .map((row) => {
            const clean: Record<string, any> = {};
            for (const [k, v] of Object.entries(row || {})) {
              clean[k.replace(/^\uFEFF/, '').trim()] = v;
            }
            return clean;
          })
          .filter((r) => Object.values(r).some((v) => v !== null && v !== undefined && String(v).trim() !== ''));

        if (headers.length === 0 || rows.length === 0) {
          reject(new Error('No valid headers or data rows were found in the uploaded file.'));
          return;
        }

        resolve({
          fileName,
          fileFormat: lower.endsWith('.tsv') ? 'tsv' : 'csv',
          headers,
          rows,
        });
      },
      error: (err) => {
        reject(new Error(`Failed to parse file: ${err.message}`));
      },
    });
  });
}

export type MappingConfidence = 'exact' | 'fuzzy' | 'manual' | 'unmapped';

export interface FieldMappingResult {
  mapping: Partial<Record<InvestorFieldKey, string>>;
  confidence: Partial<Record<InvestorFieldKey, MappingConfidence>>;
}

function normalizeHeaderToken(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function autoMapInvestorHeaders(
  headers: string[],
  sampleRows: Record<string, any>[] = []
): FieldMappingResult {
  const mapping: Partial<Record<InvestorFieldKey, string>> = {};
  const confidence: Partial<Record<InvestorFieldKey, MappingConfidence>> = {};
  const usedHeaders = new Set<string>();

  const headerLookup = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderToken(h),
    compact: h.toLowerCase().replace(/[^a-z0-9]/g, ''),
  }));

  // Pass 1: Exact alias matches
  for (const field of INVESTOR_FIELD_DEFINITIONS) {
    const exactAliases = new Set(field.aliases.map((a) => normalizeHeaderToken(a)));
    const exactCompact = new Set(field.aliases.map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, '')));
    exactCompact.add(field.key.toLowerCase());

    const match = headerLookup.find(
      (h) => !usedHeaders.has(h.raw) && (exactAliases.has(h.norm) || exactCompact.has(h.compact))
    );
    if (match) {
      mapping[field.key] = match.raw;
      confidence[field.key] = 'exact';
      usedHeaders.add(match.raw);
    }
  }

  // Pass 2: Fuzzy substring matches for remaining fields
  for (const field of INVESTOR_FIELD_DEFINITIONS) {
    if (mapping[field.key]) continue;
    // If lossless PartnersJSON is already mapped, don't auto-map export summary columns into single-partner flat fields
    if (
      mapping.partnersJson &&
      (field.key === 'partnerName' ||
        field.key === 'partnerTitle' ||
        field.key === 'partnerEmail' ||
        field.key === 'partnerLinkedIn')
    ) {
      continue;
    }
    const match = headerLookup.find((h) => {
      if (usedHeaders.has(h.raw)) return false;
      // Avoid mapping summary/count/plural export columns to JSON or single-partner fields
      if (field.key.endsWith('Json') && (h.norm.includes('count') || h.norm.includes('summary'))) {
        return false;
      }
      if (
        (field.key === 'partnerEmail' || field.key === 'partnerLinkedIn') &&
        (h.compact === 'partneremails' || h.compact === 'partnerlinkedins')
      ) {
        return false;
      }
      return field.aliases.some((alias) => {
        const na = normalizeHeaderToken(alias);
        if (na.length < 4) return false;
        return h.norm.includes(na) || na.includes(h.norm);
      });
    });
    if (match) {
      mapping[field.key] = match.raw;
      confidence[field.key] = 'fuzzy';
      usedHeaders.add(match.raw);
    }
  }

  // Pass 3: Sample-value heuristic fallback for Website or PartnerEmail if still unmapped
  if (!mapping.website && sampleRows.length > 0) {
    const urlCol = headers.find((h) => {
      if (usedHeaders.has(h)) return false;
      const samples = sampleRows.slice(0, 10).map((r) => String(r[h] || '').trim()).filter(Boolean);
      return samples.length > 0 && samples.every((s) => /^https?:\/\/|^www\.|\.[a-z]{2,}(\/|$)/i.test(s) && !s.includes('linkedin.com/in/'));
    });
    if (urlCol) {
      mapping.website = urlCol;
      confidence.website = 'fuzzy';
      usedHeaders.add(urlCol);
    }
  }

  return { mapping, confidence };
}

export function getSampleValuesForHeader(
  rows: Record<string, any>[],
  header: string | undefined,
  maxSamples = 3
): string[] {
  if (!header) return [];
  const samples: string[] = [];
  for (const row of rows) {
    const val = row[header];
    if (val !== null && val !== undefined) {
      const str = String(val).trim();
      if (str && !samples.includes(str)) {
        samples.push(str.length > 85 ? `${str.slice(0, 82)}...` : str);
        if (samples.length >= maxSamples) break;
      }
    }
  }
  return samples;
}

// ============================================================================
// VERIFICATION, NORMALIZATION & DUPLICATE DETECTION ENGINE
// ============================================================================

export type DuplicateStrategy = 'merge_fill_missing' | 'merge_overwrite_mapped' | 'skip_existing';

export interface VerificationIssue {
  field: InvestorFieldKey | 'row';
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface VerifiedInvestorRow {
  rowIndex: number; // 1-based data row number
  status: 'valid' | 'warning' | 'error';
  matchStatus: 'new' | 'update_existing' | 'duplicate_in_file';
  matchedExistingId?: string;
  matchedExistingName?: string;
  matchedBy?: 'id' | 'name' | 'domain';
  issues: VerificationIssue[];
  autoFixes: string[];
  changedFields: string[];
  normalized: Investor;
  mergedPreview: Investor;
  rawRow: Record<string, any>;
}

export interface VerificationReport {
  rows: VerifiedInvestorRow[];
  summary: {
    total: number;
    valid: number;
    warning: number;
    error: number;
    newFirms: number;
    updates: number;
    inFileDuplicates: number;
    autoFixesCount: number;
  };
}

export function parseCurrencyValue(raw: unknown): { value?: number; normalizedNote?: string; error?: string } {
  if (raw === null || raw === undefined) return {};
  const str = String(raw).trim();
  if (!str) return {};

  // Handle pure numbers or formatted numbers with optional K/M/B suffixes
  const cleaned = str.replace(/[$,\s]/g, '').toUpperCase();
  if (!cleaned || cleaned === '-' || cleaned === 'N/A' || cleaned === 'NONE') return {};

  const suffixMatch = cleaned.match(/^(\d+(?:\.\d+)?)(K|M|MM|B|BN)?$/);
  if (suffixMatch) {
    const num = parseFloat(suffixMatch[1]);
    const suffix = suffixMatch[2];
    if (Number.isNaN(num)) return { error: `Unrecognized check size "${str}"` };
    let mult = 1;
    if (suffix === 'K') mult = 1_000;
    else if (suffix === 'M' || suffix === 'MM') mult = 1_000_000;
    else if (suffix === 'B' || suffix === 'BN') mult = 1_000_000_000;
    const finalNum = Math.round(num * mult);
    return {
      value: finalNum,
      normalizedNote: suffix ? `Parsed "${str}" → $${finalNum.toLocaleString()}` : undefined,
    };
  }

  return { error: `Could not parse numeric check size "${str}"` };
}

export function splitListField(raw: unknown): string[] {
  if (raw === null || raw === undefined) return [];
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((s) => String(s).trim()).filter(Boolean)));
  }
  const str = String(raw).trim();
  if (!str) return [];

  // Handle JSON-formatted string arrays
  if (str.startsWith('[') && str.endsWith(']')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return Array.from(new Set(parsed.map((s) => String(s).trim()).filter(Boolean)));
      }
    } catch {
      // fall through to delimiter split
    }
  }

  const delimiter = str.includes(';') ? ';' : str.includes('|') ? '|' : ',';
  return Array.from(
    new Set(
      str
        .split(delimiter)
        .map((s) => s.replace(/^["'\[\]]+|["'\[\]]+$/g, '').trim())
        .filter(Boolean)
    )
  );
}

export function normalizeUrlValue(raw: unknown): { url?: string; fixed?: boolean; invalid?: boolean } {
  if (raw === null || raw === undefined) return {};
  const str = String(raw).trim();
  if (!str) return {};

  let candidate = str;
  let fixed = false;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(candidate)) {
      candidate = `https://${candidate}`;
      fixed = true;
    } else {
      return { url: str, invalid: true };
    }
  }

  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname.includes('.')) {
      return { url: str, invalid: true };
    }
    return { url: candidate, fixed };
  } catch {
    return { url: str, invalid: true };
  }
}

export function extractRootDomain(url?: string): string {
  if (!url) return '';
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, '');
    return host;
  } catch {
    return '';
  }
}

export function normalizeFirmKey(name?: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/\b(llc|inc|lp|llp|ltd|corp|corporation|co)\b\.?/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function normalizeInvestorTypes(types: string[]): { types: string[]; fixed: boolean } {
  let fixed = false;
  const normalized = Array.from(
    new Set(
      types.map((t) => {
        const lower = t.toLowerCase().trim();
        if (lower === 'vc' || lower === 'venture' || lower === 'venture capital fund') {
          if (t !== 'Venture Capital') fixed = true;
          return 'Venture Capital';
        }
        if (lower === 'pe' || lower === 'private equity firm' || lower === 'private equity fund') {
          if (t !== 'Private Equity') fixed = true;
          return 'Private Equity';
        }
        if (lower === 'cvc' || lower === 'corporate vc') {
          fixed = true;
          return 'Corporate VC';
        }
        if (lower === 'angel' || lower === 'angel investor') {
          if (t !== 'Angel') fixed = true;
          return 'Angel';
        }
        if (lower === 'fo' || lower === 'family office') {
          if (t !== 'Family Office') fixed = true;
          return 'Family Office';
        }
        return t.trim();
      })
    )
  ).filter(Boolean);

  return { types: normalized, fixed };
}

function normalizeLeadPreference(
  raw: string
): { value?: Investor['leadPreference']; fixed?: boolean; invalid?: boolean } {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  if (s.includes('high') || s === 'lead' || s.includes('co-lead') || s === 'yes') {
    return { value: 'High (Lead / Co-Lead)', fixed: raw.trim() !== 'High (Lead / Co-Lead)' };
  }
  if (s.includes('flex') || s === 'both' || s === 'either') {
    return { value: 'Flexible', fixed: raw.trim() !== 'Flexible' };
  }
  if (s.includes('follow') || s === 'co-invest' || s === 'no') {
    return { value: 'Follower', fixed: raw.trim() !== 'Follower' };
  }
  return { invalid: true };
}

function normalizeDeploymentStatus(
  raw: string
): { value: Investor['activeDeploymentClassification']; fixed?: boolean; invalid?: boolean } {
  const s = raw.trim().toLowerCase();
  if (!s) return { value: 'Active' };
  if (s === 'active' || s === 'deploying' || s === 'yes') {
    return { value: 'Active', fixed: raw.trim() !== 'Active' };
  }
  if (s === 'inactive' || s === 'paused' || s === 'closed' || s === 'no') {
    return { value: 'Inactive', fixed: raw.trim() !== 'Inactive' };
  }
  if (s === 'unknown' || s === 'unverified') {
    return { value: 'Unknown', fixed: raw.trim() !== 'Unknown' };
  }
  return { value: 'Unknown', invalid: true };
}

function mergeUniqueStrings(existing?: string[], incoming?: string[]): string[] | undefined {
  const merged = Array.from(new Set([...(existing || []), ...(incoming || [])].filter(Boolean)));
  return merged.length > 0 ? merged : undefined;
}

function mergePartners(existing?: InvestorPartner[], incoming?: InvestorPartner[]): InvestorPartner[] | undefined {
  const base = [...(existing || [])];
  if (!incoming || incoming.length === 0) return base.length > 0 ? base : undefined;

  for (const p of incoming) {
    if (!p.name) continue;
    const idx = base.findIndex(
      (b) =>
        (p.email && b.email && b.email.toLowerCase() === p.email.toLowerCase()) ||
        b.name.toLowerCase().trim() === p.name.toLowerCase().trim()
    );
    if (idx >= 0) {
      base[idx] = {
        ...base[idx],
        ...p,
        focusAreas: mergeUniqueStrings(base[idx].focusAreas, p.focusAreas),
        stages: mergeUniqueStrings(base[idx].stages, p.stages),
        notableInvestments: mergeUniqueStrings(base[idx].notableInvestments, p.notableInvestments),
      };
    } else {
      base.push(p);
    }
  }
  return base.length > 0 ? base : undefined;
}

function buildMergedInvestor(
  existing: Investor,
  incoming: Investor,
  mappedFields: Set<InvestorFieldKey>,
  strategy: DuplicateStrategy
): { merged: Investor; changedFields: string[] } {
  if (strategy === 'skip_existing') {
    return { merged: existing, changedFields: [] };
  }

  const overwrite = strategy === 'merge_overwrite_mapped';
  const merged: Investor = { ...existing };
  const changed: string[] = [];

  const applyScalar = <K extends keyof Investor>(fieldKey: InvestorFieldKey, prop: K) => {
    if (!mappedFields.has(fieldKey)) return;
    const incVal = incoming[prop];
    if (incVal === undefined || incVal === null || incVal === '') return;
    const curVal = existing[prop];
    const isEmpty = curVal === undefined || curVal === null || curVal === '' || curVal === 'Unknown';
    if (overwrite ? curVal !== incVal : isEmpty) {
      (merged as any)[prop] = incVal;
      changed.push(String(prop));
    }
  };

  applyScalar('canonicalName', 'canonicalName');
  applyScalar('name', 'name');
  applyScalar('headquarters', 'headquarters');
  applyScalar('website', 'website');
  applyScalar('description', 'description');
  applyScalar('pitchAngle', 'pitchAngle');
  applyScalar('foundedYear', 'foundedYear');
  applyScalar('totalAUM', 'totalAUM');
  applyScalar('leadPreference', 'leadPreference');
  applyScalar('emailPattern', 'emailPattern');
  applyScalar('initialCheckMin', 'initialCheckMin');
  applyScalar('initialCheckMax', 'initialCheckMax');
  applyScalar('activeDeploymentClassification', 'activeDeploymentClassification');
  applyScalar('activityScore', 'activityScore');
  applyScalar('latestAnnouncement', 'latestAnnouncement');
  applyScalar('aiResearchSummary', 'aiResearchSummary');
  applyScalar('aiResearchDate', 'aiResearchDate');
  applyScalar('notes', 'notes');
  applyScalar('auditStatus', 'auditStatus');
  applyScalar('lastAuditedAt', 'lastAuditedAt');
  applyScalar('addedAt', 'addedAt');
  applyScalar('lastCleanedUp', 'lastCleanedUp');
  applyScalar('lastAnnouncementResearch', 'lastAnnouncementResearch');

  const applyArray = <K extends keyof Investor>(fieldKey: InvestorFieldKey, prop: K) => {
    if (!mappedFields.has(fieldKey)) return;
    const incArr = incoming[prop] as string[] | undefined;
    if (!incArr || incArr.length === 0) return;
    const curArr = (existing[prop] as string[] | undefined) || [];
    const nextArr = overwrite ? incArr : (mergeUniqueStrings(curArr, incArr) || []);
    if (JSON.stringify(curArr) !== JSON.stringify(nextArr)) {
      (merged as any)[prop] = nextArr;
      changed.push(String(prop));
    }
  };

  applyArray('investorTypes', 'investorTypes');
  applyArray('stages', 'stages');
  applyArray('sectors', 'sectors');
  applyArray('notablePortfolio', 'notablePortfolio');
  applyArray('notableExits', 'notableExits');
  applyArray('aiResearchInsights', 'aiResearchInsights');

  if (
    mappedFields.has('partnersJson') ||
    mappedFields.has('partnerName') ||
    mappedFields.has('partnerEmail')
  ) {
    if (incoming.partners && incoming.partners.length > 0) {
      const nextPartners = overwrite ? incoming.partners : mergePartners(existing.partners, incoming.partners);
      if (JSON.stringify(existing.partners || []) !== JSON.stringify(nextPartners || [])) {
        merged.partners = nextPartners;
        changed.push('partners');
      }
    }
  }

  if (mappedFields.has('historicalInvestmentsJson') && incoming.historicalInvestments?.length) {
    if (overwrite || !existing.historicalInvestments?.length) {
      merged.historicalInvestments = incoming.historicalInvestments;
      changed.push('historicalInvestments');
    }
  }

  if (mappedFields.has('historicalSummaryJson') && incoming.historicalSummary) {
    if (overwrite || !existing.historicalSummary) {
      merged.historicalSummary = incoming.historicalSummary;
      changed.push('historicalSummary');
    }
  }

  if (mappedFields.has('savedCampaignJson') && incoming.savedCampaign) {
    if (overwrite || !existing.savedCampaign) {
      merged.savedCampaign = incoming.savedCampaign;
      changed.push('savedCampaign');
    }
  }

  merged.id = existing.id;
  return { merged, changedFields: changed };
}

/**
 * Strips `undefined` values recursively so Firestore batch writes never fail on undefined properties.
 */
export function stripUndefinedDeep<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(obj)) {
      if (val !== undefined) {
        clean[key] = stripUndefinedDeep(val);
      }
    }
    return clean as T;
  }
  return obj;
}

export function verifyMappedInvestorRows(
  rawRows: Record<string, any>[],
  mapping: Partial<Record<InvestorFieldKey, string>>,
  existingInvestors: Investor[],
  strategy: DuplicateStrategy = 'merge_fill_missing'
): VerificationReport {
  const nowIso = new Date().toISOString();
  const mappedFields = new Set<InvestorFieldKey>(
    (Object.entries(mapping) as [InvestorFieldKey, string | undefined][])
      .filter(([, col]) => Boolean(col))
      .map(([k]) => k)
  );

  // Build fast lookup indexes against existing RainMaker database
  const existingById = new Map<string, Investor>();
  const existingByName = new Map<string, Investor>();
  const existingByDomain = new Map<string, Investor>();

  for (const inv of existingInvestors) {
    if (!inv) continue;
    if (inv.id) existingById.set(inv.id, inv);
    const nk = normalizeFirmKey(inv.canonicalName);
    if (nk && !existingByName.has(nk)) existingByName.set(nk, inv);
    const dom = extractRootDomain(inv.website);
    if (dom && !existingByDomain.has(dom)) existingByDomain.set(dom, inv);
  }

  const seenInFileNames = new Map<string, number>();
  const verifiedRows: VerifiedInvestorRow[] = [];

  const readField = (row: Record<string, any>, key: InvestorFieldKey): string => {
    const col = mapping[key];
    if (!col) return '';
    const v = row[col];
    return v === null || v === undefined ? '' : String(v).trim();
  };

  rawRows.forEach((rawRow, idx) => {
    const rowIndex = idx + 1;
    const issues: VerificationIssue[] = [];
    const autoFixes: string[] = [];

    const canonicalName = readField(rawRow, 'canonicalName');
    if (!canonicalName) {
      issues.push({
        field: 'canonicalName',
        severity: 'error',
        message: 'Firm Name is required and cannot be blank.',
      });
    }

    const explicitId = readField(rawRow, 'id');
    const nameKey = normalizeFirmKey(canonicalName);

    // Website normalization & check
    const rawWebsite = readField(rawRow, 'website');
    const urlCheck = normalizeUrlValue(rawWebsite);
    if (urlCheck.fixed) {
      autoFixes.push(`Added https:// protocol to website (${urlCheck.url})`);
    } else if (urlCheck.invalid) {
      issues.push({
        field: 'website',
        severity: 'warning',
        message: `Website "${rawWebsite}" does not look like a valid URL.`,
      });
    }

    // Investor Types
    const rawTypes = splitListField(readField(rawRow, 'investorTypes'));
    const normTypesResult = normalizeInvestorTypes(rawTypes);
    if (normTypesResult.fixed) {
      autoFixes.push(`Standardized investor type(s) to ${normTypesResult.types.join(', ')}`);
    }

    // Stages
    const rawStages = splitListField(readField(rawRow, 'stages'));
    const normalizedStages = rawStages.length > 0 ? normalizeStages(rawStages) : [];

    // Sectors
    const sectors = splitListField(readField(rawRow, 'sectors'));

    // Check Sizes
    const minCheckParsed = parseCurrencyValue(readField(rawRow, 'initialCheckMin'));
    const maxCheckParsed = parseCurrencyValue(readField(rawRow, 'initialCheckMax'));
    let initialCheckMin = minCheckParsed.value;
    let initialCheckMax = maxCheckParsed.value;

    if (minCheckParsed.normalizedNote) autoFixes.push(minCheckParsed.normalizedNote);
    if (maxCheckParsed.normalizedNote) autoFixes.push(maxCheckParsed.normalizedNote);
    if (minCheckParsed.error) {
      issues.push({ field: 'initialCheckMin', severity: 'warning', message: minCheckParsed.error });
    }
    if (maxCheckParsed.error) {
      issues.push({ field: 'initialCheckMax', severity: 'warning', message: maxCheckParsed.error });
    }
    if (
      initialCheckMin !== undefined &&
      initialCheckMax !== undefined &&
      initialCheckMin > initialCheckMax
    ) {
      const tmp = initialCheckMin;
      initialCheckMin = initialCheckMax;
      initialCheckMax = tmp;
      autoFixes.push('Swapped inverted Min/Max check sizes so Min <= Max.');
      issues.push({
        field: 'initialCheckMin',
        severity: 'warning',
        message: 'Min check exceeded Max check — auto-swapped to keep range valid.',
      });
    }

    // Founded Year
    const rawFounded = readField(rawRow, 'foundedYear');
    let foundedYear: number | undefined;
    if (rawFounded) {
      const yr = parseInt(rawFounded, 10);
      const currentYear = new Date().getFullYear() + 1;
      if (Number.isNaN(yr) || yr < 1800 || yr > currentYear) {
        issues.push({
          field: 'foundedYear',
          severity: 'warning',
          message: `Founded year "${rawFounded}" is outside valid range (1800–${currentYear}).`,
        });
      } else {
        foundedYear = yr;
      }
    }

    // Activity Score
    const rawScore = readField(rawRow, 'activityScore');
    let activityScore = 80;
    if (rawScore) {
      const sc = Number(rawScore);
      if (Number.isNaN(sc) || sc < 0 || sc > 100) {
        issues.push({
          field: 'activityScore',
          severity: 'warning',
          message: `Activity score "${rawScore}" must be between 0 and 100 (defaulting to 80).`,
        });
      } else {
        activityScore = Math.round(sc);
      }
    }

    // Lead Preference
    const rawLead = readField(rawRow, 'leadPreference');
    const leadCheck = normalizeLeadPreference(rawLead);
    if (leadCheck.fixed) {
      autoFixes.push(`Normalized lead preference "${rawLead}" → "${leadCheck.value}"`);
    } else if (leadCheck.invalid) {
      issues.push({
        field: 'leadPreference',
        severity: 'warning',
        message: `Unrecognized lead preference "${rawLead}" (expected High (Lead / Co-Lead), Flexible, or Follower).`,
      });
    }

    // Deployment Status
    const rawDeploy = readField(rawRow, 'activeDeploymentClassification');
    const deployCheck = normalizeDeploymentStatus(rawDeploy);
    if (deployCheck.fixed) {
      autoFixes.push(`Normalized deployment status "${rawDeploy}" → "${deployCheck.value}"`);
    } else if (deployCheck.invalid) {
      issues.push({
        field: 'activeDeploymentClassification',
        severity: 'warning',
        message: `Unrecognized deployment status "${rawDeploy}" (set to Unknown).`,
      });
    }

    // Audit Status
    const rawAudit = readField(rawRow, 'auditStatus');
    let auditStatus: Investor['auditStatus'];
    if (rawAudit) {
      const al = rawAudit.toLowerCase();
      if (al === 'pending') auditStatus = 'Pending';
      else if (al === 'reviewed') auditStatus = 'Reviewed';
      else if (al === 'flagged') auditStatus = 'Flagged';
      else {
        issues.push({
          field: 'auditStatus',
          severity: 'warning',
          message: `Unrecognized audit status "${rawAudit}" (expected Pending, Reviewed, or Flagged).`,
        });
      }
    }

    // Partners (Structured JSON + optional flat primary partner columns)
    let partners: InvestorPartner[] | undefined;
    const rawPartnersJson = readField(rawRow, 'partnersJson');
    if (rawPartnersJson) {
      try {
        const parsed = JSON.parse(rawPartnersJson);
        if (Array.isArray(parsed)) {
          partners = parsed.filter((p) => p && typeof p === 'object' && p.name);
        } else {
          issues.push({
            field: 'partnersJson',
            severity: 'error',
            message: 'PartnersJSON must be a valid JSON array of partner objects.',
          });
        }
      } catch {
        issues.push({
          field: 'partnersJson',
          severity: 'error',
          message: 'PartnersJSON contains malformed JSON.',
        });
      }
    }

    const pName = readField(rawRow, 'partnerName');
    const pTitle = readField(rawRow, 'partnerTitle');
    const pEmail = readField(rawRow, 'partnerEmail');
    const pLinkedIn = readField(rawRow, 'partnerLinkedIn');
    if (pEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pEmail)) {
      issues.push({
        field: 'partnerEmail',
        severity: 'warning',
        message: `Partner email "${pEmail}" does not appear to be a valid email address.`,
      });
    }
    if (pName) {
      const flatPartner: InvestorPartner = {
        id: `partner-${normalizeFirmKey(pName)}-${rowIndex}`,
        name: pName,
        title: pTitle || 'Partner',
        ...(pEmail ? { email: pEmail } : {}),
        ...(pLinkedIn ? { linkedInUrl: normalizeUrlValue(pLinkedIn).url || pLinkedIn } : {}),
      };
      partners = mergePartners(partners, [flatPartner]);
    }

    // Historical Investments JSON
    let historicalInvestments: HistoricalInvestment[] | undefined;
    const rawHistInv = readField(rawRow, 'historicalInvestmentsJson');
    if (rawHistInv) {
      try {
        const parsed = JSON.parse(rawHistInv);
        if (Array.isArray(parsed)) {
          historicalInvestments = parsed;
        } else {
          issues.push({
            field: 'historicalInvestmentsJson',
            severity: 'error',
            message: 'HistoricalInvestmentsJSON must be a JSON array.',
          });
        }
      } catch {
        issues.push({
          field: 'historicalInvestmentsJson',
          severity: 'error',
          message: 'HistoricalInvestmentsJSON contains malformed JSON.',
        });
      }
    }

    // Historical Summary JSON
    let historicalSummary: HistoricalSummary | undefined;
    const rawHistSum = readField(rawRow, 'historicalSummaryJson');
    if (rawHistSum) {
      try {
        const parsed = JSON.parse(rawHistSum);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          historicalSummary = parsed;
        } else {
          issues.push({
            field: 'historicalSummaryJson',
            severity: 'error',
            message: 'HistoricalSummaryJSON must be a JSON object.',
          });
        }
      } catch {
        issues.push({
          field: 'historicalSummaryJson',
          severity: 'error',
          message: 'HistoricalSummaryJSON contains malformed JSON.',
        });
      }
    }

    // Saved Campaign JSON
    let savedCampaign: any;
    const rawCampaign = readField(rawRow, 'savedCampaignJson');
    if (rawCampaign) {
      try {
        savedCampaign = JSON.parse(rawCampaign);
      } catch {
        issues.push({
          field: 'savedCampaignJson',
          severity: 'error',
          message: 'SavedCampaignJSON contains malformed JSON.',
        });
      }
    }

    // Duplicate & Existing Database Match Check
    let matchStatus: VerifiedInvestorRow['matchStatus'] = 'new';
    let matchedExisting: Investor | undefined;
    let matchedBy: VerifiedInvestorRow['matchedBy'];

    if (explicitId && existingById.has(explicitId)) {
      matchedExisting = existingById.get(explicitId);
      matchedBy = 'id';
    } else if (nameKey && existingByName.has(nameKey)) {
      matchedExisting = existingByName.get(nameKey);
      matchedBy = 'name';
    } else {
      const dom = extractRootDomain(urlCheck.url);
      if (dom && existingByDomain.has(dom)) {
        matchedExisting = existingByDomain.get(dom);
        matchedBy = 'domain';
      }
    }

    if (nameKey && seenInFileNames.has(nameKey)) {
      matchStatus = 'duplicate_in_file';
      issues.push({
        field: 'canonicalName',
        severity: 'warning',
        message: `Duplicate firm name within this uploaded file (first appeared on row ${seenInFileNames.get(nameKey)}).`,
      });
    } else if (matchedExisting) {
      matchStatus = 'update_existing';
      if (nameKey) seenInFileNames.set(nameKey, rowIndex);
    } else {
      if (nameKey) seenInFileNames.set(nameKey, rowIndex);
    }

    // Missing recommended fields check (only flag if new record)
    const headquarters = readField(rawRow, 'headquarters');
    if (!matchedExisting && !headquarters) {
      issues.push({
        field: 'headquarters',
        severity: 'info',
        message: 'Headquarters not provided — will default to "Unknown".',
      });
    }

    const slug = (canonicalName || `investor-${rowIndex}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const generatedId = matchedExisting?.id || explicitId || `inv-imp-${slug}-${rowIndex}`;

    const normalized: Investor = stripUndefinedDeep({
      id: generatedId,
      canonicalName: canonicalName || `Unnamed Row ${rowIndex}`,
      name: readField(rawRow, 'name') || undefined,
      investorTypes: normTypesResult.types.length > 0 ? normTypesResult.types : ['Venture Capital'],
      headquarters: headquarters || 'Unknown',
      website: urlCheck.url || undefined,
      description: readField(rawRow, 'description') || undefined,
      pitchAngle: readField(rawRow, 'pitchAngle') || undefined,
      foundedYear,
      totalAUM: readField(rawRow, 'totalAUM') || undefined,
      leadPreference: leadCheck.value,
      emailPattern: readField(rawRow, 'emailPattern') || undefined,
      stages: normalizedStages.length > 0 ? normalizedStages : ['Seed', 'Series A'],
      sectors: sectors.length > 0 ? sectors : ['Technology'],
      initialCheckMin,
      initialCheckMax,
      activeDeploymentClassification: deployCheck.value,
      activityScore,
      notablePortfolio: splitListField(readField(rawRow, 'notablePortfolio')),
      notableExits: splitListField(readField(rawRow, 'notableExits')),
      latestAnnouncement: readField(rawRow, 'latestAnnouncement') || undefined,
      aiResearchSummary: readField(rawRow, 'aiResearchSummary') || undefined,
      aiResearchInsights: splitListField(readField(rawRow, 'aiResearchInsights')),
      aiResearchDate: readField(rawRow, 'aiResearchDate') || undefined,
      notes: readField(rawRow, 'notes') || undefined,
      auditStatus,
      lastAuditedAt: readField(rawRow, 'lastAuditedAt') || undefined,
      addedAt: readField(rawRow, 'addedAt') || matchedExisting?.addedAt || nowIso,
      lastCleanedUp: readField(rawRow, 'lastCleanedUp') || nowIso,
      lastAnnouncementResearch: readField(rawRow, 'lastAnnouncementResearch') || undefined,
      partners,
      historicalInvestments,
      historicalSummary,
      savedCampaign,
    });

    // Clean empty optional arrays so we don't overwrite with empty [] unless mapped
    if (!mappedFields.has('notablePortfolio') || (normalized.notablePortfolio?.length || 0) === 0) {
      delete normalized.notablePortfolio;
    }
    if (!mappedFields.has('notableExits') || (normalized.notableExits?.length || 0) === 0) {
      delete normalized.notableExits;
    }
    if (!mappedFields.has('aiResearchInsights') || (normalized.aiResearchInsights?.length || 0) === 0) {
      delete normalized.aiResearchInsights;
    }

    let mergedPreview = normalized;
    let changedFields: string[] = [];

    if (matchedExisting) {
      const mergeResult = buildMergedInvestor(matchedExisting, normalized, mappedFields, strategy);
      mergedPreview = mergeResult.merged;
      changedFields = mergeResult.changedFields;
    }

    const hasError = issues.some((i) => i.severity === 'error');
    const hasWarning = issues.some((i) => i.severity === 'warning');
    const status: VerifiedInvestorRow['status'] = hasError ? 'error' : hasWarning ? 'warning' : 'valid';

    verifiedRows.push({
      rowIndex,
      status,
      matchStatus,
      matchedExistingId: matchedExisting?.id,
      matchedExistingName: matchedExisting?.canonicalName,
      matchedBy,
      issues,
      autoFixes,
      changedFields,
      normalized,
      mergedPreview,
      rawRow,
    });
  });

  const summary = {
    total: verifiedRows.length,
    valid: verifiedRows.filter((r) => r.status === 'valid').length,
    warning: verifiedRows.filter((r) => r.status === 'warning').length,
    error: verifiedRows.filter((r) => r.status === 'error').length,
    newFirms: verifiedRows.filter((r) => r.matchStatus === 'new' && r.status !== 'error').length,
    updates: verifiedRows.filter((r) => r.matchStatus === 'update_existing' && r.status !== 'error').length,
    inFileDuplicates: verifiedRows.filter((r) => r.matchStatus === 'duplicate_in_file').length,
    autoFixesCount: verifiedRows.reduce((sum, r) => sum + r.autoFixes.length, 0),
  };

  return { rows: verifiedRows, summary };
}

export function exportVerificationIssuesCSV(report: VerificationReport): void {
  const rows = report.rows.map((r) => ({
    RowNumber: r.rowIndex,
    FirmName: r.normalized.canonicalName,
    VerificationStatus: r.status.toUpperCase(),
    MatchStatus: r.matchStatus,
    MatchedExistingFirm: r.matchedExistingName || '',
    ChangedFields: r.changedFields.join('; '),
    AutoFixesApplied: r.autoFixes.join(' | '),
    Issues: r.issues.map((i) => `[${i.severity.toUpperCase()} - ${i.field}] ${i.message}`).join(' | '),
  }));

  const csv = '\uFEFF' + Papa.unparse(rows, { quotes: true });
  const dateStamp = new Date().toISOString().split('T')[0];
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `rainmaker_import_verification_report_${dateStamp}.csv`);
}

// ============================================================================
// PARTNER CONTACTS BULK UPLOAD, FIELD MAPPING & VERIFICATION ENGINE
// ============================================================================

export type PartnerFieldGroup = 'firmLink' | 'profile' | 'mandate';

export type PartnerFieldKey =
  | 'investorId'
  | 'firmName'
  | 'firmWebsite'
  | 'partnerName'
  | 'title'
  | 'email'
  | 'emailPattern'
  | 'linkedInUrl'
  | 'linkedInConfidence'
  | 'twitterHandle'
  | 'focusAreas'
  | 'stages'
  | 'notableInvestments'
  | 'isLeadPartner'
  | 'fitReason'
  | 'bio'
  | 'notes';

export interface PartnerFieldDefinition {
  key: PartnerFieldKey;
  label: string;
  group: PartnerFieldGroup;
  required?: boolean;
  recommended?: boolean;
  description: string;
  example: string;
  aliases: string[];
}

export const PARTNER_FIELD_GROUPS: { id: PartnerFieldGroup; label: string; description: string }[] = [
  { id: 'firmLink', label: 'Firm Matching Keys', description: 'Links each decision maker to an investor firm in RainMaker' },
  { id: 'profile', label: 'Contact Profile', description: 'Partner name, role, direct email, LinkedIn, and bio' },
  { id: 'mandate', label: 'Focus, Deals & Notes', description: 'Sector focus, target stages, notable deals, and notes' },
];

export const PARTNER_FIELD_DEFINITIONS: PartnerFieldDefinition[] = [
  // Firm Link Keys
  {
    key: 'firmName',
    label: 'Firm Name',
    group: 'firmLink',
    recommended: true,
    description: 'Investor firm name used to match and attach this partner (matches RainMaker catalog automatically)',
    example: 'Sequoia Capital',
    aliases: ['firm name', 'firmname', 'firm_name', 'investor name', 'investor', 'company', 'company name', 'organization', 'fund', 'fund name', 'firm'],
  },
  {
    key: 'investorId',
    label: 'Investor ID',
    group: 'firmLink',
    description: 'Exact RainMaker InvestorID (highest-priority exact match from Partner Contacts CSV export)',
    example: 'inv-sequoia-capital',
    aliases: ['investorid', 'investor id', 'investor_id', 'firm id', 'firmid', 'account id'],
  },
  {
    key: 'firmWebsite',
    label: 'Firm Website / Domain',
    group: 'firmLink',
    description: 'Firm domain or website URL used as a secondary firm-matching key',
    example: 'https://www.sequoiacap.com',
    aliases: ['website', 'firm website', 'firmwebsite', 'company website', 'domain', 'company domain', 'firm url', 'url'],
  },

  // Contact Profile
  {
    key: 'partnerName',
    label: 'Partner Full Name',
    group: 'profile',
    required: true,
    description: 'Full name of the decision maker, partner, principal, or managing director',
    example: 'Roelof Botha',
    aliases: ['partnername', 'partner name', 'partner_name', 'full name', 'fullname', 'contact name', 'name', 'person', 'decision maker', 'executive'],
  },
  {
    key: 'title',
    label: 'Title / Role',
    group: 'profile',
    recommended: true,
    description: 'Seniority and title at the firm (e.g., Managing Partner, Principal, VP)',
    example: 'Managing Partner',
    aliases: ['title', 'job title', 'role', 'position', 'partner title', 'contact title', 'seniority'],
  },
  {
    key: 'email',
    label: 'Direct Email',
    group: 'profile',
    recommended: true,
    description: 'Verified or direct corporate email (corporate domain also assists firm matching)',
    example: 'rbotha@sequoiacap.com',
    aliases: ['email', 'email address', 'work email', 'direct email', 'partner email', 'contact email', 'e-mail'],
  },
  {
    key: 'emailPattern',
    label: 'Email Pattern',
    group: 'profile',
    description: 'Optional email pattern override for this contact or firm',
    example: '{first}.{last}@firm.com',
    aliases: ['emailpattern', 'email pattern', 'email_pattern'],
  },
  {
    key: 'linkedInUrl',
    label: 'LinkedIn Profile URL',
    group: 'profile',
    recommended: true,
    description: 'Public LinkedIn profile URL for warm intro verification',
    example: 'https://www.linkedin.com/in/roelofbotha',
    aliases: ['linkedinurl', 'linkedin url', 'linkedin_url', 'linkedin', 'linkedin profile', 'partner linkedin', 'profile url'],
  },
  {
    key: 'linkedInConfidence',
    label: 'LinkedIn Confidence',
    group: 'profile',
    description: 'HIGH, MEDIUM, or UNVERIFIED',
    example: 'HIGH',
    aliases: ['linkedinconfidence', 'linkedin confidence', 'linkedin_confidence', 'verification confidence'],
  },
  {
    key: 'twitterHandle',
    label: 'Twitter / X Handle',
    group: 'profile',
    description: 'Optional X/Twitter handle (auto-prefixed with @)',
    example: '@roelofbotha',
    aliases: ['twitterhandle', 'twitter handle', 'twitter_handle', 'twitter', 'x handle'],
  },
  {
    key: 'bio',
    label: 'Partner Bio',
    group: 'profile',
    description: 'Background summary, prior operating roles, or board seats',
    example: 'Former CFO of PayPal; focuses on FinTech and SaaS infrastructure.',
    aliases: ['bio', 'biography', 'about', 'summary', 'background', 'profile'],
  },

  // Focus, Deals & Notes
  {
    key: 'focusAreas',
    label: 'Sector Focus Areas',
    group: 'mandate',
    description: 'Semicolon or comma-separated sectors this partner actively leads',
    example: 'Enterprise Software; Healthcare IT; FinTech',
    aliases: ['focusareas', 'focus areas', 'focus_areas', 'sectors', 'sector focus', 'industries', 'verticals', 'focus'],
  },
  {
    key: 'stages',
    label: 'Target Stages',
    group: 'mandate',
    description: 'Investment stages this partner focuses on (e.g., Seed, Series A, Buyout)',
    example: 'Growth; Buyout',
    aliases: ['stages', 'stage', 'target stages', 'investment stages', 'round focus'],
  },
  {
    key: 'notableInvestments',
    label: 'Notable Investments',
    group: 'mandate',
    description: 'Board seats or led deals attributed to this partner',
    example: 'Stripe; Square; MongoDB',
    aliases: ['notableinvestments', 'notable investments', 'notable_investments', 'deals', 'portfolio', 'board seats', 'investments'],
  },
  {
    key: 'isLeadPartner',
    label: 'Is Lead Partner',
    group: 'mandate',
    description: 'Yes/No flag indicating primary decision maker / deal lead',
    example: 'Yes',
    aliases: ['isleadpartner', 'is lead partner', 'is_lead_partner', 'lead partner', 'primary contact', 'decision maker flag'],
  },
  {
    key: 'fitReason',
    label: 'Fit Reason / Thesis Note',
    group: 'mandate',
    description: 'Why this partner is a strategic fit for outreach',
    example: 'Leads lower-middle-market vertical SaaS buyouts in the Northeast.',
    aliases: ['fitreason', 'fit reason', 'fit_reason', 'thesis fit', 'outreach angle'],
  },
  {
    key: 'notes',
    label: 'Contact Notes',
    group: 'mandate',
    description: 'Internal notes, warm intro path, or meeting context',
    example: 'Met at ACG InterGrowth; prefers warm intro from operating execs.',
    aliases: ['notes', 'contact notes', 'partner notes', 'comments', 'memo'],
  },
];

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'protonmail.com',
  'proton.me',
  'live.com',
  'msn.com',
]);

export function downloadPartnerImportTemplateCSV(): void {
  const sampleRows = [
    {
      InvestorID: '',
      FirmName: 'Sequoia Capital',
      Website: 'https://www.sequoiacap.com',
      PartnerName: 'Alex Rivera',
      Title: 'Managing Partner',
      Email: 'arivera@sequoiacap.com',
      LinkedInUrl: 'https://www.linkedin.com/in/alexrivera',
      LinkedInConfidence: 'HIGH',
      TwitterHandle: '@arivera',
      FocusAreas: 'Enterprise Software; AI Infrastructure',
      Stages: 'Series A; Series B',
      NotableInvestments: 'Acme Cloud; VectorDB',
      IsLeadPartner: 'Yes',
      FitReason: 'Leads B2B AI infrastructure rounds $10M-$30M.',
      Bio: '15 years investing in developer tools and enterprise cloud platforms.',
      Notes: 'Warm connection via portfolio CTO.',
    },
  ];
  const csv = '\uFEFF' + Papa.unparse(sampleRows, { quotes: true });
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', 'rainmaker_partner_contacts_upload_template.csv');
}

export interface PartnerFieldMappingResult {
  mapping: Partial<Record<PartnerFieldKey, string>>;
  confidence: Partial<Record<PartnerFieldKey, MappingConfidence>>;
}

export function autoMapPartnerHeaders(
  headers: string[],
  sampleRows: Record<string, any>[] = []
): PartnerFieldMappingResult {
  const mapping: Partial<Record<PartnerFieldKey, string>> = {};
  const confidence: Partial<Record<PartnerFieldKey, MappingConfidence>> = {};
  const usedHeaders = new Set<string>();

  const headerLookup = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderToken(h),
    compact: h.toLowerCase().replace(/[^a-z0-9]/g, ''),
  }));

  // Pass 1: Exact alias matches
  for (const field of PARTNER_FIELD_DEFINITIONS) {
    const exactAliases = new Set(field.aliases.map((a) => normalizeHeaderToken(a)));
    const exactCompact = new Set(field.aliases.map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, '')));
    exactCompact.add(field.key.toLowerCase());

    const match = headerLookup.find(
      (h) => !usedHeaders.has(h.raw) && (exactAliases.has(h.norm) || exactCompact.has(h.compact))
    );
    if (match) {
      mapping[field.key] = match.raw;
      confidence[field.key] = 'exact';
      usedHeaders.add(match.raw);
    }
  }

  // Pass 2: Fuzzy substring matches
  for (const field of PARTNER_FIELD_DEFINITIONS) {
    if (mapping[field.key]) continue;
    const match = headerLookup.find((h) => {
      if (usedHeaders.has(h.raw)) return false;
      return field.aliases.some((alias) => {
        const na = normalizeHeaderToken(alias);
        if (na.length < 4) return false;
        return h.norm.includes(na) || na.includes(h.norm);
      });
    });
    if (match) {
      mapping[field.key] = match.raw;
      confidence[field.key] = 'fuzzy';
      usedHeaders.add(match.raw);
    }
  }

  // Pass 3: Sample-value heuristic fallback for Email and LinkedIn URL
  if (!mapping.email && sampleRows.length > 0) {
    const emailCol = headers.find((h) => {
      if (usedHeaders.has(h)) return false;
      const samples = sampleRows.slice(0, 10).map((r) => String(r[h] || '').trim()).filter(Boolean);
      return samples.length > 0 && samples.every((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    });
    if (emailCol) {
      mapping.email = emailCol;
      confidence.email = 'fuzzy';
      usedHeaders.add(emailCol);
    }
  }

  if (!mapping.linkedInUrl && sampleRows.length > 0) {
    const liCol = headers.find((h) => {
      if (usedHeaders.has(h)) return false;
      const samples = sampleRows.slice(0, 10).map((r) => String(r[h] || '').trim()).filter(Boolean);
      return samples.length > 0 && samples.some((s) => s.toLowerCase().includes('linkedin.com/'));
    });
    if (liCol) {
      mapping.linkedInUrl = liCol;
      confidence.linkedInUrl = 'fuzzy';
      usedHeaders.add(liCol);
    }
  }

  return { mapping, confidence };
}

export type PartnerDuplicateStrategy = 'merge_fill_missing' | 'merge_overwrite_mapped' | 'skip_existing';
export type UnmatchedFirmPolicy = 'skip_unmatched' | 'create_firm_stub';

export interface PartnerVerificationIssue {
  field: PartnerFieldKey | 'row';
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface VerifiedPartnerRow {
  rowIndex: number;
  status: 'valid' | 'warning' | 'error';
  matchStatus: 'new_partner' | 'update_partner' | 'unmatched_firm' | 'duplicate_in_file';
  matchedFirmId?: string;
  matchedFirmName?: string;
  matchedFirmBy?: 'id' | 'name' | 'website' | 'email_domain';
  inputFirmName: string;
  inputFirmWebsite?: string;
  issues: PartnerVerificationIssue[];
  autoFixes: string[];
  changedFields: string[];
  partner: InvestorPartner;
  rawRow: Record<string, any>;
}

export interface PartnerVerificationReport {
  rows: VerifiedPartnerRow[];
  summary: {
    total: number;
    valid: number;
    warning: number;
    error: number;
    matchedFirmsCount: number;
    newPartners: number;
    updatedPartners: number;
    unmatchedFirms: number;
    inFileDuplicates: number;
    autoFixesCount: number;
  };
}

function parseBooleanFlag(raw: string): boolean | undefined {
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (s === 'yes' || s === 'true' || s === '1' || s === 'y' || s === 'lead') return true;
  if (s === 'no' || s === 'false' || s === '0' || s === 'n') return false;
  return undefined;
}

function extractEmailDomain(email?: string): string {
  if (!email) return '';
  const atIdx = email.indexOf('@');
  if (atIdx < 0) return '';
  const domain = email.slice(atIdx + 1).toLowerCase().trim();
  if (!domain || FREE_EMAIL_DOMAINS.has(domain)) return '';
  return domain;
}

export function verifyMappedPartnerRows(
  rawRows: Record<string, any>[],
  mapping: Partial<Record<PartnerFieldKey, string>>,
  existingInvestors: Investor[],
  options: {
    partnerStrategy?: PartnerDuplicateStrategy;
    unmatchedFirmPolicy?: UnmatchedFirmPolicy;
  } = {}
): PartnerVerificationReport {
  const partnerStrategy = options.partnerStrategy || 'merge_fill_missing';
  const unmatchedFirmPolicy = options.unmatchedFirmPolicy || 'skip_unmatched';

  const existingById = new Map<string, Investor>();
  const existingByName = new Map<string, Investor>();
  const existingByDomain = new Map<string, Investor>();

  for (const inv of existingInvestors) {
    if (!inv) continue;
    if (inv.id) existingById.set(inv.id, inv);
    const nk = normalizeFirmKey(inv.canonicalName);
    if (nk && !existingByName.has(nk)) existingByName.set(nk, inv);
    const dom = extractRootDomain(inv.website);
    if (dom && !existingByDomain.has(dom)) existingByDomain.set(dom, inv);
  }

  const readField = (row: Record<string, any>, key: PartnerFieldKey): string => {
    const col = mapping[key];
    if (!col) return '';
    const v = row[col];
    return v === null || v === undefined ? '' : String(v).trim();
  };

  const seenPartnerKeys = new Map<string, number>();
  const matchedFirmIds = new Set<string>();
  const verifiedRows: VerifiedPartnerRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowIndex = idx + 1;
    const issues: PartnerVerificationIssue[] = [];
    const autoFixes: string[] = [];

    const partnerName = readField(rawRow, 'partnerName');
    if (!partnerName) {
      issues.push({
        field: 'partnerName',
        severity: 'error',
        message: 'Partner Full Name is required and cannot be blank.',
      });
    }

    const inputInvestorId = readField(rawRow, 'investorId');
    const inputFirmName = readField(rawRow, 'firmName');
    const rawFirmWebsite = readField(rawRow, 'firmWebsite');
    const firmUrlCheck = normalizeUrlValue(rawFirmWebsite);
    const inputFirmWebsite = firmUrlCheck.url;

    const rawTitle = readField(rawRow, 'title');
    const title = rawTitle || 'Partner';
    if (!rawTitle && partnerName) {
      autoFixes.push('Defaulted blank Title to "Partner"');
    }

    const rawEmail = readField(rawRow, 'email');
    let email: string | undefined;
    if (rawEmail) {
      const cleanedEmail = rawEmail.replace(/\s+/g, '').toLowerCase();
      if (cleanedEmail !== rawEmail) {
        autoFixes.push(`Normalized email spacing/casing → ${cleanedEmail}`);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
        issues.push({
          field: 'email',
          severity: 'warning',
          message: `Email "${rawEmail}" does not look like a valid email address.`,
        });
      }
      email = cleanedEmail;
    }

    const rawLinkedIn = readField(rawRow, 'linkedInUrl');
    const liCheck = normalizeUrlValue(rawLinkedIn);
    let linkedInUrl = liCheck.url;
    if (liCheck.fixed) {
      autoFixes.push(`Added https:// protocol to LinkedIn URL (${liCheck.url})`);
    } else if (liCheck.invalid) {
      issues.push({
        field: 'linkedInUrl',
        severity: 'warning',
        message: `LinkedIn URL "${rawLinkedIn}" does not look like a valid URL.`,
      });
    } else if (linkedInUrl && !linkedInUrl.toLowerCase().includes('linkedin.com/')) {
      issues.push({
        field: 'linkedInUrl',
        severity: 'warning',
        message: `URL "${linkedInUrl}" does not point to linkedin.com.`,
      });
    }

    const rawConf = readField(rawRow, 'linkedInConfidence').toUpperCase();
    let linkedInConfidence: InvestorPartner['linkedInConfidence'];
    if (rawConf) {
      if (rawConf === 'HIGH' || rawConf === 'MEDIUM' || rawConf === 'UNVERIFIED') {
        linkedInConfidence = rawConf;
      } else {
        issues.push({
          field: 'linkedInConfidence',
          severity: 'warning',
          message: `Unrecognized LinkedIn confidence "${rawConf}" (expected HIGH, MEDIUM, or UNVERIFIED).`,
        });
      }
    }

    const rawTwitter = readField(rawRow, 'twitterHandle');
    let twitterHandle: string | undefined;
    if (rawTwitter) {
      twitterHandle = rawTwitter.startsWith('@') ? rawTwitter : `@${rawTwitter.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, '').replace(/\/.*$/, '')}`;
      if (twitterHandle !== rawTwitter) {
        autoFixes.push(`Normalized Twitter/X handle → ${twitterHandle}`);
      }
    }

    const focusAreas = splitListField(readField(rawRow, 'focusAreas'));
    const rawStages = splitListField(readField(rawRow, 'stages'));
    const stages = rawStages.length > 0 ? normalizeStages(rawStages) : [];
    const notableInvestments = splitListField(readField(rawRow, 'notableInvestments'));
    const isLeadPartner = parseBooleanFlag(readField(rawRow, 'isLeadPartner'));

    // 4-tier Investor Firm matching: ID -> Name -> Firm Website Domain -> Partner Email Domain
    let matchedFirm: Investor | undefined;
    let matchedFirmBy: VerifiedPartnerRow['matchedFirmBy'];

    if (inputInvestorId && existingById.has(inputInvestorId)) {
      matchedFirm = existingById.get(inputInvestorId);
      matchedFirmBy = 'id';
    } else if (inputFirmName && existingByName.has(normalizeFirmKey(inputFirmName))) {
      matchedFirm = existingByName.get(normalizeFirmKey(inputFirmName));
      matchedFirmBy = 'name';
    } else {
      const siteDom = extractRootDomain(inputFirmWebsite);
      if (siteDom && existingByDomain.has(siteDom)) {
        matchedFirm = existingByDomain.get(siteDom);
        matchedFirmBy = 'website';
      } else {
        const emailDom = extractEmailDomain(email);
        if (emailDom && existingByDomain.has(emailDom)) {
          matchedFirm = existingByDomain.get(emailDom);
          matchedFirmBy = 'email_domain';
        }
      }
    }

    if (!matchedFirm && !inputFirmName && !inputInvestorId && !inputFirmWebsite && !email) {
      issues.push({
        field: 'firmName',
        severity: 'error',
        message: 'No Firm Name, Investor ID, Website, or corporate email provided to link this contact.',
      });
    }

    const partnerObj: InvestorPartner = stripUndefinedDeep({
      id: `partner-${normalizeFirmKey(partnerName || `row-${rowIndex}`)}-${rowIndex}`,
      name: partnerName || `Unnamed Contact ${rowIndex}`,
      title,
      email,
      emailPattern: readField(rawRow, 'emailPattern') || undefined,
      linkedInUrl,
      linkedInVerified: linkedInConfidence === 'HIGH' ? true : undefined,
      linkedInConfidence,
      twitterHandle,
      focusAreas: focusAreas.length > 0 ? focusAreas : undefined,
      stages: stages.length > 0 ? stages : undefined,
      notableInvestments: notableInvestments.length > 0 ? notableInvestments : undefined,
      isLeadPartner,
      fitReason: readField(rawRow, 'fitReason') || undefined,
      bio: readField(rawRow, 'bio') || undefined,
      notes: readField(rawRow, 'notes') || undefined,
    });

    const firmScopeKey = matchedFirm?.id || `unmatched:${normalizeFirmKey(inputFirmName || inputInvestorId || `row-${rowIndex}`)}`;
    const dedupPartnerKey = `${firmScopeKey}::${(email || normalizeFirmKey(partnerName)).toLowerCase()}`;

    let matchStatus: VerifiedPartnerRow['matchStatus'];
    let changedFields: string[] = [];

    if (partnerName && seenPartnerKeys.has(dedupPartnerKey)) {
      matchStatus = 'duplicate_in_file';
      issues.push({
        field: 'partnerName',
        severity: 'warning',
        message: `Duplicate contact within this file (first appeared on row ${seenPartnerKeys.get(dedupPartnerKey)}).`,
      });
    } else if (!matchedFirm) {
      matchStatus = 'unmatched_firm';
      if (unmatchedFirmPolicy === 'create_firm_stub' && !inputFirmName) {
        issues.push({
          field: 'firmName',
          severity: 'error',
          message: 'Firm not found in RainMaker and no Firm Name provided to create a new firm.',
        });
      } else {
        issues.push({
          field: 'firmName',
          severity: 'warning',
          message:
            unmatchedFirmPolicy === 'create_firm_stub'
              ? `Firm "${inputFirmName}" not found — will create a new investor stub and attach this partner.`
              : `No matching investor firm found for "${inputFirmName || inputInvestorId || email || 'blank'}" — row will be skipped unless you switch policy to Create Firm Stub.`,
        });
      }
      if (partnerName) seenPartnerKeys.set(dedupPartnerKey, rowIndex);
    } else {
      matchedFirmIds.add(matchedFirm.id);
      if (partnerName) seenPartnerKeys.set(dedupPartnerKey, rowIndex);

      const existingPartner = (matchedFirm.partners || []).find(
        (p) =>
          (email && p.email && p.email.toLowerCase() === email.toLowerCase()) ||
          normalizeFirmKey(p.name) === normalizeFirmKey(partnerName)
      );

      if (existingPartner) {
        matchStatus = 'update_partner';
        const overwrite = partnerStrategy === 'merge_overwrite_mapped';
        const scalarKeys: (keyof InvestorPartner)[] = [
          'title',
          'email',
          'emailPattern',
          'linkedInUrl',
          'linkedInConfidence',
          'twitterHandle',
          'isLeadPartner',
          'fitReason',
          'bio',
          'notes',
        ];
        for (const k of scalarKeys) {
          const inc = partnerObj[k];
          if (inc === undefined || inc === '') continue;
          const cur = existingPartner[k];
          if (overwrite ? cur !== inc : cur === undefined || cur === '') {
            changedFields.push(String(k));
          }
        }
        if (partnerObj.focusAreas?.length) {
          const mergedArr = overwrite ? partnerObj.focusAreas : mergeUniqueStrings(existingPartner.focusAreas, partnerObj.focusAreas);
          if (JSON.stringify(existingPartner.focusAreas || []) !== JSON.stringify(mergedArr || [])) {
            changedFields.push('focusAreas');
          }
        }
        if (partnerObj.stages?.length) {
          const mergedArr = overwrite ? partnerObj.stages : mergeUniqueStrings(existingPartner.stages, partnerObj.stages);
          if (JSON.stringify(existingPartner.stages || []) !== JSON.stringify(mergedArr || [])) {
            changedFields.push('stages');
          }
        }
        if (partnerObj.notableInvestments?.length) {
          const mergedArr = overwrite ? partnerObj.notableInvestments : mergeUniqueStrings(existingPartner.notableInvestments, partnerObj.notableInvestments);
          if (JSON.stringify(existingPartner.notableInvestments || []) !== JSON.stringify(mergedArr || [])) {
            changedFields.push('notableInvestments');
          }
        }
      } else {
        matchStatus = 'new_partner';
      }
    }

    const hasError = issues.some((i) => i.severity === 'error');
    const hasWarning = issues.some((i) => i.severity === 'warning');
    const status: VerifiedPartnerRow['status'] = hasError ? 'error' : hasWarning ? 'warning' : 'valid';

    verifiedRows.push({
      rowIndex,
      status,
      matchStatus,
      matchedFirmId: matchedFirm?.id,
      matchedFirmName: matchedFirm?.canonicalName,
      matchedFirmBy,
      inputFirmName: inputFirmName || matchedFirm?.canonicalName || '',
      inputFirmWebsite,
      issues,
      autoFixes,
      changedFields,
      partner: partnerObj,
      rawRow,
    });
  });

  const summary = {
    total: verifiedRows.length,
    valid: verifiedRows.filter((r) => r.status === 'valid').length,
    warning: verifiedRows.filter((r) => r.status === 'warning').length,
    error: verifiedRows.filter((r) => r.status === 'error').length,
    matchedFirmsCount: matchedFirmIds.size,
    newPartners: verifiedRows.filter((r) => r.matchStatus === 'new_partner' && r.status !== 'error').length,
    updatedPartners: verifiedRows.filter((r) => r.matchStatus === 'update_partner' && r.status !== 'error').length,
    unmatchedFirms: verifiedRows.filter((r) => r.matchStatus === 'unmatched_firm').length,
    inFileDuplicates: verifiedRows.filter((r) => r.matchStatus === 'duplicate_in_file').length,
    autoFixesCount: verifiedRows.reduce((sum, r) => sum + r.autoFixes.length, 0),
  };

  return { rows: verifiedRows, summary };
}

function mergeSinglePartnerWithStrategy(
  existing: InvestorPartner,
  incoming: InvestorPartner,
  strategy: PartnerDuplicateStrategy
): InvestorPartner {
  if (strategy === 'skip_existing') return existing;
  const overwrite = strategy === 'merge_overwrite_mapped';

  const pick = <K extends keyof InvestorPartner>(k: K): InvestorPartner[K] => {
    const inc = incoming[k];
    const cur = existing[k];
    if (inc === undefined || inc === '') return cur;
    if (overwrite) return inc;
    return cur === undefined || cur === '' ? inc : cur;
  };

  return stripUndefinedDeep({
    ...existing,
    name: existing.name || incoming.name,
    title: pick('title') || existing.title,
    email: pick('email'),
    emailPattern: pick('emailPattern'),
    linkedInUrl: pick('linkedInUrl'),
    linkedInVerified: pick('linkedInVerified'),
    linkedInConfidence: pick('linkedInConfidence'),
    twitterHandle: pick('twitterHandle'),
    isLeadPartner: pick('isLeadPartner'),
    fitReason: pick('fitReason'),
    bio: pick('bio'),
    notes: pick('notes'),
    focusAreas: overwrite
      ? incoming.focusAreas || existing.focusAreas
      : mergeUniqueStrings(existing.focusAreas, incoming.focusAreas),
    stages: overwrite
      ? incoming.stages || existing.stages
      : mergeUniqueStrings(existing.stages, incoming.stages),
    notableInvestments: overwrite
      ? incoming.notableInvestments || existing.notableInvestments
      : mergeUniqueStrings(existing.notableInvestments, incoming.notableInvestments),
  });
}

/**
 * Groups verified partner rows by target Investor firm and produces the exact
 * updated (and optionally newly-created stub) Investor documents ready for batch persistence.
 */
export function buildPartnerCommitInvestors(
  selectedRows: VerifiedPartnerRow[],
  existingInvestors: Investor[],
  options: {
    partnerStrategy?: PartnerDuplicateStrategy;
    unmatchedFirmPolicy?: UnmatchedFirmPolicy;
  } = {}
): {
  updatedInvestors: Investor[];
  partnersAdded: number;
  partnersUpdated: number;
  newFirmsCreated: number;
} {
  const partnerStrategy = options.partnerStrategy || 'merge_fill_missing';
  const unmatchedFirmPolicy = options.unmatchedFirmPolicy || 'skip_unmatched';
  const nowIso = new Date().toISOString();

  const existingById = new Map<string, Investor>();
  existingInvestors.forEach((inv) => existingById.set(inv.id, inv));

  const modifiedMap = new Map<string, Investor>();
  const stubByFirmKey = new Map<string, Investor>();

  let partnersAdded = 0;
  let partnersUpdated = 0;
  let newFirmsCreated = 0;

  for (const row of selectedRows) {
    if (row.status === 'error' || row.matchStatus === 'duplicate_in_file') continue;

    let targetInvestor: Investor | undefined;

    if (row.matchedFirmId) {
      targetInvestor = modifiedMap.get(row.matchedFirmId) || existingById.get(row.matchedFirmId);
      if (targetInvestor) {
        targetInvestor = {
          ...targetInvestor,
          partners: [...(targetInvestor.partners || [])],
        };
      }
    } else if (row.matchStatus === 'unmatched_firm' && unmatchedFirmPolicy === 'create_firm_stub' && row.inputFirmName) {
      const fKey = normalizeFirmKey(row.inputFirmName);
      targetInvestor = stubByFirmKey.get(fKey);
      if (!targetInvestor) {
        const slug = row.inputFirmName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
        targetInvestor = stripUndefinedDeep({
          id: `inv-stub-${slug}-${Date.now().toString(36).slice(-4)}`,
          canonicalName: row.inputFirmName,
          investorTypes: ['Venture Capital'],
          headquarters: 'Unknown',
          website: row.inputFirmWebsite,
          activeDeploymentClassification: 'Active',
          activityScore: 75,
          stages: ['Seed', 'Series A'],
          sectors: row.partner.focusAreas?.length ? row.partner.focusAreas : ['Technology'],
          addedAt: nowIso,
          lastCleanedUp: nowIso,
          partners: [],
        });
        stubByFirmKey.set(fKey, targetInvestor);
        newFirmsCreated++;
      }
    }

    if (!targetInvestor) continue;

    const currentPartners = [...(targetInvestor.partners || [])];
    const existingIdx = currentPartners.findIndex(
      (p) =>
        (row.partner.email && p.email && p.email.toLowerCase() === row.partner.email.toLowerCase()) ||
        normalizeFirmKey(p.name) === normalizeFirmKey(row.partner.name)
    );

    if (existingIdx >= 0) {
      if (partnerStrategy === 'skip_existing') continue;
      currentPartners[existingIdx] = mergeSinglePartnerWithStrategy(
        currentPartners[existingIdx],
        row.partner,
        partnerStrategy
      );
      partnersUpdated++;
    } else {
      currentPartners.push(row.partner);
      partnersAdded++;
    }

    targetInvestor.partners = currentPartners;
    targetInvestor.lastCleanedUp = nowIso;
    modifiedMap.set(targetInvestor.id, stripUndefinedDeep(targetInvestor));
  }

  return {
    updatedInvestors: Array.from(modifiedMap.values()),
    partnersAdded,
    partnersUpdated,
    newFirmsCreated,
  };
}

export function exportPartnerVerificationIssuesCSV(report: PartnerVerificationReport): void {
  const rows = report.rows.map((r) => ({
    RowNumber: r.rowIndex,
    PartnerName: r.partner.name,
    Title: r.partner.title,
    Email: r.partner.email || '',
    InputFirmName: r.inputFirmName,
    MatchedRainMakerFirm: r.matchedFirmName || '',
    MatchedBy: r.matchedFirmBy || '',
    MatchStatus: r.matchStatus,
    VerificationStatus: r.status.toUpperCase(),
    ChangedFields: r.changedFields.join('; '),
    AutoFixesApplied: r.autoFixes.join(' | '),
    Issues: r.issues.map((i) => `[${i.severity.toUpperCase()} - ${i.field}] ${i.message}`).join(' | '),
  }));

  const csv = '\uFEFF' + Papa.unparse(rows, { quotes: true });
  const dateStamp = new Date().toISOString().split('T')[0];
  triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `rainmaker_partner_verification_report_${dateStamp}.csv`);
}

