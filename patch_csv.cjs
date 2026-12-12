const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'src/components/admin/AdminInvestorManager.tsx');
let code = fs.readFileSync(file, 'utf8');

if (!code.includes('useRef')) {
  code = code.replace("import React, { useState, useEffect, useMemo } from 'react';", "import React, { useState, useEffect, useMemo, useRef } from 'react';");
}

if (!code.includes('const fileInputRef')) {
  code = code.replace(
    "const [notesModalOpen, setNotesModalOpen] = useState(false);",
    "const [notesModalOpen, setNotesModalOpen] = useState(false);\n  const fileInputRef = useRef<HTMLInputElement>(null);\n  const [isUploading, setIsUploading] = useState(false);\n  const [uploadProgress, setUploadProgress] = useState(0);\n  const [uploadResult, setUploadResult] = useState<{success: number, total: number} | null>(null);"
  );
}

const csvParser = `
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);
    setUploadResult(null);

    try {
      const text = await file.text();
      
      // Basic CSV parser
      const parseCSVRow = (str: string) => {
        const matches = str.match(/(".*?"|[^",\\s]+)(?=\\s*,|\\s*$)/g) || [];
        return matches.map(m => m.replace(/^"|"$/g, '').trim());
      };

      const lines = text.split('\\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) throw new Error("CSV must contain a header row and at least one data row");
      
      const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());
      const dataRows = lines.slice(1);
      
      const getIndex = (possibleNames: string[]) => {
        for (const name of possibleNames) {
          const idx = headers.findIndex(h => h === name || h.includes(name));
          if (idx !== -1) return idx;
        }
        return -1;
      };

      const nameIdx = getIndex(['name', 'firm', 'investor', 'canonicalname']);
      const hqIdx = getIndex(['headquarters', 'hq', 'location']);
      const stagesIdx = getIndex(['stages', 'stage']);
      const sectorsIdx = getIndex(['sectors', 'sector', 'focus']);
      const websiteIdx = getIndex(['website', 'url', 'domain']);
      const minCheckIdx = getIndex(['mincheck', 'initialcheckmin', 'min']);
      const maxCheckIdx = getIndex(['maxcheck', 'initialcheckmax', 'max']);
      
      if (nameIdx === -1) {
        throw new Error("CSV must contain a 'Name' or 'Firm' column");
      }

      const parsedInvestors: any[] = [];
      for (const line of dataRows) {
        const row = parseCSVRow(line);
        if (!row[nameIdx]) continue;
        
        const name = row[nameIdx];
        const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        
        const inv: any = {
          id,
          canonicalName: name,
          activeDeploymentClassification: 'Active',
          activityScore: 75,
          investorTypes: ['Venture Capital']
        };

        if (hqIdx !== -1 && row[hqIdx]) inv.headquarters = row[hqIdx];
        if (websiteIdx !== -1 && row[websiteIdx]) inv.website = row[websiteIdx];
        
        if (stagesIdx !== -1 && row[stagesIdx]) {
          inv.stages = normalizeStages(row[stagesIdx].split(/;|,/).map(s => s.trim()));
        } else {
          inv.stages = ['Seed', 'Series A'];
        }

        if (sectorsIdx !== -1 && row[sectorsIdx]) {
          inv.sectors = row[sectorsIdx].split(/;|,/).map(s => s.trim());
        } else {
          inv.sectors = ['Technology'];
        }

        if (minCheckIdx !== -1 && row[minCheckIdx]) {
          const min = Number(row[minCheckIdx].replace(/[^0-9]/g, ''));
          if (!isNaN(min) && min > 0) inv.initialCheckMin = min;
        }
        
        if (maxCheckIdx !== -1 && row[maxCheckIdx]) {
          const max = Number(row[maxCheckIdx].replace(/[^0-9]/g, ''));
          if (!isNaN(max) && max > 0) inv.initialCheckMax = max;
        }

        parsedInvestors.push(inv);
      }

      // Batch upload
      const BATCH_SIZE = 450;
      let successCount = 0;
      for (let i = 0; i < parsedInvestors.length; i += BATCH_SIZE) {
        const chunk = parsedInvestors.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        
        for (const inv of chunk) {
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
          successCount++;
        }
        
        await batch.commit();
        setUploadProgress(Math.round(((i + chunk.length) / parsedInvestors.length) * 100));
      }
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Investors Uploaded',
        status: 'success',
        details: \`Batch uploaded \${successCount} investors via CSV\`
      });

      setUploadResult({ success: successCount, total: parsedInvestors.length });
      await loadInvestors();
    } catch (err: any) {
      console.error("CSV Upload Error:", err);
      alert(\`Upload failed: \${err.message}\`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };`;

if (!code.includes('const handleFileUpload')) {
  code = code.replace(
    "const handleExportJSON = () => {",
    csvParser + "\n\n  const handleExportJSON = () => {"
  );
}

const buttonsStr = `<button 
              onClick={handleExportJSON}
              className="px-3.5 py-2 bg-blue-800/80 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg border border-blue-600 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export Directory (JSON)
            </button>`;

const newButtonsStr = `<input 
              type="file"
              accept=".csv"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || loading}
              className="px-3.5 py-2 bg-indigo-700/80 hover:bg-indigo-600 text-white text-xs font-semibold rounded-lg border border-indigo-500 flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV
            </button>
            <button 
              onClick={handleExportJSON}
              className="px-3.5 py-2 bg-blue-800/80 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg border border-blue-600 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export Directory (JSON)
            </button>`;

if (!code.includes('<input \n              type="file"')) {
  code = code.replace(buttonsStr, newButtonsStr);
}

const modalsStr = `{/* Restore Success Modal */}`;
const uploadModal = `      {/* Upload Progress/Success Modal */}
      {(isUploading || uploadResult) && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-4">
            {isUploading ? (
              <>
                <div className="mx-auto w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                <h3 className="text-lg font-bold text-slate-900">Uploading Investors...</h3>
                <div className="w-full bg-slate-100 rounded-full h-2 mb-1 overflow-hidden">
                  <div className="bg-indigo-600 h-2 rounded-full transition-all duration-300" style={{ width: \`\${uploadProgress}%\` }}></div>
                </div>
                <p className="text-xs text-slate-500">{uploadProgress}% complete</p>
              </>
            ) : uploadResult ? (
              <>
                <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Upload Complete</h3>
                <p className="text-sm text-slate-600">
                  Successfully imported {uploadResult.success} out of {uploadResult.total} investors from the CSV file.
                </p>
                <button 
                  onClick={() => setUploadResult(null)}
                  className="mt-2 w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  Continue
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}

      `;

if (!code.includes('{/* Upload Progress/Success Modal */}')) {
  code = code.replace(modalsStr, uploadModal + modalsStr);
}


fs.writeFileSync(file, code);
console.log('Patch complete.');
