const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

code = code.replace(
  "import { CustomerSalesCopilot } from './CustomerSalesCopilot';",
  "import { CustomerSalesCopilot, isB2CEntity } from './CustomerSalesCopilot';"
);

code = code.replace(
  "companyValueProp={company?.valueProposition}",
  "myCompanyName={company?.name}\n                    companyValueProp={isB2CEntity(selectedAccount) ? company?.icp?.b2cValueProposition : (company?.icp?.coreValueProposition || company?.oneLineDescription)}"
);

fs.writeFileSync(file, code);
