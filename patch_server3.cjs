const fs = require('fs');
const file = 'server.ts';
let code = fs.readFileSync(file, 'utf8');

const targetContent1 = `prompt = \`You are an elite Consumer Marketing & Growth Strategist.
Create a high-converting, 5-touch direct-to-consumer outreach sequence targeting a consumer segment.`;
const replaceContent1 = `prompt = \`You are an elite Consumer Marketing & Growth Strategist.
Create a high-converting, 5-touch direct-to-consumer outreach sequence targeting a consumer segment.\${warmContext}`;

const targetContent2 = `prompt = \`You are an elite enterprise B2B Account Executive.
Create a high-converting, 5-touch cold outreach sequence targeting \${targetEntity.name}, a company in the \${targetEntity.industry} sector.`;
const replaceContent2 = `prompt = \`You are an elite enterprise B2B Account Executive.
Create a high-converting, 5-touch cold outreach sequence targeting \${targetEntity.name}, a company in the \${targetEntity.industry} sector.\${warmContext}`;

if (code.includes(targetContent1)) {
  code = code.replace(targetContent1, replaceContent1);
}
if (code.includes(targetContent2)) {
  code = code.replace(targetContent2, replaceContent2);
  fs.writeFileSync(file, code);
  console.log("Success B2B/B2C prompt patching");
} else {
  console.log("Failed B2B/B2C prompt patching");
}
