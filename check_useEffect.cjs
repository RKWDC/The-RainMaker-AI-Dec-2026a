const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      if (!file.includes('node_modules') && !file.includes('dist')) {
        results = results.concat(walk(file));
      }
    } else {
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('useEffect') && !content.includes('React.useEffect')) {
          if (!content.includes('useEffect } from') && !content.includes('useEffect,') && !content.includes(', useEffect')) {
              console.log("Missing import in:", file);
          }
        }
      }
    }
  });
  return results;
}

walk('./src');
