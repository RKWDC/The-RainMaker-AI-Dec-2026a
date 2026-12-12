const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

const overviewSearch = `                        {/* Breakdown Bars */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[10px] text-slate-400">Industry Fit</span>
                            <div className="font-bold text-slate-800 mt-0.5">{score?.industryScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[10px] text-slate-400">Scale / Headcount</span>
                            <div className="font-bold text-slate-800 mt-0.5">{score?.headcountScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[10px] text-slate-400">Tech Compatibility</span>
                            <div className="font-bold text-slate-800 mt-0.5">{score?.techStackScore || 0}%</div>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-slate-200">
                            <span className="text-[10px] text-slate-400">Signals / Urgency</span>
                            <div className="font-bold text-slate-800 mt-0.5">{score?.signalsScore || 0}%</div>
                          </div>
                        </div>
                        {/* Strengths & Gaps */}
                        <div className="space-y-2 pt-2">
                          {score?.strengths.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{s}</span>
                            </div>
                          ))}
                          {score?.gaps.map((g, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-slate-500">
                              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{g}</span>
                            </div>
                          ))}
                        </div>
                      </div>`;

const overviewReplace = `                        {/* Breakdown Bars */}
                        <div className="space-y-2 pt-2">
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-600">Industry & Vertical Match</span>
                              <span className="font-bold text-slate-800">{score?.industryScore || 0}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full transition-all"
                                style={{ width: \`\${score?.industryScore || 0}%\` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-600">Headcount & Scale Match</span>
                              <span className="font-bold text-slate-800">{score?.headcountScore || 0}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full transition-all"
                                style={{ width: \`\${score?.headcountScore || 0}%\` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-600">Tech Stack Compatibility</span>
                              <span className="font-bold text-slate-800">{score?.techStackScore || 0}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full transition-all"
                                style={{ width: \`\${score?.techStackScore || 0}%\` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-600">Deal Size & ACV Alignment</span>
                              <span className="font-bold text-slate-800">{score?.dealSizeScore || 0}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full transition-all"
                                style={{ width: \`\${score?.dealSizeScore || 0}%\` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-600">Buying Intent Signals & Urgency</span>
                              <span className="font-bold text-slate-800">{score?.signalsScore || 0}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full transition-all"
                                style={{ width: \`\${score?.signalsScore || 0}%\` }}
                              />
                            </div>
                          </div>
                        </div>
                        {/* Strengths & Gaps */}
                        <div className="space-y-2 pt-4">
                          {score?.hardDisqualifiers?.map((d, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-rose-600 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{d}</span>
                            </div>
                          ))}
                          {score?.strengths?.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{s}</span>
                            </div>
                          ))}
                          {score?.gaps?.map((g, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-slate-500">
                              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{g}</span>
                            </div>
                          ))}
                        </div>
                        
                        {/* Recommended Approach */}
                        <div className="pt-2 border-t border-slate-200 mt-4">
                          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">Recommended Approach</h4>
                          {!isB2CEntity(selectedAccount) && score?.recommendedPersona && (
                            <div className="text-xs text-slate-700 mb-2">
                              <span className="font-semibold">Target Persona:</span> {score.recommendedPersona}
                            </div>
                          )}
                          {score?.suggestedHook && (
                            <div className="text-xs text-slate-700 italic mb-4">
                              "{score.suggestedHook}"
                            </div>
                          )}
                          <button
                            onClick={() => setDrawerTab('copilot')}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-xl font-medium flex items-center justify-center gap-2 w-full transition-colors"
                          >
                            <Wand2 className="w-4 h-4" />
                            Open Sales Copilot
                          </button>
                        </div>
                        
                        <div className="text-[10px] text-slate-400 pt-2 text-center">
                          Scores are calculated against your ICP. <Link to="/onboarding" className="text-blue-500 hover:underline">Edit ICP criteria</Link>
                        </div>
                      </div>`;

code = code.replace(overviewSearch, overviewReplace);
fs.writeFileSync(file, code);
