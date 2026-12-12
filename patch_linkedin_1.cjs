const fs = require('fs');
const file = './src/components/LinkedInNetworkManager.tsx';
let code = fs.readFileSync(file, 'utf8');

// 1. Export LinkedInIcon
code = code.replace(
  "function LinkedInIcon({ className = \"w-4 h-4\" }: { className?: string }) {",
  "export function LinkedInIcon({ className = \"w-4 h-4\" }: { className?: string }) {"
);

// 2. Add useWorkspaceMode import
if (!code.includes('useWorkspaceMode')) {
  code = code.replace(
    "import { logAuditEvent } from '../lib/auditLogger';",
    "import { logAuditEvent } from '../lib/auditLogger';\nimport { useWorkspaceMode } from '../lib/workspaceModeContext';"
  );
}

// 3. Add errorBanner state and clearConfirm state
code = code.replace(
  "  const [successBanner, setSuccessBanner] = useState<{message: string, count: number, name: string} | null>(null);",
  "  const [successBanner, setSuccessBanner] = useState<{message: string, count: number, name: string} | null>(null);\n  const [errorBanner, setErrorBanner] = useState<{message: string} | null>(null);\n  const [showClearConfirm, setShowClearConfirm] = useState(false);\n  const { isCustomerMode } = useWorkspaceMode();"
);

// 4. Update Header Copy
const headerSearch = `<div className="flex-1">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              Upload & Attribute Team Connections for Warm Intros
            </h2>
          </div>`;
const headerReplace = `<div className="flex-1">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              Upload & Attribute Team Connections for Warm Intros
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Shared across Capital Compass and Customer Compass. Upload once and both workspaces use it.
              {isCustomerMode 
                ? " Matched against target accounts and buyers for warm intros." 
                : " Matched against investors and fund partners for warm intros."}
            </p>
          </div>`;
code = code.replace(headerSearch, headerReplace);

// 5. Replace "Covered Funds & Institutions" -> "Companies Covered"
code = code.replace("Covered Funds & Institutions", "Companies Covered");
code = code.replace("unique firms", "unique companies");
code = code.replace("Upload to Capital Compass under Colleague's Name", "Upload Under the Colleague's Name");

// 6. Fix handleConnectOAuth alert
const popupSearch = `    if (!popup) {
      alert('Please allow popups for this browser tab to complete LinkedIn verification.');
      setAuthenticating(false);
    }`;
const popupReplace = `    if (!popup) {
      setErrorBanner({ message: 'Please allow popups for this browser tab to complete LinkedIn verification.' });
      setAuthenticating(false);
    }`;
code = code.replace(popupSearch, popupReplace);

// 7. Fix handleFileUpload CSV parse alert
const parseSearch = `    } catch (err: any) {
      alert(err.message || 'Failed to parse CSV file. Please verify this is LinkedIn\\'s official Connections.csv export.');
    }`;
const parseReplace = `    } catch (err: any) {
      setErrorBanner({ message: err.message || 'Failed to parse CSV file. Please verify this is LinkedIn\\'s official Connections.csv export.' });
    }`;
code = code.replace(parseSearch, parseReplace);

// 8. Fix export alert
const exportSearch = `    if (filtered.length === 0) {
      alert('No connections to export.');
      return;
    }`;
const exportReplace = `    if (filtered.length === 0) {
      setErrorBanner({ message: 'No connections to export.' });
      return;
    }`;
code = code.replace(exportSearch, exportReplace);

// 9. Fix handleClearAll confirm
const clearSearch = `  const handleClearAll = async () => {
    if (!user) return;
    if (!confirm('Are you sure you want to remove all imported LinkedIn connections across all team members?')) return;
    setLoading(true);
    await persistLinkedInConnections(user.uid, []);
    setConnections([]);
    if (onConnectionsUpdated) onConnectionsUpdated([]);
    setLoading(false);
  };`;
const clearReplace = `  const handleClearAll = async () => {
    if (!user) return;
    setLoading(true);
    await persistLinkedInConnections(user.uid, []);
    setConnections([]);
    if (onConnectionsUpdated) onConnectionsUpdated([]);
    setLoading(false);
    setShowClearConfirm(false);
  };`;
code = code.replace(clearSearch, clearReplace);

fs.writeFileSync(file, code);
