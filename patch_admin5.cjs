const fs = require('fs');
const file = './src/components/admin/AdminInvestorManager.tsx';
let code = fs.readFileSync(file, 'utf8');

// Ensure we have imports
if (!code.includes("import BulkEditModal")) {
  code = code.replace(
    "import DeduplicationModal from './DeduplicationModal';",
    "import DeduplicationModal from './DeduplicationModal';\nimport BulkEditModal from './BulkEditModal';\nimport BulkEnrichModal from './BulkEnrichModal';"
  );
}
if (!code.includes("showBulkEdit")) {
  code = code.replace(
    "const [showDeduplication, setShowDeduplication] = useState(false);",
    "const [showDeduplication, setShowDeduplication] = useState(false);\n  const [showBulkEdit, setShowBulkEdit] = useState(false);\n  const [showBulkEnrich, setShowBulkEnrich] = useState(false);"
  );
}


// Replace the end of the file with the modals
const endMarker = "    </div>\n  );\n}";
const modals = `
      {showDeduplication && (
        <DeduplicationModal 
          investors={investors}
          onClose={() => setShowDeduplication(false)}
          onMerge={handleMerge}
        />
      )}
      
      {showBulkEdit && (
        <BulkEditModal 
          selectedIds={selectedInvestorIds}
          investors={investors}
          onClose={() => setShowBulkEdit(false)}
          onUpdate={async (ids, updates) => {
            const batch = writeBatch(db);
            for (const id of ids) {
              batch.set(doc(db, 'investors', id), updates, { merge: true });
            }
            await batch.commit();
            await loadInvestors();
            setShowBulkEdit(false);
          }}
        />
      )}
      {showBulkEnrich && (
        <BulkEnrichModal 
          selectedIds={selectedInvestorIds}
          investors={investors}
          onClose={() => setShowBulkEnrich(false)}
          onUpdate={async (ids, updates) => {
            const batch = writeBatch(db);
            for (const id of ids) {
              batch.set(doc(db, 'investors', id), updates, { merge: true });
            }
            await batch.commit();
            await loadInvestors();
          }}
        />
      )}

      {selectedInvestorIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 shadow-2xl rounded-2xl p-3 flex items-center gap-4 z-[40] animate-in slide-in-from-bottom-10">
          <div className="text-white text-sm font-semibold px-2">
            <span className="text-indigo-400">{selectedInvestorIds.length}</span> rows selected
          </div>
          <div className="w-px h-6 bg-slate-700"></div>
          <button onClick={() => setShowBulkEdit(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-white transition-colors border border-slate-600">
            Edit Fields
          </button>
          <button onClick={() => setShowBulkEnrich(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white transition-colors border border-indigo-500">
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

if (!code.includes("<BulkEditModal")) {
  code = code.replace(endMarker, modals + endMarker);
  fs.writeFileSync(file, code);
  console.log("Patched successfully");
} else {
  console.log("Already patched");
}
