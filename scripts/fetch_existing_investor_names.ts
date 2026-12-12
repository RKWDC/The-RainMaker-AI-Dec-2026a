import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function run() {
  console.log('Fetching existing investors from Firestore...');
  const snap = await getDocs(collection(db, 'investors'));
  const names = new Set<string>();
  const ids = new Set<string>();
  const websites = new Set<string>();

  snap.forEach(d => {
    ids.add(d.id.toLowerCase().trim());
    const data = d.data();
    if (data.canonicalName) names.add(data.canonicalName.toLowerCase().trim());
    if (data.name) names.add(data.name.toLowerCase().trim());
    if (data.website) {
      try {
        const u = new URL(data.website.startsWith('http') ? data.website : `https://${data.website}`);
        websites.add(u.hostname.replace(/^www\./, '').toLowerCase().trim());
      } catch {
        websites.add(data.website.toLowerCase().trim());
      }
    }
  });

  const output = {
    totalExisting: snap.docs.length,
    names: Array.from(names),
    ids: Array.from(ids),
    websites: Array.from(websites)
  };

  fs.writeFileSync('./scripts/existing_investors.json', JSON.stringify(output, null, 2));
  console.log(`Saved ${snap.docs.length} existing records to ./scripts/existing_investors.json`);
}

run().catch(console.error);
