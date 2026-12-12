const fs = require('fs');
const file = 'server.ts';
let code = fs.readFileSync(file, 'utf8');

const targetContent = `      const { 
        gtmModel, 
        targetEntity, 
        companyValueProp, 
        myCompany 
      } = req.body;`;

const replaceContent = `      const { 
        gtmModel, 
        targetEntity, 
        companyValueProp, 
        myCompany,
        outreachMode,
        warmPaths
      } = req.body;`;

if (code.includes(targetContent)) {
  code = code.replace(targetContent, replaceContent);
  fs.writeFileSync(file, code);
  console.log("Success var extraction");
} else {
  console.log("Failed to extract vars");
}

