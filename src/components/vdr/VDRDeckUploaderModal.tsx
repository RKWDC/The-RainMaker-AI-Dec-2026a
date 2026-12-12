import React, { useState, useRef, useEffect } from 'react';
import { 
  X, Upload, FileText, Sparkles, Plus, Trash2, CheckCircle2, 
  Layers, Shield, FileSpreadsheet, Lock, AlertCircle, FileCheck,
  Paperclip, ArrowRight, Eye, RefreshCw
} from 'lucide-react';
import { 
  VDRDocument, VDRDocumentCategory, VDRSlide, VDRFileType,
  VDRDocumentSection, VDRSpreadsheetSheet 
} from '../../types/vdr';

interface Props {
  companyId: string;
  onClose: () => void;
  onSaveDocument: (doc: VDRDocument) => void;
}

export default function VDRDeckUploaderModal({
  companyId,
  onClose,
  onSaveDocument
}: Props) {
  // File state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [extractedContent, setExtractedContent] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VDRDocumentCategory>('diligence');
  const [fileType, setFileType] = useState<VDRFileType>('pdf');
  const [version, setVersion] = useState('v1.0 (Final)');
  const [confidentiality, setConfidentiality] = useState<'Confidential' | 'Strict NDA' | 'Public Teaser'>('Confidential');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);

  // Document Pages / Sections (for PDF, Diligence, Legal, and Memo documents)
  const [sections, setSections] = useState<VDRDocumentSection[]>([
    {
      pageNumber: 1,
      title: 'Executive Summary & Diligence Scope',
      subtitle: 'Overview of verified company operations, traction, and diligence objectives',
      content: 'This executive diligence document provides prospective venture investors and partners with audited records, strategic architecture, and operational verification data for accredited due diligence review.',
      keyPoints: ['Comprehensive operational and technical audit trail.', 'Certified by founding team and executive counsel.', 'DocSend-grade dwell monitoring active on every page.']
    },
    {
      pageNumber: 2,
      title: 'Core Architecture, IP & Moat Defensibility',
      subtitle: 'Technical benchmarks, patent filings, and proprietary infrastructure',
      content: 'Detailed breakdown of core software architecture, zero-latency execution pipelines, and granted intellectual property assets providing structural defensibility against market entrants.',
      keyPoints: ['Proprietary algorithms with verified performance metrics.', 'Defensible customer switching costs and high retention.', 'Air-gapped and enterprise-grade deployment options.']
    },
    {
      pageNumber: 3,
      title: 'Regulatory Compliance & Security Certifications',
      subtitle: 'SOC2 Type II, GDPR, and enterprise governance credentials',
      content: 'Third-party audited compliance records certifying enterprise data protection, privacy adherence, and strict governance policies required by Fortune 500 customers and institutional financial firms.',
      keyPoints: ['Zero reported security incidents or data breaches.', 'Continuous synthetic red-teaming and automated penetration testing.', 'Quarterly external compliance verification.']
    }
  ]);

  // Workbook Sheets (for Financial Models & Spreadsheets)
  const [sheets, setSheets] = useState<VDRSpreadsheetSheet[]>([
    {
      name: 'Summary KPIs & P&L',
      headers: ['Fiscal Period', 'ARR / Revenue', 'YoY Growth', 'Gross Margin', 'Net Retention', 'Burn Multiple'],
      rows: [
        ['Q1 2025 (Actual)', '$2,100,000', '+180%', '82%', '136%', '1.4x'],
        ['Q2 2025 (Actual)', '$2,650,000', '+210%', '84%', '138%', '1.2x'],
        ['Q3 2025 (Actual)', '$3,200,000', '+225%', '85%', '140%', '1.1x'],
        ['Q4 2025 (Actual)', '$3,800,000', '+240%', '86%', '142%', '0.9x'],
        ['Q1 2026 (Forecast)', '$4,650,000', '+220%', '87%', '144%', '0.8x'],
        ['Q2 2026 (Forecast)', '$5,800,000', '+215%', '88%', '145%', '0.7x'],
        ['Q3 2026 (Forecast)', '$7,200,000', '+225%', '88%', '146%', '0.6x'],
        ['Q4 2026 (Forecast)', '$9,000,000', '+235%', '89%', '148%', '0.5x'],
      ],
      summaryMetrics: [
        { label: 'Current ARR', value: '$3.8M', subtext: '+240% YoY' },
        { label: 'Gross Margin', value: '86.4%', subtext: 'Pure Software' },
        { label: 'Net Retention', value: '142%', subtext: 'Top Decile' },
        { label: 'Cash Runway', value: '24 Mo', subtext: 'Post-Series A' }
      ]
    },
    {
      name: 'Revenue Waterfall & Cohorts',
      headers: ['Customer Cohort', 'Initial ACV', 'Month 6 ARR', 'Month 12 ARR', 'Net Expansion %', 'Status'],
      rows: [
        ['Enterprise Tier 1', '$92,000', '$145,000', '$240,000', '260%', 'Active / Expanding'],
        ['Enterprise Tier 2', '$45,000', '$68,000', '$110,000', '244%', 'Active / Expanding'],
        ['Mid-Market Tier', '$24,000', '$32,000', '$48,000', '200%', 'Active'],
        ['Strategic Pilots', '$15,000', '$28,000', '$62,000', '413%', 'Converting']
      ]
    }
  ]);

  // Slides (for Pitch Decks & Presentations)
  const [slides, setSlides] = useState<Partial<VDRSlide>[]>([
    { slideNumber: 1, title: 'Title & Executive Overview', subtitle: 'Category leader in enterprise autonomous AI', slideType: 'title', keyHighlights: ['Target raise: $12.0M Series A', '3.8M ARR with 240% YoY growth'] },
    { slideNumber: 2, title: 'Market Problem & Burning Hair Pain', subtitle: 'Legacy software fails regulatory compliance', slideType: 'problem', keyHighlights: ['Severe risk of data leakage', 'Manual workflows take 14 days'] },
    { slideNumber: 3, title: 'Proprietary Solution & Architecture', subtitle: 'Deterministic neural verification proxy', slideType: 'solution', keyHighlights: ['Zero-latency token inspection', '3 granted US patents'] },
    { slideNumber: 4, title: 'Market Opportunity & Sizing', subtitle: '$32B TAM by 2028', slideType: 'market_size', keyHighlights: ['48% annual market growth', 'Tier-1 enterprise demand'] },
    { slideNumber: 5, title: 'Traction & Financial Acceleration', subtitle: '142% Net Revenue Retention', slideType: 'traction', keyHighlights: ['42 Fortune 500 contracts', '6.2 month CAC payback'] }
  ]);

  // Format file size
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Process selected file
  const handleFileProcess = async (file: File) => {
    setUploadedFile(file);
    setFileName(file.name);
    setFileSize(formatBytes(file.size));

    const nameLower = file.name.toLowerCase();
    const ext = nameLower.split('.').pop() || '';

    // Smart classification
    let detectedType: VDRFileType = 'pdf';
    let detectedCat: VDRDocumentCategory = 'diligence';

    if (['xlsx', 'xls', 'csv'].includes(ext)) {
      detectedType = 'spreadsheet';
      detectedCat = 'financials';
    } else if (['pptx', 'ppt'].includes(ext)) {
      detectedType = 'slides';
      detectedCat = 'pitch_deck';
    } else if (['docx', 'doc', 'txt', 'md'].includes(ext)) {
      detectedType = 'memo';
      if (nameLower.includes('legal') || nameLower.includes('agreement') || nameLower.includes('nda') || nameLower.includes('term_sheet') || nameLower.includes('safe')) {
        detectedCat = 'legal';
      } else if (nameLower.includes('whitepaper') || nameLower.includes('spec') || nameLower.includes('memo')) {
        detectedCat = 'product_memo';
      } else {
        detectedCat = 'diligence';
      }
    } else if (ext === 'pdf') {
      detectedType = 'pdf';
      if (nameLower.includes('pitch') || nameLower.includes('deck') || nameLower.includes('presentation')) {
        detectedCat = 'pitch_deck';
      } else if (nameLower.includes('financial') || nameLower.includes('model') || nameLower.includes('budget') || nameLower.includes('cap_table')) {
        detectedCat = 'financials';
      } else if (nameLower.includes('term_sheet') || nameLower.includes('agreement') || nameLower.includes('contract') || nameLower.includes('nda')) {
        detectedCat = 'legal';
      } else if (nameLower.includes('whitepaper') || nameLower.includes('architecture')) {
        detectedCat = 'product_memo';
      } else {
        detectedCat = 'diligence';
      }
    }

    setFileType(detectedType);
    setCategory(detectedCat);

    // Auto-generate human-readable title if not filled or if default
    const cleanTitle = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());

    if (!title || title.startsWith('Untitled') || title.includes('Deck')) {
      setTitle(cleanTitle);
    }

    // Read content using FileReader
    try {
      if (['txt', 'md', 'csv'].includes(ext)) {
        const text = await file.text();
        setExtractedContent(text);
        setDescription(`Uploaded document containing ${text.split('\n').length} lines of text data.`);
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          setFileDataUrl(reader.result as string);
        };
        reader.readAsDataURL(file);
        setDescription(`${cleanTitle} uploaded for institutional diligence and venture review.`);
      }
    } catch (e) {
      console.warn("File read note:", e);
    }

    // Auto-generate tailored sections based on detected document category
    if (detectedCat === 'legal') {
      setSections([
        {
          pageNumber: 1,
          title: 'Summary of Principal Terms & Investment Structure',
          subtitle: 'Security type, pre-money valuation, and aggregate round capitalization',
          clauseNumber: 'SEC-01',
          content: `This binding term sheet and legal governance document sets forth the principal terms of the proposed Series A financing for ${cleanTitle}. All economic and investor protective provisions are detailed herein.`,
          keyPoints: ['Preferred Stock financing with 1x non-participating liquidation preference.', 'Standard anti-dilution broad-based weighted average protection.', 'Pro-rata participation rights for major institutional investors.']
        },
        {
          pageNumber: 2,
          title: 'Board Governance & Voting Rights',
          subtitle: 'Composition of Board of Directors and protective negative covenants',
          clauseNumber: 'SEC-02',
          content: 'The Board of Directors shall consist of representative members designated by the Common and Preferred shareholders, with strict approval thresholds for material corporate transactions, M&A, and debt incurrence.',
          keyPoints: ['Independent industry expert designated jointly by founders and lead investor.', 'Customary protective provisions requiring preferred director consent.']
        },
        {
          pageNumber: 3,
          title: 'Information Rights & Diligence Access',
          subtitle: 'Financial reporting intervals, inspection rights, and audit delivery',
          clauseNumber: 'SEC-03',
          content: 'The company agrees to deliver annual audited statements, quarterly un-audited financials, and monthly KPI dashboards to all accredited major investors holding verified VDR access.',
          keyPoints: ['Monthly SaaS metrics delivery within 30 days of calendar month end.', 'Comprehensive confidentiality and strict non-disclosure obligations.']
        }
      ]);
    } else if (detectedCat === 'financials' && detectedType !== 'spreadsheet') {
      setSections([
        {
          pageNumber: 1,
          title: 'Executive Financial Model Summary & KPI Highlights',
          subtitle: 'Three-statement projections, gross margins, and customer cohort dynamics',
          content: `Financial overview and projections for ${cleanTitle}. Key highlights include explosive growth, top-decile net revenue retention, and disciplined burn efficiency across all enterprise tiers.`,
          keyPoints: ['Current ARR run-rate with top-quartile enterprise gross margins.', '142% Net Revenue Retention across Fortune 500 accounts.', 'Profitable unit economics with sub-7 month CAC payback.']
        },
        {
          pageNumber: 2,
          title: 'Headcount & Opex Scaling Plan (2026 - 2028)',
          subtitle: 'Engineering, enterprise GTM, and operational expenditure waterfall',
          content: 'Detailed breakdown of planned capital allocation following the target financing, with 65% allocated toward core R&D and specialized go-to-market enterprise sales expansion.',
          keyPoints: ['Engineering expansion from 14 to 36 specialized engineers.', 'Enterprise sales team expansion with dedicated regional territory coverage.', 'Runway extended to 28+ months under conservative growth modeling.']
        }
      ]);
    } else if (detectedCat === 'product_memo') {
      setSections([
        {
          pageNumber: 1,
          title: 'Technical Whitepaper: System Architecture & AI Core',
          subtitle: 'Proprietary models, verification proxy kernel, and latency benchmarks',
          content: `Technical specification and product memo for ${cleanTitle}. Explains how the platform achieves deterministic performance, verifiable safety, and enterprise compliance.`,
          keyPoints: ['Sub-5ms latency overhead across high-throughput model endpoints.', 'Patented verification proxy kernel with zero false-positive rate.', 'Air-gapped deployment capability across AWS GovCloud and on-premise Kubernetes.']
        },
        {
          pageNumber: 2,
          title: 'Security, Data Isolation & Multi-Tenant Infrastructure',
          subtitle: 'Customer data privacy, zero model training, and encryption standards',
          content: 'Customer intellectual property is cryptographically isolated with zero third-party model retraining. All transactions undergo hardware-accelerated end-to-end encryption.',
          keyPoints: ['SOC2 Type II and ISO 27001 certified security architecture.', 'Customer KMS integration for full sovereign key ownership.', 'Strict isolation with dedicated containerized execution boundaries.']
        }
      ]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileProcess(e.target.files[0]);
    }
  };

  // Quick preset loader for demonstration
  const handleLoadPreset = (type: 'financial_model' | 'term_sheet' | 'diligence_memo' | 'pitch_deck') => {
    if (type === 'financial_model') {
      setTitle('Apex AI 3-Year Financial Model & Cap Table');
      setFileName('Apex_Financial_Model_2026_2029.xlsx');
      setFileSize('2.4 MB');
      setCategory('financials');
      setFileType('spreadsheet');
      setConfidentiality('Confidential');
      setDescription('3-statement financial model, monthly revenue waterfall, headcount plan, and cap table dilution analysis.');
    } else if (type === 'term_sheet') {
      setTitle('Series A Preferred Stock Term Sheet & Governance');
      setFileName('Series_A_Term_Sheet_Final.pdf');
      setFileSize('1.8 MB');
      setCategory('legal');
      setFileType('pdf');
      setConfidentiality('Strict NDA');
      setDescription('Official Series A legal term sheet, protective provisions, voting rights, and board governance structure.');
    } else if (type === 'diligence_memo') {
      setTitle('Enterprise Technical Diligence & SOC2 Type II Report');
      setFileName('Apex_Enterprise_Diligence_Pack.pdf');
      setFileSize('4.1 MB');
      setCategory('diligence');
      setFileType('pdf');
      setConfidentiality('Confidential');
      setDescription('Technical benchmark studies, cybersecurity audits, and verified customer ROI case studies.');
    } else if (type === 'pitch_deck') {
      setTitle('Apex AI Series A Investor Pitch Deck');
      setFileName('Apex_Series_A_PitchDeck.pptx');
      setFileSize('5.6 MB');
      setCategory('pitch_deck');
      setFileType('slides');
      setIsPrimary(true);
      setConfidentiality('Confidential');
      setDescription('Primary 16:9 presentation deck detailing business model, market traction, and target funding round.');
    }
  };

  // Section manipulation
  const handleAddSection = () => {
    setSections(prev => [
      ...prev,
      {
        pageNumber: prev.length + 1,
        title: `Page ${prev.length + 1}: Supplemental Diligence Details`,
        subtitle: 'Key diligence observations and verified audit metrics',
        clauseNumber: `SEC-${(prev.length + 1).toString().padStart(2, '0')}`,
        content: 'Additional verified documentation and compliance statements supporting accredited investor due diligence review.',
        keyPoints: ['Certified operational metric and verified record.', 'Confidential disclosure subject to active data room NDA.']
      }
    ]);
  };

  const handleRemoveSection = (idx: number) => {
    setSections(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, pageNumber: i + 1 })));
  };

  const handleUpdateSectionTitle = (idx: number, newTitle: string) => {
    setSections(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], title: newTitle };
      return next;
    });
  };

  // Slide manipulation for pitch decks
  const handleAddSlide = () => {
    setSlides(prev => [
      ...prev,
      {
        slideNumber: prev.length + 1,
        title: `Slide ${prev.length + 1}: Strategic Proposition`,
        subtitle: 'Key defensible growth milestone',
        slideType: 'solution',
        keyHighlights: ['Market traction highlight', 'Operational scalability indicator']
      }
    ]);
  };

  const handleRemoveSlide = (idx: number) => {
    setSlides(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, slideNumber: i + 1 })));
  };

  const handleUpdateSlideTitle = (idx: number, newTitle: string) => {
    setSlides(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], title: newTitle };
      return next;
    });
  };

  // Submit and save document
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    let computedSlides: VDRSlide[] = [];
    let pageCount = 1;

    if (fileType === 'slides') {
      computedSlides = slides.map((s, idx) => ({
        slideNumber: idx + 1,
        title: s.title || `Slide ${idx + 1}`,
        subtitle: s.subtitle || '',
        slideType: (s.slideType as any) || 'solution',
        mockVisualType: idx === 0 ? 'hero' : idx === 1 ? 'problem_grid' : idx === 4 ? 'metrics_grid' : 'diagram',
        keyHighlights: s.keyHighlights && s.keyHighlights.length > 0 ? s.keyHighlights : ['Key investment insight', 'Core operational metric']
      }));
      pageCount = computedSlides.length;
    } else if (fileType === 'spreadsheet') {
      pageCount = sheets.length;
      // Synthesize slides representation for backwards compatibility and per-tab dwell heatmap telemetry
      computedSlides = sheets.map((sh, idx) => ({
        slideNumber: idx + 1,
        title: sh.name,
        subtitle: `Worksheet ${idx + 1} of ${sheets.length}`,
        slideType: 'financials',
        mockVisualType: idx === 0 ? 'metrics_grid' : 'table',
        keyHighlights: sh.summaryMetrics?.map(m => `${m.label}: ${m.value} (${m.subtext || ''})`) || ['Financial model worksheet', 'Audited calculations']
      }));
    } else {
      // PDF or Memo
      pageCount = sections.length;
      computedSlides = sections.map((sec, idx) => ({
        slideNumber: idx + 1,
        title: sec.title,
        subtitle: sec.subtitle || `Page ${idx + 1}`,
        slideType: category === 'legal' ? 'appendix' : category === 'product_memo' ? 'product_architecture' : 'traction',
        mockVisualType: 'hero',
        keyHighlights: sec.keyPoints && sec.keyPoints.length > 0 ? sec.keyPoints : ['Document diligence clause', 'Verified operational data'],
        speakerNotes: sec.content
      }));
    }

    const docName = fileName.trim() || `${title.replace(/\s+/g, '_')}.${fileType === 'spreadsheet' ? 'xlsx' : fileType === 'slides' ? 'pptx' : 'pdf'}`;
    const docSize = fileSize.trim() || '2.4 MB';

    const newDoc: VDRDocument = {
      id: `doc-${Date.now()}`,
      companyId,
      title: title.trim(),
      description: description.trim() || `${title.trim()} uploaded for investor diligence and fundraising review.`,
      category,
      fileType,
      fileName: docName,
      fileSize: docSize,
      version,
      pageCount,
      uploadedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isPrimaryPitchDeck: isPrimary,
      slides: computedSlides,
      confidentialityLevel: confidentiality,
      fileDataUrl: fileDataUrl || undefined,
      documentContent: extractedContent || undefined,
      sections: (fileType === 'pdf' || fileType === 'memo') ? sections : undefined,
      sheets: fileType === 'spreadsheet' ? sheets : undefined
    };

    onSaveDocument(newDoc);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload VDR Document"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full text-slate-900 shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col"
      >
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight text-slate-900">Upload Data Room Document</h3>
              <p className="text-xs text-slate-500">Upload and index diligence packs, financial models, contracts, memos, or pitch decks</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/40">
          
          {/* Real File Upload Drag & Drop Area */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-700">
              Select or Drop Document File
            </label>
            
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-2.5 ${
                isDragging 
                  ? 'border-blue-400 bg-blue-50/70 text-blue-700' 
                  : uploadedFile
                    ? 'border-emerald-300 bg-emerald-50/60'
                    : 'border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50/80'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.pptx,.ppt,.txt,.md"
                onChange={handleFileChange}
              />

              {uploadedFile ? (
                <div className="flex items-center gap-3 py-1">
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <span>{uploadedFile.name}</span>
                      <span className="text-xs text-emerald-700 font-mono tabular-nums font-medium">
                        {fileSize}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ready to index · Click or drop another file to replace
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Drag and drop your document here, or <span className="text-blue-600 underline underline-offset-2">browse files</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Supports PDF (.pdf), Spreadsheets (.xlsx, .csv), Memos & Legal Docs (.docx, .txt), Presentations (.pptx)
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs text-slate-500">Load sample:</span>
              <button
                type="button"
                onClick={() => handleLoadPreset('diligence_memo')}
                className="text-xs bg-white hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Diligence Pack (PDF)
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('financial_model')}
                className="text-xs bg-white hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Financial Model (XLSX)
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('term_sheet')}
                className="text-xs bg-white hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Term Sheet (PDF)
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('pitch_deck')}
                className="text-xs bg-white hover:bg-slate-50 text-slate-700 font-medium px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Pitch Deck (PPTX)
              </button>
            </div>
          </div>

          {/* Document Core Meta */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-slate-200">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Document Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Q2 Series A Diligence Pack"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
              >
                <option value="diligence">Diligence Pack / Audit</option>
                <option value="financials">Financial Model / Projections</option>
                <option value="legal">Legal & Term Sheet</option>
                <option value="product_memo">Product Whitepaper / Memo</option>
                <option value="pitch_deck">Pitch Deck / Presentation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Document Format Type</label>
              <select
                value={fileType}
                onChange={e => setFileType(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
              >
                <option value="pdf">PDF Document (Multi-Page Reader)</option>
                <option value="spreadsheet">Financial Spreadsheet (.xlsx / .csv)</option>
                <option value="memo">Executive Memo / Agreement (.docx / .txt)</option>
                <option value="slides">Presentation Slides (.pptx / 16:9)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Document Version</label>
              <input
                type="text"
                value={version}
                onChange={e => setVersion(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
                placeholder="v1.0 (Final)"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Confidentiality Tier</label>
              <select
                value={confidentiality}
                onChange={e => setConfidentiality(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
              >
                <option value="Confidential">Confidential (Standard Diligence)</option>
                <option value="Strict NDA">Strict NDA Required (Restricted)</option>
                <option value="Public Teaser">Public Teaser (Non-Confidential)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Executive Description & Diligence Notes
              </label>
              <textarea
                rows={2}
                placeholder="Brief summary of document purpose and contents..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:outline-hidden"
              />
            </div>
          </div>

          {/* ADAPTIVE STRUCTURE SECTION */}
          {/* 1. PDF / Diligence / Legal / Memo Pages */}
          {(fileType === 'pdf' || fileType === 'memo') && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-slate-500" />
                    <span className="tabular-nums">Document Pages & Diligence Sections ({sections.length})</span>
                  </span>
                  <span className="text-xs text-slate-500 block mt-0.5">
                    Each page is indexed for page-level reader engagement when investors review this document
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddSection}
                  className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Page</span>
                </button>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {sections.map((s, idx) => (
                  <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded bg-slate-100 text-slate-700 font-mono tabular-nums font-semibold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={s.title}
                        onChange={e => handleUpdateSectionTitle(idx, e.target.value)}
                        placeholder={`Page ${idx + 1} Title`}
                        className="flex-1 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-hidden"
                      />
                      {sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSection(idx)}
                          aria-label={`Remove page ${idx + 1}`}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 pl-8 line-clamp-1">
                      {s.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Financial Spreadsheet Sheets */}
          {fileType === 'spreadsheet' && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span className="tabular-nums">Workbook Worksheets & Tabs ({sheets.length})</span>
                  </span>
                  <span className="text-xs text-slate-500 block mt-0.5">
                    Investors can switch between financial worksheets with tab-level engagement tracking
                  </span>
                </div>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {sheets.map((sh, idx) => (
                  <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded bg-emerald-50 text-emerald-700 font-mono tabular-nums font-semibold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{sh.name}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {sh.headers.length} Columns · {sh.rows.length} Data Rows
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-emerald-700">
                      Formula-Active
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Slide Presentation Outline */}
          {fileType === 'slides' && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-slate-500" />
                    <span className="tabular-nums">Presentation Slides ({slides.length})</span>
                  </span>
                  <span className="text-xs text-slate-500 block mt-0.5">
                    Full 16:9 presentation mode with slide-by-slide engagement tracking
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Slide</span>
                </button>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {slides.map((s, idx) => (
                  <div key={idx} className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center gap-3">
                    <span className="w-6 h-6 rounded bg-slate-100 text-slate-700 font-mono tabular-nums font-semibold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={s.title || ''}
                      onChange={e => handleUpdateSlideTitle(idx, e.target.value)}
                      placeholder={`Slide ${idx + 1} Title`}
                      className="flex-1 bg-slate-50 focus:bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-hidden"
                    />
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlide(idx)}
                        aria-label={`Remove slide ${idx + 1}`}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Primary Pitch Deck Checkbox */}
          {(category === 'pitch_deck' || fileType === 'slides') && (
            <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={e => setIsPrimary(e.target.checked)}
                className="w-4 h-4 accent-slate-900 rounded border-slate-300 cursor-pointer"
              />
              <span className="font-medium text-slate-900">Set as Primary Pitch Deck for Company Profile</span>
            </label>
          )}

          {/* Submit buttons */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-500">
              {uploadedFile ? (
                <span className="text-emerald-700 font-medium flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Ready to index ({fileSize})
                </span>
              ) : (
                <span>Creates an indexed Data Room document</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Save to Data Room</span>
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );
}
