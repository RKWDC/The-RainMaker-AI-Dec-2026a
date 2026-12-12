import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function inspect() {
  const snapshot = await getDocs(collection(db, 'investors'));
  
  let deleted = 0;
  for (const doc of snapshot.docs) {
    const data = doc.data();
    
    // Check if the id itself looks weird (e.g. from missing name) or canonicalName is undefined
    if (data.canonicalName === undefined || Object.keys(data).length < 5 || Object.keys(data).some(k => k === '')) {
      console.log('Found anomalous doc:', doc.id, data);
      deleted++;
      // Uncomment to delete
      // await deleteDoc(doc.ref);
    } else {
       // Just print some random keys to see what's what
       if (Math.random() < 0.05) console.log("Normal doc sample:", Object.keys(data));
    }
  }
  console.log('Finished. Found anomalies:', deleted);
}
inspect().then(() => process.exit(0)).catch(console.error);
