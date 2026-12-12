const fs = require('fs');
const file = 'src/components/customer/CustomerSalesCopilot.tsx';
let code = fs.readFileSync(file, 'utf8');

const targetContent = `        {outreachMode === 'warm' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-700 text-sm">Referral Network Scan</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Import LinkedIn Connections.csv exports from you and your teammates. Your network is shared with Capital Compass, so anything uploaded there is already here.
            </p>
            <button 
              onClick={() => setShowNetworkModal(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 mt-2"
            >
              Connect Network Data
            </button>
            <TeamNetworkModal 
              open={showNetworkModal} 
              onClose={() => setShowNetworkModal(false)}
            />
          </div>
        )}`;

const replaceContent = `        {outreachMode === 'warm' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
            {(!connections || connections.length === 0) ? (
              <>
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-slate-700 text-sm">Referral Network Scan</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Import LinkedIn Connections.csv exports from you and your teammates. Your network is shared with Capital Compass, so anything uploaded there is already here.
                </p>
                <button 
                  onClick={() => setShowNetworkModal(true)}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 mt-2"
                >
                  Connect Network Data
                </button>
              </>
            ) : (
              <>
                {warmPaths.length > 0 ? (
                  <div className="text-left space-y-4">
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <Target className="w-4 h-4 text-emerald-600" />
                      Warm Paths Discovered
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {warmPaths.map(wp => (
                        <div key={wp.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{wp.fullName}</h4>
                          <p className="text-xs text-slate-600 truncate">{wp.position}</p>
                          <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider">{wp.company}</p>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={generateStrategy}
                      disabled={loading}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl transition-all shadow-sm hover:shadow flex justify-center items-center gap-2 disabled:opacity-50 mt-2"
                    >
                      {loading ? 'Analyzing...' : '🪄 Generate Warm Intro Strategy'}
                    </button>
                  </div>
                ) : (
                  <div className="py-4 space-y-4">
                    <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
                      <Users className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 mb-1">No 1st-Degree Connections Found</h3>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        Your shared team network of {connections.length} connections does not have direct links to {entity.name}.
                      </p>
                    </div>
                    <button
                      onClick={() => setOutreachMode('cold')}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-2 mt-2"
                    >
                      🪄 Generate Cold Social Outreach
                    </button>
                  </div>
                )}
              </>
            )}
            
            <TeamNetworkModal 
              open={showNetworkModal} 
              onClose={() => setShowNetworkModal(false)}
              onConnectionsUpdated={handleConnectionsUpdated}
            />
          </div>
        )}`;

if (code.includes(targetContent.trim().substring(0, 50))) {
  code = code.replace(targetContent, replaceContent);
  fs.writeFileSync(file, code);
  console.log("Success");
} else {
  console.log("Target content not found.");
}
