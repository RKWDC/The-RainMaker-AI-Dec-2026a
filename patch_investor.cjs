const fs = require('fs');
const file = './src/pages/InvestorDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

// Replace `export default function InvestorDatabase() {`
// with:
// `function InvestorDatabaseContent() {`
// And add the new `InvestorDatabase` default export at the end.

const search = `export default function InvestorDatabase() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <CustomerAccountDatabase />;
  }`;

const replace = `function InvestorDatabaseContent() {`;

code = code.replace(search, replace);

code += `\n\nexport default function InvestorDatabase() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <CustomerAccountDatabase />;
  }
  return <InvestorDatabaseContent />;
}\n`;

fs.writeFileSync(file, code);
