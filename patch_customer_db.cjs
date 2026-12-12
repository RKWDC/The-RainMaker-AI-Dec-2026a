const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

code = code.replace(
  "const [drawerTab, setDrawerTab] = useState<'overview' | 'personas' | 'signals' | 'gtm'>('overview');",
  "const [drawerTab, setDrawerTab] = useState<'overview' | 'personas' | 'signals' | 'gtm' | 'copilot'>('overview');"
);

code = code.replace(
  `              <button
                type="button"
                onClick={() => setDrawerTab('gtm')}
                className={\`py-3 px-3 text-xs font-bold border-b-2 transition-colors \${
                  drawerTab === 'gtm'
                    ? 'border-emerald-600 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }\`}
              >
                AI Outbound Pitch & Brief
              </button>`,
  `              <button
                type="button"
                onClick={() => setDrawerTab('gtm')}
                className={\`py-3 px-3 text-xs font-bold border-b-2 transition-colors \${
                  drawerTab === 'gtm'
                    ? 'border-emerald-600 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }\`}
              >
                AI Outbound Pitch & Brief
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('copilot')}
                className={\`py-3 px-3 text-xs font-bold border-b-2 transition-colors \${
                  drawerTab === 'copilot'
                    ? 'border-blue-600 text-blue-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }\`}
              >
                <span className="flex items-center gap-1.5"><Wand2 className="w-3.5 h-3.5" /> Sales Copilot</span>
              </button>`
);

// Replace setActiveCopilotAccount usages to use the drawer instead
code = code.replace(
  `                              setActiveCopilotAccount(account);`,
  `                              setSelectedAccount(account);
                              setDrawerTab('copilot');`
);

code = code.replace(
  `                        setActiveCopilotAccount(account);`,
  `                        setSelectedAccount(account);
                        setDrawerTab('copilot');`
);

// We should remove the standalone Sales Copilot Modal from CustomerAccountDatabase
code = code.replace(
  `      {/* Sales Outreach Copilot Modal */}
      {activeCopilotAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <CustomerSalesCopilot 
              entity={activeCopilotAccount} 
              gtmModel={gtmModel}
              companyValueProp={company?.valueProposition}
              onClose={() => setActiveCopilotAccount(null)}
            />
          </div>
        </div>
      )}`,
  ``
);

code = code.replace(
  `  const [activeCopilotAccount, setActiveCopilotAccount] = useState<CustomerAccount | null>(null);`,
  ``
);

// Now we insert the Sales Copilot into the drawerTab rendering section.
const drawerRenderEnd = `                  </div>
                </div>
              )}`;

const copilotRender = `                  </div>
                </div>
              )}
              {drawerTab === 'copilot' && (
                <div className="p-1 -mx-6 -my-6 bg-white min-h-[500px]">
                  <CustomerSalesCopilot 
                    entity={selectedAccount} 
                    gtmModel={gtmModel}
                    companyValueProp={company?.valueProposition}
                    onClose={() => setDrawerTab('overview')}
                  />
                </div>
              )}`;

code = code.replace(drawerRenderEnd, copilotRender);

fs.writeFileSync(file, code);
