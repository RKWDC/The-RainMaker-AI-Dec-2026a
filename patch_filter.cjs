const fs = require('fs');
const file = './src/components/customer/CustomerAccountDatabase.tsx';
let code = fs.readFileSync(file, 'utf8');

const filterSearch = `      if (onlyWithSignals && (!acc.signals || acc.signals.length === 0)) {
        return false;
      }`;

const filterReplace = `      if (onlyWithSignals && (!acc.signals || acc.signals.length === 0)) {
        return false;
      }
      if (hideDisqualified && scoresMap.get(acc.id)?.matchTier === 'Disqualified') {
        return false;
      }`;
code = code.replace(filterSearch, filterReplace);

// Also need to update the dependencies of useMemo for filteredAccounts to include hideDisqualified.
const useMemoSearch = `  }, [accounts, activeView, searchTerm, selectedIndustries, selectedHeadcounts, selectedTech, selectedStage, onlyWithSignals, minScoreFilter, sortBy, sortDirection, scoresMap]);`;
const useMemoReplace = `  }, [accounts, activeView, searchTerm, selectedIndustries, selectedHeadcounts, selectedTech, selectedStage, onlyWithSignals, hideDisqualified, minScoreFilter, sortBy, sortDirection, scoresMap]);`;
code = code.replace(useMemoSearch, useMemoReplace);

fs.writeFileSync(file, code);
