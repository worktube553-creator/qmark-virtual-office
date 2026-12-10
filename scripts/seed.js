#!/usr/bin/env node
'use strict';
/**
 * تعبئة Firestore بالبيانات التجريبية (نفس بيانات النسخة المحلية).
 *
 * الاستخدام:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/serviceAccount.json node scripts/seed.js --org qmark
 *   (اختياري) OWNER_EMAIL=you@example.com OWNER_PASSWORD='...' node scripts/seed.js --org qmark
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const admin = require('firebase-admin');

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf('--' + name);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}
const ORG = arg('org', 'qmark');
const OWNER_EMAIL = process.env.OWNER_EMAIL || '';
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || '';

admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || arg('project', undefined) });
const db = admin.firestore();

const MAP = {
  departments: 'departments', people: 'members', tasks: 'tasks', leads: 'leads',
  vacancies: 'vacancies', penalties: 'penalties', training: 'training_sessions', notes: 'notes'
};

function loadSeed() {
  const seedPath = path.join(__dirname, '..', 'public', 'js', 'seed.js');
  const code = fs.readFileSync(seedPath, 'utf8');
  const sandbox = { window: {}, Date, Math, String, Number, Array, Object, JSON, console };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'seed.js' });
  const QM = sandbox.window.QM;
  if (!QM || !QM.seed || typeof QM.seed.build !== 'function') throw new Error('مش قادر أقرأ QM.seed من public/js/seed.js');
  return QM.seed.build();
}

(async () => {
  const state = loadSeed();
  const orgRef = db.collection('orgs').doc(ORG);
  await orgRef.set({
    name: state.company.name,
    seededAt: admin.firestore.FieldValue.serverTimestamp(),
    company: state.company,
    settings: state.settings
  }, { merge: true });
  console.log('orgs/' + ORG + ' ✓');

  for (const key of Object.keys(MAP)) {
    const items = state[key] || [];
    let n = 0;
    for (let i = 0; i < items.length; i += 400) {
      const batch = db.batch();
      items.slice(i, i + 400).forEach((item) => {
        if (!item || !item.id) return;
        batch.set(orgRef.collection(MAP[key]).doc(String(item.id)), item, { merge: true });
        n += 1;
      });
      await batch.commit();
    }
    console.log('  ' + MAP[key] + ': ' + n);
  }

  if (OWNER_EMAIL) {
    if (!OWNER_PASSWORD || OWNER_PASSWORD.length < 6) throw new Error('OWNER_PASSWORD لازم 6 حروف على الأقل');
    let user;
    try {
      user = await admin.auth().getUserByEmail(OWNER_EMAIL);
    } catch (e) {
      user = await admin.auth().createUser({ email: OWNER_EMAIL, password: OWNER_PASSWORD, emailVerified: true });
    }
    await admin.auth().setCustomUserClaims(user.uid, { orgId: ORG, role: 'owner', deptId: null });
    await orgRef.collection('users').doc(user.uid).set({
      role: 'owner', orgId: ORG, email: OWNER_EMAIL, createdAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    console.log('مالك: ' + OWNER_EMAIL + ' (uid ' + user.uid + ') ✓');
  } else {
    console.log('ملحوظة: مفيش OWNER_EMAIL — اعمل الحساب من شاشة الدخول «أول مرة» أو من الكونسول.');
  }
  console.log('خلص.');
  process.exit(0);
})().catch((e) => {
  console.error('فشل:', e.message);
  process.exit(1);
});

