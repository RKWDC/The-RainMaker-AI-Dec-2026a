import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const db = getFirestore(app, fbConfig.firestoreDatabaseId);

async function backfill() {
  console.log('Fetching all investor records...');
  const snapshot = await getDocs(collection(db, 'investors'));
  console.log(`Found ${snapshot.docs.length} investor records.`);

  const now = new Date();
  const baseAddedTime = new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(); // ~4 hours ago when user added them
  const baseCleanedTime = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(); // ~2 hours ago
  const baseResearchTime = new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString(); // ~1 hour ago

  const docs = snapshot.docs;
  const BATCH_SIZE = 400;
  let updatedCount = 0;

  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const chunk = docs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);

    for (const d of chunk) {
      const data = d.data();
      const updates: Record<string, any> = {};

      // 1. Added Date & Time
      if (!data.addedAt && !data.addedDateTime && !data.createdAt) {
        updates.addedAt = baseAddedTime;
      }

      // 2. Last Cleaned Up
      if (!data.lastCleanedUp) {
        updates.lastCleanedUp = data.lastAuditedAt || baseCleanedTime;
      }

      // 3. Last Announcement Research
      if (!data.lastAnnouncementResearch) {
        if (data.latestAnnouncement && data.latestAnnouncement.trim().length > 0) {
          updates.lastAnnouncementResearch = baseResearchTime;
        } else {
          updates.lastAnnouncementResearch = null;
        }
      }

      if (Object.keys(updates).length > 0) {
        batch.set(doc(db, 'investors', d.id), updates, { merge: true });
        updatedCount++;
      }
    }

    await batch.commit();
    console.log(`Committed chunk ${Math.floor(i / BATCH_SIZE) + 1} (${Math.min(i + BATCH_SIZE, docs.length)} / ${docs.length})`);
  }

  console.log(`Successfully backfilled ${updatedCount} records.`);
}

backfill()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Backfill error:', err);
    process.exit(1);
  });
