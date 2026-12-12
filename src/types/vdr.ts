export type VDRDocumentCategory = 'pitch_deck' | 'financials' | 'diligence' | 'legal' | 'product_memo';
export type VDRFileType = 'slides' | 'pdf' | 'spreadsheet' | 'memo';

export interface VDRSlideMetric {
  label: string;
  value: string;
  change?: string;
  subtext?: string;
}

export interface VDRSlideChartData {
  type: 
    | 'bar_chart' 
    | 'trajectory' 
    | 'competitive_matrix' 
    | 'tam_visual' 
    | 'architecture_flow' 
    | 'allocation_pie' 
    | 'unit_economics_gauges' 
    | 'catalyst_timeline' 
    | 'team_grid' 
    | 'problem_severity_cards';
  title?: string;
  labels?: string[];
  values?: number[];
  chartMetrics?: Array<{ label: string; value: string; change?: string; subtext?: string }>;
  milestones?: Array<{ phase: string; date: string; title: string; desc: string; status?: 'completed' | 'current' | 'future' }>;
  quadrantMatrix?: {
    xAxisLabel: string;
    yAxisLabel: string;
    startupName: string;
    startupX: number; // 0 to 100
    startupY: number; // 0 to 100
    competitors: Array<{ name: string; x: number; y: number; tag?: string }>;
  };
  allocationSegments?: Array<{ label: string; percentage: number; amount: string; color: string; purpose: string }>;
  pipelineSteps?: Array<{ stepNumber: number; title: string; desc: string; latency?: string; icon?: string }>;
  gauges?: Array<{ label: string; value: string; percentage: number; benchmark: string }>;
  teamProfiles?: Array<{ name: string; role: string; pedigree: string; pastCompanies: string[]; expertise: string }>;
  problemCards?: Array<{ title: string; severity: string; severityPercent: number; costImpact: string; description: string }>;
}

export interface VDRSlide {
  slideNumber: number;
  title: string;
  subtitle?: string;
  slideType: 
    | 'title' 
    | 'problem' 
    | 'solution' 
    | 'why_now'
    | 'market_size' 
    | 'product_architecture' 
    | 'business_model' 
    | 'traction' 
    | 'competition' 
    | 'team' 
    | 'financials' 
    | 'the_ask' 
    | 'appendix';
  keyHighlights: string[];
  metrics?: VDRSlideMetric[];
  visualCallout?: string;
  speakerNotes?: string;
  mockVisualType?: 'hero' | 'problem_grid' | 'diagram' | 'market_circles' | 'metrics_grid' | 'table' | 'team_cards' | 'timeline' | 'bar_chart';
  isUpscaled?: boolean;
  chartData?: VDRSlideChartData;
  visualStyle?: 'standard' | 'upscaled_infographic';
}

export interface VDRAIReview {
  ventureGrade: string; // e.g. "A (Top 5% Series A Readiness)"
  gradeScore: number; // e.g. 94/100
  executiveTeaser: string;
  strengths: string[];
  diligenceObjections: { objection: string; counterPitch: string }[];
  talkingPoints: string[];
  narrativeFlowTips: string[];
  evaluatedAt: string;
}

export interface VDRDocumentSection {
  pageNumber: number;
  title: string;
  subtitle?: string;
  content: string;
  keyPoints?: string[];
  clauseNumber?: string;
}

export interface VDRSpreadsheetSheet {
  name: string;
  headers: string[];
  rows: (string | number)[][];
  summaryMetrics?: Array<{ label: string; value: string; subtext?: string }>;
}

export interface VDRDocument {
  id: string;
  companyId: string;
  title: string;
  description: string;
  category: VDRDocumentCategory;
  fileType: VDRFileType;
  fileName: string;
  fileSize: string;
  version: string;
  pageCount: number;
  uploadedAt: string;
  updatedAt: string;
  isPrimaryPitchDeck?: boolean;
  slides: VDRSlide[];
  aiReview?: VDRAIReview;
  confidentialityLevel: 'Confidential' | 'Strict NDA' | 'Public Teaser';
  isUpscaled?: boolean;
  fileDataUrl?: string;
  mimeType?: string;
  documentContent?: string;
  sections?: VDRDocumentSection[];
  sheets?: VDRSpreadsheetSheet[];
}

export interface VDRTrackableLink {
  id: string;
  documentId: string;
  documentTitle: string;
  companyId: string;
  name: string; // e.g., "Roelof Botha @ Sequoia Capital"
  recipientName?: string;
  recipientEmail?: string;
  recipientFirm?: string;
  associatedInvestorId?: string; // links to Investor in CRM
  slug: string; // e.g., "sequoia-apex-a"
  createdAt: string;
  expiresAt?: string;
  isActive: boolean;
  
  // Security Controls
  requireEmail: boolean;
  passcode?: string;
  allowDownload: boolean;
  watermarkEnabled: boolean;
  customWatermarkText?: string;
  expirationHours?: number;

  // Real-Time Aggregate Telemetry
  totalViews: number;
  uniqueViewers: number;
  totalTimeSpentSeconds: number;
  averageCompletionPercentage: number;
  lastViewedAt?: string;
  forwardingDetected?: boolean;
  viewerEmailsRecorded?: string[];
}

export interface VDRSlideDwell {
  slideNumber: number;
  seconds: number;
}

export interface VDRViewingSession {
  id: string;
  linkId: string;
  documentId: string;
  companyId: string;
  viewerEmail: string;
  viewerName?: string;
  viewerFirm?: string;
  location?: string;
  device?: string;
  startedAt: string;
  endedAt?: string;
  totalDurationSeconds: number;
  completionPercentage: number;
  slidesViewedCount: number;
  slideDwellTimes: { [slideNumber: number]: number }; // slideNumber -> seconds
  downloaded: boolean;
  isLiveNow?: boolean;
  notes?: string;
}

export interface VDRSlideHeatmapItem {
  slideNumber: number;
  title: string;
  slideType: string;
  averageTimeSeconds: number;
  totalViews: number;
  dropoffRate: number; // percentage of viewers who stopped here
  engagementRating: 'High' | 'Moderate' | 'Skimmed';
}
