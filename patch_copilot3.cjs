const fs = require('fs');
const file = './src/components/customer/CustomerSalesCopilot.tsx';
let code = fs.readFileSync(file, 'utf8');

const typePropsSearch = `  companyValueProp?: string;\n}`;
const typePropsReplace = `  companyValueProp?: string;\n  myCompanyName?: string;\n}`;
code = code.replace(typePropsSearch, typePropsReplace);

const fnSearch = `export function CustomerSalesCopilot({ entity, gtmModel, onClose, companyValueProp }: CustomerSalesCopilotProps) {`;
const fnReplace = `export const isB2CEntity = (e: any) => e?.gtmModel === 'B2C' || e?.isB2C === true || e?.type === 'B2C';\n\nexport function CustomerSalesCopilot({ entity, gtmModel, onClose, companyValueProp, myCompanyName }: CustomerSalesCopilotProps) {`;
code = code.replace(fnSearch, fnReplace);

const modeSearch = `  const activeMode = (entity as any).type;`;
const modeReplace = `  const activeMode = isB2CEntity(entity) ? 'B2C' : 'B2B';`;
code = code.replace(modeSearch, modeReplace);

fs.writeFileSync(file, code);
