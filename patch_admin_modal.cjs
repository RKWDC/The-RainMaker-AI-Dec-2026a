const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'src/components/admin/AdminInvestorManager.tsx');
let code = fs.readFileSync(file, 'utf8');

// 1. Add state variable
if (!code.includes('const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);')) {
  code = code.replace(
    'const [notesModalOpen, setNotesModalOpen] = useState(false);',
    'const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);\n  const [isRestoreSuccessOpen, setIsRestoreSuccessOpen] = useState(false);\n  const [notesModalOpen, setNotesModalOpen] = useState(false);'
  );
}

// 2. Change the button onClick
code = code.replace(
  'onClick={handleRestoreDefaultDatabase}',
  'onClick={() => setIsRestoreConfirmOpen(true)}'
);

// 3. Rewrite handleRestoreDefaultDatabase
const oldHandle = `  const handleRestoreDefaultDatabase = async () => {
    if (!window.confirm(\`Are you sure you want to restore the verified global investor database? This will merge \${DEMO_INVESTORS.length} verified real investors into the global registry.\`)) return;
    
    setLoading(true);
    try {
      const BATCH_SIZE = 450;
      for (let i = 0; i < DEMO_INVESTORS.length; i += BATCH_SIZE) {
        const chunk = DEMO_INVESTORS.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        
        for (const inv of chunk) {
          if (!inv.id) continue;
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
        }
        
        await batch.commit();
      }
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Database Restored',
        status: 'success',
        details: \`Restored \${DEMO_INVESTORS.length} verified investors to global database\`
      });

      alert(\`Successfully restored \${DEMO_INVESTORS.length} verified real investors!\`);
      await loadInvestors();
    } catch (err: any) {
      console.error("Error restoring database:", err);
      alert("Failed to restore database. Make sure you are a super admin with sufficient permissions.");
    } finally {
      setLoading(false);
    }
  };`;

const newHandle = `  const handleRestoreDefaultDatabase = async () => {
    setIsRestoreConfirmOpen(false);
    setLoading(true);
    try {
      const BATCH_SIZE = 450;
      for (let i = 0; i < DEMO_INVESTORS.length; i += BATCH_SIZE) {
        const chunk = DEMO_INVESTORS.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        
        for (const inv of chunk) {
          if (!inv.id) continue;
          const docRef = doc(db, 'investors', inv.id);
          batch.set(docRef, inv, { merge: true });
        }
        
        await batch.commit();
      }
      
      logAuditEvent({
        actorUid: user?.uid || 'sys_admin',
        actorEmail: user?.email || 'admin@capitalcompass.ai',
        category: 'DATA_CURATION',
        action: 'Database Restored',
        status: 'success',
        details: \`Restored \${DEMO_INVESTORS.length} verified investors to global database\`
      });

      setIsRestoreSuccessOpen(true);
      await loadInvestors();
    } catch (err: any) {
      console.error("Error restoring database:", err);
    } finally {
      setLoading(false);
    }
  };`;

code = code.replace(oldHandle, newHandle);

// 4. Add the modal at the end of the return statement
const modalsToInject = `
      {/* Restore Confirm Modal */}
      {isRestoreConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Restore Verified Investors</h3>
            <p className="text-sm text-slate-600 mb-6">
              Are you sure you want to restore the verified global investor database? This will merge {DEMO_INVESTORS.length} verified real investors into the global registry.
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setIsRestoreConfirmOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleRestoreDefaultDatabase}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
              >
                Yes, Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Success Modal */}
      {isRestoreSuccessOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Restore Successful</h3>
            <p className="text-sm text-slate-600">
              Successfully restored {DEMO_INVESTORS.length} verified real investors to the global database.
            </p>
            <button 
              onClick={() => setIsRestoreSuccessOpen(false)}
              className="mt-2 w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      )}
`;

code = code.replace('    </div>\n  );\n}', modalsToInject + '\n    </div>\n  );\n}');

fs.writeFileSync(file, code);
console.log('Patch complete.');
