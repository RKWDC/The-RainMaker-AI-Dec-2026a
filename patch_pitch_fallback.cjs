const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

const pitchSearch = `                      "{selectedAccount.aiPitchAngle || 'Lead with compliance latency reduction and automated verification guarantees.'}"`;
const pitchReplace = `                      "{selectedAccount.aiPitchAngle || scoresMap.get(selectedAccount.id)?.suggestedHook || 'Lead with compliance latency reduction and automated verification guarantees.'}"`;
code = code.replace(pitchSearch, pitchReplace);

fs.writeFileSync(file, code);
