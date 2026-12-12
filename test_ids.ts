import { DEMO_INVESTORS } from './src/lib/demoData';
DEMO_INVESTORS.forEach(inv => {
  if (!inv.id || inv.id.includes('/') || inv.id === '.' || inv.id === '..') {
    console.log("Invalid ID found:", inv.id);
  }
});
console.log("Done checking IDs");
