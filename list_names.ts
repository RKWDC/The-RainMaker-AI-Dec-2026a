import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function list() {
  const snapshot = await getDocs(collection(db, 'investors'));
  
  for (const doc of snapshot.docs) {
    console.log(doc.id, '->', doc.data().canonicalName);
  }
}
list().then(() => process.exit(0)).catch(console.error);
