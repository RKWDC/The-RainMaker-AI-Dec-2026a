const fs = require('fs');
const file = './src/components/customer/CustomerSalesPipeline.tsx';
let code = fs.readFileSync(file, 'utf8');

// Replace the end properly.
const search = `      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">`;
const replace = `      {/* Toolbar */}
      {activeTab === 'network' ? (
        <div className="mt-6">
          <LinkedInNetworkManager onConnectionsUpdated={setConnections} />
        </div>
      ) : (
        <>
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">`;
code = code.replace(search, replace);

// Remove the previous bad patch of the toolbar
const badToolbarSearch = `      {activeTab === 'network' ? (
        <div className="mt-6">
          <LinkedInNetworkManager onConnectionsUpdated={setConnections} />
        </div>
      ) : (
        <>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">`;
const badToolbarReplace = `      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">`;
code = code.replace(badToolbarSearch, badToolbarReplace);

fs.writeFileSync(file, code);
