const fs = require('fs');
const file = './src/components/admin/AdminInvestorManager.tsx';
let code = fs.readFileSync(file, 'utf8');

// 1. Imports
code = code.replace(
  "import Papa from 'papaparse';",
  "import Papa from 'papaparse';\nimport InvestorDataGrid from './InvestorDataGrid';\nimport DeduplicationModal from './DeduplicationModal';"
);

// 2. Add new states
const stateAddition = `
  const [showDeduplication, setShowDeduplication] = useState(false);
`;
code = code.replace(
  "const [showMappingModal, setShowMappingModal] = useState(false);",
  "const [showMappingModal, setShowMappingModal] = useState(false);\n  const [showDeduplication, setShowDeduplication] = useState(false);"
);

// 3. Add handleUpdateInvestor and handleMerge
const handlers = `
  const handleUpdateInvestor = async (id: string, field: string, value: any) => {
    try {
      await setDoc(doc(db, 'investors', id), { [field]: value }, { merge: true });
      setInvestors(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
    } catch (e) {
      console.error(e);
      alert('Update failed');
    }
  };

  const handleMerge = async (primaryId: string, duplicateId: string, mergedData: Partial<Investor>) => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'investors', primaryId), mergedData, { merge: true });
      batch.delete(doc(db, 'investors', duplicateId));
      await batch.commit();
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Investors Merged',
        details: \`Merged \${duplicateId} into \${primaryId}\`,
        status: 'success',
      });
      await loadInvestors();
    } catch (e) {
      console.error(e);
      throw e;
    }
  };
`;
code = code.replace(
  "const handleBulkDelete = async () => {",
  handlers + "\n  const handleBulkDelete = async () => {"
);


// 4. Add Deduplication button
const dedupeButton = `
            <button 
              onClick={() => setShowDeduplication(true)}
              className="px-3.5 py-2 bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-semibold rounded-lg border border-amber-500 flex items-center gap-1.5 transition-colors"
            >
              🧹 Run Deduplication
            </button>
`;
code = code.replace(
  `<button 
              onClick={() => setIsRestoreConfirmOpen(true)}`,
  dedupeButton + `\n            <button 
              onClick={() => setIsRestoreConfirmOpen(true)}`
);

// 5. Replace Table with InvestorDataGrid
const tableRegex = /<table className="w-full text-xs text-left">[\s\S]*?<\/table>/;
const dataGrid = `<InvestorDataGrid 
              data={filteredAndSortedInvestors}
              selectedIds={selectedInvestorIds}
              onSelectToggle={handleSelectInvestor}
              onSelectAllToggle={(checked) => handleSelectAll({ target: { checked } } as any)}
              onUpdateInvestor={handleUpdateInvestor}
            />`;
code = code.replace(tableRegex, dataGrid);

// 6. Floating Action Bar & Deduplication Modal at the end of the return statement
const modals = `
      {showDeduplication && (
        <DeduplicationModal 
          investors={investors}
          onClose={() => setShowDeduplication(false)}
          onMerge={handleMerge}
        />
      )}
      
      {selectedInvestorIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 shadow-2xl rounded-2xl p-3 flex items-center gap-4 z-50 animate-in slide-in-from-bottom-10">
          <div className="text-white text-sm font-semibold px-2">
            <span className="text-indigo-400">{selectedInvestorIds.length}</span> rows selected
          </div>
          <div className="w-px h-6 bg-slate-700"></div>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-white transition-colors border border-slate-600">
            Edit Fields
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white transition-colors border border-indigo-500">
            <Sparkles className="w-3.5 h-3.5" /> AI Enrich
          </button>
          <div className="w-px h-6 bg-slate-700"></div>
          <button 
            onClick={handleBulkDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-900/50 hover:bg-red-900/80 rounded-lg text-xs font-semibold text-red-200 transition-colors border border-red-800"
          >
            Delete
          </button>
        </div>
      )}
`;
code = code.replace("{/* Confirmation Modal for Restore */}", modals + "\n      {/* Confirmation Modal for Restore */}");

fs.writeFileSync(file, code);
