const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

code = code.replace(
  /onClick=\{\(\) => \{\n\s*setSelectedAccount\(account\);\n\s*setAccountNotes\(account\.notes \|\| ''\);\n\s*\}\}/g,
  "onClick={() => openAccountDrawer(account, 'overview')}"
);

code = code.replace(
  /onClick=\{\(e\) => \{\n\s*e\.stopPropagation\(\);\n\s*setSelectedAccount\(account\);\n\s*setDrawerTab\('copilot'\);\n\s*\}\}/g,
  "onClick={(e) => {\n                              e.stopPropagation();\n                              openAccountDrawer(account, 'copilot');\n                            }}"
);

fs.writeFileSync(file, code);
