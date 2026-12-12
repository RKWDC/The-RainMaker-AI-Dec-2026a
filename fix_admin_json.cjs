const fs = require('fs');

let adminCode = fs.readFileSync('src/pages/Admin.tsx', 'utf8');

adminCode = adminCode.replace(
  /const cleanJson = data.result.replace\(\/```json\/g, ''\).replace\(\/```\/g, ''\);/g,
  `const jsonMatch = data.result.match(/\\{[\\s\\S]*\\}/);
        const cleanJson = jsonMatch ? jsonMatch[0] : data.result;`
);

fs.writeFileSync('src/pages/Admin.tsx', adminCode);
