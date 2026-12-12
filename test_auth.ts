import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs, doc, setDoc } from 'firebase/firestore';
import fs from 'fs';

const fbConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(fbConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function test() {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, 'RobertKWilliams.DC@gmail.com', 'capitalcompass');
    console.log("Signed in as:", userCredential.user.email);
    const testDoc = doc(db, 'investors', 'test_doc_123');
    await setDoc(testDoc, { test: true });
    console.log("Successfully wrote to /investors as Robert!");
  } catch(e) {
    console.error("Error:", e.message);
  }
}
test().catch(console.error);
