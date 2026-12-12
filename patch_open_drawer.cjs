const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

// Add hideDisqualified state
code = code.replace(
  "const [onlyWithSignals, setOnlyWithSignals] = useState<boolean>(false);",
  "const [onlyWithSignals, setOnlyWithSignals] = useState<boolean>(false);\n  const [hideDisqualified, setHideDisqualified] = useState<boolean>(false);"
);

// Add openAccountDrawer helper
code = code.replace(
  "  const handleSaveNotes = () => {",
  "  const openAccountDrawer = (account: CustomerAccount, tab: 'overview' | 'personas' | 'signals' | 'gtm' | 'copilot' = 'overview') => {\n    setSelectedAccount(account);\n    setAccountNotes(account.notes || '');\n    setDrawerTab(tab);\n  };\n\n  const handleSaveNotes = () => {"
);

fs.writeFileSync(file, code);
