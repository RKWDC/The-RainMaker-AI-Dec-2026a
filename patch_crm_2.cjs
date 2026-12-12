const fs = require('fs');
const file = './src/pages/CRM.tsx';
let code = fs.readFileSync(file, 'utf8');

const handleFileUploadSearch = `  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const defaultOwner = user?.displayName || (user?.email ? user.email.split('@')[0] : 'Me (Founder)');
    const enteredOwner = prompt('Whose LinkedIn archive are you uploading? (e.g., Elena Rostova, Marcus Vance, Me):', defaultOwner);
    
    if (enteredOwner === null) return; // User cancelled
    
    const finalOwner = enteredOwner.trim() || defaultOwner;
    setUploadStatus(\`Parsing CSV file for \${finalOwner}...\`);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (text) {
        try {
          const parsed = parseLinkedInCSVText(text, {
            ownerName: finalOwner,
            ownerRole: finalOwner.toLowerCase().includes('founder') ? 'Founder' : 'Team Member'
          });
          setUploadStatus(\`Saving \${parsed.length} connections belonging to \${finalOwner}...\`);
          
          const merged = [...connections, ...parsed];
          const seen = new Set<string>();
          const unique = merged.filter(c => {
            const key = \`\${c.fullName.toLowerCase()}_\${c.company.toLowerCase()}\`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          if (user) {
            await persistLinkedInConnections(user.uid, unique);
          }
          setConnections(unique);
          setUploadStatus('');
          
        } catch (err: any) {
          setUploadStatus('');
          alert(err.message || 'Failed to parse CSV file.');
        }
      }
    };
    reader.readAsText(file);
  };`;

code = code.replace(handleFileUploadSearch, "");

const uploadBtnSearch = `                  <label className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Connections.csv
                    <input 
                      type="file" 
                      accept=".csv" 
                      className="hidden" 
                      onChange={handleFileUpload} 
                    />
                  </label>`;

const uploadBtnReplace = `                  <button 
                    onClick={() => setShowNetworkModal(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2 w-full sm:w-auto"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Connections.csv
                  </button>
                  <TeamNetworkModal 
                    open={showNetworkModal} 
                    onClose={() => setShowNetworkModal(false)}
                    onConnectionsUpdated={setConnections}
                  />`;

code = code.replace(uploadBtnSearch, uploadBtnReplace);

const statusSearch = `                  {uploadStatus && (
                    <div className="mt-4 p-3 bg-blue-50 text-blue-700 text-xs rounded-lg flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {uploadStatus}
                    </div>
                  )}`;
code = code.replace(statusSearch, "");

// Remove unused state
code = code.replace("  const [uploadStatus, setUploadStatus] = useState('');", "");

fs.writeFileSync(file, code);
