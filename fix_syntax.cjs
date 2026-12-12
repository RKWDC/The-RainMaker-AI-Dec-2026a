const fs = require('fs');

let serverCode = fs.readFileSync('server.ts', 'utf8');

// The issue is likely hanging curly braces or syntax errors from regex replacements.
// Let's just fix the `config` blocks.

serverCode = serverCode.replace(/\/\/ responseSchema removed for googleSearch compatibility\s*\}\s*\}/g, '// responseSchema removed for googleSearch compatibility\n        }');

fs.writeFileSync('server.ts', serverCode);
