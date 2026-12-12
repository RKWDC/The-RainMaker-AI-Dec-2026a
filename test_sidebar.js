const fs = require('fs');
const code = fs.readFileSync('src/components/Sidebar.tsx', 'utf8');
if (code.includes('isAdmin') && code.indexOf('Workspace Mode Switcher') > -1) {
  const lines = code.split('\n');
  const idx = lines.findIndex(l => l.includes('Workspace Mode Switcher'));
  console.log("Found at line:", idx + 1);
  console.log(lines.slice(idx - 5, idx + 5).join('\n'));
}
