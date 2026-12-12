const fs = require('fs');
const file = './src/components/customer/CustomerSalesPipeline.tsx';
let code = fs.readFileSync(file, 'utf8');

// 1. Imports
const importSearch = `import { Link } from 'react-router';`;
const importReplace = `import { Link } from 'react-router';
import { useAuth } from '../../lib/auth';
import { loadUserLinkedInConnections } from '../../lib/linkedInUtils';
import { LinkedInConnection } from '../../types';
import LinkedInNetworkManager, { LinkedInIcon } from '../LinkedInNetworkManager';`;

code = code.replace(importSearch, importReplace);

// 2. State
const stateSearch = `  const saveAccounts = (newAccounts: CustomerAccount[]) => {`;
const stateReplace = `  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'board' | 'network'>('board');
  const [connections, setConnections] = useState<LinkedInConnection[]>([]);
  
  useEffect(() => {
    if (user?.uid) {
      loadUserLinkedInConnections(user.uid).then(setConnections);
    }
  }, [user]);

  const saveAccounts = (newAccounts: CustomerAccount[]) => {`;

code = code.replace(stateSearch, stateReplace);

// 3. Hero buttons
const heroSearch = `          <div className="flex items-center gap-3 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700">
             <Link 
                to="/database"`;
const heroReplace = `          <div className="flex items-center gap-1.5 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700 overflow-x-auto hide-scrollbar">
             <button
               onClick={() => setActiveTab('board')}
               className={\`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap \${
                 activeTab === 'board' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-slate-700'
               }\`}
             >
               <LayoutGrid className="w-4 h-4" />
               <span>Deal Board</span>
             </button>
             <button
               onClick={() => setActiveTab('network')}
               className={\`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap \${
                 activeTab === 'network' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-slate-700'
               }\`}
             >
               <LinkedInIcon className="w-4 h-4" />
               <span>LinkedIn Network</span>
               {connections.length > 0 && (
                 <span className="bg-slate-900/50 text-slate-300 px-1.5 py-0.5 rounded text-[10px] ml-1">
                   {connections.length}
                 </span>
               )}
             </button>
             
             <div className="w-px h-5 bg-slate-700 mx-1"></div>

             <Link 
                to="/database"`;

code = code.replace(heroSearch, heroReplace);

// 4. Content Area
const contentSearch = `      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">`;
const contentReplace = `      {activeTab === 'network' ? (
        <div className="mt-6">
          <LinkedInNetworkManager onConnectionsUpdated={setConnections} />
        </div>
      ) : (
        <>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">`;

code = code.replace(contentSearch, contentReplace);

// 5. Close content area
const closeSearch = `        })}
      </div>
    </div>
  );
}`;
const closeReplace = `        })}
      </div>
      </>
      )}
    </div>
  );
}`;
code = code.replace(closeSearch, closeReplace);

fs.writeFileSync(file, code);
