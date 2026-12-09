/* التخزين: حفظ فعلي في المتصفح (localStorage) + منطق البيانات */
(function (global) {
  'use strict';
  var QM = global.QM = global.QM || {};
  var KEY = 'qmark-office-v1';
  var listeners = [];

  var store = {
    KEY: KEY,
    state: null,
    persistOk: true,
    persistError: '',
    cloudStatus: 'local',
    cloudError: '',
    _cloudDoc: null,
    _cloudUnsub: null,

    uid: function (prefix) {
      return (prefix || 'x') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    },

    now: function () { return new Date().toISOString(); },

    load: function () {
      var raw = null;
      try {
        raw = global.localStorage.getItem(KEY);
      } catch (e) {
        store.persistOk = false;
        store.persistError = 'المتصفح مانع التخزين المحلي في هذه النافذة';
      }
      var parsed = null;
      if (raw) {
        try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
      }
      var base = QM.seed.build();
      if (parsed && parsed.version && parsed.people && parsed.departments && parsed.tasks) {
        store.state = store.migrate(parsed, base);
      } else {
        store.state = base;
        store.saveLocal();
      }
      store.initCloud();
      return store.state;
    },

    initCloud: function () {
      var cfg = QM.firebaseConfig;
      if (!global.firebase || !cfg || !cfg.projectId) {
        store.cloudStatus = 'local';
        return;
      }
      try {
        store.cloudStatus = 'connecting';
        if (!global.firebase.apps.length) {
          global.firebase.initializeApp(cfg);
        }
        var db = global.firebase.firestore();
        var path = QM.firestorePath || { collection: 'offices', doc: 'qmark-main' };
        store._cloudDoc = db.collection(path.collection).doc(path.doc);
        if (store._cloudUnsub) store._cloudUnsub();
        store._cloudUnsub = store._cloudDoc.onSnapshot(function (snap) {
          if (snap.metadata && snap.metadata.hasPendingWrites) return;
          if (snap.exists) {
            var data = snap.data();
            if (data && data.people && data.departments) {
              store.state = store.migrate(data, QM.seed.build());
              store.saveLocal();
              store.cloudStatus = 'connected';
              store.cloudError = '';
              store.emit();
            }
          } else {
            store.cloudStatus = 'connected';
            store.cloudError = '';
            store.cloudSave();
          }
        }, function (err) {
          store.cloudStatus = 'error';
          store.cloudError = err && err.message ? err.message : 'تعذر الاتصال بـ Firestore';
          store.emit();
        });
      } catch (e) {
        store.cloudStatus = 'error';
        store.cloudError = e && e.message ? e.message : 'خطأ في تهيئة Firebase';
      }
    },

    cloudSave: function () {
      if (!store._cloudDoc) return;
      try {
        var payload = JSON.parse(JSON.stringify(store.state));
        store._cloudDoc.set(payload).catch(function (err) {
          store.cloudStatus = 'error';
          store.cloudError = err && err.message ? err.message : 'تعذر الحفظ على Firestore';
        });
      } catch (e) {
        store.cloudError = e && e.message ? e.message : 'تعذر تجهيز البيانات';
      }
    },

    migrate: function (s, base) {
      s.company = s.company || base.company;
      s.company.brand = s.company.brand || { primary: '#14524B', accent: '#B88A2E', logo: null };
      s.company.goals = Array.isArray(s.company.goals) ? s.company.goals : ['delivery'];
      s.settings = Object.assign({}, base.settings, s.settings || {});
      s.departments = s.departments || base.departments;
      s.people = s.people || base.people;
      s.people = s.people.map(function (p) {
        p.level = p.level || (p.isOwner ? 'owner' : 'member');
        p.unit = p.unit || '';
        p.managerId = p.managerId || null;
        return p;
      });
      s.departments = s.departments.map(function (d) {
        d.unit = d.unit || '';
        d.managerId = d.managerId || null;
        return d;
      });
      s.tasks = (s.tasks || []).map(function (t) {
        t.type = t.type || 'ops';
        t.handoffs = t.handoffs || [];
        t.needsOwnerDecision = !!t.needsOwnerDecision;
        return t;
      });
      s.leads = s.leads || [];
      s.activity = s.activity || [];
      s.version = 1;
      return s;
    },

    saveLocal: function () {
      try {
        global.localStorage.setItem(KEY, JSON.stringify(store.state));
        store.persistOk = true;
      } catch (e) {
        store.persistOk = false;
        store.persistError = e && e.message ? e.message : 'تعذر الحفظ';
      }
    },

    save: function () {
      store.saveLocal();
      store.cloudSave();
      store.emit();
    },

    on: function (fn) { listeners.push(fn); return fn; },
    emit: function () { listeners.forEach(function (fn) { try { fn(store.state); } catch (e) { console.error(e); } }); },

    log: function (text) {
      store.state.activity.unshift({ at: store.now(), text: text });
      store.state.activity = store.state.activity.slice(0, 200);
    },

    /* ===== lookups ===== */
    dept: function (id) {
      return store.state.departments.filter(function (d) { return d.id === id; })[0] || null;
    },
    person: function (id) {
      return store.state.people.filter(function (p) { return p.id === id; })[0] || null;
    },
    task: function (id) {
      return store.state.tasks.filter(function (t) { return t.id === id; })[0] || null;
    },
    lead: function (id) {
      return store.state.leads.filter(function (l) { return l.id === id; })[0] || null;
    },
    peopleOf: function (deptId) {
      return store.state.people.filter(function (p) { return p.deptId === deptId; });
    },
    tasksOf: function (deptId) {
      return store.state.tasks.filter(function (t) { return t.deptId === deptId; });
    },
    tasksOfPerson: function (personId) {
      return store.state.tasks.filter(function (t) { return t.ownerId === personId; });
    },
    counts: function () {
      var c = { new: 0, doing: 0, review: 0, done: 0 };
      store.state.tasks.forEach(function (t) { if (c[t.status] !== undefined) c[t.status]++; });
      return c;
    },

    /* ===== departments ===== */
    addDept: function (data) {
      var d = {
        id: store.uid('d'), name: data.name || 'قسم جديد', color: data.color || '#2F8F7F',
        icon: '●', purpose: data.purpose || '', unit: data.unit || '', managerId: data.managerId || null
      };
      store.state.departments.push(d);
      store.log('إضافة قسم: ' + d.name);
      store.save();
      return d;
    },
    updateDept: function (id, data) {
      var d = store.dept(id);
      if (!d) return null;
      Object.keys(data).forEach(function (k) { if (data[k] !== undefined) d[k] = data[k]; });
      store.log('تعديل قسم: ' + d.name);
      store.save();
      return d;
    },
    deleteDept: function (id) {
      var d = store.dept(id);
      if (!d) return false;
      var hasPeople = store.peopleOf(id).length;
      var hasTasks = store.tasksOf(id).length;
      if (hasPeople || hasTasks) return { ok: false, reason: 'القسم فيه ' + hasPeople + ' شخص و ' + hasTasks + ' مهمة. انقلهم الأول.' };
      store.state.departments = store.state.departments.filter(function (x) { return x.id !== id; });
      store.log('حذف قسم: ' + d.name);
      store.save();
      return { ok: true };
    },

    /* ===== people ===== */
    addPerson: function (data) {
      var p = {
        id: store.uid('p'),
        name: data.name || 'عضو جديد',
        title: data.title || '',
        deptId: data.deptId || (store.state.departments[0] && store.state.departments[0].id),
        isOwner: !!data.isOwner,
        level: data.level || 'member',
        unit: data.unit || '',
        managerId: data.managerId || null,
        kind: data.kind || 'human',
        isDemo: !!data.isDemo,
        availability: data.availability || 'available',
        responsibilities: data.responsibilities || '',
        deliverables: data.deliverables || '',
        updatedAt: store.now()
      };
      store.state.people.push(p);
      store.log('إضافة عضو: ' + p.name);
      store.save();
      return p;
    },
    updatePerson: function (id, data) {
      var p = store.person(id);
      if (!p) return null;
      Object.keys(data).forEach(function (k) { if (data[k] !== undefined) p[k] = data[k]; });
      p.updatedAt = store.now();
      store.log('تعديل بيانات: ' + p.name);
      store.save();
      return p;
    },
    deletePerson: function (id) {
      var p = store.person(id);
      if (!p) return false;
      if (p.isOwner) return { ok: false, reason: 'مش ممكن تحذف حساب المالك.' };
      var own = store.tasksOfPerson(id).filter(function (t) { return t.status !== 'done'; });
      if (own.length) return { ok: false, reason: 'عليه ' + own.length + ' مهمة مفتوحة. انقلها الأول.' };
      store.state.people = store.state.people.filter(function (x) { return x.id !== id; });
      store.log('حذف عضو: ' + p.name);
      store.save();
      return { ok: true };
    },

    /* ===== tasks ===== */
    addTask: function (data) {
      var owner = store.person(data.ownerId) || store.state.people[0];
      var t = {
        id: store.uid('t'),
        title: data.title || 'مهمة جديدة',
        project: data.project || '',
        ownerId: owner ? owner.id : null,
        deptId: (owner && owner.deptId) || data.deptId || (store.state.departments[0] && store.state.departments[0].id),
        due: data.due || new Date().toISOString().slice(0, 10),
        status: data.status || 'new',
        type: data.type || 'ops',
        output: data.output || '',
        needsOwnerDecision: !!data.needsOwnerDecision,
        createdAt: store.now(),
        updatedAt: store.now(),
        handoffs: []
      };
      store.state.tasks.unshift(t);
      store.log('مهمة جديدة: ' + t.title);
      store.save();
      return t;
    },
    updateTask: function (id, data) {
      var t = store.task(id);
      if (!t) return null;
      Object.keys(data).forEach(function (k) { if (data[k] !== undefined) t[k] = data[k]; });
      if (data.ownerId) {
        var p = store.person(data.ownerId);
        if (p) t.deptId = p.deptId;
      }
      t.updatedAt = store.now();
      store.log('تعديل مهمة: ' + t.title);
      store.save();
      return t;
    },
    setStatus: function (id, status) {
      var t = store.task(id);
      if (!t || !status) return null;
      if (t.status === status) return t;
      var prev = t.status;
      t.status = status;
      t.updatedAt = store.now();
      if (status === 'done') t.needsOwnerDecision = false;
      store.log('نقل "' + t.title + '" من ' + statusAr(prev) + ' إلى ' + statusAr(status));
      store.save();
      return t;
    },
    deleteTask: function (id) {
      var t = store.task(id);
      if (!t) return false;
      store.state.tasks = store.state.tasks.filter(function (x) { return x.id !== id; });
      store.log('حذف مهمة: ' + t.title);
      store.save();
      return { ok: true };
    },

    /* تسليم مهمة بين الأقسام: يسجّل مين سلّم، إيه اللي اتسلّم، ومين عليه الخطوة الجاية */
    handoff: function (id, data) {
      var t = store.task(id);
      if (!t) return null;
      var to = store.person(data.toId);
      if (!to) return null;
      var from = store.person(t.ownerId);
      var fromDept = t.deptId;
      t.handoffs = t.handoffs || [];
      t.handoffs.push({
        at: store.now(),
        fromId: t.ownerId,
        toId: to.id,
        fromDeptId: fromDept,
        toDeptId: to.deptId,
        what: data.what || '',
        nextStep: data.nextStep || ''
      });
      t.ownerId = to.id;
      t.deptId = to.deptId;
      if (t.status === 'review' || t.status === 'done') t.status = 'doing';
      t.needsOwnerDecision = false;
      t.updatedAt = store.now();
      store.log('تسليم "' + t.title + '" من ' + (from ? from.name : '—') + ' إلى ' + to.name);
      store.save();
      return t;
    },

    /* ===== leads ===== */
    addLead: function (data) {
      var l = {
        id: store.uid('l'),
        name: data.name || 'عميل محتمل',
        stage: data.stage || 'new',
        lastContact: data.lastContact || '',
        nextAction: data.nextAction || '',
        nextActionDate: data.nextActionDate || '',
        note: data.note || ''
      };
      store.state.leads.push(l);
      store.log('عميل محتمل جديد: ' + l.name);
      store.save();
      return l;
    },
    updateLead: function (id, data) {
      var l = store.lead(id);
      if (!l) return null;
      Object.keys(data).forEach(function (k) { if (data[k] !== undefined) l[k] = data[k]; });
      store.save();
      return l;
    },
    deleteLead: function (id) {
      store.state.leads = store.state.leads.filter(function (x) { return x.id !== id; });
      store.save();
      return { ok: true };
    },

    /* ===== company & settings ===== */
    updateCompany: function (data) {
      Object.keys(data).forEach(function (k) {
        if (k === 'brand') {
          store.state.company.brand = Object.assign({}, store.state.company.brand, data.brand || {});
        } else if (data[k] !== undefined) {
          store.state.company[k] = data[k];
        }
      });
      store.log('تحديث بيانات الشركة');
      store.save();
    },
    updateSettings: function (data) {
      store.state.settings = Object.assign({}, store.state.settings, data);
      store.save();
    },
    resetDemo: function () {
      store.state = QM.seed.build();
      store.save();
      return store.state;
    },
    exportJSON: function () {
      return JSON.stringify(store.state, null, 2);
    },
    importJSON: function (text) {
      var parsed = JSON.parse(text);
      if (!parsed || !parsed.people || !parsed.departments) throw new Error('الملف مش بصيغة صحيحة');
      store.state = store.migrate(parsed, QM.seed.build());
      store.save();
      return store.state;
    },

    /* ===== daily board ===== */
    todayISO: function () {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    },
    board: function () {
      var today = store.todayISO();
      var out = { late: [], today: [], decisions: [] };
      store.state.tasks.forEach(function (t) {
        if (t.status !== 'done' && t.due && t.due < today) out.late.push(t);
        if (t.status !== 'done' && t.due === today) out.today.push(t);
        if (t.status !== 'done' && t.needsOwnerDecision) out.decisions.push(t);
      });
      return out;
    }
  };

  function statusAr(s) {
    return ({ new: 'جديدة', doing: 'قيد التنفيذ', review: 'بانتظار المراجعة', done: 'مكتملة' })[s] || s;
  }
  store.statusAr = statusAr;

  QM.store = store;
})(window);