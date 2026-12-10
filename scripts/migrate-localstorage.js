#!/usr/bin/env node
'use strict';
/**
 * ترحيل بيانات النسخة المحلية إلى Firestore.
 *
 * الخطوات:
 *   1) افتح النسخة المحلية → الإعدادات → «تصدير نسخة (JSON)» → هينزل ملف.
 *   2) شغّل:
 *      GOOGLE_APPLICATION_CREDENTIALS=/path/serviceAccount.json \
 *      node scripts/migrate-localstorage.js --file /path/qmark-backup.json --org qmark
 *
 * الخيارات: --dry-run (يعرض الأرقام بس من غير كتابة).
 * بيستخدم نفس معرّفات العناصر، فالتشغيل تاني بيعمل تحديث مش تكرار.
 */
const fs = require('fs');
const admin = require('firebase-admin');

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf('--' + name);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}
const FILE = arg('file', '');
const ORG = arg('org', 'qmark');
const DRY = args.indexOf('--dry-run') !== -1;

if (!FILE) {
  console.error('لازم --file مسار ملف الـJSON اللي طلع من التطبيق.');
  process.exit(1);
}
if (!DRY) admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || arg('project', undefined) });
const db = DRY ? null : admin.firestore();

const MAP = {
  departments: 'departments', people: 'members', tasks: 'tasks', leads: 'leads',
  vacancies: 'vacancies', penalties: 'penalties', training: 'training_sessions', notes: 'notes'
};

const state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
if (!state || !state.people || !state.departments) {
  console.error('الملف مش باين إنه نسخة من التطبيق (مفيهوش people/departments).');
  process.exit(1);
}

(async () => {
  const counts = {};
  for (const key of Object.keys(MAP)) counts[MAP[key]] = (state[key] || []).filter((x) => x && x.id).length;
  console.log('العناصر اللي هتترحّل:', JSON.stringify(counts, null, 1));
  if (DRY) { console.log('--dry-run: مفيش أي كتابة.'); process.exit(0); }

  const orgRef = db.collection('orgs').doc(ORG);
  await orgRef.set({
    name: (state.company && state.company.name) || 'كيو مارك',
    company: state.company || {},
    settings: state.settings || {},
    migratedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  for (const key of Object.keys(MAP)) {
    const items = (state[key] || []).filter((x) => x && x.id);
    let n = 0;
    for (let i = 0; i < items.length; i += 400) {
      const batch = db.batch();
      items.slice(i, i + 400).forEach((item) => {
        batch.set(orgRef.collection(MAP[key]).doc(String(item.id)), item, { merge: true });
        n += 1;
      });
      await batch.commit();
    }
    console.log('  ' + MAP[key] + ': ' + n);
  }
  console.log('خلص. البيانات دلوقتي على Firestore تحت orgs/' + ORG);
  process.exit(0);
})().catch((e) => {
  console.error('فشل الترحيل:', e.message);
  process.exit(1);
});

