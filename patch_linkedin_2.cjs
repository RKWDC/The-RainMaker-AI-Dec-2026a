const fs = require('fs');
const file = './src/components/LinkedInNetworkManager.tsx';
let code = fs.readFileSync(file, 'utf8');

const uiSearch = `        {successBanner && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-300">`;

const uiReplace = `        {errorBanner && (
          <div className="mb-4 bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-rose-100 p-1.5 rounded-full shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-rose-900">Error</h3>
              <p className="text-sm text-rose-700 mt-0.5">{errorBanner.message}</p>
            </div>
            <button 
              onClick={() => setErrorBanner(null)}
              className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        
        {successBanner && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-300">`;

code = code.replace(uiSearch, uiReplace);

const clearBtnSearch = `                <button 
                  onClick={handleClearAll}
                  className="text-xs text-rose-600 font-semibold hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  Remove All Team Connections
                </button>`;

const clearBtnReplace = `                {showClearConfirm ? (
                  <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 pl-3 pr-1 py-1 rounded-lg">
                    <span className="text-xs font-semibold text-rose-800">Remove all?</span>
                    <button onClick={handleClearAll} className="px-2 py-1 bg-rose-600 text-white text-[10px] font-bold rounded hover:bg-rose-700">Yes</button>
                    <button onClick={() => setShowClearConfirm(false)} className="px-2 py-1 bg-white text-slate-600 text-[10px] font-bold rounded border border-slate-200 hover:bg-slate-50">No</button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setShowClearConfirm(true)}
                    className="text-xs text-rose-600 font-semibold hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    Remove All Team Connections
                  </button>
                )}`;

code = code.replace(clearBtnSearch, clearBtnReplace);
fs.writeFileSync(file, code);
