const fs = require('fs');
const file = 'src/components/customer/CustomerSalesCopilot.tsx';
let code = fs.readFileSync(file, 'utf8');

const importAuthLine = "import { useAuth } from '../../lib/auth';";
const insertState = `
  const { user } = useAuth();
  const [connections, setConnections] = useState<LinkedInConnection[] | null>(null);
  const [warmPaths, setWarmPaths] = useState<LinkedInConnection[]>([]);
  const [hasScanned, setHasScanned] = useState(false);

  useEffect(() => {
    // On mount, load connections if available
    if (user?.uid) {
      loadUserLinkedInConnections(user.uid).then(conns => {
        if (conns && conns.length > 0) {
          setConnections(conns);
          runCrossReference(conns);
        }
      });
    }
  }, [user?.uid, entity.name]);

  const runCrossReference = (conns: LinkedInConnection[]) => {
    const matches = conns.filter(c => isDirectFirmMatch(c, entity.name));
    setWarmPaths(matches);
    setHasScanned(true);
  };

  const handleConnectionsUpdated = (conns: LinkedInConnection[]) => {
    setConnections(conns);
    runCrossReference(conns);
  };
`;

code = code.replace(
  "  const [copied, setCopied] = useState<string | null>(null);",
  "  const [copied, setCopied] = useState<string | null>(null);\n" + insertState
);

fs.writeFileSync(file, code);
