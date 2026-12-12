const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

const pillSearch = `          <button
            type="button"
            onClick={() => setOnlyWithSignals(!onlyWithSignals)}
            className={\`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer \${
              onlyWithSignals 
                ? 'bg-amber-50 border-amber-300 text-amber-800' 
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }\`}
          >
            <Zap className={\`w-3.5 h-3.5 \${onlyWithSignals ? 'text-amber-600 fill-amber-600' : 'text-slate-400'}\`} />
            <span>Active Buying Signals</span>
          </button>`;

const pillReplace = `          <button
            type="button"
            onClick={() => setOnlyWithSignals(!onlyWithSignals)}
            className={\`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer \${
              onlyWithSignals 
                ? 'bg-amber-50 border-amber-300 text-amber-800' 
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }\`}
          >
            <Zap className={\`w-3.5 h-3.5 \${onlyWithSignals ? 'text-amber-600 fill-amber-600' : 'text-slate-400'}\`} />
            <span>Active Buying Signals</span>
          </button>
          
          <button
            type="button"
            onClick={() => setHideDisqualified(!hideDisqualified)}
            className={\`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer \${
              hideDisqualified 
                ? 'bg-rose-50 border-rose-300 text-rose-800' 
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }\`}
          >
            <AlertTriangle className={\`w-3.5 h-3.5 \${hideDisqualified ? 'text-rose-600' : 'text-slate-400'}\`} />
            <span>Hide Disqualified</span>
          </button>`;

code = code.replace(pillSearch, pillReplace);

const viewModeSearch = `  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');`;
const viewModeReplace = `  const [viewMode, setViewMode] = useState<'table' | 'grid' | 'matrix'>('table');`;
code = code.replace(viewModeSearch, viewModeReplace);

const gridBtnSearch = `              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={\`p-1.5 rounded-lg text-xs font-medium transition-colors \${
                  viewMode === 'grid' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }\`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>`;

const gridBtnReplace = `              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={\`p-1.5 rounded-lg text-xs font-medium transition-colors \${
                  viewMode === 'grid' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }\`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={\`p-1.5 rounded-lg text-xs font-medium transition-colors \${
                  viewMode === 'matrix' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }\`}
                title="Fit Matrix"
              >
                <Layers className="w-4 h-4" />
              </button>
            </div>`;

code = code.replace(gridBtnSearch, gridBtnReplace);

const clearFiltersSearch = `{(searchTerm || selectedIndustries.length > 0 || selectedHeadcounts.length > 0 || selectedStage !== 'all' || minScoreFilter > 0 || onlyWithSignals) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedIndustries([]);
                setSelectedHeadcounts([]);
                setSelectedStage('all');
                setMinScoreFilter(0);
                setOnlyWithSignals(false);
              }}`;
const clearFiltersReplace = `{(searchTerm || selectedIndustries.length > 0 || selectedHeadcounts.length > 0 || selectedStage !== 'all' || minScoreFilter > 0 || onlyWithSignals || hideDisqualified) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedIndustries([]);
                setSelectedHeadcounts([]);
                setSelectedStage('all');
                setMinScoreFilter(0);
                setOnlyWithSignals(false);
                setHideDisqualified(false);
              }}`;
code = code.replace(clearFiltersSearch, clearFiltersReplace);

// Don't forget empty state clear filters
const emptyClearSearch = `                          setOnlyWithSignals(false);
                          setSearchTerm('');
                          setSelectedIndustries([]);
                          setMinScoreFilter(0);
                        }}
                        className="mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Clear filters
                      </button>`;
const emptyClearReplace = `                          setOnlyWithSignals(false);
                          setHideDisqualified(false);
                          setSearchTerm('');
                          setSelectedIndustries([]);
                          setMinScoreFilter(0);
                        }}
                        className="mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Clear filters
                      </button>`;
code = code.replace(emptyClearSearch, emptyClearReplace);

fs.writeFileSync(file, code);
