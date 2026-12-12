const fs = require('fs');

let content = fs.readFileSync('src/components/customer/CustomerAccountDatabase.tsx', 'utf-8');

const oldFunc = `  const handleExportCSV = () => {
    const headers = ['Account Name', 'Domain', 'Industry', 'Headcount', 'HQ', 'ICP Score', 'Est ACV', 'Pipeline Stage', 'Primary Persona', 'Key Contacts', 'Tech Stack'];
    const rows = filteredAccounts.map(a => {
      const score = scoresMap.get(a.id);
      return [
        \`"\${a.name}"\`,
        \`"\${a.domain}"\`,
        \`"\${a.industry}"\`,
        \`"\${a.employeeCount}"\`,
        \`"\${a.headquarters}"\`,
        score?.overallScore || 0,
        a.estimatedACV,
        \`"\${a.pipelineStage || 'Lead'}"\`,
        \`"\${score?.recommendedPersona || 'Engineering'}"\`,
        \`"\${a.contacts?.map(c => \`\${c.name} (\${c.title})\`).join('; ') || ''}"\`,
        \`"\${a.techStack?.join(', ') || ''}"\`,
      ].join(',');
    });
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', \`customer_accounts_icp_export_\${new Date().toISOString().slice(0, 10)}.csv\`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };`;

const newFunc = `  const handleExportCSV = () => {
    let headers: string[];
    let rows: string[];

    if (activeView === 'B2C') {
      headers = [
        'Consumer/Segment Name',
        'Age Range',
        'Location',
        'Income Bracket',
        'Fit Score',
        'Target AOV',
        'Target LTV',
        'Primary Affinities',
        'Acquisition Channels',
        'Behavioral Signals',
        'Pipeline Stage'
      ];
      
      rows = filteredAccounts.map(a => {
        const score = scoresMap.get(a.id);
        const b2c = a as any;
        return [
          \`"\${a.name || ''}"\`,
          \`"\${b2c.ageRange || ''}"\`,
          \`"\${b2c.location || b2c.headquarters || ''}"\`,
          \`"\${b2c.incomeBracket || ''}"\`,
          score?.overallScore || 0,
          b2c.targetAOV || 0,
          b2c.targetLTV || 0,
          \`"\${(b2c.affinities || []).join('; ')}"\`,
          \`"\${(b2c.acquisitionChannels || []).join('; ')}"\`,
          \`"\${a.signals?.length || 0} signals"\`,
          \`"\${a.pipelineStage || 'Lead'}"\`
        ].join(',');
      });
    } else {
      headers = [
        'Account Name', 'Domain', 'Industry', 'Headcount', 'HQ', 'ICP Score', 
        'Est ACV', 'Pipeline Stage', 'Primary Persona', 'Key Contacts', 'Tech Stack'
      ];
      rows = filteredAccounts.map(a => {
        const score = scoresMap.get(a.id);
        const b2b = a as any;
        return [
          \`"\${a.name || ''}"\`,
          \`"\${b2b.domain || ''}"\`,
          \`"\${b2b.industry || ''}"\`,
          \`"\${b2b.employeeCount || ''}"\`,
          \`"\${b2b.headquarters || ''}"\`,
          score?.overallScore || 0,
          b2b.estimatedACV || 0,
          \`"\${a.pipelineStage || 'Lead'}"\`,
          \`"\${score?.recommendedPersona || 'Engineering'}"\`,
          \`"\${a.contacts?.map((c: any) => \`\${c.name} (\${c.title})\`).join('; ') || ''}"\`,
          \`"\${(b2b.techStack || []).join('; ')}"\`,
        ].join(',');
      });
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', \`\${activeView === 'B2C' ? 'b2c_consumers' : 'b2b_accounts'}_export_\${new Date().toISOString().slice(0, 10)}.csv\`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };`;

const newContent = content.replace(oldFunc, newFunc);
if (newContent === content) {
    console.error("Replacement failed - string didn't match.");
} else {
    fs.writeFileSync('src/components/customer/CustomerAccountDatabase.tsx', newContent);
    console.log("Replaced successfully.");
}
