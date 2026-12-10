/* v4: طبقة فايربيز (Auth + Firestore + Cloud Functions)
   - لو الإعدادات في firebase-config.js مش متظبطة: كل حاجة بتفضل محلية ومفيش أي نداء خارجي.
   - الأدوار (owner/manager/member) بتيجي من custom claims، والصلاحيات الحقيقية في firestore.rules على السيرفر.
   - المفاتيح في الوضع السحابي مابتوصلش المتصفح خالص: كل النداءات بتمر على Cloud Function. */
(function (global) {
  'use strict';
  var QM = global.QM;
  var cfg = global.QMARK_FIREBASE || {};
  var SDK_V = '10.12.2';
  var fb = {
    ready: false, mode: 'local', user: null, role: null, orgId: '', deptId: null,
    error: '', lastSync: null, keyMeta: [], pushing: false, pushTimer: null
  };

  var MAP = {
    departments: 'departments', people: 'members', tasks: 'tasks', leads: 'leads',
    vacancies: 'vacancies', penalties: 'penalties', training: 'training_sessions', notes: 'notes'
  };

  function configured() {
    return !!(cfg.enabled && cfg.apiKey && cfg.projectId && cfg.appId && String(cfg.projectId).indexOf('REPLACE') === -1);
  }
  fb.configured = configured;
  function toast(msg) {
    if (QM.ui && QM.ui.helpers && QM.ui.helpers.toast) QM.ui.helpers.toast(msg);
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  /* ------------------------------ تحميل SDK ------------------------------ */
  function loadSdk() {
    if (fb._sdk) return Promise.resolve(fb._sdk);
    var base = 'https://www.gstatic.com/firebasejs/' + SDK_V + '/';
    return Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js'),
      import(base + 'firebase-functions.js')
    ]).then(function (m) {
      fb._sdk = {
        initializeApp: m[0].initializeApp,
        getAuth: m[1].getAuth, onAuthStateChanged: m[1].onAuthStateChanged,
        signInWithEmailAndPassword: m[1].signInWithEmailAndPassword,
        signOut: m[1].signOut, sendPasswordResetEmail: m[1].sendPasswordResetEmail,
        createUserWithEmailAndPassword: m[1].createUserWithEmailAndPassword,
        getFirestore: m[2].getFirestore, doc: m[2].doc, getDoc: m[2].getDoc,
        collection: m[2].collection, getDocs: m[2].getDocs,
        writeBatch: m[2].writeBatch, serverTimestamp: m[2].serverTimestamp,
        getFunctions: m[3].getFunctions, httpsCallable: m[3].httpsCallable
      };
      return fb._sdk;
    });
  }

  /* ------------------------------ شاشة الدخول ------------------------------ */
  function loginScreen(mode) {
    var old = document.getElementById('fbLogin');
    if (old) old.remove();
    var box = el('div', 'fb-login');
    box.id = 'fbLogin';
    var isFirst = mode === 'first';
    box.innerHTML =
      '<div class="fb-card">' +
      '<div class="fb-brand"><span class="fb-q">Q</span><div><strong>كيو مارك</strong><span>المقر الافتراضي — النسخة السحابية</span></div></div>' +
      '<h2>' + (isFirst ? 'إنشاء حساب المالك' : 'تسجيل الدخول') + '</h2>' +
      '<p class="fb-sub">' + (isFirst
        ? 'أول حساب في المؤسسة بيبقى مالك. بعد كده المالك بيضيف باقي الأعضاء من شاشة الإعدادات.'
        : 'الدخول بالبريد وكلمة السر. الصلاحيات بتتحدد من السيرفر حسب دورك.') + '</p>' +
      '<form id="fbForm">' +
      '<label>البريد الإلكتروني<input type="email" name="email" required autocomplete="username" dir="ltr"></label>' +
      '<label>كلمة السر<input type="password" name="pass" required minlength="6" autocomplete="current-password" dir="ltr"></label>' +
      '<button type="submit" class="fb-btn">' + (isFirst ? 'أنشئ الحساب وابدأ' : 'دخول') + '</button>' +
      '</form>' +
      '<div class="fb-links">' +
      (isFirst ? '<a href="#" data-fb="login">عندي حساب بالفعل</a>' : '<a href="#" data-fb="first">أول مرة؟ أنشئ حساب المالك</a>' +
        ' · <a href="#" data-fb="reset">نسيت كلمة السر</a>') +
      '</div>' +
      '<div class="fb-note">مش متصل بفايربيز؟ التطبيق بيشتغل محلي من غير حساب — اقفل الشاشة دي واشتغل عادي.</div>' +
      '<button type="button" class="fb-skip" data-fb="skip">الشغل المحلي (من غير حساب)</button>' +
      '<div class="fb-err" id="fbErr"></div>' +
      '</div>';
    document.body.appendChild(box);
    var err = box.querySelector('#fbErr');
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-fb]');
      if (!a) return;
      e.preventDefault();
      var act = a.getAttribute('data-fb');
      if (act === 'skip') { box.remove(); toast('شغال محلي على الجهاز ده'); return; }
      if (act === 'login') { loginScreen('login'); return; }
      if (act === 'first') { loginScreen('first'); return; }
      if (act === 'reset') {
        var em = box.querySelector('[name="email"]').value.trim();
        if (!em) { err.textContent = 'اكتب البريد الأول.'; return; }
        fb.sdk.sendPasswordResetEmail(fb.auth, em)
          .then(function () { err.textContent = 'بعتنالك لينك تغيير كلمة السر على البريد.'; })
          .catch(function (e2) { err.textContent = arErr(e2); });
      }
    });
    box.querySelector('#fbForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(e.target);
      var email = String(f.get('email') || '').trim();
      var pass = String(f.get('pass') || '');
      err.textContent = 'لحظة…';
      var p = isFirst
        ? fb.sdk.createUserWithEmailAndPassword(fb.auth, email, pass)
            .then(function () { return fb.call('bootstrapOrg', { orgId: cfg.orgId || 'qmark' }); })
            .then(function () { return fb.sdk.signOut(fb.auth); })
            .then(function () {
              err.textContent = 'اتعمل حساب المالك. سجّل دخول تاني بنفس البيانات.';
              loginScreen('login');
              throw { silent: true };
            })
        : fb.sdk.signInWithEmailAndPassword(fb.auth, email, pass);
      p.then(function () { box.remove(); })
        .catch(function (e2) { if (!e2 || !e2.silent) err.textContent = arErr(e2); });
    });
  }
  function arErr(e) {
    var c = (e && e.code) || '';
    if (c.indexOf('invalid-credential') !== -1 || c.indexOf('wrong-password') !== -1 || c.indexOf('user-not-found') !== -1) return 'البريد أو كلمة السر غلط.';
    if (c.indexOf('email-already-in-use') !== -1) return 'البريد ده متسجل قبل كده — سجّل دخول.';
    if (c.indexOf('weak-password') !== -1) return 'كلمة السر ضعيفة (٦ حروف على الأقل).';
    if (c.indexOf('network') !== -1) return 'مشكلة إنترنت.';
    return (e && (e.message || e.code)) || 'حصل خطأ.';
  }

  /* ------------------------------ نداء الدوال ------------------------------ */
  fb.call = function (name, data) {
    if (!fb._sdk || !fb.fns) return Promise.reject(new Error('فايربيز مش جاهز'));
    var fn = fb._sdk.httpsCallable(fb.fns, name);
    return fn(data || {}).then(function (r) { return r.data; });
  };

  /* ------------------------------ قراءة وكتابة البيانات ------------------------------ */
  function toIso(v) {
    if (!v) return null;
    if (typeof v === 'string') return v;
    if (typeof v.toDate === 'function') return v.toDate().toISOString();
    if (typeof v.seconds === 'number') return new Date(v.seconds * 1000).toISOString();
    return null;
  }
  fb.pull = function () {
    var s = fb._sdk, org = fb.orgId;
    var orgRef = s.doc(fb.db, 'orgs', org);
    return s.getDoc(orgRef).then(function (snap) {
      var head = snap.exists() ? snap.data() : {};
      var jobs = Object.keys(MAP).map(function (key) {
        return s.getDocs(s.collection(fb.db, 'orgs', org, MAP[key])).then(function (q) {
          var arr = [];
          q.forEach(function (d) { arr.push(Object.assign({ id: d.id }, d.data())); });
          return { key: key, arr: arr };
        });
      });
      var extra = ['skill_matrix', 'handovers'].map(function (name) {
        return s.getDocs(s.collection(fb.db, 'orgs', org, name)).then(function (q) {
          var arr = [];
          q.forEach(function (d) { arr.push(Object.assign({ id: d.id }, d.data())); });
          return { name: name, arr: arr };
        }).catch(function () { return { name: name, arr: [] }; });
      });
      return Promise.all(jobs.concat(extra)).then(function (res) {
        var state = {
          version: 1,
          company: head.company || null,
          settings: head.settings || null
        };
        var matrix = [], handovers = [];
        res.forEach(function (r) {
          if (r.key) { state[r.key] = r.arr; return; }
          if (r.name === 'skill_matrix') matrix = r.arr;
          if (r.name === 'handovers') handovers = r.arr;
        });
        // دمج المهارات في الأعضاء
        var byPerson = {};
        matrix.forEach(function (m) { if (m && m.personId) byPerson[m.personId] = m.skills || []; });
        (state.people || []).forEach(function (p) {
          if (p && p.id && byPerson[p.id]) p.skills = byPerson[p.id];
        });
        // دمج التسليمات في المهام
        var byTask = {};
        handovers.forEach(function (h) {
          if (!h || !h.taskId) return;
          byTask[h.taskId] = byTask[h.taskId] || [];
          byTask[h.taskId].push(h);
        });
        (state.tasks || []).forEach(function (t) {
          if (t && t.id && byTask[t.id]) {
            t.handoffs = byTask[t.id].sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
          }
        });
        return state;
      });
    });
  };

  fb.applyState = function (state) {
    if (!state || !state.departments || !state.departments.length) return false;
    var st = QM.store.state;
    ['company', 'settings'].forEach(function (k) { if (state[k]) st[k] = Object.assign({}, st[k] || {}, state[k]); });
    Object.keys(MAP).forEach(function (k) { if (Array.isArray(state[k])) st[k] = state[k]; });
    if (!st.activity) st.activity = [];
    QM.store.emit();
    if (QM.v2 && QM.v2.ensure) QM.v2.ensure();
    QM.ui.renderView();
    return true;
  };

  fb.schedulePush = function () {
    if (!fb.ready || fb.pushing) return;
    clearTimeout(fb.pushTimer);
    fb.pushTimer = setTimeout(function () { fb.push().catch(function () { /* بص في الكونسول */ }); }, 900);
  };

  fb.push = function () {
    if (!fb.ready) return Promise.resolve(false);
    var s = fb._sdk, org = fb.orgId, st = QM.store.state;
    fb.pushing = true;
    var head = s.doc(fb.db, 'orgs', org);
    var batch = s.writeBatch(fb.db);
    var n = 0;
    var ops = [];
    ops.push(function () {
      batch.set(head, { company: st.company || {}, settings: st.settings || {}, updatedAt: s.serverTimestamp() }, { merge: true });
    });
    Object.keys(MAP).forEach(function (key) {
      (st[key] || []).forEach(function (item) {
        if (!item || !item.id) return;
        var ref = s.doc(fb.db, 'orgs', org, MAP[key], String(item.id));
        var clean = Object.assign({}, item);
        delete clean.__proto__;
        ops.push(function () { batch.set(ref, clean, { merge: true }); });
      });
    });
    // المهارات: سكيل منفصل لكل عضو
    (st.people || []).forEach(function (p) {
      if (!p || !p.id || !p.skills) return;
      ops.push(function () {
        batch.set(s.doc(fb.db, 'orgs', org, 'skill_matrix', String(p.id)), { personId: p.id, skills: p.skills }, { merge: true });
      });
    });
    // التسليمات: مستند لكل تسليم
    (st.tasks || []).forEach(function (t) {
      if (!t || !t.id) return;
      (t.handoffs || []).forEach(function (h, i) {
        var hid = String(t.id) + '_' + i;
        ops.push(function () {
          batch.set(s.doc(fb.db, 'orgs', org, 'handovers', hid), Object.assign({ taskId: t.id }, h), { merge: true });
        });
      });
    });

    // حذف العناصر اللي اتشالت محليًا (مقارنة بالمعرّفات اللي شفناها آخر مرة)
    var seen = {};
    Object.keys(MAP).forEach(function (key) { (st[key] || []).forEach(function (i) { if (i && i.id) seen[MAP[key] + '/' + i.id] = true; }); });
    (fb._ids || []).forEach(function (path) {
      if (!seen[path]) {
        var parts = path.split('/');
        ops.push(function () { batch.delete(s.doc(fb.db, 'orgs', org, parts[0], parts[1])); });
      }
    });
    ops.forEach(function (f) { f(); n += 1; });
    return batch.commit().then(function () {
      fb._ids = Object.keys(seen);
      fb.lastSync = new Date().toISOString();
      fb.pushing = false;
      return true;
    }).catch(function (e) {
      fb.pushing = false;
      fb.error = (e && e.message) || 'فشل الحفظ على السحابة';
      toast('الحفظ على السحابة فشل: ' + fb.error + ' — البيانات محفوظة محليًا.');
      return false;
    });
  };

  /* ------------------------------ المفاتيح والمساعد ------------------------------ */
  function installAi() {
    if (!QM.ai) return;
    var s = fb._sdk;
    var serverStore = {
      mode: 'server',
      read: function () { return fb.keyMeta || []; },
      write: function () { return false; },
      clear: function () { return false; }
    };
    QM.ai.keyStore = serverStore;
    fb.refreshKeys = function () {
      return fb.call('adminListKeys', {}).then(function (r) {
        fb.keyMeta = (r.keys || []).map(function (k) {
          return {
            id: k.id, label: k.label, provider: k.provider, model: k.model, scope: k.scope,
            enabled: k.enabled, requests: k.requests, last4: k.last4,
            lastUsedAt: toIso(k.lastUsedAt), lastError: k.lastError || null,
            exhaustedUntil: toIso(k.cooldownUntil)
          };
        });
        return fb.keyMeta;
      }).catch(function () { return fb.keyMeta; });
    };
    var origAdd = QM.ai.add, origRemove = QM.ai.remove, origEnable = QM.ai.setEnabled, origClear = QM.ai.clearQuota;
    QM.ai.add = function (data) {
      if (!fb.ready) return origAdd(data);
      return fb.call('adminAddKey', {
        label: data.label, provider: data.provider, model: data.model, scope: data.scope, secret: data.key
      }).then(function (r) {
        return fb.refreshKeys().then(function () {
          return { ok: true, id: r.id, last4: r.last4, encrypted: r.encrypted };
        });
      }).catch(function (e) { return { ok: false, error: e.message || 'فشل حفظ المفتاح على السيرفر' }; });
    };
    QM.ai.remove = function (id) {
      if (!fb.ready) return origRemove(id);
      return fb.call('adminDeleteKey', { keyId: id }).then(function () { return fb.refreshKeys(); })
        .catch(function () { return false; });
    };
    QM.ai.setEnabled = function (id, on) {
      if (!fb.ready) return origEnable(id, on);
      return fb.call('adminDisableKey', { keyId: id, enabled: !!on }).then(function () { return fb.refreshKeys(); })
        .catch(function () { return false; });
    };
    QM.ai.clearQuota = function (id) {
      if (!fb.ready) return origClear(id);
      return fb.call('adminDisableKey', { keyId: id, enabled: true }).then(function () { return fb.refreshKeys(); })
        .catch(function () { return false; });
    };
    QM.ai.call = function (opts) {
      if (!fb.ready) return Promise.reject(new Error('not ready'));
      return fb.call('aiCall', {
        scope: opts.scope || 'director', system: opts.system, prompt: opts.prompt,
        json: !!opts.json, maxTokens: opts.maxTokens, temperature: opts.temperature
      }).then(function (d) {
        return { ok: true, text: d.text, provider: d.provider, model: d.model, masked: d.masked, keyId: d.keyId, scope: opts.scope };
      }).catch(function (e) {
        return { ok: false, error: { kind: (e && e.code) || 'server', message: (e && e.message) || 'خطأ من السيرفر' }, scope: opts.scope };
      });
    };
  }

  /* ------------------------------ الهوكس ------------------------------ */
  function hookStore() {
    if (fb._hooked) return;
    fb._hooked = true;
    var origSave = QM.store.save;
    QM.store.save = function () {
      var r = origSave.apply(QM.store, arguments);
      if (fb.ready) fb.schedulePush();
      return r;
    };
  }

  function applyRole(claims, user) {
    fb.role = claims.role || null;
    fb.orgId = claims.orgId || cfg.orgId || 'qmark';
    fb.deptId = claims.deptId || null;
    if (fb.role) {
      QM.ui.role = fb.role;
      QM.store.state.settings.previewRole = fb.role;
    }
    if (fb.role === 'member' || fb.role === 'manager') {
      var me = (QM.store.state.people || []).filter(function (p) {
        return (p.email && user.email && p.email.toLowerCase() === user.email.toLowerCase());
      })[0];
      if (me) { QM.ui.actorId = me.id; QM.store.state.settings.previewActorId = me.id; }
    }
    if (QM.ui.renderHeader) QM.ui.renderHeader();
  }

  function afterLogin(user) {
    fb.user = user;
    return fb._sdk.getDoc(fb._sdk.doc(fb.db, 'orgs', fb.orgId, 'users', user.uid)).catch(function () { return null; })
      .then(function (uSnap) {
        var claims = { role: null, orgId: cfg.orgId || 'qmark', deptId: null };
        var fromDoc = uSnap && uSnap.exists() ? uSnap.data() : null;
        if (fromDoc) { claims.role = fromDoc.role; claims.orgId = fromDoc.orgId || claims.orgId; claims.deptId = fromDoc.deptId || null; }
        if (!claims.role) {
          return user.getIdTokenResult().then(function (t) {
            var c = t.claims || {};
            return { role: c.role || null, orgId: c.orgId || claims.orgId, deptId: c.deptId || null };
          });
        }
        return claims;
      })
      .then(function (claims) {
        if (!claims.role) {
          toast('الحساب مش له دور لسه — كلم المالك يظبط صلاحيتك من setUserRole.');
        }
        fb.orgId = claims.orgId || fb.orgId;
        return fb.pull().then(function (state) {
          var had = fb.applyState(state);
          applyRole(claims, user);
          if (!had) toast('مفيش بيانات على السحابة لسه — ارفع نسخة من شاشة الإعدادات.');
          return fb.refreshKeys();
        }).then(function () {
          fb.ready = true;
          fb.mode = 'cloud';
          hookStore();
          installAi();
          fb._ids = (function () {
            var out = [];
            Object.keys(MAP).forEach(function (k) { (QM.store.state[k] || []).forEach(function (i) { if (i && i.id) out.push(MAP[k] + '/' + i.id); }); });
            return out;
          })();
          badge();
          toast('متصل بالسحابة — ' + (fb.role === 'owner' ? 'مالك' : fb.role === 'manager' ? 'مدير' : 'عضو'));
          return fb;
        });
      });
  }

  function badge() {
    var side = document.querySelector('.topbar-side');
    if (!side || document.getElementById('fbBadge')) return;
    var b = el('span', 'chip-btn', fb.ready ? ('سحابي · ' + (fb.role === 'owner' ? 'مالك' : fb.role === 'manager' ? 'مدير' : 'عضو')) : 'محلي');
    b.id = 'fbBadge';
    b.title = fb.ready ? 'متصل بفايربيز' : 'تخزين محلي على الجهاز';
    b.addEventListener('click', function () {
      if (!fb.ready) return;
      if (!global.confirm('تسجيل الخروج من الحساب السحابي؟')) return;
      fb._sdk.signOut(fb.auth).then(function () { global.location.reload(); });
    });
    side.appendChild(b);
  }

  /* ------------------------------ البدء ------------------------------ */
  fb.start = function () {
    if (!configured()) {
      fb.mode = 'local';
      badge();
      return Promise.resolve(fb);
    }
    return loadSdk().then(function (sdk) {
      var app = sdk.initializeApp(cfg);
      fb.auth = sdk.getAuth(app);
      fb.db = sdk.getFirestore(app);
      fb.fns = sdk.getFunctions(app, cfg.functionsRegion || 'europe-west1');
      badge();
      return new Promise(function (resolve) {
        sdk.onAuthStateChanged(fb.auth, function (user) {
          if (!user) { loginScreen('login'); resolve(fb); return; }
          afterLogin(user).then(resolve).catch(function (e) {
            fb.error = (e && e.message) || 'فشل تحميل البيانات';
            toast('فشل تحميل البيانات من السحابة: ' + fb.error + ' — شغال محلي.');
            resolve(fb);
          });
        });
      });
    }).catch(function (e) {
      fb.error = (e && e.message) || 'فشل تهيئة فايربيز';
      toast('فايربيز مش متظبط: ' + fb.error + ' — التطبيق شغال محلي.');
      badge();
      return fb;
    });
  };

  QM.fb = fb;
})(window);

export const fb = window.QM.fb;

