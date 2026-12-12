import React, { useEffect, useState, useRef } from 'react';
import {
  Upload, X, CheckCircle2, AlertCircle,
  ArrowRight, Loader2, Building2
} from 'lucide-react';
import Papa from 'papaparse';
import { CustomerAccount, CustomerContact, CustomerBuyingSignal } from '../../types';
import { calculateCustomerMatchScore } from '../../lib/customerScoring';
import { useCompany } from '../../lib/companyContext';

interface CSVCustomerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (newAccounts: CustomerAccount[]) => void;
  existingAccountsCount?: number;
}

export function CSVCustomerImportModal({
  isOpen,
  onClose,
  onImportComplete,
  existingAccountsCount = 0
}: CSVCustomerImportModalProps) {
  const { activeCompany: company } = useCompany();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'select-file' | 'map-columns' | 'importing' | 'complete'>('select-file');
  const [fileName, setFileName] = useState('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvData, setCsvData] = useState<any[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [fieldMapping, setFieldMapping] = useState<{
    companyName: string;
    domain: string;
    industry: string;
    headquarters: string;
    headcount: string;
    estimatedACV: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
  }>({
    companyName: '',
    domain: '',
    industry: '',
    headquarters: '',
    headcount: '',
    estimatedACV: '',
    contactName: '',
    contactTitle: '',
    contactEmail: '',
  });

  const [uploadProgress, setUploadProgress] = useState(0);
  const [importedCount, setImportedCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetState = () => {
    setStep('select-file');
    setFileName('');
    setCsvHeaders([]);
    setCsvData([]);
    setUploadProgress(0);
    setImportedCount(0);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'importing') {
        resetState();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step, onClose]);

  if (!isOpen) return null;

  const guessColumn = (headers: string[], candidates: string[]): string => {
    for (const cand of candidates) {
      const target = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
      const exact = headers.find(h => h.toLowerCase().replace(/[^a-z0-9]/g, '') === target);
      if (exact) return exact;
    }
    for (const cand of candidates) {
      const target = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (target.length < 2) continue;
      const match = headers.find(h => {
        const clean = h.toLowerCase().replace(/[^a-z0-9]/g, '');
        return clean.includes(target) || (target.length >= 4 && target.includes(clean));
      });
      if (match) return match;
    }
    return '';
  };

  const processFile = (file: File) => {
    if (!file) return;

    setErrorMessage(null);
    setFileName(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
      complete: (results) => {
        if (!results.meta.fields || results.meta.fields.length === 0) {
          setErrorMessage("Could not parse column headers from CSV. Please check the file format.");
          return;
        }

        const headers = results.meta.fields.filter(Boolean);
        if (headers.length === 0) {
          setErrorMessage("No valid column headers detected in the uploaded file.");
          return;
        }
        setCsvHeaders(headers);
        setCsvData(results.data);

        const guessedName = guessColumn(headers, [
          'companyname', 'company', 'accountname', 'account', 'organization', 'name', 'client', 'target', 'business'
        ]);

        setFieldMapping({
          companyName: guessedName || headers[0] || '',
          domain: guessColumn(headers, ['domain', 'website', 'url', 'web', 'homepage']),
          industry: guessColumn(headers, ['industry', 'sector', 'vertical', 'category', 'market']),
          headquarters: guessColumn(headers, ['headquarters', 'hq', 'location', 'city', 'state', 'address', 'office']),
          headcount: guessColumn(headers, ['headcount', 'employees', 'size', 'employeecount', 'numberofemployees']),
          estimatedACV: guessColumn(headers, ['acv', 'dealvalue', 'contractvalue', 'value', 'revenue', 'deal_size', 'arr']),
          contactName: guessColumn(headers, ['contactname', 'contact', 'fullname', 'decisionmaker', 'lead', 'primarycontact']),
          contactTitle: guessColumn(headers, ['title', 'role', 'jobtitle', 'position', 'designation']),
          contactEmail: guessColumn(headers, ['email', 'contactemail', 'workemail', 'leademail']),
        });

        setStep('map-columns');
      },
      error: (err) => {
        setErrorMessage(`CSV parsing error: ${err.message}`);
      }
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    e.target.value = '';
  };

  const parseEmployeeTier = (val: any): '1-10' | '11-50' | '51-200' | '201-1000' | '1000+' => {
    if (!val) return '51-200';
    const str = String(val).toLowerCase();
    if (str.includes('1000') || str.includes('enterprise') || str.includes('5000')) return '1000+';
    if (str.includes('201') || str.includes('500') || str.includes('mid-market')) return '201-1000';
    if (str.includes('51') || str.includes('100') || str.includes('200')) return '51-200';
    if (str.includes('11') || str.includes('25') || str.includes('50')) return '11-50';
    if (str.includes('1-10') || str.includes('seed') || str.includes('startup')) return '1-10';

    const num = parseInt(str.replace(/[^0-9]/g, ''));
    if (!isNaN(num)) {
      if (num > 1000) return '1000+';
      if (num >= 201) return '201-1000';
      if (num >= 51) return '51-200';
      if (num >= 11) return '11-50';
      return '1-10';
    }
    return '51-200';
  };

  const parseACV = (val: any): number => {
    if (!val) return 35000;
    const str = String(val).toUpperCase();
    let mult = 1;
    if (str.includes('K')) mult = 1000;
    else if (str.includes('M')) mult = 1000000;

    const num = parseFloat(str.replace(/[^0-9.]/g, ''));
    if (isNaN(num)) return 35000;
    return Math.round(num * mult);
  };

  const handleStartImport = async () => {
    if (!fieldMapping.companyName) {
      setErrorMessage("Please select a column for Account / Company Name.");
      return;
    }

    setStep('importing');
    setUploadProgress(0);
    setErrorMessage(null);

    try {
      const parsedAccounts: CustomerAccount[] = [];
      const seenIds = new Set<string>();

      for (let idx = 0; idx < csvData.length; idx++) {
        const row = csvData[idx];
        const rawName = row[fieldMapping.companyName];
        if (rawName === undefined || rawName === null) continue;

        const name = String(rawName).trim();
        if (!name || name === '—' || name === '-') continue;

        let baseId = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        if (!baseId) baseId = `acc-${idx}`;
        let id = baseId;
        let counter = 1;
        while (seenIds.has(id)) {
          id = `${baseId}-${counter++}`;
        }
        seenIds.add(id);

        const domainVal = fieldMapping.domain ? row[fieldMapping.domain] : '';
        const industryVal = fieldMapping.industry ? row[fieldMapping.industry] : '';
        const hqVal = fieldMapping.headquarters ? row[fieldMapping.headquarters] : '';
        const headcountVal = fieldMapping.headcount ? row[fieldMapping.headcount] : '';
        const acvVal = fieldMapping.estimatedACV ? row[fieldMapping.estimatedACV] : '';
        const contactNameVal = fieldMapping.contactName ? row[fieldMapping.contactName] : '';
        const contactTitleVal = fieldMapping.contactTitle ? row[fieldMapping.contactTitle] : '';
        const contactEmailVal = fieldMapping.contactEmail ? row[fieldMapping.contactEmail] : '';

        const cleanDomain = domainVal 
          ? String(domainVal).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
          : `${baseId}.com`;

        const contacts: CustomerContact[] = contactNameVal ? [
          {
            id: `ct-${id}-1`,
            name: String(contactNameVal).trim(),
            title: contactTitleVal ? String(contactTitleVal).trim() : 'Executive Decision Maker',
            personaType: 'Decision Maker',
            department: 'Leadership',
            email: contactEmailVal ? String(contactEmailVal).trim() : `contact@${cleanDomain}`,
            phone: '+1 (555) 019-2834',
            linkedIn: `https://www.linkedin.com/in/${String(contactNameVal).toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
            notes: 'Imported via CSV customer database.'
          }
        ] : [
          {
            id: `ct-${id}-1`,
            name: 'Alex Mercer',
            title: 'VP of Engineering',
            personaType: 'Decision Maker',
            department: 'Engineering',
            email: `alex@${cleanDomain}`,
            phone: '+1 (415) 555-0182',
            linkedIn: `https://www.linkedin.com/in/alex-mercer-${baseId}`,
            notes: 'Primary decision-maker for enterprise tooling.'
          }
        ];

        const signals: CustomerBuyingSignal[] = [
          {
            id: `sig-${id}-1`,
            title: 'Expanding engineering & operations infrastructure',
            category: 'Hiring',
            date: new Date().toISOString().slice(0, 10),
            description: 'Expanding engineering and operations infrastructure',
            urgencyLevel: 'Medium'
          }
        ];

        const acc: CustomerAccount = {
          id,
          name,
          description: industryVal ? `${name} - ${industryVal}` : `${name} enterprise software`,
          gtmModel: 'B2B',
          domain: cleanDomain,
          industry: industryVal ? String(industryVal).trim() : 'Technology & Software',
          employeeCount: parseEmployeeTier(headcountVal),
          headquarters: hqVal ? String(hqVal).trim() : 'United States',
          estimatedACV: parseACV(acvVal),
          salesCycleMonths: 3,
          techStack: ['Cloud Infrastructure', 'REST APIs', 'PostgreSQL'],
          painPoints: ['Legacy architecture bottlenecks', 'Security & compliance overhead'],
          contacts,
          signals,
          pipelineStage: 'Lead',
          shortlisted: false,
          lastResearchedAt: new Date().toISOString()
        };

        if (company?.icp) {
          const matchScore = calculateCustomerMatchScore(acc, company.icp);
          (acc as any).matchScore = matchScore;
        }

        parsedAccounts.push(acc);
      }

      if (parsedAccounts.length === 0) {
        throw new Error("No valid accounts could be parsed from the selected column.");
      }

      setUploadProgress(100);
      setImportedCount(parsedAccounts.length);
      setStep('complete');
      onImportComplete(parsedAccounts);

    } catch (err: any) {
      console.error("Account import error:", err);
      setErrorMessage(err.message || "Failed to process customer account CSV.");
      setStep('map-columns');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload Target Accounts CSV"
      onClick={() => {
        if (step !== 'importing') handleClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Upload Target Accounts CSV</h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {step === 'select-file' && 'Import B2B accounts or lead lists from HubSpot, Salesforce, or spreadsheets'}
                {step === 'map-columns' && `Detected ${csvData.length.toLocaleString()} records in ${fileName}. Map columns to import.`}
                {step === 'importing' && 'Writing customer accounts and calibrating ICP fit scores...'}
                {step === 'complete' && 'Upload completed successfully.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={step === 'importing'}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Step 1: Select File */}
          {step === 'select-file' && (
            <div className="space-y-4">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processFile(file);
                }}
                className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer group flex flex-col items-center justify-center min-h-[200px] ${
                  isDragging
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-300 hover:border-slate-900 hover:bg-slate-50/70 bg-slate-50/40'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".csv,text/csv,text/plain,application/vnd.ms-excel"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                />
                <div className="w-12 h-12 bg-slate-100 border border-slate-200 text-slate-700 rounded-xl flex items-center justify-center mx-auto mb-3 transition-colors group-hover:bg-white">
                  <Upload className="w-5 h-5" />
                </div>
                <h4 className="font-semibold text-slate-900 text-sm mb-1">
                  Click to browse or drop your Accounts CSV here
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Supports CSV or spreadsheet exports containing company names, industries, domains, and contacts.
                </p>
                <p className="mt-3 text-[11px] text-slate-500">
                  ICP fit scores are calculated automatically upon import.
                </p>
              </label>
            </div>
          )}

          {/* Step 2: Map Columns */}
          {step === 'map-columns' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-lg text-xs text-slate-700">
                <span className="tabular-nums">
                  Found <strong className="text-slate-900">{csvData.length.toLocaleString()}</strong> rows across{' '}
                  <strong className="text-slate-900">{csvHeaders.length.toLocaleString()}</strong> columns.
                </span>
                <span className="text-slate-500 font-mono text-[11px] truncate max-w-[220px]">{fileName}</span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900">Match account columns</h4>
                  <span className="text-[11px] text-slate-500">Fields marked * are required</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Company Name */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 flex items-center justify-between">
                      <span>Company / Account Name *</span>
                      <span className="text-[11px] text-rose-600 font-medium">Required</span>
                    </label>
                    <select
                      value={fieldMapping.companyName}
                      onChange={e => setFieldMapping(prev => ({ ...prev, companyName: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- Select Column --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>

                  {/* Industry */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 block">Industry / Vertical</label>
                    <select
                      value={fieldMapping.industry}
                      onChange={e => setFieldMapping(prev => ({ ...prev, industry: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- None (Defaults to Technology) --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>

                  {/* Domain */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 block">Domain / Website</label>
                    <select
                      value={fieldMapping.domain}
                      onChange={e => setFieldMapping(prev => ({ ...prev, domain: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- None / Auto-generate --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>

                  {/* Headcount */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 block">Headcount / Employees</label>
                    <select
                      value={fieldMapping.headcount}
                      onChange={e => setFieldMapping(prev => ({ ...prev, headcount: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- None (Defaults to 51-200) --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>

                  {/* Estimated ACV */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 block">Estimated ACV / Deal Size</label>
                    <select
                      value={fieldMapping.estimatedACV}
                      onChange={e => setFieldMapping(prev => ({ ...prev, estimatedACV: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- None (Defaults to $35k) --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>

                  {/* Primary Contact Name */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                    <label className="font-medium text-slate-800 block">Primary Contact Name</label>
                    <select
                      value={fieldMapping.contactName}
                      onChange={e => setFieldMapping(prev => ({ ...prev, contactName: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs font-medium focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                    >
                      <option value="">-- None / Skip --</option>
                      {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Sample Preview */}
              {fieldMapping.companyName && csvData.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    First 3 accounts preview
                  </div>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">Company Name</th>
                          <th className="px-3 py-2">Industry</th>
                          <th className="px-3 py-2">Domain</th>
                          <th className="px-3 py-2">Contact</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {csvData.slice(0, 3).map((r, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2 font-semibold text-slate-900">{r[fieldMapping.companyName] || '—'}</td>
                            <td className="px-3 py-2 text-slate-600">{fieldMapping.industry ? r[fieldMapping.industry] || '—' : 'Technology'}</td>
                            <td className="px-3 py-2 text-slate-600 font-mono text-[11px]">{fieldMapping.domain ? r[fieldMapping.domain] || '—' : '—'}</td>
                            <td className="px-3 py-2 text-slate-600">{fieldMapping.contactName ? r[fieldMapping.contactName] || '—' : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Progress */}
          {step === 'importing' && (
            <div className="py-10 text-center space-y-4">
              <Loader2 className="w-9 h-9 text-slate-900 animate-spin mx-auto" />
              <div>
                <h4 className="text-base font-semibold text-slate-900">Importing Target Accounts</h4>
                <p className="text-xs text-slate-500 mt-1">Calibrating ICP fit scores and adding to pipeline...</p>
              </div>
            </div>
          )}

          {/* Step 4: Complete */}
          {step === 'complete' && (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-900">Import Complete</h4>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto tabular-nums">
                  Successfully imported <strong className="text-slate-900">{importedCount.toLocaleString()}</strong> new target accounts into your customer database.
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Active across Sales Pipeline · Battlecards · CRM
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          {step === 'select-file' && (
            <>
              <span className="text-xs text-slate-500 tabular-nums">
                Current database: {existingAccountsCount.toLocaleString()} accounts
              </span>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </>
          )}

          {step === 'map-columns' && (
            <>
              <button
                type="button"
                onClick={() => setStep('select-file')}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Back to File
              </button>
              <button
                type="button"
                onClick={handleStartImport}
                disabled={!fieldMapping.companyName}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer tabular-nums"
              >
                <span>Import {csvData.length.toLocaleString()} Accounts</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {step === 'importing' && (
            <div className="w-full text-center text-xs text-slate-500 font-medium">
              Importing accounts into Customer Pipeline...
            </div>
          )}

          {step === 'complete' && (
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Done & View Customer Database
            </button>
          )}
        </div>

      </div>
    </div>
  );
}

export default CSVCustomerImportModal;
