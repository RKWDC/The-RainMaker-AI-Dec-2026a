const fs = require('fs');
const file = 'server.ts';
let code = fs.readFileSync(file, 'utf8');

const targetContent = `      let prompt = \`\`;`;

const replaceContent = `      let prompt = \`\`;
      
      let warmContext = \`\`;
      if (outreachMode === 'warm' && Array.isArray(warmPaths) && warmPaths.length > 0) {
        warmContext = \`
CRITICAL: The user has requested a WARM REFERRAL STRATEGY. 
Instead of a cold pitch, design this 5-touch sequence to leverage the following shared LinkedIn connections (1st-degree connections) to get a warm introduction to the decision maker.
Shared Connections Available:
\${warmPaths.map(wp => \`- \${wp.fullName} (\${wp.position} at \${wp.company})\`).join('\\n')}

In Touch 1, write a personalized referral request to one of these shared connections. In subsequent touches, handle follow-ups or pivot to asking a different connection if the first doesn't respond.
\`;
      }
`;

if (code.includes(targetContent)) {
  code = code.replace(targetContent, replaceContent);
  fs.writeFileSync(file, code);
  console.log("Success warmContext injection");
} else {
  console.log("Failed warmContext injection");
}
