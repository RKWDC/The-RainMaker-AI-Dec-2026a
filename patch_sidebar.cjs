const fs = require('fs');
const file = './src/components/Sidebar.tsx';
let code = fs.readFileSync(file, 'utf8');

const sidebarItemSearch = `        {/* 4. Investor Discovery / Customer Match Engine */}
        <Link 
          to="/discovery" 
          className={\`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-200 group \${
            isActive('/discovery') 
              ? 'bg-blue-600/20 text-blue-400' 
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }\`}
        >
          <Compass className={\`w-5 h-5 transition-transform duration-200 group-hover:scale-110 \${isActive('/discovery') ? 'text-blue-400' : 'text-slate-500'}\`} />
          {!collapsed && (
            <span className="truncate">{isCustomerMode ? 'Customer Match Engine' : 'Investor Discovery'}</span>
          )}
          {!collapsed && isCustomerMode && (
            <span className="ml-auto text-[9px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">
              Beta
            </span>
          )}
        </Link>`;

const sidebarItemReplace = `        {/* 4. Investor Discovery */}
        {!isCustomerMode && (
          <Link 
            to="/discovery" 
            className={\`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-200 group \${
              isActive('/discovery') 
                ? 'bg-blue-600/20 text-blue-400' 
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }\`}
          >
            <Compass className={\`w-5 h-5 transition-transform duration-200 group-hover:scale-110 \${isActive('/discovery') ? 'text-blue-400' : 'text-slate-500'}\`} />
            {!collapsed && (
              <span className="truncate">Investor Discovery</span>
            )}
          </Link>
        )}`;
code = code.replace(sidebarItemSearch, sidebarItemReplace);

fs.writeFileSync(file, code);
