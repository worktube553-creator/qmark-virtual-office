'use strict';
/**
 * كيو مارك — دوال السيرفر (Node 20)
 * - aiCall: بروكسي للمساعد الذكي. المفاتيح بتقعد على السيرفر، والمتصفح ما بيشوفهاش.
 * - adminAddKey / adminDisableKey / adminDeleteKey / adminListKeys: للمالك بس، وبترجّع آخر 4 حروف.
 * - setUserRole: تعيين الدور (custom claims) — للمالك بس.
 * - bootstrapOrg: أول مرة بس، لتحويل أول حساب لمالك المؤسسة.
 * - systemAccessStatus / revealSystemAccess / adminSetSystemAccess / adminClearSystemAccess:
 *   وصول نظام كيو مارك = الرابط بس. الدوال دي متوقفة عن قصد وبترفض أي طلب،
 *   ومفيش أي بيانات دخول بتتخزن أو بترجع للمتصفح في النسخة دي.
 *
 * ملاحظة مهمة: الاختيار بيمشي على مفاتيح نفس النطاق (المدير العام أو قسم معيّن) بس،
 * والأقل استخدامًا. لو مفتاح خلص كريدته (429) بيتعمله تهدئة وبيترجع خطأ واضح —
 * مفيش أي تبديل تلقائي لمفتاح أو مشروع تاني للدوران على الكوتة.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { setGlobalOptions } = require('firebase-functions/v2');
const logger = require('firebase-functions/logger');
const admin = require('firebase-admin');
const crypto = require('crypto');

admin.initializeApp();
const db = admin.firestore();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10, timeoutSeconds: 60, memory: '256MiB' });

const AI_KEY_MASTER = defineSecret('AI_KEY_MASTER');

/* ------------------------------ أدوات عامة ------------------------------ */
function ctxOf(request) {
  const auth = request.auth;
  if (!auth) throw new HttpsError('unauthenticated', 'لازم تسجل دخول الأول.');
  const orgId = auth.token.orgId;
  const role = auth.token.role;
  if (!orgId || !role) throw new HttpsError('permission-denied', 'الحساب مش مربوط بمؤسسة أو مفيش له دور. كلم المالك.');
  return {
    uid: auth.uid, orgId, role,
    deptId: auth.token.deptId || null,
    personId: auth.token.personId || null,
    systemAdmin: auth.token.systemAdmin === true,
    email: auth.token.email || ''
  };
}
function requireOwner(c) {
  if (c.role !== 'owner') throw new HttpsError('permission-denied', 'الصلاحية دي للمالك بس.');
}
function orgCol(orgId, name) {
  return db.collection('orgs').doc(orgId).collection(name);
}
function ts(ms) { return admin.firestore.Timestamp.fromMillis(ms); }
function fmtWhen(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
async function audit(c, action, detail) {
  try {
    await orgCol(c.orgId, 'audit_log').add({
      action, detail: detail || {}, actorUid: c.uid, actorEmail: c.email, actorRole: c.role,
      at: admin.firestore.FieldValue.serverTimestamp()
    });
  } catch (e) {
    logger.warn('audit failed', e && e.message);
  }
}

/* ------------------------------ تشفير المفاتيح ------------------------------ */
function encrypt(plain, master) {
  const key = crypto.createHash('sha256').update(String(master)).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return { v: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function decrypt(rec, master) {
  if (!rec) return '';
  if (rec.v === 0) return rec.plain || '';
  const key = crypto.createHash('sha256').update(String(master)).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(rec.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(rec.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(rec.data, 'base64')), decipher.final()]).toString('utf8');
}
async function secretOf(c, keyId, master) {
  const doc = await orgCol(c.orgId, 'key_secrets').doc(keyId).get();
  if (!doc.exists) throw new HttpsError('not-found', 'سر المفتاح مش موجود على السيرفر.');
  const rec = doc.data();
  if (rec.v === 1 && !master) throw new HttpsError('failed-precondition', 'مفتاح التشفير AI_KEY_MASTER مش متظبط على السيرفر.');
  try {
    return decrypt(rec, master);
  } catch (e) {
    throw new HttpsError('failed-precondition', 'مش قادر يفك تشفير المفتاح. راجع AI_KEY_MASTER.');
  }
}

/* ------------------------------ المزوّدون ------------------------------ */
const PROVIDERS = { gemini: 'Google Gemini', openrouter: 'OpenRouter' };

function buildRequest(key, secret, opts) {
  const sys = String(opts.system || '');
  const prompt = String(opts.prompt || '');
  const maxTokens = Math.min(Math.max(parseInt(opts.maxTokens, 10) || 1024, 16), 4096);
  const temperature = typeof opts.temperature === 'number' ? opts.temperature : 0.35;

  if (key.provider === 'gemini') {
    const body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature, maxOutputTokens: maxTokens }
    };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };
    if (opts.json) body.generationConfig.responseMimeType = 'application/json';
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(key.model)}:generateContent?key=${encodeURIComponent(secret)}`,
      headers: { 'Content-Type': 'application/json' },
      body
    };
  }
  const body = { model: key.model, messages: [], max_tokens: maxTokens, temperature };
  if (sys) body.messages.push({ role: 'system', content: sys });
  body.messages.push({ role: 'user', content: prompt });
  if (opts.json) body.response_format = { type: 'json_object' };
  return {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}`, 'HTTP-Referer': 'https://qmarkeg.com', 'X-Title': 'Q Mark Office' },
    body
  };
}

