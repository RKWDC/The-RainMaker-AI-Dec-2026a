import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function purge() {
  const snapshot = await getDocs(collection(db, 'investors'));
  const batch = writeBatch(db);
  let purged = 0;
  
  for (const d of snapshot.docs) {
    const data = d.data();
    const keys = Object.keys(data);
    // Identification heuristic: records missing canonicalName OR having weird spaces in keys
    if (!data.canonicalName || keys.some(k => k.includes(' ') || k.includes('Unnamed') || k === 'Firm Name' || k === 'Organization Name')) {
      batch.delete(doc(db, 'investors', d.id));
      purged++;
    }
  }
  
  if (purged > 0) {
    await batch.commit();
    console.log(`Successfully purged ${purged} bad records.`);
  } else {
    console.log("No bad records found.");
  }
}
purge().then(() => process.exit(0)).catch(console.error);
