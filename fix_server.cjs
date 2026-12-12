const fs = require('fs');

let serverCode = fs.readFileSync('server.ts', 'utf8');

// For enrich-investor
serverCode = serverCode.replace(
  'Make sure it\'s valid JSON.`,',
  'Make sure it\'s valid JSON. Return ONLY a valid JSON object without any markdown formatting.`,',
);
serverCode = serverCode.replace(
  /responseMimeType:\s*"application\/json"/g,
  '// responseMimeType removed for googleSearch compatibility'
);
serverCode = serverCode.replace(
  /responseSchema:[\s\S]*?\n\s*\}\n/g,
  '// responseSchema removed for googleSearch compatibility\n'
);

// Specifically for discover-investors
serverCode = serverCode.replace(
  'Make sure it\'s a valid JSON array.`,',
  'Make sure it\'s a valid JSON array. Return ONLY a valid JSON array without any markdown formatting.`,',
);

// Specifically for research-investor
serverCode = serverCode.replace(
  'Return a JSON object with the updated or missing fields. If the current data is accurate, you can keep it, but try to fill in any missing information like website or check sizes.`,',
  'Return ONLY a valid JSON object with the updated or missing fields without any markdown formatting. If the current data is accurate, you can keep it, but try to fill in any missing information like website or check sizes.`,',
);

// Specifically for research-announcement
serverCode = serverCode.replace(
  'tag.`,',
  'tag. Return ONLY a valid JSON object without any markdown formatting.`,',
);

// Specifically for outreach-strategy
serverCode = serverCode.replace(
  'linkedInDM: A short, professional LinkedIn connection request message or DM draft.\n        `,',
  'linkedInDM: A short, professional LinkedIn connection request message or DM draft.\n        \nReturn ONLY a valid JSON object without any markdown formatting.`,',
);

fs.writeFileSync('server.ts', serverCode);
