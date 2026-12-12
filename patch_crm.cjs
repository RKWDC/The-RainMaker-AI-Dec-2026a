const fs = require('fs');
const file = './src/pages/CRM.tsx';
let code = fs.readFileSync(file, 'utf8');

// 1. Rename CRMContent -> FundraisingCRM
code = code.replace("function CRMContent() {", "function FundraisingCRM() {");

// 2. Add TeamNetworkModal import
if (!code.includes('TeamNetworkModal')) {
  code = code.replace(
    "import LinkedInNetworkManager from '../components/LinkedInNetworkManager';",
    "import LinkedInNetworkManager from '../components/LinkedInNetworkManager';\nimport TeamNetworkModal from '../components/TeamNetworkModal';"
  );
}

// 3. Remove CRM default export that's currently there (added in a previous step) and replace with new one.
const oldExportSearch = `export default function CRM() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <CustomerSalesPipeline />;
  }
  return <CRMContent />;
}`;

const oldExportReplace = `export default function CRM() {
  const { isCustomerMode } = useWorkspaceMode();
  return isCustomerMode ? <CustomerSalesPipeline /> : <FundraisingCRM />;
}`;

code = code.replace(oldExportSearch, oldExportReplace);

// 4. Update OutreachCopilot empty state to use TeamNetworkModal
// First, find OutreachCopilot and add the modal state
const copilotSearch = `function OutreachCopilot({ investor, onClose }: { investor: Investor, onClose: () => void }) {
  const { user } = useAuth();
  const { activeCompany: company } = useCompany();`;

const copilotReplace = `function OutreachCopilot({ investor, onClose }: { investor: Investor, onClose: () => void }) {
  const { user } = useAuth();
  const { activeCompany: company } = useCompany();
  const [showNetworkModal, setShowNetworkModal] = useState(false);`;

code = code.replace(copilotSearch, copilotReplace);

fs.writeFileSync(file, code);
