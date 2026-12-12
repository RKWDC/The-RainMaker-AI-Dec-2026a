import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function inspect() {
  const snapshot = await getDocs(collection(db, 'investors'));
  
  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (data.activityScore === 75 && data.investorTypes && data.investorTypes.length === 1 && data.investorTypes[0] === 'Venture Capital') {
      console.log(doc.id, '-> HQ:', data.headquarters?.substring(0, 30), '| Stages:', data.stages, '| Sectors:', data.sectors, '| MinCheck:', data.initialCheckMin, '| MaxCheck:', data.initialCheckMax);
    }
  }
}
inspect().then(() => process.exit(0)).catch(console.error);
