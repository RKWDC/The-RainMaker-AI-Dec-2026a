const fs = require('fs');
const file = './src/components/customer/CustomerSalesCopilot.tsx';
let code = fs.readFileSync(file, 'utf8');

const endOfB2BContacts = `                    <div className="bg-slate-800/40 border border-slate-700 rounded-lg p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-blue-400" />
                        Direct Dial Probability
                      </div>
                      <span className="font-bold text-emerald-400">High (Enriched)</span>
                    </div>
                  </div>`;

const newB2BInsights = `                    <div className="bg-slate-800/40 border border-slate-700 rounded-lg p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-blue-400" />
                        Direct Dial Probability
                      </div>
                      <span className="font-bold text-emerald-400">High (Enriched)</span>
                    </div>
                  </div>
                  
                  {/* Intelligence Requirements Blocks */}
                  {(b2bEntity.techStack?.length > 0 || b2bEntity.signals?.length > 0 || b2bEntity.painPoints?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                      {b2bEntity.techStack?.length > 0 && (
                        <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700">
                          <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-2">Tech Stack Overlaps</div>
                          <div className="flex flex-wrap gap-1.5">
                            {b2bEntity.techStack.map((tech, idx) => (
                              <span key={idx} className="bg-slate-900 text-slate-300 border border-slate-700 px-2 py-0.5 rounded text-[10px] font-medium">
                                {tech}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {b2bEntity.signals?.length > 0 && (
                        <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700">
                          <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-2">Buying Triggers</div>
                          <div className="flex flex-col gap-1.5">
                            {b2bEntity.signals.map((sig, idx) => (
                              <div key={idx} className="text-[10px] text-emerald-300 bg-emerald-950/40 border border-emerald-800/50 px-2 py-1 rounded line-clamp-2">
                                <Zap className="w-3 h-3 inline-block mr-1" />{sig.title}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {b2bEntity.painPoints?.length > 0 && (
                        <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700">
                          <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-2">ICP Pain Points</div>
                          <ul className="list-disc pl-3 text-[10px] text-slate-300 space-y-1">
                            {b2bEntity.painPoints.map((pain, idx) => (
                              <li key={idx} className="line-clamp-2">{pain}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
`;

code = code.replace(endOfB2BContacts, newB2BInsights);
fs.writeFileSync(file, code);
