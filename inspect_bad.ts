import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function inspect() {
  const d = await getDoc(doc(db, 'investors', 'ventures'));
  console.log('Data for "ventures":', d.data());
}
inspect().then(() => process.exit(0)).catch(console.error);
