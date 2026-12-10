#!/usr/bin/env node
/* يبني ملف txt فيه السورس كامل بعلامات FILE، وملف html.txt للنسخة الواحدة */
const fs = require('fs'), path = require('path');
const root = __dirname;
const files = ['README.md', 'index.html', 'css/styles.css', 'js/seed.js', 'js/store.js', 'js/keys.js', 'js/office3d.js', 'js/ui.js', 'js/v2.js', 'js/firebase-config.js', 'js/fb.js', 'js/app.js', 'build.js', 'vendor/three.min.js'];
let out = 'مشروع: كيو مارك — المقر الافتراضي 3D (v4 — Firebase-ready)\n';
out += 'طريقة إعادة التركيب: كل قسم تحت علامة FILE: خد محتواه واكتبه في ملف بنفس المسار، وبعدها افتح index.html أو شغّل node build.js.\n';
out += 'ملحوظة: vendor/three.min.js هو مكتبة Three.js r160 الرسمية (build UMD) — تقدر تحمّلها من threejs.org بدل نسخها من هنا.\n\n';
for (const f of files) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  out += '##### FILE: ' + f + ' #####\n';
  out += fs.readFileSync(p, 'utf8');
  out += '\n##### END FILE: ' + f + ' #####\n\n';
}
fs.writeFileSync(path.join(root, 'dist', 'qmark-office-source.txt'), out, 'utf8');
fs.copyFileSync(path.join(root, 'dist', 'qmark-office.html'), path.join(root, 'dist', 'qmark-office.html.txt'));
console.log('txt bundle', (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB');

