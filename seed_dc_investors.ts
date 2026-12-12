import { initializeApp } from 'firebase/app';
import { getFirestore, doc, writeBatch } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

const investors = [
  {
    id: "new-enterprise-associates",
    canonicalName: "New Enterprise Associates (NEA)",
    investorTypes: ["Venture Capital", "Growth Equity"],
    headquarters: "Chevy Chase, MD",
    activeDeploymentClassification: "Active",
    activityScore: 95,
    stages: ["Seed", "Series A", "Series B", "Growth Stage"],
    sectors: ["Technology", "Healthcare"],
    website: "https://www.nea.com",
    initialCheckMin: 1000000,
    initialCheckMax: 50000000
  },
  {
    id: "revolution",
    canonicalName: "Revolution",
    investorTypes: ["Venture Capital"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 88,
    stages: ["Seed", "Series A", "Series B", "Growth Stage"],
    sectors: ["Technology", "Consumer", "Healthcare"],
    website: "https://revolution.com"
  },
  {
    id: "qed-investors",
    canonicalName: "QED Investors",
    investorTypes: ["Venture Capital"],
    headquarters: "Alexandria, VA",
    activeDeploymentClassification: "Active",
    activityScore: 92,
    stages: ["Seed", "Series A", "Series B"],
    sectors: ["FinTech", "InsurTech", "PropTech"],
    website: "https://qedinvestors.com"
  },
  {
    id: "in-q-tel",
    canonicalName: "In-Q-Tel",
    investorTypes: ["Corporate Venture Capital"],
    headquarters: "Arlington, VA",
    activeDeploymentClassification: "Active",
    activityScore: 85,
    stages: ["Seed", "Series A", "Series B"],
    sectors: ["Defense Tech", "Cybersecurity", "DeepTech"],
    website: "https://www.iqt.org"
  },
  {
    id: "paladin-capital-group",
    canonicalName: "Paladin Capital Group",
    investorTypes: ["Venture Capital"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 84,
    stages: ["Series A", "Series B"],
    sectors: ["Cybersecurity", "DeepTech", "Defense Tech"],
    website: "https://www.paladincapgroup.com"
  },
  {
    id: "sands-capital-ventures",
    canonicalName: "Sands Capital Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Arlington, VA",
    activeDeploymentClassification: "Active",
    activityScore: 87,
    stages: ["Series A", "Series B", "Growth Stage"],
    sectors: ["Technology", "Life Sciences"],
    website: "https://sandscapital.com"
  },
  {
    id: "columbia-capital",
    canonicalName: "Columbia Capital",
    investorTypes: ["Venture Capital", "Private Equity"],
    headquarters: "Alexandria, VA",
    activeDeploymentClassification: "Active",
    activityScore: 80,
    stages: ["Series A", "Series B", "Growth Stage"],
    sectors: ["Enterprise IT", "Communications", "Cybersecurity"],
    website: "https://www.colcap.com"
  },
  {
    id: "grotech-ventures",
    canonicalName: "Grotech Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Hunt Valley, MD",
    activeDeploymentClassification: "Active",
    activityScore: 78,
    stages: ["Seed", "Series A"],
    sectors: ["Enterprise Software", "Cybersecurity"],
    website: "https://www.grotech.com"
  },
  {
    id: "datatribe",
    canonicalName: "DataTribe",
    investorTypes: ["Venture Capital", "Startup Studio"],
    headquarters: "Fulton, MD",
    activeDeploymentClassification: "Active",
    activityScore: 86,
    stages: ["Seed"],
    sectors: ["Cybersecurity", "Data Science"],
    website: "https://datatribe.com"
  },
  {
    id: "blu-venture-investors",
    canonicalName: "Blu Venture Investors",
    investorTypes: ["Venture Capital", "Angel Group"],
    headquarters: "Vienna, VA",
    activeDeploymentClassification: "Active",
    activityScore: 82,
    stages: ["Seed", "Series A"],
    sectors: ["Cybersecurity", "Enterprise Software"],
    website: "https://bluventureinvestors.com"
  },
  {
    id: "nextgen-venture-partners",
    canonicalName: "NextGen Venture Partners",
    investorTypes: ["Venture Capital"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 80,
    stages: ["Seed", "Series A"],
    sectors: ["Technology", "Consumer"],
    website: "https://nextgenvp.com"
  },
  {
    id: "camber-creek",
    canonicalName: "Camber Creek",
    investorTypes: ["Venture Capital"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 88,
    stages: ["Series A", "Series B"],
    sectors: ["PropTech"],
    website: "https://cambercreek.com"
  },
  {
    id: "gula-tech-adventures",
    canonicalName: "Gula Tech Adventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Fulton, MD",
    activeDeploymentClassification: "Active",
    activityScore: 85,
    stages: ["Seed", "Series A"],
    sectors: ["Cybersecurity"],
    website: "https://gula.tech"
  },
  {
    id: "middleland-capital",
    canonicalName: "Middleland Capital",
    investorTypes: ["Venture Capital"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 76,
    stages: ["Seed", "Series A", "Series B"],
    sectors: ["AgTech", "FoodTech"],
    website: "https://middlelandcap.com"
  },
  {
    id: "enlightenment-capital",
    canonicalName: "Enlightenment Capital",
    investorTypes: ["Private Equity", "Mezzanine"],
    headquarters: "Chevy Chase, MD",
    activeDeploymentClassification: "Active",
    activityScore: 81,
    stages: ["Growth Stage", "Buyout"],
    sectors: ["Aerospace", "Defense Tech", "Government Services"],
    website: "https://enlightenment-cap.com"
  },
  {
    id: "arlington-capital-partners",
    canonicalName: "Arlington Capital Partners",
    investorTypes: ["Private Equity"],
    headquarters: "Chevy Chase, MD",
    activeDeploymentClassification: "Active",
    activityScore: 83,
    stages: ["Growth Stage", "Buyout"],
    sectors: ["Aerospace", "Defense Tech", "Government Services", "Healthcare"],
    website: "https://arlingtoncap.com"
  },
  {
    id: "jmi-equity",
    canonicalName: "JMI Equity",
    investorTypes: ["Growth Equity"],
    headquarters: "Baltimore, MD",
    activeDeploymentClassification: "Active",
    activityScore: 89,
    stages: ["Growth Stage"],
    sectors: ["Enterprise Software"],
    website: "https://www.jmi.com"
  },
  {
    id: "squadra-ventures",
    canonicalName: "Squadra Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Baltimore, MD",
    activeDeploymentClassification: "Active",
    activityScore: 84,
    stages: ["Seed", "Series A"],
    sectors: ["Cybersecurity", "Defense Tech", "Enterprise Software"],
    website: "https://squadra.vc"
  },
  {
    id: "lavrock-ventures",
    canonicalName: "Lavrock Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "McLean, VA",
    activeDeploymentClassification: "Active",
    activityScore: 82,
    stages: ["Seed", "Series A"],
    sectors: ["Enterprise Software", "Cybersecurity", "DeepTech"],
    website: "https://lavrockvc.com"
  },
  {
    id: "blue-delta-capital-partners",
    canonicalName: "Blue Delta Capital Partners",
    investorTypes: ["Venture Capital", "Growth Equity"],
    headquarters: "Tysons, VA",
    activeDeploymentClassification: "Active",
    activityScore: 86,
    stages: ["Series A", "Series B", "Growth Stage"],
    sectors: ["Government Services", "Defense Tech"],
    website: "https://bluedeltacapitalpartners.com"
  },
  {
    id: "updata-partners",
    canonicalName: "Updata Partners",
    investorTypes: ["Growth Equity"],
    headquarters: "Washington, DC",
    activeDeploymentClassification: "Active",
    activityScore: 85,
    stages: ["Growth Stage"],
    sectors: ["B2B Software"],
    website: "https://updata.com"
  },
  {
    id: "tdf-ventures",
    canonicalName: "TDF Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Chevy Chase, MD",
    activeDeploymentClassification: "Active",
    activityScore: 78,
    stages: ["Seed", "Series A"],
    sectors: ["Enterprise Software", "Infrastructure"],
    website: "https://tdfventures.com"
  },
  {
    id: "new-markets-venture-partners",
    canonicalName: "New Markets Venture Partners",
    investorTypes: ["Venture Capital"],
    headquarters: "Fulton, MD",
    activeDeploymentClassification: "Active",
    activityScore: 83,
    stages: ["Series A", "Series B"],
    sectors: ["EdTech", "Workforce Development"],
    website: "https://newmarketsvp.com"
  },
  {
    id: "route-66-ventures",
    canonicalName: "Route 66 Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Alexandria, VA",
    activeDeploymentClassification: "Active",
    activityScore: 75,
    stages: ["Seed", "Series A", "Series B"],
    sectors: ["FinTech", "Digital Health"],
    website: "https://route66ventures.com"
  },
  {
    id: "razors-edge-ventures",
    canonicalName: "Razor's Edge Ventures",
    investorTypes: ["Venture Capital"],
    headquarters: "Reston, VA",
    activeDeploymentClassification: "Active",
    activityScore: 84,
    stages: ["Series A", "Series B", "Growth Stage"],
    sectors: ["Defense Tech", "SpaceTech", "Cybersecurity"],
    website: "https://razorsedge.com"
  }
];

async function seed() {
  const batch = writeBatch(db);
  for (const inv of investors) {
    const docRef = doc(db, 'investors', inv.id);
    batch.set(docRef, inv, { merge: true });
  }
  await batch.commit();
  console.log(`Successfully added ${investors.length} real institutional investors in the DC/MD/VA area.`);
}

seed().then(() => process.exit(0)).catch(console.error);
