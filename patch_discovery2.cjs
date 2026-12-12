const fs = require('fs');
const file = './src/pages/Discovery.tsx';
let code = fs.readFileSync(file, 'utf8');

if (!code.includes('Navigate')) {
  code = code.replace("import { Link } from 'react-router';", "import { Link, Navigate } from 'react-router';");
}

code = code.replace(
  "  if (isCustomerMode) {\n    return <CustomerMatchEngine />;\n  }",
  "  if (isCustomerMode) {\n    return <Navigate to=\"/database\" replace />;\n  }"
);

fs.writeFileSync(file, code);
