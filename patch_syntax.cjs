const fs = require('fs');
const file = './src/components/customer/CustomerSalesPipeline.tsx';
let code = fs.readFileSync(file, 'utf8');

const search = `        })}
      </div>
      </>
      )}
    </div>
  );
}`;

const replace = `        })}
      </div>
      </>
      )}
    </div>
  );
}`;
// Wait, looking at the previous patch:
/*
      {activeTab === 'network' ? (
        <div className="mt-6">
          <LinkedInNetworkManager onConnectionsUpdated={setConnections} />
        </div>
      ) : (
        <>
      {/* Toolbar * /
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
*/

/*
And then:
        })}
      </div>
      </>
      )}
    </div>
  );
}
*/
// The problem is that the <div className="flex flex-col h-full h-screen..."> element at the top
// wasn't wrapped properly or the div structure got messed up. Let's see the whole render method.
