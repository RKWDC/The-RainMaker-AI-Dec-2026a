import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc, writeBatch } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function purge() {
  const snapshot = await getDocs(collection(db, 'investors'));
  const batch = writeBatch(db);
  let count = 0;
  
  const badStages = ['Fit', 'Contact', 'Out', 'Pass', 'Forward', 'Round', 'Ric', 'Nick', 'Joseph', 'Israel', 'Deloitte', '10', '14', '26'];
  const badNames = ['ventures', 'capital', 'partners', 'llc', 'rm', 'vc', 'network', 'fund', 'global', 'solutions', 'advisors', 'management', 'contact', 'pass', 'out', 'delta', 'funding', 'america', 'martin', 'angel', 'spike', 'studio', 'tribe', 'adventures', 'investment', '-', '-dtcp-', '-iqt-', '-point72-', '-500k-5m', '10d', '6-1-2026', '8vc', 'abs-capital-partners', 'blu-venture-investors-llc', 'catalyst', 'dcm', 'deep33', 'edison', 'grumman', 'lp', 'lumia-capital-deutsche-telekom-capital-partners-dtcp-telstra-and-sozo-ventures', 'mana', 'needham-company-llc', 'psic', 'sinewave', 'vista'];
  
  for (const d of snapshot.docs) {
    const data = d.data();
    
    let isBad = false;
    
    // Check stages
    if (data.stages && Array.isArray(data.stages)) {
      if (data.stages.some(s => badStages.includes(s) || s.includes('Which?'))) {
        isBad = true;
      }
    }
    
    // Check name
    if (badNames.includes(d.id)) {
      isBad = true;
    }
    
    // Check headquarters length (the CSV put descriptions in HQ)
    if (data.headquarters && data.headquarters.length > 50) {
      isBad = true;
    }

    if (isBad) {
      console.log('Purging:', d.id);
      batch.delete(doc(db, 'investors', d.id));
      count++;
    }
  }
  
  if (count > 0) {
    await batch.commit();
    console.log(`Purged ${count} records.`);
  } else {
    console.log("None found to purge.");
  }
}
purge().then(() => process.exit(0)).catch(console.error);