function extractText(key, data) {
  try {
    if (key.provider === 'gemini') {
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      return (parts || []).map((p) => p.text || '').join('').trim();
    }
    const ch = data && data.choices && data.choices[0];
    return (ch && ch.message && String(ch.message.content || '').trim()) || '';
  } catch (e) {
    return '';
  }
}
function errText(txt) {
  let s = String(txt || '');
  try {
    const j = JSON.parse(s);
    s = String((j.error && (j.error.message || j.error.status)) || j.message || s);
  } catch (e) { /* نص عادي */ }
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > 200 ? s.slice(0, 200) + '…' : s;
}
async function scopeLabel(orgId, scope) {
  if (scope === 'director') return 'المدير العام';
  try {
    const d = await orgCol(orgId, 'departments').doc(scope).get();
    if (d.exists) return 'قسم ' + (d.data().name || scope);
  } catch (e) { /* تجاهل */ }
  return 'القسم ' + scope;
}

async function pickKey(orgId, scope) {
  const snap = await orgCol(orgId, 'key_pool')
    .where('scope', '==', scope).where('enabled', '==', true)
    .orderBy('requests', 'asc').limit(10).get();
  const now = Date.now();
  for (const doc of snap.docs) {
    const k = doc.data();
    const cd = k.cooldownUntil && k.cooldownUntil.toMillis ? k.cooldownUntil.toMillis() : 0;
    if (cd > now) continue;
    return Object.assign({ id: doc.id }, k);
  }
  return null;
}

async function callProvider(key, secret, opts) {
  const req = buildRequest(key, secret, opts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body), signal: controller.signal });
    const txt = await res.text();
    return { status: res.status, ok: res.ok, txt, retryAfter: res.headers.get('retry-after') };
  } finally {
    clearTimeout(timer);
  }
}

async function noteOk(c, key) {
  await orgCol(c.orgId, 'key_pool').doc(key.id).update({
    requests: admin.firestore.FieldValue.increment(1),
    lastUsedAt: admin.firestore.FieldValue.serverTimestamp(),
    cooldownUntil: null
  });
}
async function noteErr(c, key, kind, message, extra) {
  await orgCol(c.orgId, 'key_pool').doc(key.id).update(Object.assign({
    lastError: { kind, message, at: admin.firestore.FieldValue.serverTimestamp() }
  }, extra || {}));
}

