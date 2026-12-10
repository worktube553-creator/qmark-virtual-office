#!/usr/bin/env node
'use strict';
/**
 * تعيين دور مستخدم (custom claims + users/{uid}).
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/set-role.js \
 *     --email ahmed@example.com --role manager --dept d-field --org qmark
 *     --email system@qmarkeg.com --role member --dept d-system --person p-system --system-admin
 * الأدوار: owner | manager | member
 * --person: ربط الحساب بعضو في التطبيق (p-system = مسؤول نظام كيو مارك)
 * --system-admin: يدّي الحق إنه يكشف بيانات وصول النظام (الكشف بيتسجل)
 */
const admin = require('firebase-admin');
const args = process.argv.slice(2);
function arg(n, d) {
  const i = args.indexOf('--' + n);
  return i !== -1 && args[i + 1] ? args[i + 1] : d;
}
const email = arg('email', '');
const role = arg('role', 'member');
const dept = arg('dept', '') || null;
const org = arg('org', 'qmark');
const person = arg('person', '') || null;
const systemAdmin = args.indexOf('--system-admin') !== -1;

if (!email) { console.error('لازم --email'); process.exit(1); }
if (['owner', 'manager', 'member'].indexOf(role) === -1) { console.error('الدور لازم owner/manager/member'); process.exit(1); }

admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || arg('project', undefined) });
(async () => {
  const user = await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid, { orgId: org, role, deptId: dept, personId: person, systemAdmin });
  await admin.firestore().collection('orgs').doc(org).collection('users').doc(user.uid).set({
    role, orgId: org, deptId: dept, personId: person, systemAdmin, email, updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  console.log(`تم: ${email} → ${role}${dept ? ' · ' + dept : ''}${person ? ' · ' + person : ''}${systemAdmin ? ' · system-admin' : ''} (uid ${user.uid})`);
  console.log('المستخدم لازم يعمل خروج ودخول تاني عشان الصلاحيات الجديدة تتفعّل.');
  process.exit(0);
})().catch((e) => { console.error('فشل:', e.message); process.exit(1); });

