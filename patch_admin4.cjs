const fs = require('fs');
const file = './src/components/admin/AdminInvestorManager.tsx';
let code = fs.readFileSync(file, 'utf8');

// 1. Imports
code = code.replace(
  "import DeduplicationModal from './DeduplicationModal';",
  "import DeduplicationModal from './DeduplicationModal';\nimport BulkEditModal from './BulkEditModal';\nimport BulkEnrichModal from './BulkEnrichModal';"
);

// 2. Add new states
code = code.replace(
  "const [showDeduplication, setShowDeduplication] = useState(false);",
  "const [showDeduplication, setShowDeduplication] = useState(false);\n  const [showBulkEdit, setShowBulkEdit] = useState(false);\n  const [showBulkEnrich, setShowBulkEnrich] = useState(false);"
);

// 3. Update the floating action bar buttons
const oldButtons = `<button className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-white transition-colors border border-slate-600">
            Edit Fields
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white transition-colors border border-indigo-500">
            <Sparkles className="w-3.5 h-3.5" /> AI Enrich
          </button>`;
const newButtons = `<button onClick={() => setShowBulkEdit(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-white transition-colors border border-slate-600">
            Edit Fields
          </button>
          <button onClick={() => setShowBulkEnrich(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white transition-colors border border-indigo-500">
            <Sparkles className="w-3.5 h-3.5" /> AI Enrich
          </button>`;
code = code.replace(oldButtons, newButtons);

// 4. Add the modals
const modals = `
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
`;
code = code.replace(
  "{showDeduplication && (",
  modals + "\n      {showDeduplication && ("
);

fs.writeFileSync(file, code);
