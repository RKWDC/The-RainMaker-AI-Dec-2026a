const fs = require('fs');
let obCode = fs.readFileSync('src/pages/Onboarding.tsx', 'utf-8');
// Fix the React key prop error if it's there
obCode = obCode.replace(/key=\{activeCompany\?\.id \|\| 'new'\}/g, "");
fs.writeFileSync('src/pages/Onboarding.tsx', obCode);
console.log('Fixed Onboarding key');
