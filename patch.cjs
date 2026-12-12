const fs = require('fs');
const file = './src/components/profile/ICPConfigurationPanel.tsx';
let code = fs.readFileSync(file, 'utf8');

// replace state
code = code.replace(
  "const [newIndustry, setNewIndustry] = useState('');",
  "const [customVertical, setCustomVertical] = useState('');"
);

// replace function
const oldFunc = `  const addCustomIndustry = () => {
    if (!newIndustry.trim()) return;
    if (!icp.targetIndustries.includes(newIndustry.trim())) {
      onChange({ ...icp, targetIndustries: [...icp.targetIndustries, newIndustry.trim()] });
    }
    setNewIndustry('');
  };`;

const newFunc = `  const handleAddCustomVertical = () => {
    const val = customVertical.trim();
    if (!val) return;
    if (!icp.targetIndustries.includes(val)) {
      onChange({ ...icp, targetIndustries: [...(icp.targetIndustries || []), val] });
    }
    setCustomVertical('');
  };`;

code = code.replace(oldFunc, newFunc);

// Combine COMMON_INDUSTRIES and icp.targetIndustries for rendering
const oldMap = `        <div className="flex flex-wrap gap-2">
          {COMMON_INDUSTRIES.map((ind) => {
            const isSelected = icp.targetIndustries.includes(ind);
            return (
              <button`;

const newMap = `        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...COMMON_INDUSTRIES, ...(icp.targetIndustries || [])])).map((ind) => {
            const isSelected = (icp.targetIndustries || []).includes(ind);
            return (
              <button`;
code = code.replace(oldMap, newMap);

// Replace input bindings
const oldInput = `        <div className="flex items-center gap-2 pt-2">
          <input
            type="text"
            value={newIndustry}
            onChange={(e) => setNewIndustry(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomIndustry(); } }}
            placeholder="Add custom industry (e.g. EnergyTech, EdTech, Real Estate)..."
            className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={addCustomIndustry}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Add
          </button>
        </div>`;

const newInput = `        <div className="flex items-center gap-2 pt-2">
          <input
            type="text"
            value={customVertical}
            onChange={(e) => setCustomVertical(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomVertical(); } }}
            placeholder="Add custom industry (e.g. EnergyTech, EdTech, Real Estate)..."
            className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={handleAddCustomVertical}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Add
          </button>
        </div>`;
        
code = code.replace(oldInput, newInput);

fs.writeFileSync(file, code);