/* ------------------------------ aiCall ------------------------------ */
exports.aiCall = onCall({ secrets: [AI_KEY_MASTER] }, async (request) => {
  const c = ctxOf(request);
  const data = request.data || {};
  const scope = String(data.scope || '');
  if (!scope) throw new HttpsError('invalid-argument', 'مفيش نطاق محدد للطلب.');

  if (scope === 'director') {
    if (c.role !== 'owner' && c.role !== 'manager') {
      throw new HttpsError('permission-denied', 'طلبات المدير العام للمالك أو المدير بس.');
    }
  } else if (c.role === 'member' && c.deptId !== scope) {
    throw new HttpsError('permission-denied', 'مفتاح القسم بيستخدم لطلبات قسمك بس.');
  }

  const key = await pickKey(c.orgId, scope);
  const label = await scopeLabel(c.orgId, scope);
  if (!key) {
    const inScope = await orgCol(c.orgId, 'key_pool').where('scope', '==', scope).get();
    if (inScope.empty) {
      throw new HttpsError('failed-precondition', `مفيش مفتاح ذكاء اصطناعي متسجل لـ${label}. ضيفه من شاشة المفاتيح.`);
    }
    let soonest = null;
    inScope.docs.forEach((d) => {
      const k = d.data();
      const cd = k.cooldownUntil && k.cooldownUntil.toMillis ? k.cooldownUntil.toMillis() : 0;
      if (cd > Date.now() && (!soonest || cd < soonest.cd)) soonest = { cd, label: k.label };
    });
    if (soonest) {
      throw new HttpsError('resource-exhausted', `مفتاح ${label} «${soonest.label}» خلص كريدته لحد ${fmtWhen(soonest.cd)}. مش هينتقل لمفتاح تاني لوحده.`);
    }
    throw new HttpsError('failed-precondition', `كل مفاتيح ${label} معطّلة. فعّل مفتاح من شاشة المفاتيح.`);
  }

  const master = process.env.AI_KEY_MASTER || '';
  const secret = await secretOf(c, key.id, master);
  const opts = {
    system: data.system, prompt: data.prompt, json: !!data.json,
    maxTokens: data.maxTokens, temperature: data.temperature
  };

  let tries = 0;
  let last = null;
  while (tries < 3) {
    tries += 1;
    try {
      last = await callProvider(key, secret, opts);
    } catch (e) {
      if (tries < 3) continue;
      await noteErr(c, key, 'network', String(e && e.message || e));
      throw new HttpsError('unavailable', 'مش قادر أوصل للمزوّد من السيرفر: ' + String(e && e.message || e));
    }
    if (last.ok) break;
    if (last.status === 429) {
      const secs = parseInt(last.retryAfter, 10);
      const waitMs = (!isNaN(secs) && secs > 0 ? secs : 3600) * 1000;
      const until = Date.now() + waitMs;
      await noteErr(c, key, 'quota', errText(last.txt), { cooldownUntil: ts(until) });
      await audit(c, 'aiQuota', { keyId: key.id, label: key.label, until });
      throw new HttpsError('resource-exhausted', `مفتاح ${label} «${key.label}» خلص كريدته لحد ${fmtWhen(until)}. مش هينتقل لمفتاح تاني لوحده — قرر انت.`);
    }
    const authish = last.status === 401 || last.status === 403 ||
      (last.status === 400 && /api[_ ]?key[_ ]?(not valid|invalid)|invalid[_ ]?api[_ ]?key/i.test(last.txt));
    if (authish) {
      await noteErr(c, key, 'auth', errText(last.txt), { enabled: false });
      await audit(c, 'aiKeyDisabled', { keyId: key.id, label: key.label, status: last.status });
      throw new HttpsError('permission-denied', `المفتاح «${key.label}» مرفوض (${last.status}) واتعطّل. اتأكد من المفتاح والموديل ${key.model}.`);
    }
    if (last.status >= 500 && tries < 3) continue;
    await noteErr(c, key, last.status >= 500 ? 'server' : 'http', errText(last.txt));
    throw new HttpsError('internal', `المزوّد رجّع خطأ ${last.status} بعد ${tries} محاولة: ${errText(last.txt)}`);
  }

  let payload = null;
  try {
    payload = JSON.parse(last.txt);
  } catch (e) {
    await noteErr(c, key, 'badjson', 'رد المزوّد مش JSON');
    throw new HttpsError('internal', 'رد المزوّد مش JSON صالح.');
  }
  const text = extractText(key, payload);
  if (!text) {
    await noteErr(c, key, 'empty', 'رد فاضي من المزوّد');
    throw new HttpsError('internal', 'المزوّد رجّع رد فاضي.');
  }
  await noteOk(c, key);
  return { ok: true, text, provider: key.provider, model: key.model, masked: '••••••••' + (key.last4 || ''), keyId: key.id };
});

