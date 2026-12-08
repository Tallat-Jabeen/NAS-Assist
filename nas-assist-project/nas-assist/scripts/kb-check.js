// Shows how complete the knowledge base is: npm run kb:check
import { loadKb, kbStats } from '../src/kb/loader.js';

const s = kbStats(loadKb());
console.log(`Q&A answered in English : ${s.filledEn}/${s.total}`);
console.log(`Q&A answered in Arabic  : ${s.filledAr}/${s.total}`);
console.log(`Q&A answered in Urdu    : ${s.filledUr}/${s.total}`);
console.log(`Courses listed          : ${s.courses}`);
if (s.missingEn.length) {
  console.log('\nStill missing an English answer:');
  s.missingEn.forEach((q) => console.log('  ' + q));
  process.exitCode = 1;
}
