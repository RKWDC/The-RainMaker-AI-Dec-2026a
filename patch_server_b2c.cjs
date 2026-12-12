const fs = require('fs');
const file = './server.ts';
let code = fs.readFileSync(file, 'utf8');

const oldB2CPrompt = `      if (gtmModel === 'B2C') {
        prompt = \`You are an elite Consumer Marketing & Growth Strategist.
Create a high-converting, 5-touch direct-to-consumer outreach sequence targeting a consumer segment.

Our Brand: \${myCompany || 'Our Brand'}
Value Proposition: "\${companyValueProp || 'Premium consumer experience.'}"

Consumer Persona Details:
Name/Segment: \${targetEntity.name}
Demographics: \${targetEntity.ageRange || 'Unknown'} | \${targetEntity.location || 'Unknown'}
Affinities: \${(targetEntity.affinities || []).join(', ')}
Acquisition Channels: \${(targetEntity.acquisitionChannels || []).join(', ')}
Buying Triggers: \${(targetEntity.buyingTriggers || []).join(', ')}

Generate a JSON object containing the exact copy for a 5-touch multi-channel B2C sequence:
{
  "touch1": {
    "channel": "e.g., Promo Email or Instagram DM",
    "subject": "Compelling subject line (if email)",
    "body": "The initial outreach. Hook them based on their affinities and triggers. Keep it punchy."
  },`;

const newB2CPrompt = `      if (gtmModel === 'B2C') {
        
        const hasAffinities = Array.isArray(targetEntity.affinities) && targetEntity.affinities.length > 0;
        const hasB2CTriggers = Array.isArray(targetEntity.buyingTriggers) && targetEntity.buyingTriggers.length > 0;
        
        prompt = \`You are an elite Consumer Marketing & Growth Strategist.
Create a high-converting, 5-touch direct-to-consumer outreach sequence targeting a consumer segment.

Our Brand: \${myCompany || 'Our Brand'}
Value Proposition: "\${companyValueProp || 'Premium consumer experience.'}"

Consumer Persona Details:
Name/Segment: \${targetEntity.name}
Demographics: \${targetEntity.ageRange || 'General demographic'} | \${targetEntity.location || 'General location'}
\${hasAffinities ? \`Target Affinities: \${targetEntity.affinities.join(', ')}\` : \`Lifestyle Context: General consumer lifestyle interests aligned with \${targetEntity.name}.\`}
Acquisition Channels: \${(targetEntity.acquisitionChannels || []).join(', ')}
\${hasB2CTriggers ? \`Behavioral Buying Triggers: \${targetEntity.buyingTriggers.join(', ')}\` : \`Market Context: Broad seasonal or demographic purchasing trends.\`}

CRITICAL INSTRUCTIONS:
Explicitly weave the specific data points above into the 5-step sequence and email copy.
- In Touch 1, you MUST lead with their specific "Behavioral Buying Triggers" (if present, otherwise reference broader market/seasonal trends).
- Throughout the sequence, appeal directly to their "Target Affinities" (if present, otherwise reference general consumer lifestyle benefits).

Generate a JSON object containing the exact copy for a 5-touch multi-channel B2C sequence:
{
  "touch1": {
    "channel": "e.g., Promo Email or Instagram DM",
    "subject": "Compelling subject line (if email)",
    "body": "The initial outreach. Hook them based on their affinities and triggers. Keep it punchy."
  },`;

code = code.replace(oldB2CPrompt, newB2CPrompt);
fs.writeFileSync(file, code);