/* ------------------------------ إدارة المفاتيح (مالك فقط) ------------------------------ */
exports.adminAddKey = onCall({ secrets: [AI_KEY_MASTER] }, async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  const d = request.data || {};
  const label = String(d.label || '').trim();
  const provider = String(d.provider || '');
  const model = String(d.model || '').trim();
  const scope = String(d.scope || '');
  const secret = String(d.secret || '').trim();
  if (!label) throw new HttpsError('invalid-argument', 'اكتب اسم للمفتاح.');
  if (!PROVIDERS[provider]) throw new HttpsError('invalid-argument', 'المزوّد لازم يكون gemini أو openrouter.');
  if (!model) throw new HttpsError('invalid-argument', 'اكتب اسم الموديل.');
  if (!scope) throw new HttpsError('invalid-argument', 'اختار النطاق (المدير العام أو قسم).');
  if (secret.length < 8) throw new HttpsError('invalid-argument', 'المفتاح قصير جدًا.');

  const master = process.env.AI_KEY_MASTER || '';
  const keyRef = orgCol(c.orgId, 'key_pool').doc();
  await orgCol(c.orgId, 'key_secrets').doc(keyRef.id).set(master ? encrypt(secret, master) : { v: 0, plain: secret });
  await keyRef.set({
    label, provider, model, scope, enabled: true, requests: 0,
    lastUsedAt: null, lastError: null, cooldownUntil: null,
    last4: secret.slice(-4), createdAt: admin.firestore.FieldValue.serverTimestamp(), createdBy: c.uid
  });
  await audit(c, 'addKey', { keyId: keyRef.id, label, provider, model, scope });
  return { ok: true, id: keyRef.id, last4: secret.slice(-4), encrypted: !!master };
});

exports.adminDisableKey = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  const d = request.data || {};
  const keyId = String(d.keyId || '');
  const enabled = !!d.enabled;
  if (!keyId) throw new HttpsError('invalid-argument', 'مفيش مفتاح محدد.');
  const patch = { enabled };
  if (enabled) patch.cooldownUntil = null;
  await orgCol(c.orgId, 'key_pool').doc(keyId).update(patch);
  await audit(c, enabled ? 'enableKey' : 'disableKey', { keyId });
  return { ok: true, keyId, enabled };
});

exports.adminDeleteKey = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  const keyId = String((request.data || {}).keyId || '');
  if (!keyId) throw new HttpsError('invalid-argument', 'مفيش مفتاح محدد.');
  await orgCol(c.orgId, 'key_secrets').doc(keyId).delete();
  await orgCol(c.orgId, 'key_pool').doc(keyId).delete();
  await audit(c, 'deleteKey', { keyId });
  return { ok: true, keyId };
});

exports.adminListKeys = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  const snap = await orgCol(c.orgId, 'key_pool').orderBy('createdAt', 'desc').get();
  return {
    ok: true,
    keys: snap.docs.map((doc) => {
      const k = doc.data();
      return {
        id: doc.id, label: k.label, provider: k.provider, model: k.model, scope: k.scope,
        enabled: k.enabled !== false, requests: k.requests || 0,
        last4: k.last4 || '', lastUsedAt: k.lastUsedAt || null,
        lastError: k.lastError || null, cooldownUntil: k.cooldownUntil || null
      };
    })
  };
});

