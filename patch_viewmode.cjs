const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

const tableEndSearch = `        </div>
      ) : (
        /* Grid View */`;
const tableEndReplace = `        </div>
      ) : viewMode === 'grid' ? (
        /* Grid View */`;
code = code.replace(tableEndSearch, tableEndReplace);

const gridEndSearch = `          })}
        </div>
      )}`;
const gridEndReplace = `          })}
        </div>
      ) : (
        /* Matrix View */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 text-slate-700 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-3 text-center">Overall Fit</th>
                  <th className="py-3 px-3 text-center">Industry</th>
                  <th className="py-3 px-3 text-center">Headcount</th>
                  <th className="py-3 px-3 text-center">Tech Stack</th>
                  <th className="py-3 px-3 text-center">Deal Size (ACV)</th>
                  <th className="py-3 px-3 text-center">Buying Signals</th>
                  {activeView === 'B2B' && <th className="py-3 px-3">Target Persona</th>}
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={activeView === 'B2B' ? 9 : 8} className="py-12 text-center">
                      <LayoutGrid className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                      <h3 className="text-sm font-semibold text-slate-900 mb-1">No matches found</h3>
                      <p className="text-xs text-slate-500">Try adjusting your filters or search terms.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyWithSignals(false);
                          setHideDisqualified(false);
                          setSearchTerm('');
                          setSelectedIndustries([]);
                          setMinScoreFilter(0);
                        }}
                        className="mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map(account => {
                    const score = scoresMap.get(account.id);
                    const overall = score?.overallScore || 0;
                    return (
                      <tr 
                        key={account.id}
                        onClick={() => openAccountDrawer(account, 'overview')}
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            {account.name}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {activeView === 'B2C' ? (account as any).affinities?.[0] : (account as any).industry}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={\`px-2 py-0.5 rounded-full text-[10px] font-bold border \${
                            overall >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 
                            overall >= 60 ? 'bg-amber-50 text-amber-700 border-amber-300' :
                            'bg-slate-50 text-slate-700 border-slate-300'
                          }\`}>
                            {overall}%
                          </span>
                          <div className="text-[10px] text-slate-500 mt-1 font-medium">{score?.matchTier}</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.industryScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.headcountScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.techStackScore}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.dealSizeScore || 0}%</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="font-bold text-slate-700">{score?.signalsScore}%</div>
                        </td>
                        {activeView === 'B2B' && (
                          <td className="py-3 px-3 text-[10px] text-slate-500">
                            {score?.recommendedPersona || '-'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAccountDrawer(account, 'overview');
                            }}
                            className="text-xs text-blue-600 hover:text-blue-800 font-semibold"
                          >
                            View Diagnostic
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}`;
code = code.replace(gridEndSearch, gridEndReplace);

fs.writeFileSync(file, code);
