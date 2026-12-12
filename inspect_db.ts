import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function inspect() {
  const snapshot = await getDocs(collection(db, 'investors'));
  console.log(`Total investors: ${snapshot.docs.length}`);
  
  let anomalies = 0;
  for (const doc of snapshot.docs) {
    const data = doc.data();
    // Look for signs of the bad CSV upload (e.g., missing canonicalName but having some other weird keys, or keys that have spaces)
    const keys = Object.keys(data);
    if (!data.canonicalName || keys.some(k => k.includes(' ') || k.includes('Unnamed'))) {
      anomalies++;
      if (anomalies <= 5) console.log(`Anomaly ${anomalies} ID: ${doc.id}`, keys);
    }
  }
  console.log(`Total anomalies found: ${anomalies}`);
}
inspect().then(() => process.exit(0)).catch(console.error);
