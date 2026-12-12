const fs = require('fs');
const code = fs.readFileSync('src/components/Sidebar.tsx', 'utf8');
const lines = code.split('\n');
const idx = lines.findIndex(l => l.includes('Workspace Mode Switcher'));
console.log(lines.slice(Math.max(0, idx - 10), Math.min(lines.length, idx + 20)).join('\n'));
