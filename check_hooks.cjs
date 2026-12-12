const fs = require('fs');
const path = require('path');

const hooks = ['useState', 'useMemo', 'useCallback', 'useRef', 'useContext'];

function walk(dir) {
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      if (!file.includes('node_modules') && !file.includes('dist')) {
        walk(file);
      }
    } else {
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        const content = fs.readFileSync(file, 'utf8');
        for (const hook of hooks) {
            if (content.includes(hook + '(') && !content.includes('React.' + hook)) {
                if (!content.includes(hook + ' } from') && !content.includes(hook + ',') && !content.includes(', ' + hook)) {
                    console.log("Missing import for", hook, "in:", file);
                }
            }
        }
      }
    }
  });
}

walk('./src');
