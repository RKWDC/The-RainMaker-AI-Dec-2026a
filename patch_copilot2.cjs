const fs = require('fs');
const file = './src/components/customer/CustomerSalesCopilot.tsx';
let code = fs.readFileSync(file, 'utf8');

code = code.replace(
  "myCompany: 'Customer Compass Demo'",
  "myCompany: myCompanyName || 'Our Company'"
);

fs.writeFileSync(file, code);