/* ------------------------------ الأدوار ------------------------------ */
exports.setUserRole = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  const d = request.data || {};
  const uid = String(d.uid || '');
  const role = String(d.role || '');
  const deptId = d.deptId ? String(d.deptId) : null;
  if (!uid) throw new HttpsError('invalid-argument', 'مفيش مستخدم محدد.');
  if (['owner', 'manager', 'member'].indexOf(role) === -1) throw new HttpsError('invalid-argument', 'الدور لازم يكون owner أو manager أو member.');
  const personId = d.personId ? String(d.personId) : null;
  const systemAdmin = d.systemAdmin === true;
  await admin.auth().setCustomUserClaims(uid, { orgId: c.orgId, role, deptId, personId, systemAdmin });
  await orgCol(c.orgId, 'users').doc(uid).set(
    { role, deptId, personId, systemAdmin, orgId: c.orgId, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
    { merge: true }
  );
  await audit(c, 'setUserRole', { uid, role, deptId, personId, systemAdmin });
  return { ok: true, uid, role, deptId, personId, systemAdmin };
});

/* ------------------------------ أول تشغيل ------------------------------ */
// بتحوّل أول حساب مسجّل لدور المالك لمؤسسة جديدة. بتشتغل مرة واحدة بس لو المؤسسة لسه مفيهاش أعضاء.
exports.bootstrapOrg = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'لازم تسجل دخول الأول.');
  const orgId = String((request.data || {}).orgId || 'qmark').replace(/[^\w-]/g, '');
  const orgRef = db.collection('orgs').doc(orgId);
  const orgSnap = await orgRef.get();
  if (orgSnap.exists && orgSnap.data().bootstrappedBy) {
    throw new HttpsError('already-exists', 'المؤسسة دي معمول لها إعداد قبل كده. كلم المالك الحالي.');
  }
  await orgRef.set({ name: 'كيو مارك', bootstrappedBy: request.auth.uid, createdAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  await admin.auth().setCustomUserClaims(request.auth.uid, { orgId, role: 'owner', deptId: null });
  await orgCol(orgId, 'users').doc(request.auth.uid).set({
    role: 'owner', orgId, email: request.auth.token.email || '', createdAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  return { ok: true, orgId, note: 'الحساب بقى مالك المؤسسة. اعمل خروج ودخول تاني عشان الصلاحيات تتحدث.' };
});

/* ------------------------------ وصول نظام كيو مارك ------------------------------ */
/* النسخة دي «رابط بس»: مفيش اسم مستخدم ولا كلمة مرور بيتخزنوا في التطبيق،
   ومفيش أي دالة بترجّع بيانات دخول للمتصفح. الدوال دي متوقفة عن قصد وبترفض
   من غير ما تقرأ أو تكتب أي حاجة في Firestore.
   إعادة تشغيلها قرار سيرفر بمراجعة (تشفير + صلاحية + تسجيل كشف)، ومش حاجة تتفتح من المتصفح.
   الرابط نفسه مش سر: بيتخزن في settings.systemAccess.link مع إعدادات الشركة. */
const ACCESS_DISABLED_MSG = 'بيانات الدخول متوقفة في النسخة دي — الصفحة بتعرض الرابط بس.';

exports.systemAccessStatus = onCall(async (request) => {
  ctxOf(request); // لازم يكون مسجل دخول، وبس. مفيش قراءة لأي مستند أسرار.
  return { allowed: false, disabled: true, hasSecret: false, message: ACCESS_DISABLED_MSG };
});

exports.revealSystemAccess = onCall(async (request) => {
  ctxOf(request);
  logger.info('revealSystemAccess refused: disabled in this build');
  throw new HttpsError('failed-precondition', ACCESS_DISABLED_MSG);
});

exports.adminSetSystemAccess = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  logger.info('adminSetSystemAccess refused: disabled in this build');
  throw new HttpsError('failed-precondition', ACCESS_DISABLED_MSG);
});

exports.adminClearSystemAccess = onCall(async (request) => {
  const c = ctxOf(request);
  requireOwner(c);
  throw new HttpsError('failed-precondition', 'المسح من التطبيق متوقف. لو فيه مستند قديم امسحه من Firebase Console.');
});

