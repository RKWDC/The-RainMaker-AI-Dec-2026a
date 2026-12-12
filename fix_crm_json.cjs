const fs = require('fs');

let crmCode = fs.readFileSync('src/pages/CRM.tsx', 'utf8');

crmCode = crmCode.replace(
  /const parsed = typeof data\.result === 'string' \? JSON\.parse\(data\.result\.replace\(\/```json\/g, ''\)\.replace\(\/```\/g, ''\)\) : data\.result;/g,
  `let cleanJson = data.result;
          if (typeof data.result === 'string') {
            const match = data.result.match(/\\{[\\s\\S]*\\}/);
            cleanJson = match ? match[0] : data.result;
          }
          const parsed = typeof data.result === 'string' ? JSON.parse(cleanJson) : data.result;`
);

fs.writeFileSync('src/pages/CRM.tsx', crmCode);
