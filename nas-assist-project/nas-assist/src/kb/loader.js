import fs from 'node:fs';
import { config } from '../config.js';

let cache;

export function loadKb() {
  if (cache) return cache;
  cache = JSON.parse(fs.readFileSync(config.kbPath, 'utf8'));
  return cache;
}

export function reloadKb() {
  cache = undefined;
  return loadKb();
}

/** Render the approved knowledge base as plain text for the AI prompt. */
export function kbToPrompt(kb = loadKb()) {
  const lines = [];
  const inst = kb.institute || {};
  lines.push('INSTITUTE');
  for (const [k, v] of Object.entries(inst)) if (v) lines.push(`${k}: ${v}`);

  const courses = (kb.courses || []).filter((c) => c.name);
  if (courses.length) {
    lines.push('', 'COURSES');
    courses.forEach((c, i) => {
      lines.push(
        `${i + 1}. ${c.name}` +
          Object.entries(c)
            .filter(([k, v]) => k !== 'name' && v)
            .map(([k, v]) => ` | ${k}: ${v}`)
            .join('')
      );
    });
  }

  const faq = (kb.faq || []).filter((f) => f.answer_en && f.answer_en.trim());
  if (faq.length) {
    lines.push('', 'APPROVED Q&A');
    for (const f of faq) {
      lines.push(`Q${f.id}: ${f.question}`);
      lines.push(`  EN: ${f.answer_en}`);
      if (f.answer_ar) lines.push(`  AR (approved text, use verbatim when replying in Arabic): ${f.answer_ar}`);
      if (f.answer_ur) lines.push(`  UR (approved text, use verbatim when replying in Urdu): ${f.answer_ur}`);
      if (f.link) lines.push(`  Link: ${f.link}`);
      if (f.handover === 'yes') lines.push('  After answering, offer to connect the student with the team.');
      if (f.handover === 'sometimes') lines.push('  If the student needs more than this, offer to connect with the team.');
    }
  }
  if (!faq.length && !courses.length) lines.push('', '(The knowledge base is empty. Offer a handover to staff for every question.)');
  return lines.join('\n');
}

export function kbStats(kb = loadKb()) {
  const faq = kb.faq || [];
  const filled = faq.filter((f) => f.answer_en && f.answer_en.trim());
  return {
    total: faq.length,
    filledEn: filled.length,
    filledAr: faq.filter((f) => f.answer_ar && f.answer_ar.trim()).length,
    filledUr: faq.filter((f) => f.answer_ur && f.answer_ur.trim()).length,
    missingEn: faq.filter((f) => !f.answer_en || !f.answer_en.trim()).map((f) => `${f.id}. ${f.question}`),
    courses: (kb.courses || []).filter((c) => c.name).length,
  };
}
