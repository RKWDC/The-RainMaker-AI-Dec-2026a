const fs = require('fs');
const file = './src/pages/Discovery.tsx';
let code = fs.readFileSync(file, 'utf8');

const search = `export default function Discovery() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <Navigate to="/database" replace />;
  }`;

const replace = `function DiscoveryContent() {`;

code = code.replace(search, replace);

code += `\n\nexport default function Discovery() {
  const { isCustomerMode } = useWorkspaceMode();

  if (isCustomerMode) {
    return <Navigate to="/database" replace />;
  }
  return <DiscoveryContent />;
}\n`;

fs.writeFileSync(file, code);
