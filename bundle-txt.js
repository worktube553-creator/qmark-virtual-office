#!/usr/bin/env node
/* يجمع كل ملفات مشروع فايربيز في ملف txt واحد بعلامات FILE (للتسليم على واتساب).
   بيمشي على المجلدات لوحده، فمش محتاج تعديل لما نضيف ملفات جديدة. */
const fs = require('fs');
const path = require('path');
const root = __dirname;

const SKIP_DIRS = new Set(['node_modules', 'dist', 'vendor', '.git', '.firebase', 'ui-verify']);
const SKIP_FILES = new Set(['qmark-firebase-source.txt', 'package-lock.json']);

function walk(dir, base) {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const rel = base ? base + '/' + name : name;
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      out.push(...walk(full, rel));
    } else if (!SKIP_FILES.has(name)) {
      out.push(rel);
    }
  }
  return out;
}

const files = walk(root, '').filter(f => !f.startsWith('public/dist/'));

let out = 'مشروع: كيو مارك — المقر الافتراضي (v4 · Firebase-ready · كود مقسّم لملفات)\n';
out += 'طريقة إعادة التركيب: كل قسم تحت علامة FILE: خد محتواه واكتبه في ملف بنفس المسار.\n';
out += 'بعدها: cd functions && npm install، وعدّل public/js/firebase-config.js، واتبع README-DEPLOY.md.\n';
out += 'ملحوظة: public/vendor/three.min.js مكتبة Three.js r160 الرسمية (UMD) — نزّلها من threejs.org أو خدها من نسخة v3.\n';
out += 'ملحوظة: public/dist/qmark-office.html (نسخة الملف الواحد) مش مضمّنة هنا لأنها مبنية من نفس الملفات — اعملها بـ node public/build.js.\n\n';

for (const f of files) {
  const p = path.join(root, f);
  out += '##### FILE: ' + f + ' #####\n' + fs.readFileSync(p, 'utf8') + '\n##### END FILE: ' + f + ' #####\n\n';
}

const dest = path.join(root, 'qmark-firebase-source.txt');
fs.writeFileSync(dest, out, 'utf8');
console.log('bundled', dest, files.length + ' files,', (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB');

